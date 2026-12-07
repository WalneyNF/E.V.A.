(() => {
'use strict';
const KEY='wmk-eva-rating-studio-v1';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const readGames=()=>{try{return JSON.parse(localStorage.getItem('wmk-eva-games')||'[]')}catch{return []}};
const readConfig=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch{return {}}};
const saveConfig=v=>localStorage.setItem(KEY,JSON.stringify(v));
const fmt=v=>Number(v).toFixed(1);
const expected=(r,o)=>1/(1+Math.pow(10,(o-r)/400));
const scoreOf=o=>o==='win'?1:o==='draw'?.5:o==='loss'?0:null;
let state={...readConfig()};
function addPanel(){
 if($('rating-studio'))return;
 const p=document.createElement('section');p.id='rating-studio';p.className='panel rating-studio';
 p.innerHTML=[
 '<div class="rating-title"><div><p class="eyebrow">WMK · RATING LAB</p><h2>Rating & Performance Studio</h2><p class="muted">Cálculo Elo reproduzível, histórico por geração e controle da qualidade dos ratings de referência.</p></div><button id="rating-export" class="ghost">Exportar histórico JSON</button></div>',
 '<div class="rating-columns">',
 '<section class="rating-card"><h3>1. Calculadora Elo por partida</h3><p class="muted">Calcula expectativa e atualização de rating para um resultado individual.</p>',
 '<div class="rating-form"><label>Rating atual<input id="elo-current" type="number" min="100" max="4000" value="1500"></label><label>Rating do adversário<input id="elo-opponent" type="number" min="100" max="4000" value="1500"></label><label>Fator K<input id="elo-k" type="number" min="1" max="100" value="32"></label><label>Resultado<select id="elo-result"><option value="1">Vitória</option><option value="0.5">Empate</option><option value="0">Derrota</option></select></label></div>',
 '<div class="elo-output" id="elo-output" aria-live="polite"></div><p class="fineprint">Fórmula: E = 1 / (1 + 10<sup>((R adversário − R atual) / 400)</sup>); novo rating = atual + K × (resultado − E).</p></section>',
 '<section class="rating-card"><h3>2. Rating operacional da geração</h3><p class="muted">Atualiza a geração jogo a jogo contra adversários com rating confirmado. A escala do grupo precisa ser coerente.</p>',
 '<div class="rating-form"><label>Geração<select id="rating-generation"></select></label><label>Origem<select id="rating-source"><option>FlyOrDie</option><option>Arena Chess</option><option>Outra</option></select></label><label>Rating inicial<input id="rating-seed" type="number" min="100" max="4000" value="1500"></label><label>Fator K<input id="rating-k" type="number" min="1" max="100" value="32"></label></div>',
 '<label class="rating-check"><input id="rating-trust-pgn" type="checkbox"> Confirmei a origem e a escala dos ratings de adversários presentes nos PGNs.</label>',
 '<p class="fineprint warning-text">Sem marcar a confirmação, partidas com rating no PGN não entram no cálculo. Ratings de FlyOrDie, Arena, FIDE, Chess.com e Lichess não devem ser misturados como se fossem equivalentes.</p><div id="generation-rating-output"></div></section></div>',
 '<div class="rating-history"><div class="panelhead"><div><h3>Histórico de atualização</h3><p class="muted">Cada linha mostra o rating antes e depois da partida. O histórico é recalculado com base no rating inicial configurado.</p></div><button id="rating-recalculate">Calcular ELO com as partidas</button></div><div id="rating-history-table" class="analysis-table-wrap"></div></div>'
 ].join('');
 const stats=document.querySelector('.stats');if(stats)stats.insertAdjacentElement('afterend',p);bind();
}
function calcSingle(){
 const r=Number($('elo-current').value),o=Number($('elo-opponent').value),k=Number($('elo-k').value),s=Number($('elo-result').value),out=$('elo-output');
 if(![r,o,k,s].every(Number.isFinite)||r<100||r>4000||o<100||o>4000||k<1||k>100){out.innerHTML='<p class="warning-text">Informe ratings entre 100 e 4000 e fator K entre 1 e 100.</p>';return}
 const e=expected(r,o),d=k*(s-e),n=r+d;
 out.innerHTML='<div class="elo-grid"><div><small>Expectativa de score</small><b>'+(e*100).toFixed(1)+'%</b></div><div><small>Variação</small><b class="'+(d>=0?'positive':'negative')+'">'+(d>=0?'+':'')+fmt(d)+'</b></div><div><small>Novo rating</small><b>'+fmt(n)+'</b></div></div>';
}
function populate(){
 const sel=$('rating-generation'),games=readGames(),values=[...new Set(games.map(g=>g.generation||'G009'))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),prev=state.generation||sel.value;
 sel.innerHTML=values.length?values.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join(''):'<option value="G009">G009</option>';
 sel.value=values.includes(prev)?prev:(values[0]||'G009');
 if(state.source)$('rating-source').value=state.source;
 loadProfile();
}
function group(){return {generation:$('rating-generation').value||'G009',source:$('rating-source').value,seed:Number($('rating-seed').value),k:Number($('rating-k').value),trust:$('rating-trust-pgn').checked}}
function profileKey(g){return g.generation+'|'+g.source}
function loadProfile(){
 const key=profileKey({generation:$('rating-generation').value||'G009',source:$('rating-source').value});
 const p=(state.profiles||{})[key]||{};
 $('rating-seed').value=p.seed??1500;
 $('rating-k').value=p.k??32;
 $('rating-trust-pgn').checked=p.trustPgn===true;
}
function saveProfile(c){
 state.profiles=state.profiles||{};
 state.profiles[profileKey(c)]={seed:c.seed,k:c.k,trustPgn:c.trust};
}
function recalculate(){
 const c=group();state={...state,generation:c.generation,source:c.source,seed:c.seed,k:c.k,trustPgn:c.trust};saveProfile(c);saveConfig(state);
 const out=$('generation-rating-output'),table=$('rating-history-table');
 if(!Number.isFinite(c.seed)||c.seed<100||c.seed>4000||!Number.isFinite(c.k)||c.k<1||c.k>100){out.innerHTML='<p class="warning-text">Rating inicial deve estar entre 100 e 4000; K deve estar entre 1 e 100.</p>';table.innerHTML='';return}
 const all=readGames().filter(g=>(g.generation||'G009')===c.generation&&(g.source||'Outra')===c.source);
 const rated=all.filter(g=>c.trust&&Number.isFinite(Number(g.rating))&&Number(g.rating)>=100&&Number(g.rating)<=4000&&scoreOf(g.outcome)!==null&&g.side);
 const skipped=all.length-rated.length;
 rated.sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.id||'').localeCompare(String(b.id||'')));
 let current=c.seed;
 const rows=rated.map((g,i)=>{const opp=Number(g.rating),s=scoreOf(g.outcome),e=expected(current,opp),d=c.k*(s-e),before=current;current+=d;return {i:i+1,date:g.date||'—',opponent:g.opponent||'Adversário',opp,s,e,before,d,after:current}});
 const w=rated.filter(g=>g.outcome==='win').length,d=rated.filter(g=>g.outcome==='draw').length,l=rated.filter(g=>g.outcome==='loss').length,score=rated.length?(w+d*.5)/rated.length*100:0;
 out.innerHTML='<div class="generation-summary"><div><small>Rating inicial</small><b>'+fmt(c.seed)+'</b></div><div><small>Rating atual calculado</small><b class="accent">'+fmt(current)+'</b></div><div><small>Partidas válidas</small><b>'+rated.length+'</b></div><div><small>Score</small><b>'+(rated.length?score.toFixed(1)+'%':'—')+'</b></div></div><p class="fineprint">'+w+' vitórias · '+d+' empates · '+l+' derrotas · '+skipped+' partidas ignoradas (rating não confirmado, ausente ou resultado/lado não reconhecido).</p><p class="fineprint warning-text">Este é um rating operacional condicionado ao rating inicial '+fmt(c.seed)+' e aos adversários informados. Não é Elo FIDE nem prova a força absoluta da geração. Use o mesmo pool e a mesma escala para comparar gerações.</p>';
 table.innerHTML=rows.length?'<table class="analysis-table"><thead><tr><th>#</th><th>Data</th><th>Adversário</th><th>Rating adv.</th><th>Resultado</th><th>Esperado</th><th>Antes</th><th>Δ Elo</th><th>Depois</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+r.i+'</td><td>'+esc(r.date)+'</td><td>'+esc(r.opponent)+'</td><td>'+r.opp+'</td><td>'+(r.s===1?'Vitória':r.s===.5?'Empate':'Derrota')+'</td><td>'+(r.e*100).toFixed(1)+'%</td><td>'+fmt(r.before)+'</td><td class="'+(r.d>=0?'positive':'negative')+'">'+(r.d>=0?'+':'')+fmt(r.d)+'</td><td><b>'+fmt(r.after)+'</b></td></tr>').join('')+'</tbody></table>':'<div class="empty">Nenhuma partida válida para este grupo. Importe PGNs e confirme os ratings antes de habilitar o cálculo.</div>';
}
function exportData(){
 const payload={exportedAt:new Date().toISOString(),schema:1,settings:state,games:readGames(),analysis:(()=>{try{return JSON.parse(localStorage.getItem('wmk-eva-analysis-records')||'[]')}catch{return []}})()};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='wmk-eva-rating-backup.json';a.click();URL.revokeObjectURL(url);
}
function bind(){
 ['elo-current','elo-opponent','elo-k','elo-result'].forEach(id=>$(id).addEventListener('input',calcSingle));
 ['rating-generation','rating-source'].forEach(id=>$(id).addEventListener('change',()=>{loadProfile();recalculate()}));
 ['rating-seed','rating-k','rating-trust-pgn'].forEach(id=>$(id).addEventListener('change',recalculate));
 $('rating-recalculate').addEventListener('click',recalculate);$('rating-export').addEventListener('click',exportData);
 calcSingle();populate();recalculate();
 const gamesNode=$('games'); if(gamesNode) new MutationObserver(()=>{populate();recalculate()}).observe(gamesNode,{childList:true});
 window.addEventListener('storage',e=>{if(e.key==='wmk-eva-games'){populate();recalculate()}});
}
addPanel();
})();