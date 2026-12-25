'use strict';
/* Lecteur des musiques originales (musique/<circuit>.mp3). Chaque fichier déborde de 0,15 s avant et après la boucle :
   le point de reprise tombe donc toujours au milieu du son, sans clic. n = longueur de la boucle, k = tonique. */
const MUS=(()=>{
  const M={foret:{n:2189793,k:59},dubai:{n:2646000,k:50},recif:{n:2268000,k:62},bureau:{n:1693440,k:60},tokyo:{n:2152678,k:57},galaxie:{n:1788845,k:53},perou:{n:2886545,k:64},egypte:{n:2352000,k:62},lune:{n:3342316,k:60},santorin:{n:2442462,k:62},bonbon:{n:1984500,k:64},norvege:{n:1924364,k:60}};
  const cache=new Map();let cur=null,want=null,bus=null,ctx=null,lvl=-1;
  const get=(ac,id)=>{if(!cache.has(id)){if(cache.size>1)cache.delete(cache.keys().next().value);cache.set(id,fetch('musique/'+id+'.mp3').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>new Promise((ok,no)=>ac.decodeAudioData(b,ok,no))).catch(()=>{setTimeout(()=>cache.delete(id),8000);return null}))}return cache.get(id)};
  return{M,etat:()=>({id:want,joue:!!cur,niveau:lvl}),
    async jouer(ac,id){if(!M[id])return;if(ctx!==ac){ctx=ac;bus=ac.createGain();bus.gain.value=0;bus.connect(ac.destination);cur=null;want=null}if(want===id&&(cur?.id===id||cache.has(id)))return;want=id;const b=await get(ac,id);if(want!==id||!b||cur?.id===id)return;const t=ac.currentTime;if(cur){cur.g.gain.setTargetAtTime(0,t,.25);cur.s.stop(t+1.4)}
      const s=ac.createBufferSource(),g=ac.createGain();s.buffer=b;s.loop=true;s.loopStart=.1;s.loopEnd=.1+M[id].n/44100;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1,t+.5);s.connect(g).connect(bus);s.start(t+.02,.1);cur={s,g,id}},
    niveau(v){if(bus&&Math.abs(v-lvl)>.001){lvl=v;bus.gain.setTargetAtTime(v,ctx.currentTime,.22)}}};
})();
