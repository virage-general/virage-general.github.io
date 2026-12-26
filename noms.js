'use strict';
/* Enseignes au néon : contour fixe et net (noms/c*.webp), et une petite scène qui bouge à l'intérieur des lettres (découpée par noms/m*.webp).
   Seules les enseignes réellement visibles sont animées. */
const ENSEIGNE=(()=>{
  const DIM=[[613,192],[927,270],[1127,290],[564,153],[685,206],[749,300],[593,156],[538,151],[759,180],[848,132],[714,258],[738,143]],V='?v=48',ECH=86/270,LM=Math.max(...DIM.map(d=>d[0])),T2=Math.PI*2,im={},scene=document.createElement('canvas'),sx=scene.getContext('2d'),vus=new Set;
  const img=(k,i)=>im[k+i]||(im[k+i]=new Promise(ok=>{const e=new Image;e.onload=()=>ok(e);e.onerror=()=>{delete im[k+i];ok(null)};e.src='noms/'+k+i+'.webp'+V}));
  const h=n=>{const v=Math.sin(n*127.1)*43758.5453;return v-Math.floor(v)},mod=(a,b)=>((a%b)+b)%b;
  const fond=(x,W,H,...c)=>{const g=x.createLinearGradient(0,H*.12,0,H*.92);c.forEach((k,i)=>g.addColorStop(i/(c.length-1),k));x.fillStyle=g;x.fillRect(0,0,W,H)};
  const rond=(x,X,Y,r)=>{x.beginPath();x.arc(X,Y,r,0,T2);x.fill()};
  const lueur=(x,X,Y,r,c)=>{const g=x.createRadialGradient(X,Y,0,X,Y,r);g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00');x.fillStyle=g;x.fillRect(X-r,Y-r,r*2,r*2)};
  const onde=(x,W,H,y,a,l,p,c)=>{x.fillStyle=c;x.beginPath();x.moveTo(0,H);for(let X=0;X<=W+12;X+=12)x.lineTo(X,y+Math.sin(X/l+p)*a+Math.sin(X/l*.47-p*.6)*a*.6);x.lineTo(W,H);x.fill()};
  const etoile=(x,X,Y,r)=>{x.beginPath();for(let k=0;k<8;k++){const a=k*Math.PI/4,d=k%2?r*.22:r;x.lineTo(X+Math.cos(a)*d,Y+Math.sin(a)*d)}x.fill()};
  const reflet=(x,W,H,t,v,l,c)=>{const X=mod(t*v,W+l*3)-l*1.5,g=x.createLinearGradient(X-l,0,X+l,H*.35);g.addColorStop(0,c+'00');g.addColorStop(.5,c);g.addColorStop(1,c+'00');x.fillStyle=g;x.fillRect(0,0,W,H)};
  let voie=null;
  const S=[
  (x,W,H,t)=>{ // Tokyo : le courant file dans les tubes, avec des éclairs
    fond(x,W,H,'#2a0a52','#3d0c5e');x.lineCap='round';
    for(let k=0;k<5;k++){const y=H*(.24+k*.135),d=k%2?-1:1;x.strokeStyle='#1d8fb8';x.lineWidth=5;x.beginPath();x.moveTo(0,y);x.lineTo(W,y);x.stroke();
      for(let q=0;q<3;q++){const X=mod(d*t*(260+k*37)+q*W/3+k*91,W+160)-80;for(let j=0;j<7;j++){x.globalAlpha=(1-j/7)*.95;x.strokeStyle=j<2?'#ffffff':'#4df0ff';x.lineWidth=8-j*.7;x.beginPath();x.moveTo(X-d*j*15,y);x.lineTo(X-d*(j+1)*15,y);x.stroke()}}x.globalAlpha=1}
    const n=Math.floor(t*11),X0=h(Math.floor(t*2.2))*W*.75;if(mod(t*2.2,1)<.55)for(const [c,l] of [['#4df0ff88',9],['#ffffff',3.4]]){x.strokeStyle=c;x.lineWidth=l;x.lineJoin='round';x.beginPath();for(let k=0;k<=9;k++)x.lineTo(X0+k*W*.034,H*.52+(h(n*13+k)-.5)*H*.42);x.stroke()}},
  (x,W,H,t)=>{ // forêt : feuilles qui tombent et lucioles
    fond(x,W,H,'#2f9e3f','#0e5a35');for(let k=0;k<Math.round(W/52);k++){const X=mod(h(k)*W+Math.sin(t*1.1+k*2)*20,W),Y=mod(h(k+50)*H+t*(20+h(k+9)*16),H+30)-15,a=t*1.3+k*2+Math.sin(t+k),l=17;x.save();x.translate(X,Y);x.rotate(a);x.fillStyle=k%3?'#a6f25c':'#ffe066';x.beginPath();x.moveTo(-l,0);x.quadraticCurveTo(0,-l*.75,l,0);x.quadraticCurveTo(0,l*.75,-l,0);x.fill();x.restore()}},
  (x,W,H,t,i)=>{ // gâteaux : chocolat, glaçage qui coule et vermicelles
    fond(x,W,H,'#c47a45','#9c5429');const C=['#ffe14a','#7deaff','#ffffff','#ff7cc0'];x.lineCap='round';x.lineWidth=6;for(let k=0;k<Math.round(W/34);k++){const X=h(k)*W,Y=mod(h(k+30)*H+t*17,H+20)-10,a=h(k+70)*6+t*.6*(k%2?1:-1);x.strokeStyle=C[k%4];x.beginPath();x.moveTo(X-Math.cos(a)*8,Y-Math.sin(a)*8);x.lineTo(X+Math.cos(a)*8,Y+Math.sin(a)*8);x.stroke()}
    for(const b of [0,.445]){x.fillStyle='#ff9ad3';x.beginPath();x.moveTo(0,H*b);for(let X=0;X<=W;X+=8)x.lineTo(X,H*(b+.2+.035*Math.sin(X/27+t*.9)+.045*Math.max(0,Math.sin(X/15.5))*(1+.5*Math.sin(t*1.2+X/60))));x.lineTo(W,H*b);x.fill()}},
  (x,W,H,t)=>{ // Dubaï : or liquide
    fond(x,W,H,'#ffdc6e','#f0a51e','#b8690a');onde(x,W,H,H*.62,9,60,t*1.4,'#d98a1270');onde(x,W,H,H*.76,8,46,-t*1.7,'#a65c0870');reflet(x,W,H,t,230,70,'#fffbe0');for(let k=0;k<9;k++){const p=mod(t*.7+h(k),1),n=Math.floor(t*.7+h(k));x.fillStyle='#ffffff';etoile(x,h(k*7+n)*W,H*(.22+h(k*3+n)*.6),13*Math.sin(p*Math.PI))}},
  (x,W,H,t)=>{ // Égypte : dunes qui avancent
    fond(x,W,H,'#ff9a3a','#ffc95e');lueur(x,W*.5+Math.sin(t*.3)*W*.3,H*.3,H*.4,'#fff3b0');onde(x,W,H,H*.5,13,74,t*.8,'#e08a2e');onde(x,W,H,H*.64,11,58,-t*1.05+2,'#c46d1e');onde(x,W,H,H*.79,9,66,t*1.3+4,'#9a4f14')},
  (x,W,H,t)=>{ // récif : vagues et bulles
    fond(x,W,H,'#5fe6ff','#1597dc','#0a5fb0');for(const [b,p] of [[.2,0],[.62,2]]){onde(x,W,H,H*(b+.06),7,34,t*2+p,'#1fb4ee');onde(x,W,H,H*(b+.19),7,42,-t*1.6+p,'#0f7fca')}for(let k=0;k<Math.round(W/38);k++){const r=4+h(k)*8,Y=H+20-mod(h(k+20)*H+t*(34+h(k+4)*30),H+40),X=h(k+60)*W+Math.sin(t*2+k)*7;x.strokeStyle='#eaffff';x.lineWidth=2.6;x.beginPath();x.arc(X,Y,r,0,T2);x.stroke()}},
  (x,W,H,t)=>{ // Pérou : bandes tissées qui défilent
    fond(x,W,H,'#c8264a','#a01840');const C=['#ffcf3a','#22cdb0','#ff8a2a'];x.lineJoin='miter';x.lineWidth=13;for(let k=0;k<3;k++){const d=k%2?-1:1,y=H*(.3+k*.235),q=26,o=mod(t*38*d,q*2);x.strokeStyle=C[k];x.beginPath();for(let n=-2;n<W/q+3;n++)x.lineTo(n*q+o,y+(mod(n,2)?q*.42:-q*.42));x.stroke()}},
  (x,W,H,t)=>{ // Paris : la tour qui scintille, et son faisceau
    fond(x,W,H,'#2b3f9a','#1a2362');x.globalAlpha=.45;reflet(x,W,H,t,170,85,'#ffd98a');x.globalAlpha=1;for(let k=0;k<Math.round(W/11);k++){const v=t*(1.1+h(k)*.9)+h(k+5),n=Math.floor(v),p=v-n;x.fillStyle=k%3?'#ffe9a8':'#ffffff';etoile(x,h(k*3.1+n*7)*W,H*(.14+h(k*5.7+n*3)*.72),12*Math.sin(p*Math.PI))}},
  (x,W,H,t)=>{ // Norvège : la neige tombe
    fond(x,W,H,'#1f7fd0','#0f4f98');x.fillStyle='#ffffff';for(let k=0;k<Math.round(W/15);k++){const r=2.6+h(k)*4;rond(x,mod(h(k+3)*W+Math.sin(t*1.2+k)*14,W),mod(h(k+40)*H+t*(22+r*8),H+16)-8,r)}},
  (x,W,H,t)=>{ // Santorin : murs blancs au-dessus de la mer
    fond(x,W,H,'#ffffff','#e6f0ff');onde(x,W,H,H*.5,8,48,t*1.5,'#6db8ff');onde(x,W,H,H*.6,8,40,-t*1.8+1,'#2f7fee');onde(x,W,H,H*.74,7,52,t*2.1+3,'#1557c4')},
  (x,W,H,t)=>{ // lune : le sol défile lentement
    fond(x,W,H,'#c3cae0','#8f98b6');const L=W+90;for(let k=0;k<Math.round(W/34);k++){const r=9+h(k)*h(k+1)*24,X=mod(h(k+8)*L+k*31-t*24,L)-45,Y=H*(.12+h(k+77)*.78);x.fillStyle='#6f7896';rond(x,X,Y,r);x.fillStyle='#a5aec9';rond(x,X+r*.2,Y+r*.24,r*.74)}},
  (x,W,H,t)=>{ // galaxie : la Voie lactée glisse, les étoiles filent
    fond(x,W,H,'#2c0f78','#4a1690');if(!voie){voie=document.createElement('canvas');voie.width=700;voie.height=190;const c=voie.getContext('2d');for(let k=0;k<46;k++){const X=h(k)*700,Y=95+Math.sin(X/700*T2)*34+(h(k+9)-.5)*46,r=36+h(k+3)*44,q=['#ff5fd0','#8f7bff','#6fd8ff','#ffb0f0'][k%4]+'70';for(const o of [-700,0,700])lueur(c,X+o,Y,r,q)}}
    const o=mod(t*46,700);for(let X=-o;X<W;X+=700)x.drawImage(voie,X,0,700,H);x.fillStyle='#ffffff';for(let k=0;k<Math.round(W/9);k++){const v=14+h(k)*70,r=1+h(k+2)*2.2,X=W-mod(h(k+5)*W+t*v,W+10),Y=h(k+31)*H;if(k%9)rond(x,X,Y,r);else etoile(x,X,Y,8+4*Math.sin(t*3+k))}}];
  function dessine(cv,t){const [c,m]=cv.C||[];if(!c||!m)return;const i=cv.i,[W,H]=DIM[i];scene.width=W;scene.height=H;sx.save();S[i](sx,W,H,t,i);sx.restore();sx.globalAlpha=1;sx.globalCompositeOperation='destination-in';sx.drawImage(m,0,0,W,H);sx.globalCompositeOperation='source-over';const x=cv.getContext('2d');x.clearRect(0,0,W,H);x.drawImage(scene,0,0);x.drawImage(c,0,0,W,H)}
  let raf=0,der=0;const fixe=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const tour=n=>{if(!vus.size){raf=0;return}raf=requestAnimationFrame(tour);if(n-der<30)return;der=n;for(const c of vus)if(c.isConnected)dessine(c,n/1000);else{vus.delete(c);io.unobserve(c)}};
  const io=new IntersectionObserver(L=>{for(const e of L){if(e.isIntersecting)vus.add(e.target);else vus.delete(e.target)}if(vus.size&&!raf&&!fixe)raf=requestAnimationFrame(tour)});
  return{pose(el,i){let c=el.firstElementChild;if(!c){c=document.createElement('canvas');c.setAttribute('role','img');el.replaceChildren(c);io.observe(c)}c.i=i;c.C=null;[c.width,c.height]=DIM[i];el.style.setProperty('--w',(DIM[i][0]*ECH).toFixed(1));el.style.setProperty('--p',(DIM[i][0]/LM*100).toFixed(2));c.setAttribute('aria-label',TR[i].n);Promise.all([img('c',i),img('m',i)]).then(C=>{if(c.i===i){c.C=C;dessine(c,performance.now()/1000)}})},S,dessine}
})();
