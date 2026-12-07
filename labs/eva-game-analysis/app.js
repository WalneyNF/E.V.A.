(()=>{
'use strict';
const $=id=>document.getElementById(id);
let games=[],selected=-1,defaults={eva:'EVA',gen:'G009',source:'FlyOrDie'};
const glyph={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
function headers(p){let h={};p.replace(/^\s*\[([^\s]+)\s+"(.*)"\]\s*$/gm,(_,k,v)=>(h[k]=v,''));return h}
function splitPGN(s){return s.replace(/\r/g,'').split(/\n(?=\s*\[Event\s)/).map(x=>x.trim()).filter(x=>/\[.*\]/.test(x)&&(/1-0|0-1|1\/2-1\/2|\*/.test(x)))}
function fingerprint(raw){return raw.replace(/\r/g,'').replace(/[ \t]+$/gm,'').trim()}
function parseGame(p,source){
 const h=headers(p),body=p.replace(/\[[^\]]*\]/g,'').replace(/\{[^}]*\}/g,' ').replace(/;[^\n]*/g,' ').replace(/\([^)]*\)/g,' ').replace(/\$\d+/g,' ');
 const tokens=body.match(/(?:O-O-O|O-O|0-0-0|0-0|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|1-0|0-1|1\/2-1\/2|\*)/g)||[];
 const san=tokens.filter(t=>!/^1-0$|^0-1$|^1\/2/.test(t));
 const eva=norm(document.getElementById('evaName')?.value||defaults.eva),white=norm(h.White),black=norm(h.Black);
 const side=white.includes(eva)?'white':black.includes(eva)?'black':null;
 const result=h.Result||tokens.find(t=>/^(1-0|0-1|1\/2-1\/2)$/.test(t))||'*';
 const outcome=result==='1/2-1/2'?'draw':result==='*'?'unknown':((result==='1-0'&&side==='white')||(result==='0-1'&&side==='black'))?'win':side?'loss':'unknown';
 const rating=side==='white'?Number(h.BlackElo):side==='black'?Number(h.WhiteElo):NaN;
 return{id:crypto.randomUUID(),fingerprint:fingerprint(p),headers:h,raw:p,moves:san,source:source||defaults.source,generation:h.Generation||h.EVAGeneration||defaults.gen,side,outcome,opponent:side?(side==='white'?h.Black:h.White):(h.Black||h.White||'Adversário'),date:h.UTCDate||h.Date||'',event:h.Event||'Partida importada',rating:Number.isFinite(rating)&&rating>0?rating:null};
}
async function parseFile(f){
 let entries=[];
 if(f.name.toLowerCase().endsWith('.zip')){
  if(!window.JSZip)throw Error('Biblioteca ZIP não carregou. Verifique a conexão.');
  const z=await JSZip.loadAsync(f);
  for(const k of Object.keys(z.files))if(!z.files[k].dir&&k.toLowerCase().endsWith('.pgn'))entries.push({name:k,text:await z.files[k].async('string')});
 }else if(f.name.toLowerCase().endsWith('.pgn'))entries=[{name:f.name,text:await f.text()}];
 else return {added:0,duplicates:0,ignored:1};
 let added=0,duplicates=0;const known=new Set(games.map(g=>g.fingerprint||fingerprint(g.raw||'')));
 for(const entry of entries)for(const p of splitPGN(entry.text)){
  const fp=fingerprint(p);if(known.has(fp)){duplicates++;continue}
  const src=/flyordie/i.test(entry.text)?'FlyOrDie':/arena/i.test(entry.text)?'Arena Chess':defaults.source;
  games.push(parseGame(p,src));known.add(fp);added++;
 }
 return {added,duplicates,ignored:0};
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function dispatchUpdated(){window.dispatchEvent(new CustomEvent('wmk-eva-games-updated'))}
function render(){
 const q=$('search').value.toLowerCase(),src=$('source').value,gen=$('generation').value;
 const list=games.map((g,i)=>({...g,i})).filter(g=>(!q||[g.opponent,g.generation,g.event,g.headers.White,g.headers.Black].join(' ').toLowerCase().includes(q))&&(!src||g.source===src)&&(!gen||g.generation===gen));
 $('games').innerHTML=list.length?list.map(g=>'<div class="game '+(selected===g.i?'active':'')+'" data-i="'+g.i+'"><span class="result '+(g.outcome==='win'?'win':g.outcome==='loss'?'loss':'draw')+'">'+(g.outcome==='win'?'VITÓRIA':g.outcome==='loss'?'DERROTA':g.outcome==='draw'?'EMPATE':'N/D')+'</span><span class="game-info"><b>'+esc(g.headers.White||'Brancas')+' × '+esc(g.headers.Black||'Pretas')+'</b><small>'+esc(g.generation)+' · '+esc(g.source)+' · '+esc(g.date)+' · '+g.moves.length+' lances</small></span><button class="remove-game ghost" data-remove="'+g.i+'" title="Remover somente esta partida" aria-label="Remover partida">✕</button></div>').join(''):'<div class="empty">Nenhuma partida corresponde aos filtros.</div>';
 document.querySelectorAll('.game').forEach(el=>el.onclick=e=>{if(e.target.closest('[data-remove]'))return;show(+el.dataset.i)});
 document.querySelectorAll('[data-remove]').forEach(btn=>btn.onclick=e=>{e.stopPropagation();removeGame(Number(btn.dataset.remove))});
 const selectedGames=games.filter(g=>(!src||g.source===src)&&(!gen||g.generation===gen)),w=selectedGames.filter(g=>g.outcome==='win').length,d=selectedGames.filter(g=>g.outcome==='draw').length,l=selectedGames.filter(g=>g.outcome==='loss').length,n=w+d+l;
 $('total').textContent=games.length;$('wins').textContent=w;$('draws').textContent=d;$('losses').textContent=l;$('score').textContent=n?((w+d*.5)/n*100).toFixed(1)+'%':'—';
 const opp=Number($('oppRating').value)||1500,score=n?(w+d*.5)/n:null,clamped=score===null?null:Math.min(.9999,Math.max(.0001,score));
 $('performance').textContent=clamped===null?'—':Math.round(opp+400*Math.log10(clamped/(1-clamped)));
 const oldGen=$('generation').value,gens=[...new Set(games.map(g=>g.generation))];
 $('generation').innerHTML='<option value="">Todas as gerações</option>'+gens.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join('');
 $('generation').value=gens.includes(oldGen)?oldGen:'';
}
function persist(){localStorage.setItem('wmk-eva-games',JSON.stringify(games));dispatchUpdated()}
function removeAnalysisForGame(g){
 let records=[];try{records=JSON.parse(localStorage.getItem('wmk-eva-analysis-records')||'[]')}catch{}
 const white=g.headers.White||'',black=g.headers.Black||'',date=g.date||'';
 records=records.filter(r=>{
  if(r.gameId&&r.gameId===g.id)return false;
  if(r.generation===(g.generation||'G009')&&r.source===(g.source||'Outra')&&r.white===white&&r.black===black&&r.date===date&&r.opponent===(g.opponent||''))return false;
  return true;
 });
 localStorage.setItem('wmk-eva-analysis-records',JSON.stringify(records));
}
function removeGame(i){
 const g=games[i];if(!g)return;
 if(!confirm('Remover esta partida da biblioteca? A análise Stockfish vinculada a ela também será removida.'))return;
 removeAnalysisForGame(g);games.splice(i,1);if(selected===i){selected=-1;$('detail').innerHTML='<div class="empty">Selecione uma partida para visualizar os lances e seus metadados.</div>'}else if(selected>i)selected--;
 persist();render();
}
function clearAll(){
 if(!games.length){alert('A biblioteca já está vazia.');return}
 if(!confirm('ATENÇÃO: apagar TODAS as partidas importadas e todo o histórico de análises Stockfish deste navegador? Esta ação não pode ser desfeita.'))return;
 games=[];selected=-1;localStorage.removeItem('wmk-eva-analysis-records');persist();render();$('detail').innerHTML='<div class="empty">Biblioteca vazia. Importe novos PGNs para começar.</div>';
}
async function importFiles(files){
 let added=0,duplicates=0,errors=[];
 const valid=[...files].filter(f=>/\.(pgn|zip)$/i.test(f.name));
 for(const f of valid){try{const r=await parseFile(f);added+=r.added;duplicates+=r.duplicates}catch(err){errors.push((f.webkitRelativePath||f.name)+': '+err.message)}}
 persist();render();
 $('import-status').textContent='Importação concluída: '+added+' partidas adicionadas, '+duplicates+' duplicadas ignoradas, '+valid.length+' arquivos PGN/ZIP processados.'+(errors.length?' Erros: '+errors.join(' | '):'');
}
function show(i){
 if(i<0||i>=games.length)return;
 selected=i;const g=games[i];render();const moves=g.moves;
 if(window.Chess){
  const c=new Chess(g.headers.SetUp==='1'&&g.headers.FEN?g.headers.FEN:undefined),states=[c.fen()];
  moves.forEach(m=>{try{c.move(m,{sloppy:true});states.push(c.fen())}catch(e){}});
  let idx=0;
  function draw(){const c2=new Chess(states[idx]),a=c2.board();$('board').innerHTML=a.flatMap((row,r)=>row.map((p,col)=>'<div class="sq '+((r+col)%2?'dark':'light')+'">'+(p?glyph[p.color==='w'?p.type.toUpperCase():p.type]||'':'')+'</div>')).join('');$('ply').textContent='Posição '+idx+' / '+(states.length-1)}
  $('detail').innerHTML='<h2>'+esc(g.headers.White||'Brancas')+' × '+esc(g.headers.Black||'Pretas')+'</h2><p class="muted">'+esc(g.event)+' · '+esc(g.date)+' · '+esc(g.source)+' · '+esc(g.generation)+' · Resultado: '+esc(g.headers.Result||'*')+'</p><div class="detailgrid"><div><div class="board" id="board"></div><div class="controls"><button id="prev">← Anterior</button><button id="next">Próximo →</button></div><small id="ply" class="muted"></small></div><div><h3>Lances</h3><div class="moves">'+moves.map((m,j)=>'<button class="move" data-ply="'+(j+1)+'">'+(Math.floor(j/2)+1)+(j%2?'. ':'... ')+esc(m)+'</button>').join('')+'</div><p class="muted">Visualização PGN. A análise de engine será ativada quando o Stockfish local estiver configurado no servidor.</p></div></div>';
  $('detail').dataset.gameId=g.id;$('detail').dataset.generation=g.generation||'G009';$('detail').dataset.source=g.source||'Outra';$('detail').dataset.side=g.side||'';$('detail').dataset.result=g.headers.Result||'*';$('detail').dataset.opponent=g.opponent||'Adversário';$('detail').dataset.opponentRating=g.rating||'';
  draw();$('prev').onclick=()=>{idx=Math.max(0,idx-1);draw()};$('next').onclick=()=>{idx=Math.min(states.length-1,idx+1);draw()};document.querySelectorAll('.move').forEach(b=>b.onclick=()=>{idx=+b.dataset.ply;draw()});
 }else $('detail').innerHTML='<p>Para visualizar o tabuleiro, permita carregar chess.js pela CDN.</p>';
}
$('files').onchange=async e=>{await importFiles(e.target.files);e.target.value=''};
$('folder-files').onchange=async e=>{await importFiles(e.target.files);e.target.value=''};
$('choose-folder').onclick=()=>$('folder-files').click();
$('drop').ondragover=e=>{e.preventDefault();$('drop').style.borderColor='#86efac'};
$('drop').ondrop=async e=>{e.preventDefault();await importFiles(e.dataTransfer.files)};
$('drop').onclick=e=>{if(e.target.id!=='files'&&e.target.id!=='choose-folder')$('files').click()};
['search','source','generation','oppRating'].forEach(id=>$(id).oninput=render);
$('clear').onclick=clearAll;
$('applyDefaults').onclick=()=>{defaults={eva:$('evaName').value||'E.V.A.',gen:$('defaultGen').value||'G009',source:$('defaultSource').value};alert('Padrões atualizados para as próximas importações.')};
try{games=JSON.parse(localStorage.getItem('wmk-eva-games')||'[]')}catch{games=[]}
render();
window.WMK_EVA={getGames:()=>games.map((g,index)=>({...g,index})),selectGame:index=>{if(index>=0&&index<games.length)show(index)},getSelected:()=>selected,removeGame,clearAll};
})();