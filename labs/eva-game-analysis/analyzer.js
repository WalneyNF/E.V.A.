(() => {
  'use strict';
  const API = '';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const detail = document.getElementById('detail');
  if (!detail) return;

  async function health() {
    try {
      const r = await fetch('/api/health');
      const h = await r.json();
      const header = document.querySelector('header .pill');
      if (header) {
        header.textContent = h.engineFound ? 'STOCKFISH · ONLINE' : 'STOCKFISH · NÃO LOCALIZADO';
        header.style.borderColor = h.engineFound ? '#4ade80' : '#f59e0b';
      }
    } catch {
      const header = document.querySelector('header .pill');
      if (header) header.textContent = 'SERVIDOR LOCAL NÃO INICIADO';
    }
  }

  function currentMoves() {
    const buttons = [...detail.querySelectorAll('.move')];
    const sans = buttons.map(b => b.textContent.replace(/^\s*\d+\.(?:\.\.)?\s*/, '').trim());
    const chess = new Chess();
    const fens = [chess.fen()];
    const legalSans = [];
    for (const san of sans) {
      let move;
      try { move = chess.move(san, { sloppy:true }); } catch { move = null; }
      if (!move) throw new Error('Não foi possível interpretar o lance "' + san + '". O PGN pode conter notação não suportada ou um lance ilegal.');
      legalSans.push(move.san);
      fens.push(chess.fen());
    }
    return { fens, sans:legalSans };
  }

  function whiteScore(position) {
    if (position.scoreCp == null) return null;
    const active = position.fen.split(' ')[1];
    return active === 'w' ? position.scoreCp : -position.scoreCp;
  }
  function uciToSan(fen, uci) {
    if (!uci || uci === '(none)' || uci.length < 4) return '—';
    try {
      const c = new Chess(fen);
      const move = c.move({ from:uci.slice(0,2), to:uci.slice(2,4), promotion:uci[4] || 'q' });
      return move ? move.san : uci;
    } catch { return uci; }
  }
  function classification(loss) {
    if (loss >= 300) return ['Blunder', 'bad'];
    if (loss >= 100) return ['Erro', 'bad'];
    if (loss >= 50) return ['Imprecisão', 'warn'];
    return ['Bom', 'good'];
  }
  function inject() {
    if (!detail.querySelector('.detailgrid') || detail.querySelector('#eva-analysis-box')) return;
    const area = document.createElement('section');
    area.id = 'eva-analysis-box';
    area.className = 'analysis-box';
    area.innerHTML = '<div class="analysis-head"><div><h3>Análise técnica · Stockfish</h3><p class="muted">Avaliação independente das posições e qualidade dos lances da E.V.A.</p></div><div class="analysis-actions"><label>Profundidade <select id="eva-depth"><option value="12">12</option><option value="16" selected>16</option><option value="20">20</option><option value="24">24</option></select></label><label>Lado da E.V.A. <select id="eva-side"><option value="auto">Detectar automaticamente</option><option value="white">Brancas</option><option value="black">Pretas</option></select></label><button id="eva-analyze">Analisar partida</button></div></div><div id="eva-analysis-status" class="muted">Pronto para analisar. A análise pode levar alguns minutos conforme o tamanho da partida e a profundidade.</div><div id="eva-analysis-results"></div>';
    detail.appendChild(area);
    area.querySelector('#eva-analyze').addEventListener('click', runAnalysis);
  }

  async function runAnalysis() {
    const button = document.getElementById('eva-analyze');
    const status = document.getElementById('eva-analysis-status');
    const results = document.getElementById('eva-analysis-results');
    button.disabled = true;
    results.innerHTML = '';
    try {
      const { fens, sans } = currentMoves();
      if (sans.length === 0) throw new Error('Esta partida não possui lances reconhecidos.');
      if (fens.length > 300) throw new Error('Partida acima do limite de 299 lances nesta versão.');
      const healthResponse = await fetch('/api/health');
      if (!healthResponse.ok) throw new Error('Servidor local indisponível. Inicie pelo arquivo INICIAR.bat.');
      const healthData = await healthResponse.json();
      if (!healthData.engineFound) throw new Error('Stockfish não encontrado. Confira enginePath em config.json.');
      const depth = Number(document.getElementById('eva-depth').value);
      status.textContent = 'Analisando ' + fens.length + ' posições com Stockfish, profundidade ' + depth + '... Não feche esta janela.';
      const response = await fetch('/api/analyze', {
        method:'POST', headers:{'content-type':'application/json'},
        body:JSON.stringify({ fens, depth })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Falha na análise.');
      const positions = payload.positions;
      const title = detail.querySelector('h2')?.textContent || '';
      const evaName = (document.getElementById('evaName')?.value || 'E.V.A.').toLowerCase();
      let autoSide = null;
      if (title.toLowerCase().split('×')[0].includes(evaName)) autoSide = 'white';
      else if ((title.toLowerCase().split('×')[1] || '').includes(evaName)) autoSide = 'black';
      const selectedSide = document.getElementById('eva-side').value;
      const evaSide = selectedSide === 'auto' ? autoSide : selectedSide;
      const rows = [];
      let losses = [], inaccuracies = 0, errors = 0, blunders = 0, bestMatches = 0, evaMoves = 0;
      for (let i=0;i<sans.length;i++) {
        const mover = i % 2 === 0 ? 'white' : 'black';
        const before = positions[i], after = positions[i+1];
        const beforeWhite = whiteScore(before), afterWhite = whiteScore(after);
        let loss = null;
        if (beforeWhite != null && afterWhite != null) {
          loss = mover === 'white' ? beforeWhite - afterWhite : afterWhite - beforeWhite;
          loss = Math.max(0, loss);
        }
        const bestSan = uciToSan(fens[i], before.bestmove);
        const match = bestSan === sans[i];
        const isEva = evaSide && mover === evaSide;
        if (isEva) {
          evaMoves++;
          if (loss != null) {
            losses.push(loss);
            if (loss >= 50 && loss < 100) inaccuracies++;
            else if (loss >= 100 && loss < 300) errors++;
            else if (loss >= 300) blunders++;
          }
          if (match) bestMatches++;
        }
        const label = loss == null ? ['Mate/indisponível','muted'] : classification(loss);
        rows.push({ ply:i+1, san:sans[i], mover, isEva, eval:before.scoreCp == null ? (before.mate != null ? 'Mate em '+before.mate : '—') : (whiteScore(before)/100).toFixed(2), best:bestSan, loss, label });
      }
      const acpl = losses.length ? losses.reduce((a,b)=>a+b,0)/losses.length : null;
      const summary = evaSide
        ? '<div class="analysis-metrics"><article><small>Lances da E.V.A.</small><b>'+evaMoves+'</b></article><article><small>ACPL</small><b>'+(acpl == null ? '—' : acpl.toFixed(1))+'</b></article><article><small>Imprecisões</small><b>'+inaccuracies+'</b></article><article><small>Erros</small><b>'+errors+'</b></article><article><small>Blunders</small><b>'+blunders+'</b></article><article><small>Melhor lance encontrado</small><b>'+(evaMoves ? (bestMatches/evaMoves*100).toFixed(1)+'%' : '—')+'</b></article></div>'
        : '<p class="analysis-warning">Não foi possível identificar automaticamente qual lado é a E.V.A. Selecione Brancas ou Pretas para calcular as métricas da geração.</p>';
      results.innerHTML = summary + '<p class="muted">Avaliação em peões do ponto de vista das Brancas. ACPL calculado pela perda de avaliação entre a posição antes e depois de cada lance da E.V.A. Classificação experimental: imprecisão ≥50 cp, erro ≥100 cp, blunder ≥300 cp. Não representa uma nota oficial do Stockfish.</p><div class="analysis-table-wrap"><table class="analysis-table"><thead><tr><th>#</th><th>Lance</th><th>Lado</th><th>Avaliação antes</th><th>Melhor lance SF</th><th>Perda (cp)</th><th>Classificação</th></tr></thead><tbody>'+rows.map(r=>'<tr class="'+(r.isEva?'eva-row':'')+'"><td>'+r.ply+'</td><td><b>'+esc(r.san)+'</b></td><td>'+(r.mover==='white'?'Brancas':'Pretas')+(r.isEva?' · E.V.A.':'')+'</td><td>'+esc(r.eval)+'</td><td>'+esc(r.best)+'</td><td>'+(r.loss==null?'—':r.loss.toFixed(0))+'</td><td><span class="tag '+r.label[1]+'">'+r.label[0]+'</span></td></tr>').join('')+'</tbody></table></div>';
      status.textContent = 'Análise concluída · Stockfish · profundidade solicitada ' + depth + ' · ' + positions.length + ' posições avaliadas.';
    } catch (err) {
      status.textContent = 'Não foi possível concluir: ' + err.message;
    } finally {
      button.disabled = false;
    }
  }

  const observer = new MutationObserver(inject);
  observer.observe(detail, { childList:true, subtree:true });
  health();
  setInterval(health, 10000);
})();
