'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 8787);
const CONFIG_FILE = path.join(ROOT, 'config.json');
const DEFAULT_ENGINE = 'D:\\\\arena35\\\\Engines\\\\stockfish\\\\stockfish.exe';
const MIME = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml' };

function readConfig() {
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')); } catch {}
  return {
    enginePath: process.env.STOCKFISH_PATH || cfg.enginePath || DEFAULT_ENGINE,
    depth: Math.max(8, Math.min(30, Number(cfg.depth || 16))),
    threads: Math.max(1, Math.min(16, Number(cfg.threads || 1))),
    hash: Math.max(16, Math.min(2048, Number(cfg.hash || 256)))
  };
}
function send(res, status, data) {
  res.writeHead(status, { 'content-type':'application/json; charset=utf-8', 'access-control-allow-origin':'http://127.0.0.1:'+PORT });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 2_000_000) { reject(new Error('Requisição excede 2 MB.')); req.destroy(); } });
    req.on('end', () => { try { resolve(JSON.parse(body || '{}')); } catch { reject(new Error('JSON inválido.')); } });
    req.on('error', reject);
  });
}
function parseInfo(line, latest) {
  if (!line.startsWith('info ')) return latest;
  const depth = Number((line.match(/\bdepth\s+(\d+)/) || [])[1] || latest.depth || 0);
  const cp = line.match(/\bscore\s+cp\s+(-?\d+)/);
  const mate = line.match(/\bscore\s+mate\s+(-?\d+)/);
  const pv = line.match(/\bpv\s+(.+)$/);
  if (cp || mate) return { depth, scoreCp: cp ? Number(cp[1]) : null, mate: mate ? Number(mate[1]) : null, pv: pv ? pv[1].trim() : latest.pv || '' };
  return { ...latest, depth };
}
function analyzeMany(fens, options) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(options.enginePath)) return reject(new Error('Stockfish não encontrado: ' + options.enginePath));
    const child = spawn(options.enginePath, [], { windowsHide:true, stdio:['pipe','pipe','pipe'] });
    let buffer = '', stage = 'uci', index = 0, latest = { depth:0, scoreCp:null, mate:null, pv:'' };
    let results = [], settled = false, timer;
    function armTimeout() {
      clearTimeout(timer);
      timer = setTimeout(() => finish(new Error('Tempo limite excedido pelo Stockfish na posição ' + (index+1) + '.')), 60000);
    }
    function finish(err, value) {
      if (settled) return; settled = true; clearTimeout(timer);
      try { child.kill(); } catch {}
      err ? reject(err) : resolve(value);
    }
    function command(s) { child.stdin.write(s + '\n'); }
    function searchCurrent() {
      latest = { depth:0, scoreCp:null, mate:null, pv:'' };
      stage = 'search'; armTimeout();
      command('position fen ' + fens[index]);
      command('go depth ' + options.depth);
    }
    child.stdout.on('data', chunk => {
      buffer += chunk.toString();
      const lines = buffer.split(/\r?\n/); buffer = lines.pop();
      for (const line of lines) {
        if (line === 'uciok' && stage === 'uci') {
          stage = 'ready'; command('setoption name Threads value ' + options.threads); command('setoption name Hash value ' + options.hash); command('isready');
        } else if (line === 'readyok' && stage === 'ready') {
          searchCurrent();
        } else if (stage === 'search') {
          latest = parseInfo(line, latest);
          if (line.startsWith('bestmove ')) {
            const bestmove = line.split(/\s+/)[1] || null;
            results.push({ fen:fens[index], depth:latest.depth, scoreCp:latest.scoreCp, mate:latest.mate, pv:latest.pv, bestmove });
            index++;
            if (index >= fens.length) finish(null, results);
            else searchCurrent();
          }
        }
      }
    });
    child.stderr.on('data', () => {});
    child.on('error', err => finish(new Error('Falha ao iniciar Stockfish: ' + err.message)));
    child.on('exit', code => { if (!settled) finish(new Error('Stockfish encerrou inesperadamente (código ' + code + ').')); });
    armTimeout();
    command('uci');
  });
}
const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin':'http://127.0.0.1:'+PORT, 'access-control-allow-methods':'GET,POST,OPTIONS', 'access-control-allow-headers':'content-type' }); return res.end(); }
  const url = new URL(req.url, 'http://127.0.0.1');
  if (req.method === 'GET' && url.pathname === '/api/health') {
    const cfg = readConfig();
    return send(res, 200, { ok:true, engineFound:fs.existsSync(cfg.enginePath), enginePath:cfg.enginePath, depth:cfg.depth, threads:cfg.threads, hash:cfg.hash });
  }
  if (req.method === 'POST' && url.pathname === '/api/analyze') {
    try {
      const body = await readBody(req), cfg = readConfig();
      const fens = body.fens;
      if (!Array.isArray(fens) || !fens.length || fens.length > 300 || fens.some(f => typeof f !== 'string' || f.length > 200)) return send(res, 400, { error:'Envie de 1 a 300 posições FEN válidas.' });
      const depth = Math.max(8, Math.min(30, Number(body.depth || cfg.depth)));
      const result = await analyzeMany(fens, { ...cfg, depth });
      return send(res, 200, { engine:'Stockfish', depth, positions:result });
    } catch (err) { return send(res, 500, { error:err.message }); }
  }
  if (req.method === 'GET') {
    const requested = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const file = path.resolve(ROOT, '.' + requested);
    if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('Não encontrado.'); }
      res.writeHead(200, { 'content-type':MIME[path.extname(file)] || 'application/octet-stream' }); res.end(data);
    });
    return;
  }
  res.writeHead(404); res.end();
});
server.listen(PORT, '127.0.0.1', () => console.log('WMK EVA Game Analysis: http://127.0.0.1:' + PORT));
