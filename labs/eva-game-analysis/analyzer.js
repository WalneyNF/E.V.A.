(() => {
  'use strict';
  const API = '';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const detail = document.getElementById('detail');
  if (!detail) return;

  function getRecords() {
    try { return JSON.parse(localStorage.getItem('wmk-eva-analysis-records') || '[]'); } catch { return []; }
  }
  const $ = id => document.getElementById(id);
  let lastGameReport = '';
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    const area=document.createElement('textarea'); area.value=text; area.style.position='fixed'; area.style.opacity='0'; document.body.appendChild(area); area.select();
    try { document.execCommand('copy'); area.remove(); return Promise.resolve(); } catch(err) { area.remove(); return Promise.reject(err); }
  }
  function addBatchPanel() {
    if (document.getElementById('eva-batch-panel')) return;
    const panel=document.createElement('section'); panel.id='eva-batch-panel'; panel.className='panel eva-batch-panel';
    panel.innerHTML='<div class="panelhead"><div><h2>Análise em lote · geração completa</h2><p class="muted">Executa Stockfish sequencialmente em todas as partidas importadas do grupo.</p></div></div><div class="batch-controls"><label>Geração<select id="batch-generation"></select></label><label>Origem<select id="batch-source"><option value="">Todas as origens</option><option>FlyOrDie</option><option>Arena Chess</option><option>Outra</option></select></label><label>Profundidade<select id="batch-depth"><option value="12">12</option><option value="16" selected>16</option><option value="20">20</option><option value="24">24</option></select></label><label class="batch-check"><input type="checkbox" id="batch-repeat"> Reanalisar partidas já analisadas</label><button id="eva-batch-run">Analisar partidas do grupo</button><button id="eva-copy-report" class="ghost">Copiar relatório para ChatGPT</button></div><div id="eva-batch-status" class="muted">Pronto.</div><div class="batch-progress"><div id="eva-batch-progress"></div></div>';
    const stats=document.querySelector('.stats'); if(stats) stats.insertAdjacentElement('afterend',panel);
    const gen=panel.querySelector('#batch-generation'), src=panel.querySelector('#batch-source');
    function refresh(){
      if(!window.WMK_EVA)return;
      const all=window.WMK_EVA.getGames(),old=gen.value,gens=[...new Set(all.map(g=>g.generation||'G009'))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
      gen.innerHTML=gens.map(g=>'<option value="'+esc(g)+'">'+esc(g)+'</option>').join('')||'<option value="G009">G009</option>';
      if(gens.includes(old))gen.value=old;
      const sources=[...new Set(all.map(g=>g.source||'Outra'))]; if(sources.length===1)src.value=sources[0];
    }
    refresh(); const gameList=document.getElementById('games'); if(gameList)new MutationObserver(refresh).observe(gameList,{childList:true}); panel.querySelector('#eva-batch-run').addEventListener('click',runBatch); panel.querySelector('#eva-copy-report').addEventListener('click',copyBatchReport);
    window.addEventListener('wmk-eva-games-updated',refresh);
  }
  async function waitForAnalysisPanel(){
    for(let i=0;i<60;i++){if(document.getElementById('eva-analyze'))return true;await new Promise(resolve=>setTimeout(resolve,100));}
    return false;
  }
  async function runBatch(){
    const button=$('eva-batch-run'),status=$('eva-batch-status'),bar=$('eva-batch-progress');
    if(!window.WMK_EVA){status.textContent='A biblioteca ainda está carregando.';return;}
    const generation=$('batch-generation').value,source=$('batch-source').value,depth=Number($('batch-depth').value),repeat=$('batch-repeat').checked;
    const all=window.WMK_EVA.getGames().filter(g=>(g.generation||'G009')===generation&&(!source||(g.source||'Outra')===source));
    if(!all.length){status.textContent='Nenhuma partida encontrada neste grupo.';return;}
    const records=getRecords(),todo=all.filter(g=>repeat||!records.some(r=>r.generation===generation&&r.source===(g.source||'Outra')&&r.opponent===(g.opponent||'')&&r.date===(g.date||'')&&r.white===(g.headers.White||'')&&r.black===(g.headers.Black||'')&&Number(r.depth)===depth));
    if(!todo.length){status.textContent='Todas as partidas já têm análise nesta profundidade.';return;}
    if(!confirm('Serão analisadas '+todo.length+' partidas na profundidade '+depth+'. O Stockfish processará as posições de cada jogo sequencialmente; isso pode levar bastante tempo. Continuar?'))return;
    button.disabled=true;let ok=0,failed=0;
    try{
      for(let i=0;i<todo.length;i++){
        const g=todo[i];status.textContent='Analisando '+(i+1)+'/'+todo.length+': '+(g.headers.White||'Brancas')+' × '+(g.headers.Black||'Pretas');
        bar.style.width=(i/todo.length*100)+'%';window.WMK_EVA.selectGame(g.index);
        if(!await waitForAnalysisPanel())throw new Error('Painel de análise não abriu para a partida '+(i+1));
        $('eva-depth').value=String(depth);
        if(await runAnalysis({batch:true,depth}))ok++;else failed++;
      }
      status.textContent='Lote concluído: '+ok+' partidas analisadas; '+failed+' falhas. '+generation+' · '+(source||'todas as origens')+' · profundidade '+depth+'.';
    }catch(err){status.textContent='Lote interrompido: '+err.message;failed++;}
    finally{button.disabled=false;bar.style.width='100%';}
  }
  function copyBatchReport(){
    const generation=$('batch-generation').value,source=$('batch-source').value;
    const all=window.WMK_EVA?window.WMK_EVA.getGames().filter(g=>(g.generation||'G009')===generation&&(!source||(g.source||'Outra')===source)):[],records=getRecords().filter(r=>r.generation===generation&&(!source||r.source===source));
    const analyzedKeys=new Set(records.map(r=>[r.opponent,r.date,r.white,r.black].join('|'))),wins=records.filter(r=>r.outcome==='win').length,draws=records.filter(r=>r.outcome==='draw').length,losses=records.filter(r=>r.outcome==='loss').length,valid=records.filter(r=>Number.isFinite(r.acpl)),avg=valid.length?valid.reduce((a,r)=>a+r.acpl,0)/valid.length:null;
    const depths=[...new Set(records.map(r=>r.depth))].sort((a,b)=>a-b);
    let eloText='Rating operacional: não configurado.';
    try{
      const cfg=JSON.parse(localStorage.getItem('wmk-eva-rating-studio-v1')||'{}'),profile=source?(cfg.profiles||{})[generation+'|'+source]:null;
      if(profile){
        const rated=all.filter(g=>profile.trustPgn&&Number.isFinite(Number(g.rating))&&Number(g.rating)>=100&&Number(g.rating)<=4000&&['win','draw','loss'].includes(g.outcome)&&g.side);
        let current=Number(profile.seed)||1500;const k=Number(profile.k)||32;
        rated.forEach(g=>{const expected=1/(1+Math.pow(10,(Number(g.rating)-current)/400)),actual=g.outcome==='win'?1:g.outcome==='draw'?.5:0;current+=k*(actual-expected)});
        eloText='Rating operacional: '+current.toFixed(1)+' | seed '+profile.seed+' | K '+k+' | partidas válidas '+rated.length+' | ratings PGN confirmados '+(profile.trustPgn?'sim':'não');
      }
    }catch{}
    const lines=['RELATÓRIO WMK E.V.A. — AVALIAÇÃO DA GERAÇÃO','Geração: '+generation,'Origem: '+(source||'Todas'),'Partidas importadas: '+all.length,'Registros de análise Stockfish: '+records.length,'Partidas sem análise identificada: '+Math.max(0,all.length-analyzedKeys.size),'Profundidades: '+(depths.join(', ')||'nenhuma'),'V/E/D nas análises: '+wins+'/'+draws+'/'+losses,'Score: '+(wins+draws+losses?((wins+draws*.5)/(wins+draws+losses)*100).toFixed(1)+'%':'—'),'ACPL médio (proxy experimental): '+(avg==null?'—':avg.toFixed(1)),'Erros: '+records.reduce((a,r)=>a+(r.errors||0),0),'Blunders: '+records.reduce((a,r)=>a+(r.blunders||0),0),eloText,'','PARTIDAS:'];
    all.forEach(g=>{const r=records.find(x=>x.opponent===(g.opponent||'')&&x.date===(g.date||'')&&x.white===(g.headers.White||'')&&x.black===(g.headers.Black||''));lines.push('- '+(g.headers.White||'Brancas')+' × '+(g.headers.Black||'Pretas')+' | '+(g.date||'sem data')+' | '+(g.headers.Result||'*')+' | adversário '+(g.opponent||'—')+' | rating PGN '+(g.rating||'—')+' | '+(r?'analisada, profundidade '+r.depth+', ACPL '+(r.acpl==null?'—':r.acpl):'sem análise'))});
    lines.push('','RESSALVAS: ACPL é proxy experimental, não métrica oficial. Rating no PGN não comprova a escala. Não misturar plataformas ou pools sem calibração.','Solicitação: avalie força, consistência, qualidade dos lances, suficiência da amostra e próximos testes.');
    copyText(lines.join('\n')).then(()=>$('eva-batch-status').textContent='Relatório copiado. Cole o conteúdo na conversa do ChatGPT.').catch(()=>$('eva-batch-status').textContent='Falha ao copiar relatório.');
  }
  function renderGenerationPanel() {
    let panel = document.getElementById('generation-analysis-panel');
    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'generation-analysis-panel';
      panel.className = 'panel generation-panel';
      const stats = document.querySelector('.stats');
      if (stats) stats.insertAdjacentElement('afterend', panel);
    }
    const records = getRecords();
    const groups = new Map();
    records.forEach(r => {
      const key = r.generation + '|' + r.source;
      if (!groups.has(key)) groups.set(key, { generation:r.generation, source:r.source, games:0, w:0, d:0, l:0, acpl:[], errors:0, blunders:0 });
      const g = groups.get(key);
      g.games++; g.w += r.outcome === 'win' ? 1 : 0; g.d += r.outcome === 'draw' ? 1 : 0; g.l += r.outcome === 'loss' ? 1 : 0;
      if (Number.isFinite(r.acpl)) g.acpl.push(r.acpl);
      g.errors += r.errors || 0; g.blunders += r.blunders || 0;
    });
    const rows = [...groups.values()].sort((a,b)=>a.generation.localeCompare(b.generation)||a.source.localeCompare(b.source));
    panel.innerHTML = '<div class="panelhead"><div><h2>Desempenho técnico das gerações</h2><p class="muted">Métricas das partidas analisadas pelo Stockfish. Para rating Elo operacional, use o Rating Studio acima.</p></div><button class="ghost" id="clear-analysis-history">Limpar histórico de análises</button></div>' +
      (rows.length ? '<div class="analysis-table-wrap"><table class="analysis-table"><thead><tr><th>Geração</th><th>Ambiente</th><th>Partidas</th><th>V/E/D</th><th>Score</th><th>ACPL médio</th><th>Erros</th><th>Blunders</th></tr></thead><tbody>' +
      rows.map(g=>'<tr><td><b>'+esc(g.generation)+'</b></td><td>'+esc(g.source)+'</td><td>'+g.games+'</td><td>'+g.w+'/'+g.d+'/'+g.l+'</td><td>'+(((g.w+g.d*.5)/g.games)*100).toFixed(1)+'%</td><td>'+(g.acpl.length?(g.acpl.reduce((a,b)=>a+b,0)/g.acpl.length).toFixed(1):'—')+'</td><td>'+g.errors+'</td><td>'+g.blunders+'</td></tr>').join('') +
      '</tbody></table></div>' : '<div class="empty">Nenhuma partida analisada ainda. Importe PGNs, abra uma partida e execute a análise Stockfish.</div>');
    const clear = document.getElementById('clear-analysis-history');
    if (clear) clear.onclick = () => { if (confirm('Apagar somente o histórico de análises? Os PGNs importados serão preservados.')) { localStorage.removeItem('wmk-eva-analysis-records'); renderGenerationPanel(); } };
  }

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

  async function runAnalysis(options = {}) {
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
      const depth = Number(options.depth || document.getElementById('eva-depth').value);
      status.textContent = 'Analisando ' + fens.length + ' posições com Stockfish, profundidade ' + depth + '... Não feche esta janela.';
      const response = await fetch('/api/analyze', {
        method:'POST', headers:{'content-type':'application/json'},
        body:JSON.stringify({ fens, depth })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Falha na análise.');
      const positions = payload.positions;
      const title = detail.querySelector('h2')?.textContent || '';
      const normalizeName = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const evaName = normalizeName(document.getElementById('evaName')?.value || 'EVA');
      let autoSide = detail.dataset.side || null;
      if (!autoSide && normalizeName(title.split('×')[0]).includes(evaName)) autoSide = 'white';
      else if (!autoSide && normalizeName(title.split('×')[1] || '').includes(evaName)) autoSide = 'black';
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
      results.innerHTML = '<button id="eva-copy-current" class="ghost">Copiar análise desta partida</button>' + summary + '<p class="muted">Avaliação em peões do ponto de vista das Brancas. ACPL calculado pela perda de avaliação entre a posição antes e depois de cada lance da E.V.A. Classificação experimental: imprecisão ≥50 cp, erro ≥100 cp, blunder ≥300 cp. Não representa uma nota oficial do Stockfish.</p><div class="analysis-table-wrap"><table class="analysis-table"><thead><tr><th>#</th><th>Lance</th><th>Lado</th><th>Avaliação antes</th><th>Melhor lance SF</th><th>Perda (cp)</th><th>Classificação</th></tr></thead><tbody>'+rows.map(r=>'<tr class="'+(r.isEva?'eva-row':'')+'"><td>'+r.ply+'</td><td><b>'+esc(r.san)+'</b></td><td>'+(r.mover==='white'?'Brancas':'Pretas')+(r.isEva?' · E.V.A.':'')+'</td><td>'+esc(r.eval)+'</td><td>'+esc(r.best)+'</td><td>'+(r.loss==null?'—':r.loss.toFixed(0))+'</td><td><span class="tag '+r.label[1]+'">'+r.label[0]+'</span></td></tr>').join('')+'</tbody></table></div>';
      const meta = detail.querySelector('p.muted')?.textContent || '';


      const generation = detail.dataset.generation || ((meta.match(/\bG\d+\b/i) || ['G009'])[0].toUpperCase());
      const source = detail.dataset.source || (/FlyOrDie/i.test(meta) ? 'FlyOrDie' : /Arena Chess/i.test(meta) ? 'Arena Chess' : 'Outra');
      const resultTag = detail.dataset.result || ((meta.match(/Resultado:\s*(1-0|0-1|1\/2-1\/2|\*)/) || [])[1] || '*');
      let outcome = 'unknown';
      if (resultTag === '1/2-1/2') outcome = 'draw';
      else if (resultTag !== '*' && evaSide) outcome = ((resultTag === '1-0' && evaSide === 'white') || (resultTag === '0-1' && evaSide === 'black')) ? 'win' : 'loss';
      lastGameReport = ['ANÁLISE TÉCNICA E.V.A. — PARTIDA',title,meta,'Geração: '+generation,'Origem: '+source,'Lado da E.V.A.: '+(evaSide||'não identificado'),'Resultado: '+resultTag,'Stockfish profundidade '+depth,'Lances E.V.A.: '+evaMoves,'ACPL experimental: '+(acpl==null?'—':acpl.toFixed(1)),'Imprecisões: '+inaccuracies,'Erros: '+errors,'Blunders: '+blunders,'Melhor lance encontrado: '+(evaMoves?(bestMatches/evaMoves*100).toFixed(1)+'%':'—'),'','LANCES:',...rows.map(r=>r.ply+'. '+r.mover+' '+r.san+' | melhor '+r.best+' | avaliação antes '+r.eval+' | perda cp '+(r.loss==null?'—':r.loss.toFixed(0))+' | '+r.label[0]),'','ACPL é proxy experimental, não avaliação oficial de força.'].join('\n');
      const copyCurrent=document.getElementById('eva-copy-current');
      if(copyCurrent)copyCurrent.onclick=()=>copyText(lastGameReport).then(()=>copyCurrent.textContent='Copiado!').catch(()=>copyCurrent.textContent='Falha ao copiar');
      const gameKey = [title, meta, sans.join(' ')].join('|');
      const records = getRecords().filter(r=>r.gameKey!==gameKey);
      const opponentRating = Number(detail.dataset.opponentRating) || null;
      records.push({ gameKey, gameId:detail.dataset.gameId||'', generation, source, outcome, opponent:detail.dataset.opponent||'', opponentRating, white:title.split(' × ')[0]||'', black:title.split(' × ')[1]||'', date:detail.querySelector('p.muted')?.textContent.match(/\d{4}\.\d{2}\.\d{2}/)?.[0]||'', side:evaSide, acpl, errors, blunders, analyzedAt:new Date().toISOString(), depth });
      localStorage.setItem('wmk-eva-analysis-records', JSON.stringify(records));
      renderGenerationPanel();
      status.textContent = 'Análise concluída · Stockfish · profundidade solicitada ' + depth + ' · ' + positions.length + ' posições avaliadas. Resultado salvo no histórico da geração.';
      return true;
    } catch (err) {
      status.textContent = 'Não foi possível concluir: ' + err.message;
      return false;
    } finally {
      button.disabled = false;
    }
  }

  const observer = new MutationObserver(inject);
  observer.observe(detail, { childList:true, subtree:true });
  renderGenerationPanel();
  addBatchPanel();
  window.addEventListener('wmk-eva-games-updated', () => {
    renderGenerationPanel();
    addBatchPanel();
  });
  health();
  setInterval(health, 10000);
})();
