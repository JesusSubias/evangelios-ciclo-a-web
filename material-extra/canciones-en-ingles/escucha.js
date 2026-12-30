'use strict';
const $ = id => document.getElementById(id);
const audio = $('audio');
const draw = {
  down: '<path d="m6 9 6 6 6-6"/>',
  book: '<path d="M12 6C8 3 4 4 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2Zm0 0v15"/>',
  northEast: '<path d="M6 18 18 6M6 6h12v12"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  phones: '<path d="M3 15v-4a9 9 0 1 1 18 0v4M3 13v4a3 3 0 0 0 3 3h2v-9H6a3 3 0 0 0-3 3m18-1v4a3 3 0 0 1-3 3h-2v-9h2a3 3 0 0 1 3 3"/>',
  play: '<path d="m7 4 13 8-13 8z" fill="currentColor" stroke-linejoin="round"/>',
  pause: '<rect x="5" y="4" width="5" height="16" rx="1" stroke="none" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="1" stroke="none" fill="currentColor"/>',
  next: '<path d="m5 5 10 7L5 19z" fill="currentColor"/><path d="M18 5v14" stroke-width="2.6"/>',
  prev: '<path d="m19 5-10 7 10 7z" fill="currentColor"/><path d="M6 5v14" stroke-width="2.6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  link: '<path d="M10 13a4.5 4.5 0 0 0 6.7.5l4-4a4.5 4.5 0 0 0-6.4-6.3L12 5.6m2 5.4a4.5 4.5 0 0 0-6.7-.5l-4 4a4.5 4.5 0 0 0 6.4 6.3l2.3-2.4"/>',
  list: '<path d="M3 6h18M3 12h10M3 18h6M19 11v6l-2.5 2"/><circle cx="16.5" cy="18.5" r="2.5"/>',
  text: '<path d="M4 4h16v14H9l-5 3V4Zm4 5h8m-8 4h5"/>',
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  bars: '<path stroke-width="2.6" d="M4 9v6m5-11v16m6-14v12m5-8v4"/>'
};
const svg = key => '<svg fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true">'+draw[key]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(el => {el.innerHTML=svg(el.dataset.icon)});
const source = new URLSearchParams(location.search).get('desde');
if (/^\d{4}-\d{2}-\d{2}$/.test(source)) {
  $('home').hash=source;
  $('game').hash=source;
}
const extras=$('extras');
for(const event of ['click','focusin']) document.addEventListener(event,e=>{
  if(!extras.contains(e.target) || e.target.closest('a')) extras.open=false;
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && extras.open){
    extras.open=false; extras.querySelector('summary').focus();
  }
});
const format = t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const normalize = s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const compact = matchMedia('(max-width: 760px)');
const wave=$('wave'), brush=wave.getContext('2d'),seek=$('seek');
const list=canciones.map((s,i)=>({...s,i,path:'audio/'+s.slug+'.mp3',
  search:normalize([s.title,s.spanish,s.ref,s.day].join(' '))}));
let song, pool=list, generation=0, seekPending=null, messageTimer;
function message(text,persistent=false) {
  clearTimeout(messageTimer);
  $('message').textContent=text;
  $('message').hidden=!text;
  if(text && !persistent) messageTimer=setTimeout(()=>message(''),3000);
}
function position(){
  const w=wave.clientWidth,h=wave.clientHeight;
  const sec=seekPending??(audio.ended?song.seconds:audio.currentTime||0);
  $('elapsed').textContent=format(sec);
  seek.value=sec;
  seek.setAttribute('aria-valuetext',format(sec)+' de '+format(song.seconds));
  if(!w||!h)return;
  const ratio=window.devicePixelRatio || 1;
  if(wave.width!==Math.round(w*ratio)||wave.height!==Math.round(h*ratio)){
    wave.width=Math.round(w*ratio);wave.height=Math.round(h*ratio);
  }
  brush.setTransform(ratio,0,0,ratio,0,0);
  brush.clearRect(0,0,w,h);
  const count=Math.max(1,Math.min(song.wave.length,Math.floor(w/4.5))),step=w/count;
  brush.lineCap='round';brush.lineWidth=Math.min(3,step*.6);
  for(let i=0;i<count;i++){
    const x=(i+.5)*step;
    const level=Math.max(1,(h-5)*song.wave[Math.floor(i*song.wave.length/count)]/100);
    brush.strokeStyle=x<=w*sec/song.seconds?'#802338':'#bfa894';
    brush.beginPath();brush.moveTo(x,(h-level)/2);brush.lineTo(x,(h+level)/2);brush.stroke();
  }
}
function refresh(){
  const playing=!audio.paused && !audio.ended;
  const label=playing?'Pausar':'Reproducir';
  $('play').title=label;
  $('play').setAttribute('aria-label',label);
  $('play').innerHTML=svg(playing?'pause':'play');
  $('album').classList.toggle('playing',playing);
  for(const item of document.querySelectorAll('.song')){
    const active=+item.dataset.id===song.i;
    item.setAttribute('aria-current',String(active));
    const action=active?label:'Escuchar';
    item.setAttribute('aria-label',action+' '+list[+item.dataset.id].title);
    item.querySelector('.state').innerHTML=svg(active&&playing?'bars':'play');
  }
  if('mediaSession' in navigator)navigator.mediaSession.playbackState=playing?'playing':'paused';
}
function fail(){
  message('No se ha podido cargar el audio. Comprueba la conexión y pulsa reproducir para volver a intentarlo.',true);
  refresh();
}
async function play(){
  message('');
  if(audio.error){audio.load()}
  const now=generation;
  try {await audio.play()}catch(err){
    if(now!==generation||err.name==='AbortError')return;
    if(err.name==='NotAllowedError')message('Pulsa reproducir para escuchar la canción.');
    else fail();
  }
}
function toggle(){if(audio.paused||audio.ended)play();else audio.pause()}
function showTrack(){
  const active=$('tracks').querySelector('[aria-current=true]');
  if(!active)return;
  const r=active.getBoundingClientRect(),l=$('tracks').getBoundingClientRect();
  if (r.top<l.top||r.bottom>l.bottom) $('tracks').scrollTop+=r.top-l.top-(l.height-r.height)/2;
}
function choose(next,autoplay=false,scroll=false){
  generation++;
  song=next;
  audio.pause();
  seekPending=null;
  message('');
  audio.src=song.path;
  seek.max=song.seconds;
  $('duration').textContent=format(song.seconds);
  $('title').textContent=song.title;
  $('photo').src=song.photo;
  $('sheet').hidden=!song.date;
  $('topic').hidden=!!song.date;
  $('original').textContent=song.spanish;
  $('topic').textContent=song.spanish;
  $('sheet').href='../../#'+(song.date||'');
  $('sheet').title='Abrir la ficha y la canción en castellano';
  $('reading').textContent=song.date?song.ref+' · '+song.day:'Otros temas';
  $('save').href=song.path;
  $('save').download=song.title.replace(/[?]/g,'')+'.mp3';
  $('words').textContent=song.lyrics;
  $('words').scrollTop=0;
  $('lyrics').scrollTop=0;
  document.title=song.title+' · El Evangelio con otro acento · Evangelios del domingo';
  if(location.hash||song.i!==0)history.replaceState(null,'',location.pathname+location.search+'#'+song.slug);
  if('mediaSession' in navigator && window.MediaMetadata) {
    navigator.mediaSession.metadata=new MediaMetadata({title:song.title,artist:'Evangelios del domingo',album:'El Evangelio con otro acento',artwork:[{src:new URL(song.photo,location.href).href}]});
  }
  refresh();position();
  if(scroll)showTrack();
  if(autoplay)play();
}
function move(step,automatic=false){
  // Buscar limita los títulos visibles, sin interrumpir la reproducción del álbum.
  if(automatic && song.i===list.length-1)return;
  const next=list[(song.i+step+list.length)%list.length];
  if(!automatic && !pool.includes(next)){
    $('q').value='';
    renderList();
  }
  choose(next,true,true);
}
function renderList(){
  const query=normalize($('q').value);
  pool=list.filter(s=>s.search.includes(query));
  const box=$('tracks');
  box.replaceChildren();
  $('empty').hidden=!!pool.length;
  box.hidden=!pool.length;
  $('found').textContent=pool.length+(pool.length===1?' canción':' canciones');
  for(const [name,items] of [['Evangelios del domingo',pool.filter(t=>t.date)],['Otros temas',pool.filter(t=>!t.date)]]){
    if(!items.length) continue;
    const group=document.createElement('h3');
    group.textContent=name;
    const count=document.createElement('span');count.textContent=items.length;
    group.append(count);box.append(group);
    for(const s of items){
      const b=document.createElement('button');
      b.className='song';b.dataset.id=s.i;
      b.innerHTML='<img alt="" width="44" height="44" loading="lazy"><span class="names"><strong lang="en"></strong><small></small></span><span class="time"></span><i class="state"></i>';
      b.querySelector('img').src=s.photo;
      b.querySelector('strong').textContent=s.title;
      b.querySelector('small').textContent=s.spanish;
      b.querySelector('.time').textContent=format(s.seconds);
      b.addEventListener('click',()=>{
        if(song===s)toggle();else choose(s,true);
        if(compact.matches && $('player').getBoundingClientRect().bottom<0) $('player').scrollIntoView({block:'start'});
      });
      box.append(b);
    }
  }
  box.scrollTop=0;
  if(song)refresh();
}
function panel(view){
  $('album').dataset.view=view;
  $('listButton').setAttribute('aria-pressed',String(view==='list'));
  $('lyricsButton').setAttribute('aria-pressed',String(view==='lyrics'));
  if(view==='list')showTrack();
}
$('total').textContent=list.length;
$('q').oninput=renderList;
$('clear').onclick=()=>{$('q').value='';renderList();$('q').focus()};
$('listButton').onclick=()=>panel('list');
$('lyricsButton').onclick=()=>panel('lyrics');
$('play').onclick=toggle;
$('next').onclick=()=>move(1);$('prev').onclick=()=>move(-1);
$('share').onclick=async()=>{
  const link=location.origin+location.pathname+'#'+song.slug;
  try{await navigator.clipboard.writeText(link);message('Enlace de la canción copiado.')}
  catch{ $('shareUrl').value=link;$('copyDialog').showModal();$('shareUrl').select() }
};
$('sheet').addEventListener('click',()=>audio.pause());
seek.oninput=()=>{
  const t=Number(seek.value);
  if(audio.readyState>=1)audio.currentTime=t;
  else if(seekPending===null){seekPending=t;audio.load()}
  else seekPending=t;
  position();
};
audio.addEventListener('loadedmetadata',()=>{
  if(seekPending!==null){audio.currentTime=seekPending;seekPending=null}
  position();
});
audio.addEventListener('error',fail);
audio.addEventListener('play',refresh);audio.addEventListener('pause',refresh);
audio.addEventListener('playing',()=>{message('');refresh()});
audio.addEventListener('timeupdate',position);
audio.addEventListener('ended',()=>{refresh();move(1,true)});
new ResizeObserver(()=>{if(song)position()}).observe(wave);
window.addEventListener('pagehide',()=>audio.pause());
if('mediaSession' in navigator){
  for(const [action,handler] of Object.entries({nexttrack:()=>move(1),previoustrack:()=>move(-1),play,pause:()=>audio.pause()})){
    try{navigator.mediaSession.setActionHandler(action,handler)}catch{}
  }
}
function fromLink(){
  const wanted=list.find(s=>s.slug===location.hash.slice(1))||list[0];
  if(wanted!==song)choose(wanted,false,true);
}
window.addEventListener('hashchange',fromLink);
renderList();fromLink();
