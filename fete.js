'use strict';
/* Fête d'arrivée : deux drapeaux à damier qui flottent et des confettis, dessinés sur un calque léger au-dessus de la piste. */
window.FETE=(()=>{
  const COUL=['#ff5a4e','#35a7ff','#ffe14a','#52d273','#ff9c3a','#c58bff','#ff8fc7','#ffffff'],R=Math.random;
  let cv,x,W=0,H=0,L=[],t=0,dur=0,der=0,raf=0,tir=0,ht=.95;
  const un=(X,Y,vx,vy)=>{if(L.length<260)L.push({x:X,y:Y,vx,vy,w:H*(.012+R()*.012),h:H*(.018+R()*.016),a:R()*6.3,r:(R()-.5)*9,p:R()*6.3,q:5+R()*7,c:COUL[R()*COUL.length|0]})};
  // canon : gerbe tirée d'un coin du bas vers le milieu
  const canon=s=>{for(let i=0;i<48;i++){const v=H*(.9+R()*.95),a=1.0+R()*.42;un(s<0?W*.03:W*.97,H*1.02,-s*Math.cos(a)*v*(W/H)*.75,-Math.sin(a)*v)}};
  // drapeau : la toile est une grille déformée par une onde qui part de la hampe
  function drapeau(s,m){const C=8,N=5,K=5,w=Math.min(W*.27,H*.5),h=w*.64,bx=s<0?W*.045:W*.955,by=H*1.05,lon=H*ht,inc=.07*Math.sin(t*1.7+s)+.05,dy=(1-m)*H*1.15;
    x.save();x.translate(bx,by+dy);x.scale(-s,1);x.rotate(inc-.06);
    x.lineCap='round';x.strokeStyle='#1d1a2b';x.lineWidth=H*.024;x.beginPath();x.moveTo(0,0);x.lineTo(0,-lon);x.stroke();x.strokeStyle='#e9dcc0';x.lineWidth=H*.012;x.stroke();
    x.fillStyle='#ffc93a';x.beginPath();x.arc(0,-lon-H*.008,H*.017,0,7);x.fill();x.lineWidth=H*.005;x.strokeStyle='#1d1a2b';x.stroke();
    const f=t*7+s,P=(u,v)=>{const o=Math.sin(u*7.5-f);return[u*w*.96+Math.cos(u*7.5-f)*w*.018*u,-lon+h*.04+v*h+o*h*.13*Math.min(1,u*1.6)+u*h*.07]},n=C*K;
    const tour=()=>{x.beginPath();for(let i=0;i<=n;i++)x.lineTo(...P(i/n,0));for(let i=n;i>=0;i--)x.lineTo(...P(i/n,1));x.closePath()};
    tour();x.fillStyle='#fff';x.fill();x.fillStyle='#17151f';x.beginPath();
    for(let c=0;c<C;c++)for(let r=0;r<N;r++)if((c+r)%2===0){for(let k=0;k<=K;k++){const q=P((c+k/K)/C,r/N);k?x.lineTo(...q):x.moveTo(...q)}for(let k=K;k>=0;k--)x.lineTo(...P((c+k/K)/C,(r+1)/N));x.closePath()}
    x.fill();
    // creux dans l'ombre, bosses dans la lumière
    for(let i=0;i<n;i++){const l=Math.cos((i+.5)/n*7.5-f),a=P(i/n,0),b=P((i+1)/n,0),c=P((i+1)/n,1),d=P(i/n,1);x.fillStyle=l>0?`rgba(20,16,50,${(l*.34).toFixed(3)})`:`rgba(255,255,255,${(-l*.2).toFixed(3)})`;x.beginPath();x.moveTo(...a);x.lineTo(...b);x.lineTo(...c);x.lineTo(...d);x.fill()}
    tour();x.lineJoin='round';x.lineWidth=H*.006;x.strokeStyle='#1d1a2b';x.stroke();x.restore()}
  function pas(n){raf=requestAnimationFrame(pas);const e0=Math.max(0,(n-der)/1000),dt=Math.min(.05,e0);der=n;t+=Math.min(.3,e0);
    const r=cv.getBoundingClientRect(),k=Math.min(1,1280/(r.width||1)),nw=Math.round(r.width*k),nh=Math.round(r.height*k);if(nw!==W||nh!==H){W=cv.width=nw;H=cv.height=nh}if(!W||!H)return;
    if(tir<3&&t>[.1,.8,1.6][tir]){tir++;canon(-1);canon(1)}
    if(t<dur-1.4&&R()<dt*26)un(R()*W,-H*.04,(R()-.5)*H*.2,H*.1);
    x.clearRect(0,0,W,H);
    const e=Math.min(1,t/.55),s=Math.max(0,Math.min(1,(t-dur+.5)/.5)),m=(1-(1-e)**3)*(1-s*s);if(m>.001){drapeau(-1,m);drapeau(1,m)}
    const fr=Math.exp(-dt*1.5);L=L.filter(p=>p.y<H*1.1);
    for(const p of L){p.vx*=fr;p.vy=p.vy*fr+H*.62*dt;p.x+=(p.vx+Math.sin(t*3+p.p)*H*.05)*dt;p.y+=p.vy*dt;p.a+=p.r*dt;x.save();x.translate(p.x,p.y);x.rotate(p.a);x.scale(1,Math.cos(t*p.q+p.p));x.fillStyle=p.c;x.fillRect(-p.w/2,-p.h/2,p.w,p.h);x.restore()}
    if(t>dur&&!L.length)stop()}
  function stop(){cancelAnimationFrame(raf);raf=0;L=[];if(cv){cv.hidden=true;x.clearRect(0,0,W,H)}}
  function go(d,h=.95){stop();ht=h;cv=document.getElementById('fete');x=cv.getContext('2d');cv.hidden=false;t=0;tir=0;dur=d;der=performance.now();raf=requestAnimationFrame(pas)}
  return{go,stop}})();
