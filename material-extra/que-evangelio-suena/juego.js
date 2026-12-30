'use strict';
const $ = id => document.getElementById(id);
const art={
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18M9 15l2 2 4-4"/>',
  link:'<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16H3V5a2 2 0 0 1 2-2h11v1"/>',
  share:'<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="M9 10.5l6-4M9 13.5l6 4"/>',
  back:'<path d="M20 12H4M11 5l-7 7 7 7"/>',
  group:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v1m-1-16a4 4 0 0 1 0 8m3 2c3 1 4 3 4 6"/>',
  qr:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4m-7 0v4h3m4 0v-.3M21 14v.1M6.5 6.5v.1m11-.1v.1m-11 11v.1"/>',
  music:'<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2.6"/><ellipse cx="18" cy="16" rx="3" ry="2.6"/>',
  question:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 0 1 6 0c0 2.2-3 2.7-3 4.7M12 17v.2"/>',
  replay:'<path d="M3.3 5.3v5.3h5.3M3.5 10.1a8.6 8.6 0 1 1 1.4 7.1"/>',
  repeat:'<path d="M3 11V5m0 6h6M3.2 10.7A9 9 0 1 1 4.9 18"/><path d="M11 9v6l4.8-3z" fill="currentColor" stroke-width="1"/>',
  trophy:'<path d="M7 3h10v6c0 4-2.7 6.2-5 6.2S7 13 7 9V3ZM7 5H3c0 4 1 6.2 5 7m9-7h4c0 4-1 6.2-5 7m-4 3v4m-4 2h8m-7 0 1-2h4l1 2"/>',
  bulb:'<path d="M9 17c0-3.1-3.7-4.2-3.7-8.1a6.7 6.7 0 1 1 13.4 0C18.7 12.8 15 14 15 17ZM10 20h4m-3 2h2"/>',
  words:'<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 8.5h10M7 12h10M7 15.5h6"/>',
  play:'<path d="M6 4.7c0-1.6 1.2-2.1 2.4-1.4l12.1 7.3c1.2.7 1.2 2.1 0 2.8L8.4 20.7c-1.2.7-2.4.2-2.4-1.4z" fill="currentColor" stroke="none"/>',
  pause:'<rect x="5" y="4" width="5" height="16" rx="1.5" fill="currentColor" stroke="none"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="currentColor" stroke="none"/>',
  check:'<path d="m5 12 4.7 4.7L19 7" stroke-width="2.5"/>',
  x:'<path d="m6 6 12 12M6 18 18 6"/>',
  book:'<path d="M12 6C9 4 6 4 2 4v14c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2v14"/>',
  ear:'<path d="M3 15v-3a9 9 0 1 1 18 0v3"/><rect x="3" y="12" width="4.5" height="8" rx="2"/><rect x="16.5" y="12" width="4.5" height="8" rx="2"/>'
};
const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+art[name]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(node=>node.innerHTML=icon(node.dataset.icon));
const audio = $('clip'), stage = $('stage'), canvas = $('wave'), ctx=canvas.getContext('2d');
const modal=$('modal'), seek=$('seek');
const base = [0,1,2,3], letters='ABCD';
let deck=[],answers=[],choices=[],idx=0,phase='guess',round,heard=false;
let animationId=0, version=0, playState='', token=0;
const correct = i=>answers[i]===deck[i].right;
const points = ()=>answers.reduce((score,v,i)=>score+Number(correct(i)),0);
const formatTime = seconds=>'0:'+String(Math.max(0,Math.floor(seconds))).padStart(2,'0');
const focus = el=>el?.focus({preventScroll:true});
function showNotice(message=''){
  $('playerNotice').hidden=!message;
  $('playerNotice').textContent=message;
}
function metrics(){
  $('round').textContent='Canción '+(idx+1)+' de '+deck.length;
  $('steps').innerHTML=deck.map((_,i)=>'<span class="'+(i<answers.length?(correct(i)?'yes':'no'):i===idx?'now':'')+'"></span>').join('');
  $('score').textContent=points()+(points()===1?' acierto':' aciertos');
}
function wave(){
  if(!round || phase==='summary')return;
  const w=canvas.clientWidth,h=canvas.clientHeight,ratio=window.devicePixelRatio || 1;
  if(!w||!h)return;
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
  const fraction=audio.ended?1:Math.min(1,(audio.currentTime||0)/round.duration);
  const N=Math.min(round.wave.length,Math.floor(w/4.7)),step=w/N;
  ctx.lineWidth=Math.min(3.2,step*.57);ctx.lineCap='round';
  for(let i=0;i<N;i++){
    const x=(i+.5)*step,value=round.wave[Math.floor(i*round.wave.length/N)];
    const bar=Math.max(1,(h-5)*value/100);
    ctx.strokeStyle=x<=fraction*w?'#832637':'#c3ab99';
    ctx.beginPath();ctx.moveTo(x,(h-bar)/2);ctx.lineTo(x,(h+bar)/2);ctx.stroke();
  }
}
function clock(){
  if(!round)return;
  const t=audio.ended?round.duration:Math.min(round.duration,audio.currentTime||0);
  seek.value=t;
  $('elapsed').textContent=formatTime(audio.ended?Math.round(round.duration):t);
  seek.setAttribute('aria-valuetext', Math.round(t)+' de '+Math.round(round.duration)+' segundos');
  wave();
}
function tick(){
  cancelAnimationFrame(animationId);clock();
  if(!audio.paused && !audio.ended)animationId=requestAnimationFrame(tick);
}
function setPlay(){
  const state=audio.ended?'replay':audio.paused?'play':'pause';
  if(playState!==state){
    $('play').innerHTML=icon(state);
    playState=state;
  }
  const label=state==='replay'?'Volver a escuchar':state==='pause'?'Pausar':audio.currentTime>0?'Continuar escuchando':'Escuchar fragmento';
  $('play').setAttribute('aria-label',label);$('play').title=label;
  if($('cue')){
    const hearingKey = !audio.paused && !audio.ended && fromCue;
    $('cue').innerHTML=icon(hearingKey?'pause':'play');
    const desc=hearingKey?'Pausar la frase':'Escuchar desde esta frase';
    $('cue').setAttribute('aria-label',desc);
    $('cue').title=desc;
  }
  tick();
}
function fail(){
  if(round && phase!=='summary')showNotice('No se ha podido reproducir el audio. Pulsa de nuevo o abre la letra para seguir.');
  setPlay();
}
function stop(){
  token++;
  audio.pause();
  cancelAnimationFrame(animationId);
}
let fromCue=false;
async function play(fromStart=false, cue=null){
  if(!round || phase==='summary')return;
  const run=++token;
  showNotice();
  if(audio.error)audio.load();
  fromCue=cue!==null;
  if(fromCue)audio.currentTime=cue;
  else if(fromStart || audio.ended || audio.currentTime>=round.duration-.03)audio.currentTime=0;
  try{await audio.play();}catch(e){if(run===token && e.name!=='AbortError')fail();}
}
function toggle(){if(audio.paused)play();else stop();}
$('play').onclick=toggle;
$('repeat').onclick=()=>play(true);
audio.addEventListener('playing',()=>{heard=true;showNotice();setPlay()});
audio.addEventListener('error',fail);
['pause','play','ended','loadedmetadata','seeked'].forEach(event=>audio.addEventListener(event,setPlay));
seek.oninput=()=>{if(audio.readyState>0){fromCue=false;audio.currentTime=+seek.value;clock();}};
new ResizeObserver(wave).observe(canvas);
function prepareAudio(){
  stop();
  $('player').hidden=false;
  showNotice();heard=false;fromCue=false;
  audio.src=round.src;audio.load();
  seek.max=String(round.duration);
  $('duration').textContent=formatTime(Math.round(round.duration));
  setPlay();metrics();
  if('mediaSession' in navigator && window.MediaMetadata)navigator.mediaSession.metadata=new MediaMetadata({title:'Canción '+(idx+1),artist:'¿Qué Evangelio suena?'});
}
function figure(number){
  const px=[4,278,558,839,3,275,559,839,4,272,557,839,4,276,552,839,0,275,546,820][number];
  const py=[21,8,19,38,311,300,310,306,589,584,581,589,855,848,846,853,1128,1128,1128,1128][number];
  const size=number===19?292:270;
  return '<span class="sketch" aria-hidden="true" style="background-size:'+1122/size*100+'% '+1402/size*100+'%;background-position:'+px/(1122-size)*100+'% '+py/(1402-size)*100+'%"></span>';
}
function artFor(song,option){
  if(!song.pictures)return figure(song.sprite*4+option);
  return '<img class="scene" width="100" height="80" alt="" src="img/fichas/'+song.pictures[option]+'.webp">';
}
function setStage(html){
  stage.innerHTML=html;stage.className='stage '+phase;
  window.scrollTo(0,0);
}
const rondas=[];
async function loadCatalogue(){
  $('status').textContent='Preparando las canciones…';
  try{
    const response=await fetch('catalogo.json',{cache:'no-cache'});
    if(!response.ok)throw Error('catalogue');
    const entries=await response.json();
    if(!Array.isArray(entries)||entries.length<10||new Set(entries.map(s=>s.id)).size!==entries.length)throw Error('catalogue');
    rondas.splice(0,rondas.length,...entries.map(song=>({...song,page:'../../#'+song.date})));
  }catch{
    phase='menu';document.body.dataset.state='menu';
    setStage('<section class="summaryPanel"><h2>No se han cargado las canciones</h2><p>Comprueba la conexión e inténtalo de nuevo.</p><button class="primary" id="retry">Volver a intentar</button></section>');
    $('status').textContent='No se han cargado las canciones.';
    $('retry').onclick=()=>{$('retry').disabled=true;loadCatalogue()};
    return;
  }
  pickLength();
  document.dispatchEvent(new Event('evgl:ready'));
}

// Una visita desde la cabecera conserva la ficha de origen al regresar.
if (/^#\d{4}-\d{2}-\d{2}$/.test(location.hash)) {
  document.querySelector('.brand').hash=location.hash;
}
const historyKey='evgl.ultimaPartida';
let previous=[];
try {
  const saved=JSON.parse(localStorage.getItem(historyKey)||'[]');
  if(Array.isArray(saved))previous=saved.slice(0,10);
}catch{}
function pickLength(){
  Reto.clear();$('liveNotice').hidden=true;
  stop();
  phase='menu';round=null;deck=[];answers=[];choices=[];idx=0;
  document.body.dataset.state='menu';
  $('player').hidden=true;$('reset').hidden=true;
  if('mediaSession' in navigator)navigator.mediaSession.metadata=null;
  $('subtitle').textContent='Escucha una canción y descubre el Evangelio que hay detrás.';
  const pictures=[35,20,36].map((id,i)=>'<img src="img/fichas/'+id+'.webp" alt="" class="print p'+i+'">').join('');
  setStage('<section class="setup"><div class="artwork" aria-hidden="true">'+pictures+'</div>'+
    '<div class="modes" role="group" aria-label="Modo de juego"><button id="soloMode" aria-pressed="true">'+icon('ear')+'Individual</button><button id="groupMode" aria-pressed="false">'+icon('group')+'En grupo</button><button id="weekMode" aria-pressed="false">'+icon('calendar')+'Reto semanal</button></div>'+
    '<div id="soloPane"><h2 id="lengthTitle" tabindex="-1">¿Cuántas canciones?</h2>'+
    '<p>Cada partida se sortea entre las '+rondas.length+' canciones de la web.</p>'+
    '<div class="lengths">'+[5,10].map(n=>'<button data-count="'+n+'" aria-label="Jugar con '+n+' canciones"><span>'+n+'</span> canciones'+icon('play')+'</button>').join('')+'</div>'+
    '<p class="rules">Cuatro opciones por canción · Sin límite de tiempo</p></div><div id="groupPane" hidden></div><div id="weekPane" hidden></div></section>');
  stage.querySelectorAll('[data-count]').forEach(b=>b.onclick=()=>start(Number(b.dataset.count)));
  if(version)focus($('lengthTitle'));
  $('status').textContent='Elige Individual, En grupo o Reto semanal.';
}
function start(count){
  deck=drawSongs(rondas,count,previous);
  previous=deck.map(s=>s.id);
  try{localStorage.setItem(historyKey,JSON.stringify(previous));}catch{}
  answers=[];idx=0;choices=deck.map(()=>shuffle(base));
  $('reset').hidden=false;
  showRound();focus($('play'));
}
function showRound(){
  phase='guess';round=deck[idx];
  document.body.dataset.state='guess';
  $('subtitle').textContent=Reto.active?'Reto semanal · '+Reto.active.label:'Escucha el fragmento. ¿Qué pasaje sugiere la letra?';
  prepareAudio();
  const options=optionCards();
  setStage('<h2 class="sr">¿Qué pasaje sugiere la letra?</h2><div class="options">'+options+'</div>'+roundTools());
  stage.querySelectorAll('[data-opt]').forEach(b=>b.onclick=()=>choose(Number(b.dataset.opt)));
  bindTools();
  $('status').textContent=$('round').textContent+'. Elige uno de los cuatro pasajes.';
  if(version++) focus($('play'));
}
function optionCards(){
  return choices[idx].map((opt,k)=>{
    const [label,ref]=round.options[opt];
    return '<button class="choice c'+k+'" data-opt="'+opt+'"><span class="letter">'+letters[k]+'</span><span class="choice-text"><strong>'+label+'</strong><span>'+ref+'</span></span>'+artFor(round,opt)+'</button>';
  }).join('');
}
function roundTools(){
  return '<div class="tools"><button id="lyrics" class="quiet">'+icon('words')+'Ver la letra</button><span class="divider"></span><button id="hint" class="quiet">'+icon('bulb')+'Dame una pista</button></div>';
}
function bindTools(){
  $('lyrics').onclick=showLyrics;
  $('hint').onclick=()=>dialog('hint','Una pista','<p>'+round.hint+'</p>');
}
function choose(opt){
  if(phase!=='guess'||answers.length!==idx)return;
  if(!heard){
    showNotice('Escucha el fragmento o abre la letra antes de responder.');
    focus($('play'));return;
  }
  if(!Reto.select(opt))return;
  stop();
  if(audio.readyState>0){audio.currentTime=0;setPlay();}
  answers.push(opt);metrics();
  reveal(false);
}
function bibleLink(verses){
  const [book,chapter]=verses.split(/[ ,]/);
  const slug={Jn:'juan',Mt:'nuevo-testamento-mateo',Mc:'marcos',Lc:'lucas',Gn:'genesis'}[book];
  const url='https://www.conferenciaepiscopal.es/biblia/'+slug+'/#cap'+chapter;
  return '<a class="citation" target="_blank" rel="noopener noreferrer" href="'+url+
    '" title="Leer el capítulo en la Biblia de la CEE" aria-label="Leer '+verses+' en la Biblia de la CEE">'+verses+'</a>';
}
function links(song){
  const suffix=[1,2,3].includes(song.id)?'Ficha del domingo · ':'Ficha y canción · ';
  return '<a href="'+song.page+'" target="_blank" rel="noopener noreferrer">'+icon('ear')+suffix+song.dayLabel+'</a>'+
    '<a href="'+song.url+'" target="_blank" rel="noopener noreferrer">'+icon('book')+'Biblia de la CEE</a>';
}
function compareOption(song,option,picked){
  const [ref,reason]=song.contrasts[option];
  const title=song.options[option][0];
  const label=picked?'Elegiste «'+title+'»':title;
  return '<section class="contrast"><h3>'+label+' <span>· '+bibleLink(ref)+'</span></h3><p>'+reason+'</p></section>';
}
function comparisons(song,picked,order){
  const different=order.filter(opt=>opt!==picked && opt!==song.right);
  const chosen=picked==null || picked===song.right?'':compareOption(song,picked,true);
  const title=chosen?'Comparar con las otras dos opciones':'Comparar con los otros tres pasajes';
  return chosen+'<details class="other"><summary>'+title+'</summary>'+
    different.map(opt=>compareOption(song,opt,false)).join('')+'</details>';
}
function lesson(song){
  const ag=song.augustine;
  return '<section class="lesson">'+
    '<div class="story">'+artFor(song,song.right)+
    '<h3>'+song.heading+'</h3><p>'+song.story+'</p>'+
    '<p>'+song.reading+(song.readingRef!==song.verses?' '+bibleLink(song.readingRef):'')+'</p></div>'+
    '<section class="inquiry"><h3>'+icon('book')+'Vuelve al texto</h3>'+
    '<p>'+song.question+' '+bibleLink(song.answerRef)+'</p>'+
    '<details class="other"><summary>Descubrir la respuesta</summary><p>'+song.answer+'</p></details></section>'+
    '<section class="augustine"><h3>Con san Agustín</h3><p>'+ag.comment+'</p>'+
    '<a class="citation" href="'+ag.url+'" target="_blank" rel="noopener noreferrer">'+ag.source+'</a></section>'+
    '<section class="share"><h3>Para compartir</h3><p>'+song.discussion+'</p></section>'+
    '</section>';
}
function reveal(review,group=null){
  showNotice();
  phase=review?'review':'reveal';document.body.dataset.state='answer';
  const ok=correct(idx);
  const [name,ref]=round.options[round.right];
  $('subtitle').textContent=review?'Repaso de la partida':'¿Qué detalle de la letra nos lleva a este pasaje?';
  const verdict=group?group.verdict:ok?'¡Has acertado!':'La respuesta era la '+letters[choices[idx].indexOf(round.right)];
  const why=comparisons(round,answers[idx],choices[idx]);
  const content='<article class="answer">'+
    '<div class="answerHead"><img src="img/evangelio.jpeg" alt="Portada del álbum Evangelio">'+
    '<div><div class="verdict '+(group?.neutral?'neutral':ok?'good':'oops')+'">'+icon(group?.neutral?'book':ok?'check':'x')+verdict+'</div>'+
    '<h2 id="songTitle" tabindex="-1">'+round.name+'</h2>'+
    '<p class="passage">'+name+' <span>· '+ref+'</span></p></div></div>'+
    '<div class="meaning"><div class="keyline"><button class="cue" id="cue" aria-label="Escuchar desde esta frase">'+icon('play')+'</button>'+
    '<em>'+round.key+'</em></div><p>'+round.explanation+' '+bibleLink(round.verses)+'</p></div>'+
    why+(group?.distribution||'')+lesson(round)+
    '<div class="answerLinks">'+links(round)+'</div></article>'+
    '<div class="actions"><button id="lyrics" class="quiet">'+icon('words')+'Ver la letra</button><button class="primary" id="next">'+(group?group.next:review?'Volver al resultado':idx===deck.length-1?'Ver resultado':'Siguiente canción')+'</button></div>';
  setStage(content);focus($('songTitle'));
  $('cue').onclick=()=>{
    if(fromCue && !audio.paused)stop();
    else play(false,round.cue);
  };
  setPlay();
  $('lyrics').onclick=showLyrics;
  $('next').onclick=group?group.advance:()=>{stop();if(review || idx===deck.length-1)summary();else if(Reto.advance()){idx++;showRound();}};
  if(group && !group.next)$('next').hidden=true;
  $('status').textContent=verdict+' '+round.name+'. '+name+'. '+ref;
}
function summary(){
  stop();
  phase='summary';$('player').hidden=true;document.body.dataset.state='summary';
  if('mediaSession' in navigator)navigator.mediaSession.metadata=null;
  $('subtitle').textContent='Has completado las '+deck.length+' canciones.';
  const result=points(), progress=result+(result===1?' acierto de ':' aciertos de ')+deck.length;
  const rows=deck.map((s,i)=>'<button class="row" data-review="'+i+'"><span class="mark '+(correct(i)?'good':'oops')+'">'+icon(correct(i)?'check':'x')+'<span class="sr">'+(correct(i)?'Acierto':'Fallo')+'</span></span><span><strong>'+s.name+'</strong><span>'+s.options[s.right][0]+' · '+s.ref+'</span></span><span class="reviewLabel">'+icon('ear')+'<span>Repasar</span></span></button>').join('');
  setStage('<section class="summaryPanel"><div class="finalScore">'+icon('trophy')+'<h2 id="total" tabindex="-1">'+progress+'</h2></div>'+
    '<p>'+(result===deck.length?'¡Pleno! ':'')+'Elige una canción para volver a escucharla, leer el Evangelio y comentar la pregunta con el grupo.</p>'+
    '<div class="rows">'+rows+'</div></section><div class="actions"><button class="primary" id="again">'+icon('replay')+'Volver a jugar</button></div>');
  stage.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>{
    idx=Number(b.dataset.review);round=deck[idx];phase='review';prepareAudio();reveal(true);
  });
  $('again').onclick=pickLength;
  if(Reto.active)Reto.result();
  focus($('total'));$('status').textContent='Partida terminada. '+progress+'.';
}
function dialog(kind,title,html,button='Entendido'){
  $('modalInner').innerHTML='<h2 id="modalHeading">'+title+'</h2>'+html+'<button class="primary" id="confirm">'+button+'</button>';
  $('confirm').onclick=()=>{modal.close();if(kind==='restart')pickLength();};
  modal.dataset.kind=kind;
  modal.showModal();
}
function showLyrics(){
  heard=true;showNotice();
  dialog('lyrics','Letra del fragmento','<p class="verse">'+round.lyrics+'</p>','Volver');
}
$('weekBack').onclick=Reto.leave;
$('info').onclick=()=>dialog('help','Cómo jugar',
  '<p><strong>Reto semanal.</strong> Cada lunes a las 00:00 (hora de Madrid) se eligen tres canciones de domingos anteriores. Todos reciben las mismas opciones. Se conserva tu primera respuesta a cada pregunta en este navegador. Puedes interrumpir el reto, repasar las soluciones y compartir tu resultado sin desvelarlas.</p><ol><li>En Individual, elige 5 o 10 canciones. En cada partida se sortean canciones y se mezclan las respuestas.</li><li>Escucha cada fragmento o lee su letra. Puedes repetirlo y moverte por la onda de sonido.</li>'+
  '<li>Elige el pasaje que mejor explica la letra. A veces la canción recrea una escena de otro Evangelio que complementa la lectura del domingo. Cada acierto suma un punto y pedir una pista es gratis.</li>'+
  '<li>Después puedes volver a escuchar el verso y comparar los cuatro relatos. Pulsa en las citas para leer el texto bíblico.</li><li>En «Vuelve al texto» hay una pregunta sin puntos. Piensa tu respuesta antes de descubrirla. Al final encontrarás una pregunta para conversar.</li></ol><p>En grupo, una persona crea la sala y reproduce la música. Las demás entran con el QR o el código y responden desde su móvil, individualmente o por equipos. Quien dirige desvela la respuesta y decide cuándo pasar a la siguiente canción. Sin límite de tiempo ni puntos por rapidez.</p>');
$('reset').onclick=()=>{
  stop();
  dialog('restart','¿Empezamos de nuevo?','<p>Se borrará el marcador y podrás elegir una nueva partida de 5 o 10 canciones.</p><button class="quiet" id="cancel">Cancelar</button>','Reiniciar');
  $('cancel').onclick=()=>modal.close();
};
$('dismiss').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();}};
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||modal.open)return;
  if(phase==='guess' && /^[a-d1-4]$/i.test(e.key)){
    e.preventDefault();const pos=Number(e.key)?Number(e.key)-1:letters.indexOf(e.key.toUpperCase());choose(choices[idx][pos]);
  }else if(round&&phase!=='summary'&&e.key===' '&&!e.target.closest('button,a,input,summary')){
    e.preventDefault();toggle();
  }
});
document.addEventListener('click',e=>{if(e.target.closest('a'))stop();});
window.addEventListener('pagehide',stop);
loadCatalogue();
