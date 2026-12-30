'use strict';
function shuffle(list){
  const out=[...list];
  for(let i=out.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}
function drawSongs(pool,count,previous=[]){
  // Los domingos de Pascua II y Pentecostés comparten la escena de Jn 20,19-23.
  const key=s=>[19,25].includes(s.id)?'Jn 20,19-23':s.ref;
  const recent=new Set(previous);
  const fresh=pool.filter(s=>!recent.has(s.id));
  const remaining=pool.filter(s=>recent.has(s.id));
  const cards=[],seen=new Set();
  for(const s of [...shuffle(fresh),...shuffle(remaining)]){
    if(seen.has(key(s)))continue;
    cards.push(s);seen.add(key(s));
    if(cards.length===count)return cards;
  }
  throw new RangeError('Faltan pasajes distintos para esta partida.');
}
