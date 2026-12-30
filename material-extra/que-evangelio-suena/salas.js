'use strict';
(() => {
  const codeFormat = /^[A-HJ-NP-Z2-9]{7}$/;
  const normalized = value => value.toUpperCase().replace(/[\s-]/g,'');
  const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const problems = {
    taken:'Ya hay un equipo con ese nombre. Prueba con otro.',
    alias:'Escribe un nombre de equipo de hasta 22 caracteres, sin los signos < y >.',
    full:'La sala ya tiene 60 equipos.',
    busy:'Todas las salas están en uso. Inténtalo más tarde.',
    started:'La partida ya ha empezado. Podrás entrar cuando vuelvan a abrir la sala.',
    closed:'La sala no existe o ha caducado. Comprueba el código.',
    empty:'Falta al menos un equipo para empezar.',
    invalid:'Actualiza la página para usar el catálogo más reciente y vuelve a intentarlo.',
    catalogue:'No se han podido comprobar las canciones. Vuelve a intentarlo en unos instantes.',
    forbidden:'Esta acción corresponde a quien dirige la sala.'
  };
  const secret = () => Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
  const key = (role,code) => 'evgl.room.'+role+'.'+code;
  const guestURL = code => location.origin+location.pathname+'#sala='+code;
  const roomHash = (host,code) => (host?'#dirigir=':'#sala=')+code;
  const fromPage = /^#\d{4}-\d{2}-\d{2}$/.test(location.hash)?location.hash:'';
  function remember(role,code,value){
    try{
      if(value) sessionStorage.setItem(key(role,code),value);
      else sessionStorage.removeItem(key(role,code));
    }catch{}
  }
  function stored(role,code){
    try{return sessionStorage.getItem(key(role,code))}catch{return null}
  }
  function notice(msg=''){
    $('liveNotice').hidden=!msg;
    $('liveNotice').textContent=msg;
  }
  function makeCards(n){
    return drawSongs(rondas,n,previous).map(song=>({id:song.id,order:shuffle(base)}));
  }
  function noteDeck(cards){
    previous=cards.map(x=>x.id);
    try{localStorage.setItem(historyKey,JSON.stringify(previous))}catch{}
  }
  function setHash(hash){
    history.replaceState(null,'',location.pathname+location.search+hash);
  }
  async function rpc(request){
    const controller=new AbortController();
    if(request.op==="sync" && request.rev)polling=controller;
    const timeout=setTimeout(()=>controller.abort(),10500);
    try{
      const res=await fetch('https://evgl-en-grupo.jesus-subias.chatgpt.site/partida',{
        method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
        mode:'cors',headers:{'Content-Type':'text/plain;charset=UTF-8'},
        body:JSON.stringify({solicitud:request}),signal:controller.signal
      });
      if(!res.ok)throw Error('HTTP '+res.status);
      const data=await res.json();
      if(!data || !(data.error || data.rev))throw Error('Missing room');
      return data;
    }finally{clearTimeout(timeout)}
  }
  let room=null, state=null, pollTimer, activeRequest=0, pending=false, inFlight=false, queued=false, faults=0;
  let polling;
  function disconnect(){polling?.abort();polling=null}
  function schedule(delay){
    clearTimeout(pollTimer);
    if(!room || document.hidden)return;
    pollTimer=setTimeout(()=>command('sync'),delay??(state?.state==='end'?3200:room.host?1050:1350));
  }
  function reset(){
    Reto.clear();
    activeRequest++;
    pending=false;queued=false;inFlight=false;faults=0;
    clearTimeout(pollTimer);disconnect();stop();notice();
    if(modal.open)modal.close();
    room=null;state=null;round=null;
    document.body.classList.remove('inRoom');
    $('roomBar').hidden=true;$('player').hidden=true;
    if('mediaSession' in navigator)navigator.mediaSession.metadata=null;
  }
  function exit(message=''){
    if(room?.code)remember(room.host?'host':'player',room.code,null);
    reset();setHash(fromPage||"#grupo");pickLength();mode('group');
    if(message)notice(message);
  }
  function mode(name){
    for(const id of ['solo','group','week']){
      $(id+'Pane').hidden=id!==name;
      $(id+'Mode').setAttribute('aria-pressed',String(id===name));
    }
    notice();
    if(name==='week'){Reto.menu();return}
    const group=name==='group';
    $('status').textContent=group?'En grupo. Crea una sala o únete con el código.':'Individual. Elige cinco o diez canciones.';
    if(group){
      $('groupPane').innerHTML='<h2>¿Cómo vas a jugar?</h2>'+
        '<p>Crea una sala para dirigir la partida o entra desde tu móvil para responder.</p>'+
        '<div class="roomModes"><button class="primary" id="createMode">'+icon('qr')+'Crear sala</button>'+
        '<button class="outline" id="joinMode">'+icon('group')+'Unirme</button></div>'+
        '<p class="rules">En directo · Un móvil por persona o equipo</p>';
    }
  }
  function panel(title,body,sub='Partida en grupo'){
    phase='multi';document.body.dataset.state='room';
    $('player').hidden=true;$('reset').hidden=true;
    $('subtitle').textContent=sub;
    setStage('<section class="roomPanel compact"><h2 tabindex="-1" id="roomTitle">'+title+'</h2>'+body+'</section>');
    focus($('roomTitle'));
  }
  function back(){
    return '<p id="entryError" role="alert"></p><button class="quiet" id="toMenu">Volver al inicio</button>';
  }
  function configure(){
    reset();
    panel('¿Cuántas canciones?',
      '<p>Desde aquí pondrás la música y mostrarás las soluciones. Los equipos entrarán con un QR o con el código de la sala.</p>'+
      '<div class="lengths">'+[5,10].map(n=>'<button data-size="'+n+'"><span>'+n+'</span> canciones'+icon('qr')+'</button>').join('')+'</div>'+back(),
      'Crear una sala');
  }
  function enter(code=''){
    reset();
    panel('Unirme a una sala',
      '<form id="enterRoom" autocomplete="off"><label>Código de sala<input id="joinCode" name="room" type="text" inputmode="text" maxlength="10" autocapitalize="characters" spellcheck="false" required placeholder="7 caracteres" value="'+escape(code)+'"></label>'+
      '<label>Alias o nombre del equipo<input name="team" id="alias" maxlength="22" required placeholder="Por ejemplo, Los de Emaús" autocapitalize="words"></label>'+
      '<p>Usa un alias sin datos personales. El grupo verá tu alias y tus puntos. Al cerrar la sala se eliminan las respuestas.</p>'+
      '<button class="primary">Entrar en la sala</button></form>'+back());
    $('enterRoom').onsubmit=e=>{
      e.preventDefault();
      const code=normalized($('joinCode').value), name=$('alias').value.trim();
      if(!codeFormat.test(code)){$('entryError').textContent='El código tiene siete caracteres. Revísalo en la pantalla de la sala.';focus($('joinCode'));return}
      if(!name){$('entryError').textContent=problems.alias;focus($('alias'));return}
      connect(false,code,{op:'join',name});
    };
    if(code)focus($('alias'));
  }
  stage.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button || button.disabled)return;
    if(['soloMode','groupMode','weekMode'].includes(button.id)){
      const name=button.id.slice(0,-4);
      setHash(name==='week'?'#reto':fromPage||(name==='group'?'#grupo':''));
      mode(name);
    }
    if(button.id==='createMode')configure();
    if(button.id==='joinMode')enter();
    if(button.id==='toMenu')exit();
    if(button.dataset.size)connect(true,'',{op:'create',cards:makeCards(+button.dataset.size)});
  });
  let attempt;
  async function connect(host,code,payload){
    if(pending)return;
    const role=host?'host':'player';
    const token=stored(role,code)||((attempt?.role===role && attempt.code===code)?attempt.token:secret());
    const session={host,code,token};
    const run=++activeRequest;
    pending=true;attempt={role,code,token};
    stage.querySelectorAll('button:not(#toMenu)').forEach(el=>el.disabled=true);
    $('entryError').textContent='';
    notice(host?'Preparando la sala…':'Entrando en la sala…');
    try{
      const data=await rpc({...payload,code,token});
      if(activeRequest!==run)return;
      notice();
      if(data.error){
        if(data.error==='closed')remember(role,code,null);
        $('entryError').textContent=problems[data.error]||problems.invalid;
        return;
      }
      attempt=null;
      room=session;room.code=data.code;
      remember(role,data.code,token);setHash(roomHash(host,data.code));
      if(payload.cards)noteDeck(payload.cards);
      accept(data);schedule();
    }catch(err){
      if(activeRequest!==run)return;
      notice();
      if(room){versionError();return}
      $('entryError').textContent='No se ha podido conectar con la sala. Comprueba la conexión a internet e inténtalo otra vez.';
    }finally{
      if(activeRequest===run){
        pending=false;
        if(!room)stage.querySelectorAll('button').forEach(el=>el.disabled=false);
      }
    }
  }
  function restore(){
    const match=/^#(sala|dirigir)=([A-HJ-NP-Z2-9]{7})$/i.exec(location.hash);
    if(!match)return;
    const host=match[1]==='dirigir',code=match[2].toUpperCase();
    if(!stored(host?'host':'player',code)){
      if(!host)enter(code);
      else {exit('Abre la pestaña desde la que creaste la sala para dirigirla.');}
      return;
    }
    reset();panel('Recuperando tu partida…','<button class="outline" id="recover">Volver a conectar</button>'+back());
    $('recover').onclick=restore;
    connect(host,code,{op:'sync'});
  }
  function versionError(){
    reset();panel('Actualiza el juego','<p>Faltan datos de esta canción. Recarga la página para volver a la partida.</p><button id="refreshAll" class="primary">Recargar</button>'+back());
    $('refreshAll').onclick=()=>location.reload();
  }
  async function command(op,body={}){
    if(!room || !state)return;
    const sync=op==='sync';
    if(sync && (pending||inFlight)){queued=true;return}
    if(!sync && pending)return;
    if(!sync){pending=true;disconnect()}
    inFlight=true;
    clearTimeout(pollTimer);
    const run=++activeRequest;
    let data;
    try{
      data=await rpc({op,code:room.code,token:room.token,idx:state.idx,generation:state.generation,...(sync?{rev:state.rev}:body)});
    }catch{
      if(run!==activeRequest)return;
      if(!sync)notice('No se pudo confirmar la acción. Revisa el estado de la partida al recuperar la conexión.');
      else if(++faults>1)notice('Recuperando la conexión con la sala…');
    }finally{
      if(run===activeRequest){inFlight=false;pending=false}
    }
    if(run!==activeRequest)return;
    if(data){
      faults=0;
      if(data.error==='closed'){exit(['leave','close'].includes(op)?'':'La sala se ha cerrado o ha caducado.');return}
      if(data.error)notice(problems[data.error]||problems.invalid);
      else{
        notice();
        if(body.cards)noteDeck(body.cards);
        if(data.state && data.rev>=state.rev){
          try{accept(data)}catch{versionError();return}
        }
      }
    }
    schedule(queued?70:!data?1700:undefined);queued=false;
  }
  function confirmAction(title,text,label,action){
    dialog('room',title,'<p>'+text+'</p><button id="stay" class="quiet">Cancelar</button>',label);
    $('stay').onclick=()=>modal.close();
    $('confirm').onclick=()=>{modal.close();action()};
  }
  $('leaveRoom').onclick=()=>{
    if(!room)return;
    if(room.host)confirmAction('¿Cerrar la sala?','Se terminará la partida para todos y se borrarán los resultados de esta sala.','Cerrar sala',()=>command('close'));
    else confirmAction('¿Salir de la sala?','Se retirarán tu equipo y sus respuestas de la partida.','Salir',()=>command('leave'));
  };
  function accept(data){
    const was=state;
    state=data;
    const {idx:number,size,players,me,code,history,cards}=data;
    const host=room.host;
    const fresh=!was || was.generation!==data.generation || was.state!==data.state || was.idx!==data.idx;
    document.body.classList.add('inRoom');
    $('roomBar').hidden=false;
    $('roomLabel').textContent=(host?'Diriges la sala':me+' · Sala')+' '+code;
    $('leaveRoom').textContent=host?'Cerrar sala':'Salir';
    if(fresh){
      if(modal.open)modal.close();
      stop();phase='multi';round=null;
      $('player').hidden=true;
      if('mediaSession' in navigator)navigator.mediaSession.metadata=null;
      idx=number;deck=Array(size).fill(null);choices=[];
      cards.forEach((card,i)=>{
        deck[i]=rondas.find(song=>song.id===card.id);
        if(!deck[i])throw Error('Missing song');
        choices[i]=card.order;
      });
      answers=history;
      if(data.state==='lobby')lobby();
      if(data.state==='ask')question();
      if(data.state==='show')solution();
      if(data.state==='end')results();
    }
    const total=players.length;
    if(data.state==='lobby'){
      $('people').textContent=total===1?'1 equipo en la sala':total+' equipos en la sala';
      $('roster').innerHTML=total?players.map(p=>'<li class="'+(p.name===me?'mine':'')+'">'+escape(p.name)+(p.name===me?' · tú':'')+'</li>').join(''):'<li class="waiting">Esperando a que entre el primer equipo…</li>';
      if(host)$('begin').disabled=!total;
    }
    if(data.state==='ask'){
      if(host){
        $('score').textContent=data.votes+' de '+total+' respuestas';
        $('voteProgress').value=data.votes;$('voteProgress').max=Math.max(1,total);
        $('voteStatus').textContent=data.votes===total && total?'¡Ya han respondido todos!':total?'Esperando respuestas…':'Ya no quedan equipos en la sala.';
      }else{
        const pick=history[idx];
        stage.querySelectorAll('[data-opt]').forEach(button=>{
          button.disabled=pick!=null;
          const selected=pick===Number(button.dataset.opt);
          button.classList.toggle('picked',selected);button.setAttribute('aria-pressed',String(selected));
        });
        if(pick!=null){
          $('sent').innerHTML=icon('check')+'<span>Respuesta '+letters[choices[idx].indexOf(pick)]+' enviada. Espera la solución.</span>';
          $('sent').classList.add('confirmed');
        }
      }
    }
    if($('ranking'))$('ranking').innerHTML=standings();
  }
  function lobby(){
    document.body.dataset.state='room';
    $('subtitle').textContent='Sala de espera · '+state.size+' canciones';
    const host=room.host;
    const invite='<div class="invite"><h2 id="roomTitle" tabindex="-1">Escanea para entrar</h2>'+
      '<canvas id="qrCode" role="img" aria-label="QR para entrar en la sala '+state.code+'"></canvas>'+
      '<div class="altCode">O introduce el código</div><strong class="bigCode">'+state.code+'</strong>'+
      '<button class="quiet" id="copyURL">Copiar enlace de la sala</button><input readonly hidden id="urlText" aria-label="Enlace a la sala"></div>';
    const waiting='<section class="participants">'+
      (host?'':'<div class="tick">'+icon('check')+'</div><h2 tabindex="-1" id="roomTitle">¡Ya estás dentro!</h2><p>La primera canción aparecerá aquí cuando empiece la partida.</p>')+
      '<h3 aria-live="polite" id="people"></h3><ul id="roster"></ul>'+
      (host?'<p>Pon la música en este dispositivo. Cada equipo responde desde su móvil.</p><button class="primary" id="begin" disabled>'+icon('play')+'Empezar partida</button>':'')+'</section>';
    setStage('<section class="roomPanel '+(host?'hosting':'compact')+'">'+(host?invite:'')+waiting+'</section>');
    focus($('roomTitle'));
    if(host){
      const url=guestURL(state.code);
      if(window.evglQR)window.evglQR($('qrCode'),url);
      else{$('qrCode').hidden=true;$('roomTitle').textContent='Entra con el código'}
      $('copyURL').onclick=async()=>{
        try{await navigator.clipboard.writeText(url);if($('copyURL'))$('copyURL').textContent='Enlace copiado'}
        catch{const field=$('urlText');if(!field)return;field.hidden=false;field.value=url;field.select()}
      };
      $('begin').onclick=()=>command('start');
    }
    $('status').textContent='Sala '+state.code+' abierta.';
  }
  function setupPlayer(){
    round=deck[idx];
    prepareAudio();
    const host=room.host;
    $('steps').innerHTML=deck.map((_,i)=>'<span class="'+(i===idx?'now':i<idx?(host || correct(i)?'yes':'no'):'')+'"></span>').join('');
    $('score').textContent=host?state.votes+' respuestas':points()+(points()===1?' acierto':' aciertos');
  }
  function question(){
    document.body.dataset.state='room';
    const host=room.host;
    $('subtitle').textContent=host?'Reproduce el fragmento para todo el grupo.':'¿Qué pasaje sugiere la letra?';
    setupPlayer();
    const status=host?'<div class="responseMeter"><div><p id="voteStatus" role="status"></p><progress id="voteProgress" aria-label="Respuestas recibidas"></progress></div><button class="primary" id="showSolution">Mostrar respuesta</button></div>':
      '<p id="sent" role="status">Elige una opción. Solo puedes responder una vez.</p>';
    setStage('<h2 class="sr">Elige el Evangelio</h2>'+status+'<div class="options">'+optionCards()+'</div>'+roundTools());
    bindTools();
    const options=stage.querySelectorAll('[data-opt]');
    if(host){
      options.forEach(button=>button.disabled=true);
      $('showSolution').onclick=()=>{
        const missing=state.players.length-state.votes;
        if(!missing){command('reveal');return}
        confirmAction('¿Mostrar la solución?',(missing===1?'Queda un equipo por responder.':'Quedan '+missing+' equipos por responder.')+' Si continúas, se cerrará esta ronda.','Mostrar respuesta',()=>command('reveal'));
      };
    }else{
      options.forEach(button=>button.onclick=()=>{
        if(pending || state.history[idx]!=null)return;
        stop();command('answer',{pick:+button.dataset.opt});
      });
    }
    $('status').textContent=$('round').textContent+'. '+$('subtitle').textContent;
    focus($('play'));
  }
  function distribution(){
    return '<details class="other breakdown" open><summary>Respuestas del grupo</summary>'+choices[idx].map((opt,k)=>{
      const count=state.tally[opt];
      return '<div class="barRow '+(opt===round.right?'winner':'')+'"><span>'+letters[k]+' · '+round.options[opt][0]+'</span><b>'+count+'</b><progress aria-label="Respuestas '+letters[k]+'" max="'+Math.max(1,state.votes)+'" value="'+count+'"></progress></div>';
    }).join('')+'</details>';
  }
  function solution(review=false){
    setupPlayer();
    const host=room.host,missed=answers[idx]==null;
    const letter=letters[choices[idx].indexOf(round.right)];
    const correctChoice='Respuesta '+letter;
    const verdict=host?correctChoice:missed?'Sin responder · '+correctChoice:correct(idx)?'¡Has acertado! · '+letter:'La respuesta era la '+letter;
    const next=review?'Volver al resultado':host?(idx===deck.length-1?'Ver clasificación':'Siguiente canción'):'';
    reveal(review,{
      verdict,neutral:host||missed, next,
      distribution:review?'':distribution()+'<details class="other"><summary>Clasificación provisional</summary><div id="ranking">'+standings()+'</div></details>',
      advance:()=>{if(review)results();else command('next')}
    });
    if(!next)$('next').insertAdjacentHTML('beforebegin','<span class="waitText">Esperando al grupo…</span>');
  }
  function standings(){
    const sorted=state.players.slice().sort((a,b)=>b.score-a.score);
    let place=0;
    return '<ol class="standings">'+sorted.map(({name,score},i)=>{
      if(!i || score!==sorted[i-1].score)place=i+1;
      return '<li class="'+(name===state.me?'mine':'')+'"><b>'+place+'.</b><span>'+escape(name)+(name===state.me?' · tú':'')+'</span><strong>'+score+' / '+(state.idx+1)+'</strong></li>';
    }).join('')+'</ol>';
  }
  function results(){
    stop();phase='multi';round=null;$('player').hidden=true;
    document.body.dataset.state='room';
    $('subtitle').textContent='Partida terminada · '+state.size+' canciones';
    if('mediaSession' in navigator)navigator.mediaSession.metadata=null;
    const again=room.host?'<button class="primary" id="sameRoom">'+icon('replay')+'Otra partida en esta sala</button>':'<p>Si se juega otra partida, volverás a la sala automáticamente.</p>';
    const songs=deck.map((s,i)=>'<button class="row" data-recap="'+i+'"><span class="mark '+(room.host?'neutral':correct(i)?'good':'oops')+'">'+icon(room.host?'music':correct(i)?'check':'x')+'</span><span><strong>'+s.name+'</strong><span>'+s.options[s.right][0]+' · '+s.ref+'</span></span><span class="reviewLabel">'+icon('ear')+'<span>Repasar</span></span></button>').join('');
    setStage('<section class="roomPanel resultRoom"><div class="finalScore">'+icon('trophy')+'<h2 tabindex="-1" id="roomTitle">Clasificación final</h2></div><div id="ranking">'+standings()+'</div>'+again+'<h3>Para volver a escuchar</h3><div class="rows">'+songs+'</div></section>');
    stage.querySelectorAll('[data-recap]').forEach(b=>b.onclick=()=>{idx=Number(b.dataset.recap);solution(true)});
    if(room.host)$('sameRoom').onclick=()=>command('again',{cards:makeCards(state.size)});
    focus($('roomTitle'));$('status').textContent='Fin de la partida. Clasificación final.';
  }
  document.addEventListener('keydown',e=>{
    if(!room || room.host || state?.state!=='ask' || modal.open || e.ctrlKey || e.metaKey || e.altKey || e.repeat)return;
    if(!/^[a-d1-4]$/i.test(e.key))return;
    e.preventDefault();
    stage.querySelectorAll('[data-opt]')[Number(e.key)?Number(e.key)-1:letters.indexOf(e.key.toUpperCase())]?.click();
  });
  function wake(){
    if(!room || !state)return;
    if(document.hidden){clearTimeout(pollTimer);return}
    schedule(10);
  }
  document.addEventListener('visibilitychange',wake);
  window.addEventListener('online',wake);
  window.addEventListener('pageshow',wake);
  window.addEventListener('pagehide',()=>{clearTimeout(pollTimer);disconnect()});
  window.addEventListener('hashchange',()=>{
    if(location.hash===roomHash(room?.host,room?.code))return;
    if(!rondas.length)return;
    if(/^#(sala|dirigir)=/i.test(location.hash))restore();
    else if(!room && (phase==='menu'||phase==='multi'||Reto.active)){
      // Una invitación y el menú pueden abrirse en la misma pestaña sin recargar.
      if(phase!=='menu'){reset();pickLength()}
      mode(linkMode());
    }
  });
  function linkMode(){
    if(/^#reto(?:=\d{4}-\d{2}-\d{2})?$/.test(location.hash))return 'week';
    return location.hash==='#grupo'||new URLSearchParams(location.search).get('grupo')==='1'?'group':'solo';
  }
  function onCatalogueReady(){
    mode(linkMode());
    restore();
  }
  if(rondas.length)onCatalogueReady();
  else document.addEventListener('evgl:ready',onCatalogueReady,{once:true});
})();
