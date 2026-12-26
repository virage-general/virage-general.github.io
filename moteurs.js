'use strict';
/* Moteurs : quatre sonorités fabriquées ici, sans aucun enregistrement.
   Chaque boucle est la somme des explosions d'un moteur réel (nombre de cylindres, intervalles, résonance d'échappement), puis accélérée ou ralentie selon le régime. */
const MOT=(()=>{
  // tr : régime de la boucle (tours/min) ; coups : instants d'allumage sur deux tours (0 à 1) et force ; res : résonances [Hz, amortissement, niveau]
  const D=[
    {tr:5200,coups:[0,1,2,3,4,5,6,7].map(i=>[i/8,i%2?.9:1]),res:[[210,55,.7],[620,90,.8],[1350,160,.75],[2700,260,.45]],souffle:.05,lo:3400,hi:8800,vol:.5,f:[700,2900]},   // V8 à plat, aigu et chantant
    {tr:3000,coups:[[0,1],[.21,.62],[.5,.95],[.71,.55]],res:[[62,22,1],[118,30,.9],[310,60,.55],[760,130,.25]],souffle:.07,lo:1900,hi:5600,vol:.72,f:[380,1700]},              // quatre à plat, gargouillis irrégulier
    {tr:3000,coups:[[0,1],[.25,.96],[.5,1],[.75,.97]],res:[[95,40,.9],[240,70,.6],[520,120,.25]],souffle:.035,lo:1700,hi:4700,vol:.55,f:[340,1200]},                            // quatre en ligne, doux et feutré
    null];                                                                                                                                                                      // électrique : sifflement
  const G=[[0,.3],[.24,.48],[.42,.67],[.6,.85],[.78,1.03]]; // plages de vitesse des cinq rapports
  let ac=null,sortie,buf=[],voix=new Map(),crisse,cg;
  function boucle(d){const sr=ac.sampleRate,cyc=24,T=120/d.tr,n=Math.round(cyc*T*sr),o=new Float32Array(n),x=new Float32Array(n);let s=77;const R=()=>(s=s*16807%2147483647)/2147483647;
    for(let c=0;c<cyc;c++)for(const [t,f] of d.coups){const i0=Math.round(((c+t+(R()-.5)*.012)*T*sr+n)%n),a=f*(.86+R()*.28);for(let k=0;k<90;k++)x[(i0+k)%n]+=a*Math.exp(-k/16)*(1+(R()-.5)*1.1)}
    for(let i=0;i<n;i++)x[i]+=(R()-.5)*d.souffle;
    for(const [f,am,l] of d.res){const r=Math.exp(-Math.PI*am*2/sr),c1=2*r*Math.cos(2*Math.PI*f/sr),c2=-r*r,g=(1-r)*2;let a=0,b=0;for(let q=0;q<2;q++)for(let i=0;i<n;i++){const y=x[i]*g+c1*a+c2*b;b=a;a=y;if(q)o[i]+=y*l}}
let m=0,dc=0,e=0;for(const v of o)dc+=v/n;for(const v of o)e+=(v-dc)**2/n;e=Math.sqrt(e)*2.6;for(let i=0;i<n;i++)o[i]=Math.tanh((o[i]-dc)/e);dc=0;for(const v of o)dc+=v/n;for(let i=0;i<n;i++){o[i]-=dc;m=Math.max(m,Math.abs(o[i]))}for(let i=0;i<n;i++)o[i]*=.9/m;const B=ac.createBuffer(1,n,sr);B.copyToChannel(o,0);return B}
  function elec(){const sr=ac.sampleRate,n=sr,o=new Float32Array(n);for(let i=0;i<n;i++){const t=i/n*2*Math.PI;o[i]=.42*Math.sin(300*t)+.2*Math.sin(600*t+.6*Math.sin(4*t))+.16*Math.sin(1500*t+.5*Math.sin(7*t))+.09*Math.sin(2100*t)+.12*Math.sin(75*t)}const B=ac.createBuffer(1,n,sr);B.copyToChannel(o,0);return B}
  function init(c){if(ac===c)return;ac=c;voix.clear();buf=[];const k=ac.createDynamicsCompressor();k.threshold.value=-20;k.ratio.value=5;sortie=ac.createGain();sortie.gain.value=.8;const fin=ac.createGain();fin.gain.value=.5;sortie.connect(k).connect(fin).connect(ac.destination); // en retrait derrière la musique
    
    const n=ac.sampleRate*2,B=ac.createBuffer(1,n,ac.sampleRate),d=B.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(.7+.3*Math.sin(i/n*Math.PI*2*46));crisse=ac.createBufferSource();crisse.buffer=B;crisse.loop=true;const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=1150;f.Q.value=5;cg=ac.createGain();cg.gain.value=0;crisse.connect(f).connect(cg).connect(sortie);crisse.start()[0,1,2,3].forEach(i=>setTimeout(()=>{if(ac===c)tampon(i)},400+i*350))} // sons préparés d'avance : aucun à-coup au départ
  const tampon=m=>buf[m]||(buf[m]=D[m]?boucle(D[m]):elec());
  function creer(m){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=tampon(m);s.loop=true;f.type='lowpass';f.Q.value=.6;g.gain.value=0;s.connect(f).connect(g).connect(sortie);s.start(0,Math.random()*s.buffer.duration);return{s,f,g,m,r:0,p:0,t:0}}
  const oter=(k,v)=>{v.g.gain.setTargetAtTime(0,ac.currentTime,.05);v.s.stop(ac.currentTime+.35);voix.delete(k)};
  // turbo de la voiture de rallye : « pschitt » au lever de pied
  function pschitt(){const t=ac.currentTime,s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=crisse.buffer;f.type='bandpass';f.frequency.setValueAtTime(5200,t);f.frequency.exponentialRampToValueAtTime(1800,t+.22);f.Q.value=1.4;g.gain.setValueAtTime(.08,t);g.gain.exponentialRampToValueAtTime(.001,t+.26);s.connect(f).connect(g).connect(sortie);s.start(t,Math.random());s.stop(t+.3)}
  // boost : souffle qui monte d'un coup puis file, avec un sifflement de turbine
  function boost(){if(!ac||ac.state!=='running')return;const t=ac.currentTime,s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=crisse.buffer;s.loop=true;f.type='bandpass';f.Q.value=.9;f.frequency.setValueAtTime(350,t);f.frequency.exponentialRampToValueAtTime(5200,t+.38);f.frequency.exponentialRampToValueAtTime(900,t+2.3);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.95,t+.16);g.gain.exponentialRampToValueAtTime(.3,t+.9);g.gain.exponentialRampToValueAtTime(.001,t+2.4);s.connect(f).connect(g).connect(sortie);s.start(t,Math.random());s.stop(t+2.5);
    for(const [ty,a,b,v] of [['sawtooth',95,420,.2],['sine',520,2300,.16]]){const o=ac.createOscillator(),h=ac.createGain(),l=ac.createBiquadFilter();o.type=ty;l.type='lowpass';l.frequency.value=2600;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+.5);o.frequency.exponentialRampToValueAtTime(b*.7,t+2.1);h.gain.setValueAtTime(.001,t);h.gain.exponentialRampToValueAtTime(v,t+.1);h.gain.exponentialRampToValueAtTime(v*.35,t+.8);h.gain.exponentialRampToValueAtTime(.001,t+2.1);o.connect(l).connect(h).connect(sortie);o.start(t);o.stop(t+2.2)}}
  // L : [{k,m,v (0 à 1 de sa pointe),e (effort 0 à 1),g (glisse 0 à 1)}]
  function maj(L,actif){if(!ac||ac.state!=='running')return;const t=ac.currentTime,vus=new Set;let gl=0;if(!actif)L=[];const part=1/Math.sqrt(Math.max(1,L.length));
    for(const c of L){vus.add(c.k);let v=voix.get(c.k);if(v&&v.m!==c.m){oter(c.k,v);v=null}if(!v)voix.set(c.k,v=creer(c.m));gl=Math.max(gl,c.g);const d=D[c.m];
      if(d){while(v.r<4&&c.v>G[v.r][1]){v.r++;v.t=t+.11}while(v.r>0&&c.v<G[v.r][0]+.02)v.r--;const q=G[v.r],x=Math.max(0,Math.min(1,(c.v-q[0])/(q[1]-q[0]))),tr=d.lo*.55+(d.hi-d.lo*.55)*(v.r?.35+.65*x:x);v.s.playbackRate.setTargetAtTime(tr/d.tr,t,.045);const pas=t<v.t?.35:1;
        v.g.gain.setTargetAtTime(d.vol*part*pas*(.42+.58*c.e),t,.04);v.f.frequency.setTargetAtTime(d.f[0]+(d.f[1]-d.f[0])*(.25+.75*c.e)*(.4+.6*x),t,.06);if(c.m===1&&v.p>.75&&c.e<.55)pschitt();v.p=c.e}
      else{v.s.playbackRate.setTargetAtTime(.35+c.v*2.5,t,.05);v.g.gain.setTargetAtTime(part*(.05+.12*c.v+.17*c.e),t,.05);v.f.frequency.setTargetAtTime(900+1500*c.v,t,.08)}}
    for(const [k,v] of [...voix])if(!vus.has(k))oter(k,v);cg.gain.setTargetAtTime(gl*.09,t,.05)}
  return{init,maj,boost,rendre:(c,m)=>{ac=c;buf=[];return tampon(m)}}})();
