'use strict';
// Fechas civiles de Madrid representadas como días UTC. Así, al adelantar o
// atrasar el reloj, cada edición sigue comenzando el lunes a medianoche.
const Reto = (() => {
  const day=86400000, week=7*day, first=Date.UTC(2026,11,28);
  const iso=ms=>new Date(ms).toISOString().slice(0,10);
  const local=new Intl.DateTimeFormat('es-ES',{timeZone:'Europe/Madrid',year:'numeric',month:'numeric',day:'numeric'});
  function monday(now=new Date()){
    const parts=Object.fromEntries(local.formatToParts(now).map(p=>[p.type,+p.value]));
    const date=Date.UTC(parts.year,parts.month-1,parts.day);
    return date-((new Date(date).getUTCDay()+6)%7)*day;
  }
  const format=(ms,month=true)=>new Date(ms).toLocaleDateString('es-ES',{timeZone:'UTC',day:'numeric',...(month?{month:'long'}:{})});
  function dates(ms){
    const end=ms+6*day;
    return 'Del '+format(ms,iso(ms).slice(0,7)!==iso(end).slice(0,7))+' al '+format(end);
  }
  // Sorteo reproducible, independiente del orden del JSON y del historial individual.
  function mix(values,seed){
    const list=[...values];
    for(let i=list.length-1;i>0;i--){
      seed=(seed+0x6D2B79F5)|0;
      let t=Math.imul(seed^(seed>>>15),1|seed);
      t^=t+Math.imul(t^(t>>>7),61|t);
      const j=Math.floor((((t^(t>>>14))>>>0)/4294967296)*(i+1));
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  }
  function plan(pool,start=monday()){
    const sorted=pool.slice().sort((a,b)=>a.id-b.id);
    const key=s=>s.drawKey||s.ref;
    const past=[];
    let songs=[];
    // Reconstruir las ediciones con las canciones que ya habían pasado el lunes.
    // Una nueva ficha dominical no cambia el reto en curso ni los anteriores.
    for(let ms=Math.min(first,start);ms<=start;ms+=week){
      const cutoff=iso(ms), recent=new Set(past.flat());
      const shuffled=mix(sorted.filter(s=>s.date<cutoff),ms/day);
      const fresh=shuffled.filter(s=>!recent.has(key(s)));
      const seen=new Set();
      songs=[];
      for(const s of [...fresh,...shuffled]){
        if(seen.has(key(s)))continue;
        seen.add(key(s)); songs.push(s);
        if(songs.length===3)break;
      }
      past.push([...seen]);if(past.length>12)past.shift();
    }
    if(songs.length!==3)return null;
    const orders=songs.map((s,i)=>mix([0,1,2,3],Math.imul(start/day,97)+i+1));
    return {start,id:iso(start),label:dates(start),songs,orders,ids:songs.map(s=>s.id).join('-')};
  }
  const memo=new Map();
  const storageKey=w=>'evgl.reto.'+w.id;
  function read(w){
    let saved=memo.get(w.id);
    try{
      const data=JSON.parse(localStorage.getItem(storageKey(w)));
      if(data?.ids===w.ids && Array.isArray(data.picks) && data.picks.length<=3 &&
        data.picks.every(p=>Number.isInteger(p)&&p>=0&&p<4) &&
        (!saved||data.picks.length>=saved.picks.length))saved=data;
    }catch{}
    return saved?.ids===w.ids?saved:{ids:w.ids,picks:[],shown:false};
  }
  function commit(w,picks,shown){
    const old=read(w);
    if(old.picks.length>picks.length||old.picks.some((v,i)=>v!==picks[i]))return false;
    const next={ids:w.ids,picks:picks.slice(),shown};
    memo.set(w.id,next);
    try{localStorage.setItem(storageKey(w),JSON.stringify(next))}
    catch{w.temporary=true}
    return true;
  }
  const score=(w,picks)=>picks.filter((a,i)=>a===w.songs[i].right).length;
  function shareText(w,picks,url){
    const marks=picks.map((a,i)=>a===w.songs[i].right?'🟩':'⬜').join('');
    return ['¿Qué Evangelio suena? · Reto semanal',w.label,marks+'  '+score(w,picks)+'/3','¿Te animas a intentarlo?',url].join('\n');
  }
  const link=w=>location.origin+location.pathname+'#reto='+w.id;
  let active=null;
  function clear(){
    active=null;
    $('weekBack').hidden=true;
    document.body.classList.remove('inWeek');
  }
  function menu(){
    const pane=$('weekPane'), w=plan(rondas);
    if(!w){pane.innerHTML='<p>El reto estará disponible cuando haya tres pasajes distintos en el archivo.</p>';return}
    const {picks}=read(w), n=picks.length, done=n===3;
    const expired=/^#reto=\d{4}-\d{2}-\d{2}$/.test(location.hash)&&location.hash!=='#reto='+w.id;
    const title=done?'Tu resultado · '+score(w,picks)+' de 3':n?'Llevas '+n+' de 3':'¿Acertarás las tres?';
    const prompt=done?'Puedes repasar las explicaciones y compartir tu resultado.':
      n?'Tus respuestas están guardadas. Sigue donde lo dejaste.':'Las mismas tres canciones para todos. Escucha cada una y elige entre cuatro pasajes.';
    const button=done?'Ver mi resultado':n?'Continuar el reto':'Empezar el reto';
    pane.innerHTML=(expired?'<p class="pastWeek">El enlace es de otra semana. Este es el reto actual.</p>':'')+
      '<div class="weekDate">'+icon('calendar')+w.label+'</div><h2>'+title+'</h2><p>'+prompt+'</p>'+
      '<div class="weekButtons"><button id="weekStart" class="primary">'+icon(done?'trophy':'play')+button+'</button>'+
      '<button id="weekCopy" class="quiet">'+icon('link')+'Copiar enlace</button></div>'+
      '<p class="rules">Nuevo reto cada lunes · Sin límite de tiempo</p>'+
      '<p class="weekNotice" role="status"></p>';
    $('weekStart').onclick=()=>begin(w);
    $('weekCopy').onclick=()=>copy(link(w),$('weekCopy'),'Enlace copiado');
    $('status').textContent='Reto semanal. '+w.label+'. '+title;
  }
  function begin(w){
    if(w.start!==monday()){menu();return}
    const data=read(w);
    active=w;
    deck=w.songs.slice();choices=w.orders;answers=data.picks.slice();
    $('reset').hidden=true;$('weekBack').hidden=false;
    document.body.classList.add('inWeek');
    if(answers.length===3){idx=2;summary();return}
    if(data.shown && answers.length){
      idx=answers.length-1;round=deck[idx];phase='reveal';prepareAudio();reveal(false);
    }else{
      idx=answers.length;showRound();focus($('play'));
    }
  }
  function leave(){
    if(modal.open)modal.close();
    pickLength();$('weekMode').click();focus($('weekMode'));
  }
  function select(opt){
    if(!active)return true;
    if(commit(active,[...answers,opt],true)){
      if(active.temporary){
        $('liveNotice').hidden=false;
        $('liveNotice').textContent='El navegador no permite guardar el reto. Termínalo sin cerrar esta pestaña.';
      }
      return true;
    }
    begin(active);return false;
  }
  function advance(){
    if(!active)return true;
    if(commit(active,answers,false))return true;
    begin(active);return false;
  }
  async function copy(value,button,label){
    try{
      await navigator.clipboard.writeText(value);
      if(button.isConnected){button.textContent=label;stage.querySelector('.weekNotice').textContent=label+'.'}
    }catch{
      if(!button.isConnected)return;
      dialog('copy','Copia el texto','<textarea readonly id="copyText" aria-label="Texto para copiar"></textarea>','Cerrar');
      $('copyText').value=value;$('copyText').select();
    }
  }
  function result(){
    const w=active;
    const message=shareText(w,answers,link(w));
    $('subtitle').textContent='Reto semanal · '+w.label;
    const panel=stage.querySelector('.summaryPanel');
    panel.querySelector('.finalScore').insertAdjacentHTML('beforebegin','<div class="weekDate">'+icon('calendar')+'Reto semanal · '+w.label+'</div>');
    panel.querySelector('.finalScore + p').textContent=(points()===3?'¡Pleno! ':'')+'Comparte tu puntuación sin revelar las respuestas.';
    panel.querySelector('.rows').insertAdjacentHTML('beforebegin',
      '<div class="weekButtons"><a class="whats" id="sendScore" target="_blank" rel="noopener noreferrer">'+icon('share')+'Compartir por WhatsApp</a>'+
      '<button class="quiet" id="copyScore">'+icon('copy')+'Copiar resultado</button></div><p class="weekNotice" role="status"></p>'+
      '<h3 class="recapTitle">Vuelve a las canciones</h3>');
    $('sendScore').href='https://wa.me/?text='+encodeURIComponent(message);
    $('copyScore').onclick=()=>copy(message,$('copyScore'),'Resultado copiado');
    $('again').textContent='Volver al menú';$('again').onclick=leave;
    stage.querySelector('.actions').insertAdjacentHTML('beforebegin','<p class="nextWeek">Próximo reto el lunes '+format(w.start+week)+'.</p>');
  }
  return {monday,plan,shareText,read,commit,clear,menu,leave,select,advance,result,get active(){return active}};
})();
