'use strict';
// EVA 13 Strong â€” motor UCI em JavaScript puro (Opt 1.4 / G09).
// Busca persistente em worker + livro Polyglot nativo + modelo linear opcional.
//
// Novidades da 1.4:
//  - Elo e Skill realmente aplicados (profundidade + ruÃ­do + erro no lance).
//  - Modo humano (HumanMode / HumanNoise / BlunderRate).
//  - MultiPV com linhas "info ... multipv N".
//  - Gerenciamento de tempo (Move Overhead / TimeFactor).
//  - Livros por fase: abertura, meio-jogo e final, cada um com sua lista.
//  - Ajustes de avaliaÃ§Ã£o expostos no UCI (Aggression/Mobility/KingSafety).
//  - Comandos de diagnÃ³stico: "perft N" e "d".
const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const {Worker} = require('node:worker_threads');
const {Board, position, uci, perft} = require('./eva-chess');
const {MATE} = require('./eva-strong-eval-opt3');
const {loadBooks} = require('./polyglot');
const policy = require('./arena-core');
const strength = require('./strength');

const out = line => process.stdout.write(line + '\n');
const clean = text => String(text).replace(/[\r\n]/g, ' ');
const here = __dirname;

const settings = {
  Depth: 64,
  MoveTime: 1000,
  Hash: 64,
  Book: true,
  BookFile: fs.existsSync(path.join(here, 'books', 'MasterBook.bin')) ? 'books/MasterBook.bin' : '',
  BookDepth: 26,
  BookRandom: 100,
  BookOpen: '', BookMiddlegame: '', BookEndgame: '',
  BookMiddleFrom: 17, BookEndgameFrom: 41,
  PolicyFile: '', ValueFile: '', ValueMix: 20,
  Style: 'equilibrado',
  Aggression: 100, Mobility: 100, KingSafety: 100,
  SkillLevel: 20, LimitStrength: false, Elo: 1800,
  HumanMode: false, HumanNoise: 0, BlunderRate: 0, Contempt: 0,
  MultiPV: 1, MoveOverhead: 30, TimeFactor: 100
};

let board = new Board();
let positionTokens = ['startpos'];
let policyWeights = null;
let active = null;
let jobSeq = 0;

// Stop flag + geraÃ§Ã£o da tarefa: um novo "go" cancela o anterior.
const controlBuffer = new SharedArrayBuffer(8);
const control = new Int32Array(controlBuffer);
const worker = new Worker(path.join(here, 'eva-strong-search-opt3.js'), {workerData: {control: controlBuffer}});
worker.postMessage({type: 'init', hashMB: settings.Hash});

function scoreText(score) {
  if (Math.abs(score) >= MATE - 100) {
    return 'mate ' + (Math.sign(score) * Math.ceil((MATE - Math.abs(score)) / 2));
  }
  return 'cp ' + score;
}

function emitInfo(message) {
  const stats = `seldepth ${message.seldepth || message.depth} nodes ${message.nodes} nps ${message.nps} time ${message.time}`;
  const lines = Array.isArray(message.lines) ? message.lines : null;
  if (settings.MultiPV > 1 && lines && lines.length > 1) {
    lines.slice(0, settings.MultiPV).forEach((line, index) => {
      out(`info depth ${message.depth} ${stats} multipv ${index + 1} score ${scoreText(line.score)} pv ${(line.pv || []).join(' ')}`);
    });
    return;
  }
  out(`info depth ${message.depth} score ${scoreText(message.score)} ${stats} pv ${(message.pv || []).join(' ')}`);
}

worker.on('message', message => {
  if (!message || typeof message !== 'object') return;
  if (message.type === 'info') {
    if (!active || message.id !== active.id) return;
    if (message.best && active.legal.includes(message.best)) active.best = message.best;
    emitInfo(message);
  } else if (message.type === 'done') {
    if (!active || message.id !== active.id) return;
    if (message.best && active.legal.includes(message.best)) active.best = message.best;
    finish(active, true);
  } else if (message.type === 'error') {
    if (active) { out('info string EVA erro: ' + clean(message.message)); finish(active, true); }
  }
});
worker.on('error', error => {
  out('info string EVA worker: ' + clean(error.message));
  if (active) finish(active, true);
});

function cancelActive() {
  if (!active) return;
  Atomics.store(control, 0, 1);
  clearTimeout(active.timer);
  clearTimeout(active.hardTimer);
  active = null;
}

function finish(job, reply) {
  if (active !== job) return;
  active = null;
  clearTimeout(job.timer);
  clearTimeout(job.hardTimer);
  if (reply) out('bestmove ' + job.best);
}

// ---------------------------------------------------------------------------
// Livros Polyglot
// ---------------------------------------------------------------------------

const bookCache = new Map();

function bookFiles(value) {
  return String(value || '').split(/[;,]/).map(x => x.trim()).filter(Boolean)
    .map(file => path.isAbsolute(file) ? file : path.join(here, file))
    .filter(file => { try { return fs.statSync(file).isFile(); } catch { return false; } });
}

function booksFor(value) {
  const key = String(value || '');
  if (bookCache.has(key)) return bookCache.get(key);
  let list = [];
  try {
    list = loadBooks(bookFiles(key));
  } catch (error) {
    list = [];
    out('info string Livro: ' + clean(error.message));
  }
  bookCache.set(key, list);
  return list;
}

// Escolhe a lista de livros conforme a fase (em plies).
// Vazio na fase = usa BookFile (comportamento antigo).
function phaseBooks(ply) {
  const value = ply < settings.BookMiddleFrom ? settings.BookOpen
    : ply < settings.BookEndgameFrom ? settings.BookMiddlegame
    : settings.BookEndgame;
  return booksFor(String(value || '').trim() ? value : settings.BookFile);
}

// BookRandom: 0 = sempre o lance de maior peso; 100 = sorteio ponderado
// (comportamento clÃ¡ssico do Polyglot); valores no meio = chance de sorteio.
function pickBookMove(ply) {
  const books = phaseBooks(ply);
  if (!books.length) return null;
  const rows = [];
  for (const book of books) {
    for (const row of book.entries(board)) {
      if (row.weight > 0) rows.push({...row, book: book.file});
    }
  }
  if (!rows.length) return null;
  rows.sort((a, b) => b.weight - a.weight);
  const variety = Math.max(0, Math.min(100, settings.BookRandom)) / 100;
  if (variety > 0 && Math.random() < variety) {
    const total = rows.reduce((sum, row) => sum + row.weight, 0);
    let x = Math.random() * total;
    for (const row of rows) { x -= row.weight; if (x <= 0) return row; }
  }
  return rows[0];
}

booksFor(settings.BookFile);

// ---------------------------------------------------------------------------
// PolÃ­tica linear e rede de valor
// ---------------------------------------------------------------------------

function loadPolicy(file) {
  try {
    if (!file) { policyWeights = null; return; }
    const full = path.isAbsolute(file) ? file : path.join(here, file);
    policyWeights = policy.validate(JSON.parse(fs.readFileSync(full, 'utf8')).weights);
  } catch (error) {
    policyWeights = null;
    out('info string PolÃ­tica: ' + clean(error.message));
  }
}
loadPolicy(settings.PolicyFile);

function loadValueModel(file) {
  const full = file ? (path.isAbsolute(file) ? file : path.resolve(here, file)) : null;
  const model = full ? require('./eva-value').validate(JSON.parse(fs.readFileSync(full, 'utf8'))) : null;
  worker.postMessage({type: 'value-model', model, mix: settings.ValueMix});
}

// ---------------------------------------------------------------------------
// go / setoption
// ---------------------------------------------------------------------------

function parseGo(tokens) {
  const opts = {};
  const numeric = new Set(['depth', 'movetime', 'wtime', 'btime', 'winc', 'binc', 'movestogo', 'nodes', 'mate']);
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (numeric.has(token)) {
      const n = Number(tokens[++i]);
      if (!Number.isFinite(n) || n < 0) throw Error('Limite invÃ¡lido: ' + token);
      opts[token] = Math.floor(n);
    } else if (token === 'searchmoves') {
      opts.searchmoves = [];
      while (i + 1 < tokens.length && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(tokens[i + 1])) opts.searchmoves.push(tokens[++i]);
      if (!opts.searchmoves.length) throw Error('searchmoves vazio');
    } else if (token === 'infinite') opts.infinite = true;
    else if (token === 'ponder') opts.ponder = true; // busca normal; o GUI nÃ£o deve anunciar Ponder
    else throw Error('ParÃ¢metro go desconhecido: ' + token);
  }

  const side = board.turn > 0 ? 'w' : 'b';
  const remaining = opts[side + 'time'];
  let ms = null;
  if (!opts.infinite) {
    if (opts.movetime !== undefined) ms = Math.max(1, opts.movetime - 15);
    else if (remaining !== undefined) {
      const moves = Math.max(1, opts.movestogo || 30);
      const inc = opts[side + 'inc'] || 0;
      ms = Math.max(10, Math.min(remaining * 0.5, remaining / moves + inc * 0.75) - 25);
    } else if (opts.depth === undefined && opts.nodes === undefined && opts.mate === undefined) ms = settings.MoveTime;
  }

  const depth = Math.max(1, Math.min(64, opts.depth ?? (opts.mate ? opts.mate * 2 : settings.Depth)));
  return {depth, ms, nodes: opts.nodes, searchmoves: opts.searchmoves, infinite: !!opts.infinite};
}

function policyOrder() {
  if (!policyWeights) return null;
  try {
    return policy.options(board, policyWeights).sort((a, b) => b.z - a.z).map(row => row.move);
  } catch { return null; }
}

function go(tokens) {
  const requested = parseGo(tokens);
  const options = strength.profile(settings, requested);
  const factor = Math.max(10, Math.min(300, settings.TimeFactor)) / 100;
  // Move Overhead Ã© a margem para o transporte UCI; TimeFactor escala o tempo.
  const ms = options.ms == null ? null : Math.max(10, Math.round(options.ms * factor) - settings.MoveOverhead);

  let legal = board.legalMoves().map(uci);
  if (options.searchmoves) legal = legal.filter(m => options.searchmoves.includes(m));
  cancelActive();
  if (!legal.length) { out('bestmove 0000'); return; }

  const ply = Math.max(0, (board.fullmove - 1) * 2 + (board.turn === -1 ? 1 : 0));
  // Livro nÃ£o entra em anÃ¡lise (MultiPV/infinite) nem quando o GUI restringe lances.
  const useBook = settings.Book && !options.searchmoves && !options.infinite && settings.MultiPV === 1 && ply < settings.BookDepth;
  if (useBook) {
    const row = pickBookMove(ply);
    if (row && legal.includes(row.move)) {
      out('info string EVA book ' + clean(path.basename(row.book)) + ' ' + row.move);
      out('info depth 1 score cp 0 nodes 0 nps 0 time 0 pv ' + row.move);
      out('bestmove ' + row.move);
      return;
    }
  }

  const id = ++jobSeq;
  const job = {id, legal, best: legal[0], timer: null, hardTimer: null};
  active = job;
  Atomics.store(control, 1, id);
  Atomics.store(control, 0, 0);
  worker.postMessage({type: 'position', tokens: positionTokens});
  worker.postMessage({type: 'go', options: {
    id, depth: options.depth, ms, nodes: options.nodes,
    searchmoves: options.searchmoves, rootOrder: policyOrder(), style: settings.Style,
    multiPv: settings.MultiPV,
    humanMode: options.humanMode, humanNoise: options.humanNoise, blunderRate: options.blunderRate,
    contempt: settings.Contempt,
    aggression: settings.Aggression, mobilityWeight: settings.Mobility, kingSafetyWeight: settings.KingSafety
  }});
  if (ms !== null) {
    job.timer = setTimeout(() => {
      if (active === job) Atomics.store(control, 0, 1);
    }, Math.max(1, ms));
    job.hardTimer = setTimeout(() => {
      if (active === job) { out('info string EVA tempo esgotado'); finish(job, true); }
    }, Math.max(1000, ms + 1500));
  }
}

function setOption(tokens) {
  if (tokens[0] !== 'name') throw Error('setoption name ... value ...');
  const valueAt = tokens.indexOf('value');
  const name = tokens.slice(1, valueAt < 0 ? undefined : valueAt).join(' ');
  const value = valueAt < 0 ? '' : tokens.slice(valueAt + 1).join(' ');
  // Nomes sÃ£o comparados sem espaÃ§os, "_" ou "-" para tolerar variaÃ§Ãµes do GUI.
  const key = name.toLowerCase().replace(/[\s_\-]+/g, '');
  const integer = (min, max) => {
    const n = Number(value);
    if (!Number.isInteger(n) || n < min || n > max) throw Error('Valor invÃ¡lido: ' + name);
    return n;
  };
  const boolean = () => {
    if (!/^(true|false|1|0|sim|nao|nÃ£o)$/i.test(String(value).trim())) throw Error('Use true ou false em ' + name);
    return /^(true|1|sim)$/i.test(String(value).trim());
  };
  const text = () => String(value || '').trim();
  const reloadBook = file => { bookCache.delete(file); booksFor(file); };

  switch (key) {
    case 'skilllevel': settings.SkillLevel = integer(0, 20); break;
    case 'ucilimitstrength': settings.LimitStrength = boolean(); break;
    case 'ucielo': settings.Elo = integer(400, 3000); break;
    case 'humanmode': settings.HumanMode = boolean(); break;
    case 'humannoise': settings.HumanNoise = integer(0, 100); break;
    case 'blunderrrate': settings.BlunderRate = integer(0, 100); break;
    case 'contempt': settings.Contempt = integer(-100, 100); break;
    case 'multipv': settings.MultiPV = integer(1, 5); break;
    case 'moveoverhead': settings.MoveOverhead = integer(0, 5000); break;
    case 'timefactor': settings.TimeFactor = integer(10, 300); break;
    case 'hash':
      settings.Hash = integer(1, 4096);
      worker.postMessage({type: 'set', hashMB: settings.Hash});
      break;
    case 'clearhash':
      worker.postMessage({type: 'clear-hash'});
      break;
    case 'depth': settings.Depth = integer(1, 64); break;
    case 'movetime': settings.MoveTime = integer(1, 600000); break;
    case 'book': case 'ownbook': settings.Book = boolean(); break;
    case 'bookfile':
      settings.BookFile = text();
      reloadBook(settings.BookFile);
      break;
    case 'bookdepth': settings.BookDepth = integer(0, 200); break;
    case 'bookrandom': settings.BookRandom = integer(0, 100); break;
    case 'bookopen': settings.BookOpen = text(); reloadBook(settings.BookOpen); break;
    case 'bookmiddlegame': case 'bookmiddle': settings.BookMiddlegame = text(); reloadBook(settings.BookMiddlegame); break;
    case 'bookendgame': case 'bookend': settings.BookEndgame = text(); reloadBook(settings.BookEndgame); break;
    case 'bookmiddlefrom': settings.BookMiddleFrom = integer(1, 200); break;
    case 'bookendgamefrom': settings.BookEndgameFrom = integer(1, 400); break;
    case 'policyfile': settings.PolicyFile = text(); loadPolicy(settings.PolicyFile); break;
    case 'valuefile': {
      const file = text();
      const full = file ? (path.isAbsolute(file) ? file : path.resolve(here, file)) : null;
      const model = full ? require('./eva-value').validate(JSON.parse(fs.readFileSync(full, 'utf8'))) : null;
      settings.ValueFile = file;
      worker.postMessage({type: 'value-model', model, mix: settings.ValueMix});
      out('info string EVA ValueFile ' + (file || 'desativado'));
      break;
    }
    case 'valuemix':
      settings.ValueMix = integer(0, 100);
      loadValueModel(settings.ValueFile);
      break;
    case 'style': {
      const style = text().toLowerCase();
      if (!['equilibrado', 'agressivo', 'posicional', 'defensivo'].includes(style)) throw Error('Estilo invÃ¡lido');
      settings.Style = style;
      break;
    }
    case 'aggression': settings.Aggression = integer(0, 200); break;
    case 'mobility': settings.Mobility = integer(0, 200); break;
    case 'kingsafety': settings.KingSafety = integer(0, 200); break;
    case 'threads': break; // aceito por compatibilidade; a busca Ã© monothread
    case 'ponder': break; // nÃ£o anunciado; ignorado se o GUI insistir
    case 'ucichess960': break; // variante nÃ£o suportada
    default: out('info string opÃ§Ã£o ignorada: ' + clean(name));
  }
}

// ---------------------------------------------------------------------------
// LaÃ§o principal UCI
// ---------------------------------------------------------------------------

const input = readline.createInterface({input: process.stdin, terminal: false, crlfDelay: Infinity});
input.on('line', line => {
  const [command, ...tokens] = line.trim().split(/\s+/);
  try {
    switch (command) {
      case 'uci':
        out('id name EVA 13 Strong Opt 1.4');
        out('id author E.V.A. / Walney Moreira Klein');
        out('option name Hash type spin default 64 min 1 max 4096');
        out('option name Threads type spin default 1 min 1 max 1');
        out('option name Clear Hash type button');
        out('option name Depth type spin default 64 min 1 max 64');
        out('option name MoveTime type spin default 1000 min 1 max 600000');
        out('option name Move Overhead type spin default 30 min 0 max 5000');
        out('option name TimeFactor type spin default 100 min 10 max 300');
        out('option name MultiPV type spin default 1 min 1 max 5');
        out('option name Skill Level type spin default 20 min 0 max 20');
        out('option name UCI_LimitStrength type check default false');
        out('option name UCI_Elo type spin default 1800 min 400 max 3000');
        out('option name HumanMode type check default false');
        out('option name HumanNoise type spin default 0 min 0 max 100');
        out('option name BlunderRate type spin default 0 min 0 max 100');
        out('option name Contempt type spin default 0 min -100 max 100');
        out('option name Style type combo default equilibrado var equilibrado var agressivo var posicional var defensivo');
        out('option name Aggression type spin default 100 min 0 max 200');
        out('option name Mobility type spin default 100 min 0 max 200');
        out('option name KingSafety type spin default 100 min 0 max 200');
        out('option name Book type check default true');
        out('option name BookFile type string default ' + settings.BookFile);
        out('option name BookDepth type spin default 26 min 0 max 200');
        out('option name BookRandom type spin default 100 min 0 max 100');
        out('option name BookOpen type string default ');
        out('option name BookMiddlegame type string default ');
        out('option name BookEndgame type string default ');
        out('option name BookMiddleFrom type spin default 17 min 1 max 200');
        out('option name BookEndgameFrom type spin default 41 min 1 max 400');
        out('option name PolicyFile type string default ');
        out('option name ValueFile type string default ');
        out('option name ValueMix type spin default 20 min 0 max 100');
        out('uciok');
        break;
      case 'isready': out('readyok'); break;
      case 'setoption': setOption(tokens); break;
      case 'ucinewgame':
        cancelActive();
        board = new Board();
        positionTokens = ['startpos'];
        worker.postMessage({type: 'newgame'});
        break;
      case 'position': {
        try {
          const next = position(tokens);
          cancelActive();
          board = next;
          positionTokens = tokens;
        } catch (error) {
          out('info string posiÃ§Ã£o invÃ¡lida: ' + clean(error.message));
        }
        break;
      }
      case 'go': go(tokens); break;
      case 'stop': if (active) Atomics.store(control, 0, 1); break;
      case 'ponderhit': break;
      case 'perft': {
        const depth = Number(tokens[0]);
        if (!Number.isInteger(depth) || depth < 0 || depth > 7) throw Error('perft 0..7');
        out('info string perft ' + depth + ' ' + perft(board, depth));
        break;
      }
      case 'd':
        out('info string FEN ' + board.fen());
        break;
      case 'quit':
        cancelActive();
        worker.postMessage({type: 'quit'});
        setTimeout(() => { try { worker.terminate(); } catch {} }, 200).unref();
        input.close();
        process.stdin.destroy();
        break;
      case 'debug': case 'register': case '': break;
      default: out('info string comando desconhecido: ' + clean(command));
    }
  } catch (error) { out('info string erro: ' + clean(error.message)); }
});
input.on('close', () => { cancelActive(); try { worker.postMessage({type: 'quit'}); } catch {} });
process.on('SIGTERM', () => { cancelActive(); process.exit(0); });
process.on('SIGINT', () => { cancelActive(); process.exit(0); });
