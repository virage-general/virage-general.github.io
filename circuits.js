'use strict';
/* Circuits du monde. Chaque tracé est une boucle de cases (colonne, ligne) de CASE unités. */
const CASE=58,DS=3,HW=10,LIM=HW+1.5,EL=HW-8; // demi-largeur de route, position des barrières
const clamp=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const noise=(x,z)=>(Math.sin(x*.021+z*.013)+Math.sin(z*.027-x*.011+1.7)+Math.sin((x+z)*.043+.6)*.5)/2.5;
const seine=x=>20+50*Math.sin(x*.011+5.5)-.35*x,seineD=(x,z)=>(z-seine(x))/Math.hypot(1,.55*Math.cos(x*.011+5.5)-.35); // cours de la Seine, et distance à son milieu
const TR=[
{n:'Tokyo',s:'Néons, cerisiers et rues en épingle',b:'tokyo',grip:1,r:0,g:'22 32 42 52 51 50 40 41 51 61 60 70 71 72 62 63 64 74 73 63 53 54 44 43 33 34 24 23 13 14 04 03 02 12 11 01 00 10 20 21'},
{n:'Forêt enchantée',s:'Des lacets entre les champignons géants',b:'foret',grip:1,r:1,g:'25 35 45 55 54 44 34 33 43 53 52 42 32 31 30 40 41 31 21 20 10 11 01 02 12 22 23 13 03 04 05 15 14 24'},
{n:'Royaume des gâteaux',s:'Ça tourne comme une cuillère dans la pâte',b:'bonbon',grip:1,r:2,g:'34 44 54 64 63 53 43 42 52 62 61 60 50 51 41 40 30 20 21 22 32 31 21 11 10 00 01 02 12 13 03 04 14 24 23 33'},
{n:'Dubaï',s:'Autour des tours de verre et du lagon',b:'dubai',grip:1,r:3,g:'33 43 53 63 62 52 53 54 64 65 55 45 44 34 35 25 24 23 13 14 04 03 02 12 22 21 11 10 20 30 31 41 51 50 40 41 42 32'},
{n:'Égypte',s:'Le labyrinthe des pyramides et du sphinx',b:'egypte',grip:0.95,r:0,g:'41 51 61 71 70 60 61 62 72 73 63 64 74 75 65 55 54 53 43 44 45 35 34 33 23 24 25 15 05 04 14 13 03 02 01 11 12 22 32 31 30 40'},
{n:'Récif englouti',s:'Trois ponts au fond de la mer',b:'recif',grip:0.9,r:1,g:'13 23 33 43 42 32 33 34 24 25 35 45 44 54 64 65 55 54 53 63 73 72 62 61 60 70 71 61 51 50 40 41 31 30 20 21 11 10 00 01 02 12'},
{n:'Pérou',s:'Des lacets à flanc de montagne',b:'perou',grip:0.95,pente:-.07,r:2,g:'40 50 60 70 71 61 51 52 62 72 73 74 64 63 53 54 44 34 33 43 42 32 22 23 24 14 13 12 02 01 00 10 11 21 20 30 31 41'},
{n:'Paris',s:'La nuit, entre la tour Eiffel et la Seine',b:'paris',grip:1,nv:0,r:0,g:'30 40 50 60 61 62 52 42 43 44 54 64 63 53 43 33 32 31 21 22 23 24 34 35 25 15 05 04 14 13 03 02 12 11 01 00 10 20'},
{n:'Norvège',s:'Le village de Noël, et ça glisse',b:'norvege',grip:0.62,r:0,g:'41 51 61 71 70 60 61 62 72 73 63 64 54 53 52 42 43 44 34 33 32 22 23 24 14 04 03 13 12 11 01 00 10 20 21 31 30 40'},
{n:'Santorin',s:'Ruelles blanches au-dessus de la mer',b:'santorin',grip:1,pente:-.03,y0:11,r:1,g:'23 33 43 53 52 51 41 42 52 62 61 71 72 73 63 64 74 75 65 55 54 44 45 35 34 24 14 15 05 04 03 13 12 02 01 00 10 20 21 31 32 22'},
{n:'Station lunaire',s:'Entre cratères, dômes et fusées',b:'lune',grip:0.9,r:2,g:'30 40 50 60 61 51 41 42 52 62 63 53 54 55 65 64 54 44 43 33 23 24 25 35 34 24 14 15 05 04 03 13 12 02 01 11 21 22 32 31'},
{n:'Galaxie',s:'Une piste suspendue sous les étoiles filantes',b:'galaxie',grip:0.9,r:3,g:'31 41 51 61 60 50 51 52 62 63 64 54 53 43 44 34 24 23 22 32 33 23 13 14 04 03 02 12 11 10 00 01 11 21 20 30'}
];
const BOSSES={foret:2,bonbon:3,egypte:3,perou:2,paris:2,norvege:2,lune:3,galaxie:2},MONT=7,DESC=12,RL=20,BH=5.4; // circuits à tremplins ; place avant et après (en pas de 3 m), longueur et hauteur de la rampe
function build(t){
  if(t.pts)return t;
  /* tracé : une boucle dessinée case par case ; chaque changement de direction est un arc de cercle, deux d'affilée font un demi-tour,
     trois un tour complet. Le tout est ensuite légèrement déformé pour ne pas sentir la grille. r : retournement du plan. */
  const P=t.g.split(' ').map(q=>[+q[0]*(t.r&1?-1:1),+q[1]*(t.r&2?-1:1)]),n=P.length,raw=[],C=CASE;
  {const mx=(Math.min(...P.map(q=>q[0]))+Math.max(...P.map(q=>q[0])))/2,mz=(Math.min(...P.map(q=>q[1]))+Math.max(...P.map(q=>q[1])))/2,ph=t.b.charCodeAt(1)+t.b.length;
    for(let i=0;i<n;i++){const a=P[(i+n-1)%n],b=P[i],c=P[(i+1)%n],d0=[b[0]-a[0],b[1]-a[1]],d1=[c[0]-b[0],c[1]-b[1]],turn=d0[0]!==d1[0]||d0[1]!==d1[1];
      for(let j=0;j<16;j++){const u=j/16,q=u*Math.PI/2;let x=b[0],z=b[1];if(turn){x+=-d0[0]/2+d0[0]/2*Math.sin(q)+d1[0]/2*(1-Math.cos(q));z+=-d0[1]/2+d0[1]/2*Math.sin(q)+d1[1]/2*(1-Math.cos(q))}else{x+=d0[0]*(u-.5);z+=d0[1]*(u-.5)}
        x=(x-mx)*C;z=(z-mz)*C;const X=x+7*Math.sin(z*.021+ph)+4*Math.sin(x*.03+ph*2),Z=z+7*Math.sin(x*.019+ph*1.7)+4*Math.sin(z*.033+ph);
        raw.push([X,Z,(t.y0||(t.pente?12:0))+(t.pente||0)*Z,0])}}}
  const acc=[0];for(let i=0;i<raw.length;i++){const q=raw[(i+1)%raw.length];acc.push(acc[i]+Math.hypot(q[0]-raw[i][0],q[1]-raw[i][1]))}
  const L=acc[raw.length];let N=Math.round(L/DS),pts=[];let j=0;
  for(let i=0;i<N;i++){const s=L*i/N;while(acc[j+1]<s)j++;const u=(s-acc[j])/(acc[j+1]-acc[j]),r=raw[j],q=raw[(j+1)%raw.length];pts.push({x:lerp(r[0],q[0],u),z:lerp(r[1],q[1],u),y:lerp(r[2],q[2],u),b:lerp(r[3],q[3],u)})}
  for(let k=0;k<5;k++){const o=pts.map(p=>[p.x,p.z,p.y]);for(let i=0;i<N;i++){const a=o[(i+N-1)%N],b=o[(i+1)%N],p=pts[i];p.x=(a[0]+2*o[i][0]+b[0])/4;p.z=(a[1]+2*o[i][1]+b[1])/4;p.y=(a[2]+2*o[i][2]+b[2])/4}}
  const angles=q=>{const n=q.length;for(let i=0;i<n;i++){const a=q[(i+n-1)%n],b=q[(i+1)%n],p=q[i];p.a=Math.atan2(b.z-a.z,b.x-a.x);p.br=p.b>.3;p.sl=(b.y-a.y)/(2*DS)}for(let i=0;i<n;i++)q[i].cs=wrap(q[(i+3)%n].a-q[(i+n-3)%n].a)/(6*DS),q[i].c=Math.abs(q[i].cs)};
  angles(pts);
  // départ : la portion la plus droite, vue de côté à l'écran pour qu'on sache tout de suite dans quel sens on part
  let best=1e9,bi=0;const seul=pts.map((p,i)=>!pts.some((q,j)=>{const g=Math.abs(i-j);return Math.min(g,N-g)>24&&(q.x-p.x)**2+(q.z-p.z)**2<900}));
  for(let i=0;i<N;i++){let s=0;for(let k=-34;k<26;k++)if(!seul[(i+k+N)%N])s+=2;for(let k=-24;k<10;k++){const q=pts[(i+k+N)%N];s+=q.c+(q.br?1:0)+Math.abs(q.sl)*.05}s+=1.6*smooth(.45,.8,Math.abs(Math.sin(pts[i].a)))+1.6*smooth(.45,.8,Math.abs(Math.sin(pts[(i+N-14)%N].a)));if(s<best){best=s;bi=i}}
  pts=pts.slice(bi).concat(pts.slice(0,bi));
  if(t.es){const [A,lam]=t.es,R=rng(t.b.length*131+t.b.charCodeAt(0)),o=new Float32Array(N);
    // place libre de chaque côté : jamais plus près que 44 d'un autre morceau de piste
    const room=pts.map((p,i)=>{let m=1e9;for(let j=0;j<N;j+=2){const g=Math.min(Math.abs(j-i),N-Math.abs(j-i))*DS;if(g<70)continue;const q=pts[j];if(Math.abs(q.y-p.y)>6&&(p.br||q.br))continue;const d=Math.hypot(q.x-p.x,q.z-p.z);if(d<m)m=d}return Math.max(0,(m-46)/2)});
    let ph=0,amp=1,L2=lam;for(let i=0;i<N;i++){let c=0;for(let k=-7;k<8;k++)c+=pts[(i+k+N)%N].c/15;const env=smooth(9,24,i)*smooth(30,44,N-i)*(1-smooth(.011,.026,c))*(pts[i].br?.35:1);const was=Math.sin(ph);ph+=2*Math.PI*DS/L2;if(was*Math.sin(ph)<0){amp=.7+R()*.5;L2=lam*(.82+R()*.42)}o[i]=Math.sin(ph)*amp*env}
    const sm=a=>a.map((v,i)=>{let s=0;for(let k=-3;k<4;k++)s+=a[(i+k+N)%N];return s/7});const rm=sm(sm(room.map((v,i)=>{let m=v;for(let k=-8;k<9;k++)m=Math.min(m,room[(i+k+N)%N]);return m})));let of=sm(sm([...o].map((v,i)=>v*Math.min(A,rm[i]))));
    const q=pts.map((p,i)=>({x:p.x-Math.sin(p.a)*of[i],z:p.z+Math.cos(p.a)*of[i],y:p.y,b:p.b}));
    const ac=[0];for(let i=0;i<N;i++){const b=q[(i+1)%N];ac.push(ac[i]+Math.hypot(b.x-q[i].x,b.z-q[i].z))}const L3=ac[N],N3=Math.round(L3/DS),out=[];let j=0;for(let i=0;i<N3;i++){const s=L3*i/N3;while(ac[j+1]<s)j++;const u=(s-ac[j])/(ac[j+1]-ac[j]),e=q[j],f=q[(j+1)%N];out.push({x:lerp(e.x,f.x,u),z:lerp(e.z,f.z,u),y:lerp(e.y,f.y,u),b:lerp(e.b,f.b,u)})}
    pts=out;N=N3;for(let k=0;k<5;k++){const o=pts.map(p=>[p.x,p.z]);for(let i=0;i<N;i++){const a=o[(i+N-1)%N],b=o[(i+1)%N];pts[i].x=(a[0]+2*o[i][0]+b[0])/4;pts[i].z=(a[1]+2*o[i][1]+b[1])/4}}angles(pts)}
  for(let k=0;k<260&&Math.max(...pts.map(p=>p.c))>1/21;k++){const o=pts.map(p=>[p.x,p.z,p.c]);for(let i=0;i<N;i++){let w=0;for(let q=-5;q<6;q++)w=Math.max(w,o[(i+q+N)%N][2]);if(w<1/23)continue;const a=o[(i+N-1)%N],b=o[(i+1)%N];pts[i].x=(a[0]+2*o[i][0]+b[0])/4;pts[i].z=(a[1]+2*o[i][1]+b[1])/4}angles(pts)}
  /* ponts : hauteurs calculées toutes seules */
  const gap=(i,j)=>{const d=Math.abs(i-j)%N;return Math.min(d,N-d)},M=i=>((i%N)+N)%N;t.croix=[];t.viad=[];t.pass=[];
  const lift=(c,h,flat,ramp)=>{for(let k=-flat-ramp;k<=flat+ramp;k++){const p=pts[M(c+k)],f=1-smooth(flat,flat+ramp,Math.abs(k));p.y+=h*f;if(Math.abs(k)<=flat+2){p.b=1;p.br=true}}};
  // 1. la piste se croise elle-même : une des deux branches passe au-dessus
  for(let i=0;i<N;i++)for(let j=i+20;j<N;j++){if(gap(i,j)<20)continue;const a=pts[i],b=pts[M(i+1)],c=pts[j],d=pts[M(j+1)];if(Math.abs(a.x-c.x)>7||Math.abs(a.z-c.z)>7)continue;const o=(p,q,r)=>(q.x-p.x)*(r.z-p.z)-(q.z-p.z)*(r.x-p.x);if(o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0)t.croix.push([i,j,Math.abs(a.y-c.y)>6])}
  /* étages : une longue portion au 2e niveau, si possible par-dessus le croisement, avec un 3e niveau quand il y a la place */
  t.et=[];{const ramp=26,far=pts.map((p,i)=>{let m=1e9;for(let j=0;j<N;j+=2)if(gap(i,j)>30){const q=pts[j],d=Math.hypot(q.x-p.x,q.z-p.z);if(d<m)m=d}return m});let best=null,bs=-1e9;
    for(const half of [70,58,46,36])for(let c=half+ramp+30;c<N-half-ramp-34;c+=3){const inn=i=>Math.abs(i-c)<=half-11,out=i=>Math.abs(i-c)>half+ramp+12;let ok=1,cr=0;for(const [a,b] of t.croix){if(inn(a)&&out(b)||inn(b)&&out(a))cr=1;else if(!(out(a)&&out(b)))ok=0}
        if(!ok)continue;let room=0;for(let i=c-half;i<=c+half;i+=4)room+=Math.min(90,far[M(i)]);const sc=cr*90+half*.9+room/(half/2+1)*.5;if(sc>bs){bs=sc;best=[c,half]}}
    if(best){const [c,half]=best,H=12;for(let k=-half-ramp;k<=half+ramp;k++){const p=pts[M(c+k)],f=1-smooth(half,half+ramp,Math.abs(k)),y=t.croix.length?Math.max(p.y,H):p.y+H;p.y=lerp(p.y,y,f);if(f>.45){p.b=1;p.br=true;p.et=1}}
      t.et.push([c,half,ramp]);
      // 3e niveau, loin des autres morceaux de piste pour ne rien cacher
      let b3=-1,s3=0;for(let q=c-half+26;q<=c+half-26;q+=2){let m=1e9;for(let k=-26;k<=26;k+=2)m=Math.min(m,far[M(q+k)]);if(t.croix.some(([a,b])=>Math.abs(q-a)<20||Math.abs(q-b)<20))continue;if(m>52&&m>s3){s3=m;b3=q}}
      if(b3>=0){for(let k=-26;k<=26;k++){const p=pts[M(b3+k)];p.y+=8.5*(1-smooth(9,26,Math.abs(k)));if(Math.abs(k)<16)p.et=2}t.et3=b3}}}
  for(const q of t.croix)q[2]=Math.abs(pts[q[0]].y-pts[q[1]].y)>8;
  for(const q of t.croix)if(!q[2]){const up=gap(q[0],0)>gap(q[1],0)?q[0]:q[1],lo=up===q[0]?q[1]:q[0];lift(up,Math.max(0,pts[lo].y-pts[up].y)+10.5,8,20)}
  const busy=t.croix.flatMap(q=>[q[0],q[1]]);for(const [c,h,q] of t.et)for(let k=-h-q;k<=h+q;k+=8)busy.push(M(c+k));pts.forEach((p,i)=>{if(p.br&&!busy.some(b=>gap(b,i)<14))busy.push(i)});
  const spot=(m,len,start)=>{let b=-1,bs=1e9;for(let i=start;i<N-start;i+=2){if(busy.some(q=>gap(q,i)<m))continue;let s=0;for(let k=-len;k<=len;k++)s+=pts[M(i+k)].c;const near=pts.some((p,j)=>gap(i,j)>len+18&&(p.x-pts[i].x)**2+(p.z-pts[i].z)**2<1500);if(near)continue;s+=Math.sin(i*2.7+N)*.08;if(s<bs){bs=s;b=i}}if(b>=0)busy.push(b);return b};
  // la Seine : un pont en dos d'âne à chaque passage
  if(t.b==='paris'){t.quai=[];for(let i=0;i<N;i++){const a=pts[i],b=pts[M(i+1)];if((a.z-seine(a.x))*(b.z-seine(b.x))<0){if(!pts[i].br)lift(i,4.4,7,15);t.quai.push(i);for(let k=-15;k<=15;k+=5)busy.push(M(i+k))}}}
  // 2. viaducs au-dessus d'un ravin ; 3. passerelles qui enjambent la piste
  for(let k=0;k<(t.nv??2);k++){const i=spot(38,14,52);if(i>=0){t.viad.push(i);lift(i,7.5,7,17)}}
  for(let k=0;k<4;k++){const i=spot(25,4,36);if(i>=0)t.pass.push(i)}
  for(let k=0;k<44;k++){const o=pts.map(p=>p.y);for(let i=0;i<N;i++)pts[i].y=(o[M(i-1)]+2*o[i]+o[M(i+1)])/4}
  /* tremplins : une rampe posée sur la route, vide derrière, sur les portions les plus droites et jamais sous un pont */
  t.bos=[];if(BOSSES[t.b]){const dessous=[...t.croix.map(([a,b])=>pts[a].y<pts[b].y?a:b),...t.pass],libre=i=>{for(const q of dessous)for(let k=-MONT-2;k<=DESC+5;k++)if(gap(q,i+k)<6)return false;return true};
    for(let n=0;n<BOSSES[t.b];n++){let b=-1,bs=.024;for(let i=30;i<N-34;i++){if(!libre(i)||t.bos.some(q=>gap(q,i)<54))continue;let s=0,mx=0;for(let k=-8;k<=15;k++){const c=pts[M(i+k)].c;s+=c/24*(k<-3?.5:1);if(k>-4)mx=Math.max(mx,c)}for(let k=-MONT;k<=DESC;k++)s+=Math.abs(pts[M(i+k)].y-pts[M(i+k-1)].y)*.004;if(mx>.044)continue;if(s<bs){bs=s;b=i}}if(b<0)break;t.bos.push(b)}t.bos.sort((a,b)=>a-b);
    }
  for(let i=0;i<N;i++)pts[i].sl=(pts[M(i+1)].y-pts[M(i-1)].y)/(2*DS);
  // aucun virage plus serré que ce que la voiture sait prendre à pleine vitesse
  t.pts=pts;t.N=N;t.L=N*DS;
  t.at=i=>t.pts[((i%N)+N)%N];
  // repère local de la piste : position, avant (t), haut (n), droite (s), largeur (w)
  t.pose=i=>{
    const k=Math.floor(i),r=i-k,p=t.at(k),q=t.at(k+1),a=p.a+wrap(q.a-p.a)*r,sl=lerp(p.sl,q.sl,r),m=Math.hypot(1,sl),c=Math.cos(a),s=Math.sin(a);
    return{x:lerp(p.x,q.x,r),y:lerp(p.y,q.y,r),z:lerp(p.z,q.z,r),tx:c/m,ty:sl/m,tz:s/m,nx:-c*sl/m,ny:1/m,nz:-s*sl/m,sx:-s,sz:c,w:1}};
  t.g0=t.b==='lune'||t.b==='galaxie'?31:35; // on vole un peu plus longtemps dans l'espace
  // rampe sous la voiture, à s mètres du bord : [hauteur, pente], ou rien
  t.rampe=(k,al)=>{for(const b of t.bos){let d=k-b;if(d>N/2)d-=N;else if(d<-N/2)d+=N;if(d>1||d<-8)continue;const s=d*DS+al;if(s>-RL&&s<=0){const x=1+s/RL;return[BH*Math.pow(x,1.3),BH*1.3*Math.pow(x,.3)/RL]}}return null};
  /* flaques : 4 par circuit, à gauche ou à droite, jamais sur une bosse, au départ ou dans un virage serré ; il reste toujours la place de les éviter */
  t.fl=[];{const R=rng(t.b.length*313+N);for(let e=0;e<900&&t.fl.length<4;e++){const k=24+Math.floor(R()*(N-44)),c=pts[k].c;if(t.fl.some(q=>gap(q.k,k)<86)||t.bos.some(b=>{const d=((k-b+N+N/2)%N)-N/2;return d>-15&&d<26}))continue;let mx=0;for(let j=-2;j<=9;j++)mx=Math.max(mx,pts[M(k+j)].c);if(mx>.036||[...t.pass,...t.croix.flatMap(q=>[q[0],q[1]])].some(q=>gap(q,k)<8))continue;const g=(t.fl.length%2?1:-1)*(R()<.8?1:-1);t.fl.push({k,o:g*(3.1+R()*2.6),L:4.1+R()*1.1,l:2.7+R()*.5,g:R()*6})}}
  /* boosts : 2 par circuit, à la sortie d'un virage, juste avant une portion rapide (de préférence sur la montée d'un étage). Un peu décalés du milieu : il faut les viser */
  t.bo=[];{const avant=(a,b)=>((a-b)%N+N)%N,cache=[...t.pass,...t.croix.map(([a,b])=>pts[a].y<pts[b].y?a:b)];for(let e=0;e<2;e++){let b=-1,bs=1e9;for(let i=22;i<N-38;i++){
      if(t.bo.some(q=>gap(q.k,i)<N*.27)||cache.some(q=>gap(q,i)<8)||t.fl.some(q=>gap(q.k,i)<8)||t.bos.some(q=>avant(q,i)<14||avant(i,q)<12))continue;let mx=0,s=0;for(let k=-2;k<=3;k++)mx=Math.max(mx,pts[M(i+k)].c);if(mx>.022)continue;
      for(let k=0;k<26;k++)s+=pts[M(i+k)].c/26*(k<14?1.4:.6);let v=0;for(let k=4;k<14;k++)v=Math.max(v,pts[M(i-k)].c);s-=Math.min(.03,v)*.25;if(pts[i].sl>.05)s-=.005;if(t.bos.some(q=>avant(q,i)<44))s+=.006;if(t.fl.some(q=>avant(q.k,i)<16))s+=.004;if(s<bs){bs=s;b=i}}
    if(b<0)break;let c=0;for(let k=6;k<60&&!c;k++){const p=pts[M(b+k)];if(p.c>.016)c=Math.sign(p.cs)}t.bo.push({k:b,o:(c||1)*3.8})}}
  t.dist=(x,z)=>{let m=1e9;for(const p of t.pts){const d=(p.x-x)**2+(p.z-z)**2;if(d<m)m=d}return Math.sqrt(m)};
  return t;
}

/* ---------- Voitures : quatre caractères ----------
   vmax : pointe en ligne droite ; vir : allure en virage ; acc : reprise ; tour : vivacité de la direction ; grip : accroche (bas = glisse) ; rep : relance après un choc ; perte : élan perdu dans un mur ; aide : la voiture se redresse seule. bar : barres affichées. */
const VEH=[
{n:'Furia',t:'Supercar',s:'Très rapide en ligne droite',vmax:60,vir:43,acc:1.6,rep:4,perte:.25,aide:1.2,tour:3.85,grip:1.05,bar:[4,2,2,2]},
{n:'Dérive',t:'Rallye',s:'Reine des virages',vmax:49.2,vir:48.4,acc:2.2,rep:3.2,perte:.8,aide:1,tour:4.5,grip:.52,bar:[1,2,4,3]},
{n:'Mirabelle',t:'Citadine',s:'La plus facile',vmax:50.6,vir:44.8,acc:2.3,rep:4.4,perte:.2,aide:1.35,tour:3.6,grip:1.1,bar:[2,2,2,4]},
{n:'Éclair',t:'Électrique',s:'Accélère très fort',vmax:54,vir:44.4,acc:6,rep:3.5,perte:1.4,aide:.8,tour:3.3,grip:.8,bar:[3,4,2,1]}];
const COULEURS=['Rouge','Bleu','Jaune','Vert','Orange','Violet','Rose','Blanc'];
