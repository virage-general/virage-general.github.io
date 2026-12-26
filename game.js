'use strict';
/* Speedy Racing : réseau, manettes, course et rendu. Les circuits sont dans circuits.js, les décors dans monde.js. */
const SHARE='https://claude.ai/artifact/LFvu4bhSFwGXUZ2xYK9RMP'; // lien du jeu dans Claude
const LOCAL=window.LOCAL_SERVER||null,$=i=>document.getElementById(i);
const COL=['#ff5a4e','#35a7ff','#ffe14a','#52d273','#ff9c3a','#c58bff','#ff8fc7','#f4f4f4'];
const BOTN=['Zélie','Turbo','Marcel','Pixel','Gaston','Olga','Bidule','Nino'];
const LD={},load=f=>LD[f]||(LD[f]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=f;s.onload=ok;s.onerror=()=>{delete LD[f];no(new Error(f))};document.head.append(s)})); // un fichier n'est jamais chargé deux fois
const vitrine=async f=>{try{await load('three.min.js');await load('monde.js?v=46');await load('vitrine.js?v=35');VITRINE.go(f)}catch{}};
/* ---------- Version ----------
   Un téléphone garde souvent une ancienne page en mémoire. Chaque page compare sa version à celle en ligne (et à celle de l'écran) et se recharge toute seule. */
const VER=50;
function majPage(v){if(!(v>VER))return;try{if(sessionStorage.getItem('vg-maj')===String(v))return;sessionStorage.setItem('vg-maj',v)}catch{}const u=new URL(location.href);u.searchParams.set('v',v);location.replace(u)}
const verif=()=>{if(!LOCAL&&!window.claude?.use)fetch('version.json?t='+Date.now(),{cache:'no-store'}).then(r=>r.json()).then(j=>majPage(j.v)).catch(()=>{})};
/* ---------- Entre téléphones ----------
   Sans grand écran : le créateur fait tourner la course sur son téléphone (role 'host'), les autres l'affichent chez eux (role 'cli').
   La manette (pad) reste devant, transparente, et la course 3D (host) est dessinée derrière. TEL relie les deux. */
let TEL=null;
/* ---------- Réseau ----------
   Trois liaisons, même interface : salon Claude, serveur Wi-Fi (serveur.py), ou site web (PeerJS, liaison directe entre appareils). */
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
let FPS=+store.get('sr-fps')||0;const voirFps=()=>!!FPS;
const CLAUDE=!!window.claude?.use,WEB=!LOCAL&&!CLAUDE;
const rtc=()=>new Promise(async ok=>{if(!window.Peer)await load('peerjs.min.js');ok()});
const PCFG=window.PEER_CFG||{};
/* canal rapide pour les positions et les appuis : un message perdu est oublié, le suivant le remplace. Rien ne s'accumule. */
const rapide=(d,f)=>{try{const c=d.peerConnection.createDataChannel('v',{negotiated:true,id:77,ordered:false,maxRetransmits:0});c.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}f(m)};d.vite=c}catch{}};
// une micro-coupure se répare presque toujours seule : on attend six secondes avant de considérer la liaison perdue
const veille=(d,perdu)=>{let m;d.on('iceStateChanged',s=>{clearTimeout(m);if(s==='failed'||s==='closed')perdu();else if(s==='disconnected')m=setTimeout(perdu,6000)})};
const viteOk=d=>d?.vite?.readyState==='open';
async function connect(role,onPeer,onState,code){ // onPeer(id, présence ou null)
  if(LOCAL){let ws,me={};const open=()=>{ws=new WebSocket('ws://'+location.host+'/ws');
      ws.onopen=()=>{onState(true);ws.send(JSON.stringify(me))};
      ws.onmessage=e=>{const m=JSON.parse(e.data);onPeer(m.id,m.p)};
      ws.onclose=()=>{onState(false);setTimeout(open,800)}};open();
    return p=>{Object.assign(me,p);if(ws.readyState===1)ws.send(JSON.stringify(me))}}
  if(CLAUDE){const room=await window.claude.use('room');
    if(!room){onState(null);return()=>{}}
    room.onPeers(ch=>{for(const p of ch.left)onPeer(p.peer,null);for(const p of [...ch.joined,...ch.updated])if(!p.sameTab)onPeer(p.peer,p.presence)},()=>onState(null));
    room.onConnection(onState,()=>onState(null));
    return p=>{room.presence(p).catch(()=>{})}}
  try{await rtc()}catch{onState(null);return()=>{}}
  const PRE='virage-general-',me={};
  if(role==='host'){const conns=new Map();let nb=0,peer;
    const open=()=>{let c;try{c=sessionStorage.getItem('vg-code')}catch{}if(!/^\d{4}$/.test(c||''))c=String(1000+Math.random()*9000|0);
      peer=new Peer(PRE+c,PCFG);
      peer.on('open',()=>{try{sessionStorage.setItem('vg-code',c)}catch{}onState(true,c)});
      peer.on('connection',d=>{const id='r'+(++nb);d.on('open',()=>{conns.set(id,d);d.send(me);rapide(d,p=>{if(p&&typeof p==='object'&&conns.has(id))onPeer(id,p)})});d.on('data',p=>{if(p&&typeof p==='object')onPeer(id,p)});const end=()=>{if(conns.delete(id))onPeer(id,null)};d.on('close',end);d.on('error',end);veille(d,end)});
      peer.on('disconnected',()=>{setTimeout(()=>{try{!peer.destroyed&&peer.reconnect()}catch{}},1500)});
      peer.on('error',e=>{if(e.type==='unavailable-id'){try{sessionStorage.removeItem('vg-code')}catch{}peer.destroy();setTimeout(open,300)}else if(e.type==='browser-incompatible')onState(null);else if(!peer.open&&!conns.size){onState(false);setTimeout(()=>{if(!peer.open){peer.destroy();open()}},4000)}})};open();
    const f=p=>{Object.assign(me,p);for(const d of conns.values())if(d.open)d.send(me)};f.brut=p=>{const t=JSON.stringify(p);for(const d of conns.values())if(viteOk(d)){if(d.vite.bufferedAmount<16e3)d.vite.send(t)}else if(d.open&&!((d.dataChannel?.bufferedAmount||0)>24e3))d.send(p)};f.nb=()=>conns.size;return f}
  let conn=null,wait,vu=0;const retry=()=>{clearTimeout(wait);wait=setTimeout(open,1500)};let peer;
  function open(){try{peer?.destroy()}catch{}conn=null;peer=new Peer(PCFG);const my=peer;let dead=0;const lost=()=>{if(dead||my!==peer)return;dead=1;onState(false);onPeer('host',null);retry()};
    peer.on('open',()=>{conn=peer.connect(PRE+code,{serialization:'json'});const k=conn;setTimeout(()=>{if(!k.open)lost()},9000);
      k.on('open',()=>{vu=1;onState(true);k.send(me);rapide(k,p=>{if(k===conn)onPeer('host',p)})});k.on('data',p=>onPeer('host',p));k.on('close',lost);k.on('error',lost);veille(k,lost)});
    peer.on('error',e=>e.type==='browser-incompatible'?onState(null):e.type==='peer-unavailable'&&!vu?(dead=1,onState('code')):lost())}open();
  const env=p=>{Object.assign(me,p);if(conn?.open)conn.send(me)};env.vite=p=>{Object.assign(me,p);if(!viteOk(conn))return false;if(conn.vite.bufferedAmount<8e3)conn.vite.send(JSON.stringify(me));return true};return env
}

/* billet de voyage d'un circuit : photo, talon perforé, nom et ambiance */
// nom d'un circuit : enseigne au néon dessinée pour chaque map (outils/noms.html)
const TEINTE=['#ff4fb0','#5fe04a','#ff7cc0','#ffb300','#ff9a3d','#2fc8ff','#ff6a3c','#ffc53a','#6cc6ff','#4f8dff','#9fb4e8','#9a6bff'];
function titre(el,i){if(el.dataset.t===String(i))return;el.dataset.t=i;if(el.id==='gmn'){el.textContent=TR[i].n;el.style.setProperty('--t',TEINTE[i]);return}el.classList.add('tit');ENSEIGNE.pose(el,i)}
function trace(i){const t=TRACES[i];return `<svg viewBox="-9 -9 ${t.w+18} ${t.h+18}" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${t.d}" stroke="#1d1a2b" stroke-width="13"/><path d="${t.d}" stroke="#fff" stroke-width="7.5"/>${t.e?`<path d="${t.e}" stroke="#1d1a2b" stroke-width="13" stroke-linecap="butt"/><path d="${t.e}" stroke="#fff" stroke-width="7.5"/>`:''}<circle class="dep" cx="${t.s[0]}" cy="${t.s[1]}" r="6.5" fill="#ff5d4a" stroke="#1d1a2b" stroke-width="2.5"/><circle class="pos" r="9" cx="-99" cy="-99" fill="#ff3b3b" stroke="#fff" stroke-width="4"/></svg>`}
// aperçu : sur la carte choisie, un tour du circuit défile et la voiture avance sur le petit plan
// Les films des maps voisines sont prêts d'avance (et leur première image affichée) : en changeant de map, les voitures roulent tout de suite.
const APERCU=(()=>{const F=new Map,Bl=new Map;let carte=null,no=-1,v=null,pt=null,ch=null,lg=0,f=null,av=0,boucle=0,autour=[],tq=0,file=Promise.resolve();
  const url=i=>'apercus/a'+i+'.mp4?v=44',suit=t=>{if(!carte){boucle=0;return}requestAnimationFrame(suit);if(t-av<40||!pt||v.paused||!v.currentTime)return;av=t;const [d,K]=f,x=Math.min(v.currentTime,d)/.5,i=Math.min(K.length-2,x|0),a=i===K.length-2?Math.max(.1,d*2-i):1,q=(K[i]+(K[i+1]-K[i])*Math.min(1,(x-i)/a))%1,p=ch.getPointAtLength(q*lg);pt.setAttribute('cx',p.x);pt.setAttribute('cy',p.y)};
  const ote=i=>{const o=F.get(i);if(!o)return;F.delete(i);o.v.pause();o.v.remove();o.v.removeAttribute('src');o.v.load();o.b.classList.remove('film');o.b.querySelector('.pos')?.setAttribute('cx',-99)};
  const pose=(b,i)=>{let o=F.get(i);if(o&&o.b!==b){ote(i);o=null}if(!o){const e=document.createElement('video');e.muted=e.defaultMuted=e.loop=e.playsInline=true;e.setAttribute('playsinline','');e.setAttribute('muted','');e.disableRemotePlayback=true;e.preload='auto';e.tabIndex=-1;e.poster='apercus/p'+i+'.webp?v=44';b.append(e);b.classList.add('film');F.set(i,o={v:e,b,src:0})}return o};
  const charge=(o,i)=>{if(!o.src){o.src=1;o.v.src=Bl.get(i)||url(i);o.v.load()}};
  // téléchargement d'avance, un film après l'autre
  const avance=i=>{file=file.then(()=>{if(Bl.has(i)||!autour.includes(i))return;return fetch(url(i)).then(r=>r.ok?r.blob():null).then(b=>{if(b)Bl.set(i,URL.createObjectURL(b))}).catch(()=>{})}).then(()=>{const o=F.get(i);if(o&&autour.includes(i)&&i!==no)charge(o,i)})};
  const range=()=>{for(const [i,o] of [...F])if(i!==no){if(!autour.includes(i))ote(i);else{o.v.pause();if(o.v.currentTime)o.v.currentTime=0;o.b.querySelector('.pos')?.setAttribute('cx',-99)}}};
  const stop=()=>{if(!carte)return;clearTimeout(tq);carte=null;no=-1;autour=[];for(const i of [...F.keys()])ote(i)};
  document.addEventListener('visibilitychange',()=>{if(!carte)return;if(document.visibilityState==='visible')v.play().catch(()=>{});else v.pause()});
  return{stop,lance(b,i,L){if(carte===b&&no===i)return;carte=b;no=i;f=FILMS[i];autour=L?[(i+1)%TR.length,(i+TR.length-1)%TR.length]:[];
    const o=pose(b,i);v=o.v;charge(o,i);const s=b.querySelector('.tra svg');pt=s.querySelector('.pos');ch=s.querySelector('path');lg=ch.getTotalLength();v.play().catch(()=>{});if(!boucle){boucle=1;requestAnimationFrame(suit)}
    if(L)for(const k of autour)pose(L[k],k);clearTimeout(tq);tq=setTimeout(()=>{range();const e=v,go=()=>{if(v===e)autour.forEach(avance)};if(e.currentTime>.3)go();else{e.addEventListener('timeupdate',go,{once:true})}},430)}}})();
function billet(t,i){const b=document.createElement('button'),im=new Image,d=document.createElement('div'),n=document.createElement('b'),p=document.createElement('small');b.className='bil';im.src='thumbs/t'+i+'.jpg?v=39';im.alt='';titre(n,i);b.dataset.b=t.b;p.textContent=t.grip<.6?'Ça glisse beaucoup':t.grip<.95?'Ça glisse un peu':'Bonne adhérence';d.append(n,p);const c=document.createElement('div');c.className='tra';c.innerHTML=trace(i);b.append(im,d,c);return b}
const QUAL=['Vitesse','Accélération','Virages','Facilité'];
const barres=v=>{const d=document.createElement('div');d.className='jau';QUAL.forEach((t,i)=>{const q=document.createElement('div'),a=document.createElement('b'),g=document.createElement('span'),n=v.bar[i];a.textContent=t;g.className=n>=3?'fort':n===1?'bas':'';g.setAttribute('role','img');g.setAttribute('aria-label',n+' sur 4');for(let k=0;k<4;k++){const u=document.createElement('i');if(k<n)u.className='on';g.append(u)}q.append(a,g);d.append(q)});return d};
/* ---------- Manette ----------
   Le premier téléphone connecté règle la partie ; les autres n'ont que leurs boutons de conduite. */
/* Safari sur iPhone zoome quand on tape vite ou à deux pouces, et le zoom avale ensuite les appuis. On neutralise tous ces gestes. */
function sansZoom(zone,libre){
  const non=e=>{if(e.cancelable)e.preventDefault()},o={passive:false};
  for(const t of ['gesturestart','gesturechange','gestureend','dblclick'])document.addEventListener(t,non,o);
  document.addEventListener('touchmove',e=>{if(e.touches.length>1)non(e)},o);
  zone.addEventListener('touchstart',e=>{if(!e.target.closest(libre))non(e)},o);
  // double appui sur un bouton : le deuxième compte comme un vrai clic, sans zoom
  let der=0;document.addEventListener('touchend',e=>{const n=Date.now(),d=n-der;der=n;if(d>400||e.defaultPrevented||!e.cancelable)return;const b=e.target.closest('button,summary');if(e.target.closest('input'))return;e.preventDefault();if(!b||b.disabled)return;const t=e.changedTouches[0],c=b.getBoundingClientRect();if(t.clientX>=c.left&&t.clientX<=c.right&&t.clientY>=c.top&&t.clientY<=c.bottom)b.click()},o);
  // si la page est quand même zoomée, on la remet à sa taille
  const vv=window.visualViewport,mt=document.querySelector('meta[name=viewport]'),base=mt.content;let tm;
  vv?.addEventListener('resize',()=>{if(vv.scale<1.02)return;clearTimeout(tm);tm=setTimeout(()=>{mt.content=base+',minimum-scale=1';setTimeout(()=>{mt.content=base;scrollTo(0,0)},60)},120)});
}
function pad(code,solo){
  $('choose').hidden=true;$('pad').hidden=false;
  let pid;try{pid=sessionStorage.getItem('vg-id')}catch{}
  if(!pid){pid=Math.random().toString(36).slice(2,10);try{sessionStorage.setItem('vg-id',pid)}catch{}}
  let me={};try{me=JSON.parse(store.get('vg-me'))||{}}catch{}
  let send=()=>{},cmd=0,joined=false,on=false,cnt=false,auto=true,cf=null,cn=0,edited=0,quit=0,rs=0;const hosts=new Map(),inp={s:0,g:0,b:0};let auto_=null,rd=0,gi=0,chx=0,pris=[]; // voiture et couleur choisies : [modèle, couleur]
  if(Array.isArray(me.a))auto_=[me.a[0]&3,me.a[1]&7];
  $('nm').value=String(me.n||'').slice(0,10);
  if(WEB){$('codr').hidden=false;$('autres').hidden=false;if(!code)try{code=sessionStorage.getItem('vg-salle')||''}catch{}$('codei').value=code||''}
  let relie=0;
  let sq=Date.now()%1e9;const push=v=>{if(!joined)return;const m={q:++sq,r:'pad',id:pid,n:$('nm').value.trim(),s:inp.s,g:inp.g,b:inp.b,k:cmd,rs,cf,cn,rd,lt:TEL?.lt,nx,ng:gi,ver:VER,ct:performance.now(),...(auto_?{v:auto_[0],co:auto_[1]}:{})};const ok=send.vite?.(m);if(!v||!ok)send(m)};
  const act=a=>{cmd=(Math.floor(cmd/10)+1)*10+a;push()};
  /* panneau de réglages du premier connecté : envoie toujours l'état complet, donc rien ne se perd */
  const set=(k,v)=>{if(!cf)return;cf={...cf,[k]:v};cn++;edited=Date.now();push();paint()};
  const OPT={man:[[1,'1'],[3,'3'],[5,'5'],[8,'8']],laps:[[1,'1'],[3,'3'],[5,'5'],[10,'10']],mode:[['R','Course'],['C','Chrono']],view:[[1,'Plongeante'],[0,'Iso']],cam:[[0,'Proche'],[1,'Normal'],[2,'Large']],split:[[0,'Commun'],[1,'Divisé']],auto:[[1,'Auto'],[0,'Manuelle']],mus:[[1,'Oui'],[0,'Non']]};
  for(const row of document.querySelectorAll('#chef [data-o]')){const k=row.dataset.o;for(const [v,t] of OPT[k]){const b=document.createElement('button');b.textContent=t;b.dataset.v=v;b.onclick=()=>set(k,v);row.append(b)}}
  let suite=0,carteG=0,nx=0,nxT=0; // suite : le meneur choisit la prochaine map entre deux courses
  const vu=()=>suite?nx:TR[cf.pick]?cf.pick:cf.tr,vise=i=>{if(!suite)return set('pick',i);nx=i;nxT=1;push();paint()};
  TR.forEach((t,i)=>{const b=billet(t,i);b.onclick=()=>vise(i);$('ctr').append(b)});const dessin=(el,i)=>{if(el.dataset.i!==String(i)){el.dataset.i=i;el.innerHTML=trace(i)}};
  $('cch').onclick=()=>{if(cf){cf={...cf,pick:cf.tr};set('sel',1)}};$('cno').onclick=()=>set('sel',0);$('cok').onclick=()=>{if(suite){carteG=finG;nxT=1;push();return status()}cf={...cf,tr:cf.pick};set('sel',0)};const nT=TR.length,bande=TR.map((t,i)=>{const b=document.createElement('button'),im=new Image,ti=document.createElement('span');im.src='thumbs/t'+i+'.jpg?v=39';im.alt='';ti.textContent=t.n.replace('Royaume des g','G');ti.style.setProperty('--t',TEINTE[i]);b.append(im,ti);b.onclick=()=>vise(i);$('cst').append(b);return b});let pos=-1,tm=0;
  // la carte choisie glisse avec son cadre, l'ancienne s'en va de l'autre côté
  const manege=p=>{const C=$('ctr').children,L=['ici','avant','apres','part'];if(p===pos)return;const de=pos,d=de<0?0:((p-de+nT)%nT)<=nT/2?1:-1;pos=p;clearTimeout(tm);
      const n=C[p];if(d&&!n.classList.contains('avant')&&!n.classList.contains('apres')){n.classList.add('sec',d>0?'apres':'avant');void n.offsetWidth;n.classList.remove('sec')}
      for(let i=0;i<nT;i++)C[i].classList.remove(...L);n.classList.add('ici');const a=(p+nT-1)%nT,b=(p+1)%nT;C[a].classList.add('avant');C[b].classList.add('apres');if(d&&de!==a&&de!==b)C[de].classList.add(d>0?'avant':'apres','part');
      if(d){const e=C[d>0?b:a];if(e){e.classList.add('sec')}const cv2=$('cav');cv2.classList.remove('sg','sd');void cv2.offsetWidth;cv2.classList.add(d>0?'sg':'sd')}tm=setTimeout(()=>{for(let i=0;i<nT;i++){C[i].classList.remove('sec');if(C[i].classList.contains('part'))C[i].classList.remove(...L)}},420);
      bande.forEach((b,i)=>b.setAttribute('aria-current',i===p));const B=$('cst'),q=bande[p];B.scrollTo({left:q.offsetLeft-(B.clientWidth-q.offsetWidth)/2,behavior:de<0?'auto':'smooth'})};
  const ferme=()=>{if(pos<0)return;pos=-1;clearTimeout(tm);for(const c of $('ctr').children)c.classList.remove('ici','avant','apres','part','sec')};
  { // flèches ou glissement du doigt : la carte suit le doigt
    const va=d=>{if(cf)vise((vu()+d+nT)%nT)};$('cga').onclick=()=>va(-1);$('cdr').onclick=()=>va(1);
    let x=null,y=0,dx=0;const K=$('cav'),fin=()=>{K.classList.remove('tire');K.style.removeProperty('--dx')};
    K.addEventListener('touchstart',e=>{const t=e.touches[0];x=e.touches.length===1?t.clientX:null;y=t.clientY;dx=0},{passive:true});
    K.addEventListener('touchmove',e=>{if(x===null)return;const t=e.touches[0],a=t.clientX-x;if(!dx&&(Math.abs(a)<9||Math.abs(t.clientY-y)>Math.abs(a)))return;dx=a;K.classList.add('tire');K.style.setProperty('--dx',a+'px')},{passive:true});
    K.addEventListener('touchend',e=>{if(x===null)return;const a=e.changedTouches[0].clientX-x,b=e.changedTouches[0].clientY-y;x=null;fin();if(Math.abs(a)>42&&Math.abs(a)>Math.abs(b)*1.3)va(a<0?1:-1)},{passive:true});K.addEventListener('touchcancel',()=>{x=null;fin()},{passive:true})}
  $('chz').onclick=()=>{let i;do i=Math.random()*TR.length|0;while(i===vu());vise(i)};
  let room8=7,seen=-1;
  $('cb-').onclick=()=>set('bots',Math.max(0,cf.bots-1));$('cb+').onclick=()=>set('bots',Math.min(room8,cf.bots+1));
  {const b=$('cfps'),m=()=>{b.setAttribute('aria-pressed',voirFps());b.textContent=voirFps()?'Affiché':'Caché';$('fps').hidden=!voirFps()};b.onclick=()=>{store.set('sr-fps',voirFps()?0:1);FPS=voirFps()?0:1;m()};m()}
  for(const [i,k,mx] of [['cm','man',8],['ct','laps',10]]){$(i+'-').onclick=()=>set(k,Math.max(1,cf[k]-1));$(i+'+').onclick=()=>set(k,Math.min(mx,cf[k]+1))}
  function paint(){if(!cf)return;$('cmn').textContent=cf.man;$('ctn').textContent=cf.laps;const t=TR[cf.tr]||TR[0],p=vu(),sel=!!(suite||cf.sel);$('cho').hidden=!sel;$('chef').classList.toggle('choix',sel);$('chef').classList.toggle('apres',!!suite);$('reg').hidden=sel;$('cim').src='thumbs/t'+cf.tr+'.jpg?v=39';dessin($('cit'),cf.tr);titre($('cnm'),cf.tr);$('cds').textContent=t.s;
    [...$('ctr').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===p));$('cok').textContent=(suite?'Choisir : ':'En route : ')+TR[p].n;if(sel&&seen!==p){seen=p}if(sel){manege(p);APERCU.lance($('ctr').children[p],p,$('ctr').children)}else if(TEL||!$('sel')||$('sel').hidden)APERCU.stop();if(!sel){ferme();if(seen!==-1)$('chef').scrollTop=0;seen=-1}
    for(const row of document.querySelectorAll('#chef [data-o]'))for(const b of row.querySelectorAll('button'))b.setAttribute('aria-pressed',String(cf[row.dataset.o])===b.dataset.v);
    $('cbn').textContent=Math.min(cf.bots,room8);$('rcb').hidden=$('rcl').hidden=cf.mode==='C'}
  const prendre=(m,c)=>{auto_=[m,c];chx=Date.now();rd=0;store.set('vg-me',JSON.stringify({n:$('nm').value.trim(),a:auto_}));push();voir();try{navigator.vibrate?.(8)}catch{}};
  VEH.forEach((v,m)=>{const b=document.createElement('button'),i=new Image,t=document.createElement('b');i.alt='';t.textContent=v.n;b.append(i,t);b.onclick=()=>prendre(m,auto_?.[1]??0);$('gl').append(b)});
  COL.forEach((c,i)=>{const b=document.createElement('button');b.style.background=c;b.setAttribute('aria-label',COULEURS[i]);b.onclick=()=>prendre(auto_?.[0]??0,i);$('gc').append(b)});
  $('gok').onclick=()=>{rd=gi;push();voir()};$('ggo').onclick=()=>act(2);
  // appui direct : Safari avale parfois le premier « clic » ; on réagit au doigt levé, sauf si on faisait défiler
  {let b=null,x=0,y=0;const P=$('pad'),bt=e=>{const q=e.target.closest('button');return q&&!q.closest('#top')?q:null};P.addEventListener('touchstart',e=>{const t=e.changedTouches[0];b=e.touches.length===1?bt(e):null;x=t.clientX;y=t.clientY},{passive:true});
    P.addEventListener('touchend',e=>{const t=e.changedTouches[0],q=b;b=null;if(!q||q.disabled||Math.hypot(t.clientX-x,t.clientY-y)>14||!e.cancelable)return;e.preventDefault();document.activeElement?.blur?.();q.click()},{passive:false})}
  let finG=0,finD=0,ouvert=0,prets='';const versVoiture=()=>{ouvert=finG;status()};$('pch').onclick=()=>[...hosts.values()].sort((a,b)=>b.t-a.t)[0]?.fi?act(4):versVoiture();$('gmc').onclick=()=>{carteG=0;ouvert=finG;status()};$('gre').onclick=()=>act(4);
  let vuM=-1,chefG=false;function voir(){if(!auto_)return;const [m,c]=auto_,v=VEH[m];const u='autos/'+m+c+'.webp?v=32';if($('gi').getAttribute('src')!==u)$('gi').src=u;$('gn').textContent=v.n;$('gt').textContent=v.s;if(vuM!==m){vuM=m;$('gb').textContent='';$('gb').append(barres(v))}
    [...$('gl').children].forEach((b,i)=>{b.setAttribute('aria-pressed',i===m);const u='autos/'+i+c+'.webp?v=32',q=b.firstChild;if(q.getAttribute('src')!==u)q.src=u});[...$('gc').children].forEach((b,i)=>{b.setAttribute('aria-pressed',i===c);b.disabled=i!==c&&pris.includes(i)});$('gok').textContent=rd&&rd===gi?'Prêt ✓'+prets:'Choisir';$('gok').disabled=!!rd&&rd===gi;$('ggo').hidden=!(chefG&&rd&&rd===gi)}
  const recu=(id,p)=>{ // message de l'écran ou du téléphone créateur
    if(!p){hosts.delete(id);return status()}if(p.r==='f'){TEL?.f?.(p);return}if(p.r!=='host'){hosts.delete(id);return status()}
    const o=hosts.get(id);if(o&&o.t===p.t&&p.hq<o.hq)return;hosts.set(id,p);if(p.tel&&!TEL){TEL={role:'cli',id:pid,inp};host(0)}status();TEL?.recv?.(p)};
  const tel=()=>!!TEL;
  let clg=0,cleS='';const status=()=>{{const h=[...hosts.values()][0];if(TEL&&h?.ph==='race'){const c=JSON.stringify([on,h.ld,h.s?.[pid],h.gi,h.au,h.nb,h.l,h.ver,h.pa,quit]);if(c===cleS)return;cleS=c}else cleS=''}
    const h=[...hosts.values()].sort((a,b)=>b.t-a.t)[0],info=t=>{$('info').textContent=t};
    $('st').textContent=on===null?"Connexion impossible ici. Utilisez le lien partagé avec votre compte Claude, ou la version Wi-Fi.":!on?'Connexion…':h?'Grand écran trouvé.':'En attente du grand écran…';
    const x0=h&&h.s?.[pid],x=x0&&x0[6]&&(h.ph==='race'||h.ph==='count')?undefined:x0,chef=!!(h&&x&&h.ld===pid),lob=h?.ph==='lobby',end=h?.ph==='end',run=!!h&&!lob&&!end,ok=!!(on&&h);
    $('suite').hidden=true;const gar=h?.ph==='garage';
    // fin de course : tout le monde passe tout de suite au choix de la voiture, et le meneur choisit le circuit sur le même écran
    if(end&&h.gi!==finG){finG=h.gi;finD=Date.now();ouvert=0;nxT=0;carteG=0}if(end&&!nxT)nx=h.nx|0;const ouv=!!(end&&!h.fi&&x&&(!tel()||ouvert===finG||Date.now()-finD>7000));if(ouv)ouvert=finG;if(TEL)TEL.ouvert=ouv;suite=ok&&ouv&&chef&&carteG!==finG&&!h.go?1:0;{const v=ok&&chef&&(lob||suite);if(!v&&!$('chef').hidden){APERCU.stop();ferme()}$('chef').hidden=!v}
    const nouv=!!(end&&h.fi&&chef&&Date.now()-finD>5000&&(!TEL||!$('res').hidden));$('pch').hidden=!(ok&&end&&x&&!ouv&&(h.fi?nouv:tel()));{const u=h?.fi?'Nouvelle partie':chef?'Prochain circuit':'Choisir ma voiture';if($('pch').textContent!==u)$('pch').textContent=u}$('gmap').hidden=!(end&&chef);if(end&&chef){const u='thumbs/t'+nx+'.jpg?v=39';if($('gmi').getAttribute('src')!==u)$('gmi').src=u;dessin($('gmt'),nx);titre($('gmn'),nx)}prets=h?.pr&&h.pr[1]>1?' '+h.pr[0]+'/'+h.pr[1]:'';
    const gv=!!(ok&&x&&!suite&&(gar||ouv||lob&&!chef));chefG=chef;if(h?.ver)majPage(h.ver);if(gv&&auto_&&auto_[0]!==x[5]&&Date.now()-chx<4000)push();if(h){gi=h.gi|0;pris=(h.tk||[]).filter(c=>c!==x?.[2])}if(x&&x.length>5&&(!auto_||Date.now()-chx>4000&&(auto_[0]!==x[5]||auto_[1]!==x[2]))){if(!auto_||lob||gar||end)auto_=[x[5],x[2]]}
    if($('gars').hidden===gv){$('gars').hidden=!gv;if(gv)vitrine(()=>$('gars').hidden||!auto_?[]:[{cv:$('gic'),m:auto_[0],c:auto_[1]}])}$('pad').classList.toggle('menu',!$('chef').hidden||!$('suite').hidden||gv);if(gv){$('gok').hidden=!(gar||end);voir()}const drive=$('chef').hidden&&$('suite').hidden&&!gv&&!(tel()&&(!x||!run||gar))&&!h?.pa;const enP=!!(ok&&x&&run&&!gar&&h.pa);$('pz').hidden=!(ok&&x&&run&&!gar)||enP;$('pau').hidden=!enP;if(enP){const u=h.pa===2;$('paun').textContent=u?'Prêt ?':'Pause';$('paub').hidden=u;$('pauq').hidden=!(tel()||chef);$('paup').textContent=!u&&h.nb>1&&h.pn?'par '+h.pn:''}$('pad').classList.toggle('jeu',tel()&&!!h&&!gv&&!suite&&!lob&&!gar);$('codb').hidden=!(TEL?.role==='host'&&!TEL.seul);if(TEL?.role==='host'){$('codt').textContent=TEL.code||'…';const L=(h?.jr||[]).map(j=>j[0]+j[1]).join();if($('cjr').dataset.k!==L){$('cjr').dataset.k=L;$('cjr').textContent='';for(const [n,c] of h?.jr||[]){const e=document.createElement('span');e.style.background=COL[c];e.textContent=n;$('cjr').append(e)}}}for(const e of document.querySelectorAll('.tv'))e.hidden=tel();$('two').hidden=!drive||!auto;if($('two').hidden&&inp.s&&auto){ordre=[];gd(0)}$('zones').hidden=!drive||auto;
    $('pe').hidden=!(ok&&lob)||tel();$('pr').hidden=!(ok&&x&&h.ph==='race'&&!x[3]);$('two').classList.toggle('attend',!!gar);$('pq').hidden=!(tel()||ok&&chef&&run)||!!(ok&&x&&run&&!gar);if(!run&&!tel())quit=0;if(!quit)$('pq').textContent=$('pauq').textContent='Quitter';
    if(!ok)return info(on===null?'Hors ligne':on?'Partie introuvable':'Connexion…');
    if(h.ph==='count'&&!cnt)try{navigator.vibrate?.(60)}catch{}cnt=h.ph==='count';
    const au=h.au!==0;if(au!==auto){auto=au;inp.s=inp.g=inp.b=0;push();return status()}
    if(x&&COL[x[2]])$('play').style.background=COL[x[2]];
    room8=Math.max(0,8-(h.nb|0));if(h.cf&&Date.now()-edited>900){cf={...h.cf};}if(chef&&(lob||suite))paint();
    if(end)$('sn').textContent=h.fi?'Nouvelle partie':'Manche suivante ('+(h.n+1)+' sur '+h.mn+')';
    if(end&&x){const e=n=>n+(n===1?'er':'e'),tot=1+Object.values(h.s).filter(q=>q[4]>x[4]).length;$('sbil').textContent=h.fi&&h.mn>1?(tot<=3?'Bravo, vous êtes sur le podium final : ':'Partie terminée, vous êtes ')+e(tot)+' avec '+x[4]+' points.':(x[0]===1?'Bravo, vous gagnez la manche !':'Vous finissez '+e(x[0])+'.')+' '+x[4]+' points au total.'}
    const cou=!!(x&&!x[6]&&run&&!gar&&h.ph==='race');$('cla').hidden=!cou;$('info').hidden=cou;if(cou){const g=x[0],der=!x[3]&&h.l>1&&x[1]>=h.l;$('cla').className='p'+Math.min(4,g);$('cln').textContent=g;$('cle').textContent=g===1?'er':'e';$('clt').textContent=x[3]?'Arrivé':h.mo==='C'?'Chrono':Math.max(1,x[1])+'/'+h.l;$('clt').parentNode.classList.toggle('der',der);if(clg&&g<clg){const e=$('clr');e.classList.remove('monte');void e.offsetWidth;e.classList.add('monte')}clg=g;return}clg=0;
    if(end&&x)return info(h.fi&&!tel()?'Podium':!ouv?'':h.go?'Chargement…':suite?'Prochain circuit':chef?'Votre voiture':'Prochain circuit : '+TR[h.nx|0].n);
    info(!x?(h.nb>=8?'Partie complète (8 joueurs)':lob?'Connexion à la partie…':'Vous entrez à la prochaine course'):gar?'Votre voiture':chef&&lob?(TEL?.seul?'Jouer seul':'Vous réglez la partie'):lob?(h.ln?h.ln+' règle la partie':'Prêt'):end&&h.fi&&h.mn>1?'Partie terminée':end?x[0]+(x[0]===1?'er':'e')+(chef?'':' · '+(h.ln||'')+' choisit la suite'):h.ph==='count'?'Prêt ?':x[0]+(x[0]===1?'er':'e')+(x[3]?' à l’arrivée':h.mo==='C'?'':' · '+Math.max(1,x[1])+'/'+h.l))};
  const relier=()=>{if(relie)return;relie=1;if(TEL?.role==='host'){const m={};on=true;send=p=>{Object.assign(m,p);TEL.moi={...m};TEL.entre?.('moi',TEL.moi)};TEL.pad=p=>recu('moi',p);push();return}connect('pad',recu,s=>{if(s==='code'){relie=0;joined=false;on=false;try{sessionStorage.removeItem('vg-salle')}catch{}$('form').hidden=false;$('play').hidden=true;$('st').textContent='Aucune partie avec ce code. Vérifiez les 4 chiffres.';$('codei').value='';$('codei').focus();return}on=s;status()},code).then(f=>{send=f;push()});};
  if(!WEB&&!solo)relier();
  const awake=()=>{try{navigator.wakeLock?.request('screen').catch(()=>{})}catch{}};
  const go=()=>{if(WEB&&!TEL){code=$('codei').value.replace(/\D/g,'');if(code.length!==4){$('st').textContent='Entrez les 4 chiffres du code.';$('codei').focus();return}try{sessionStorage.setItem('vg-salle',code)}catch{}}store.set('vg-me',JSON.stringify({n:$('nm').value.trim().replace(/^Moi$/,''),a:auto_}));$('nm').blur();joined=true;$('form').hidden=true;$('play').hidden=false;relier();push();status()};
  $('enter').onclick=()=>{go();awake();try{document.documentElement.requestFullscreen?.().catch(()=>{})}catch{}};
  /* créer une partie entre téléphones */
  const creer=seul=>{if(joined)return;TEL={role:'host',id:pid,inp,seul};if(seul&&!$('nm').value.trim())$('nm').value='Moi';store.set('vg-me',JSON.stringify({n:$('nm').value.trim().replace(/^Moi$/,''),a:auto_}));$('nm').blur();joined=true;$('form').hidden=true;$('play').hidden=false;relier();awake();status();host(0)};
  $('gCree').onclick=()=>creer(0);$('gSolo').onclick=()=>creer(1);
  $('cinv').onclick=()=>{const url=location.origin+location.pathname.replace(/index\.html$/,'')+'#'+(TEL.code||''),txt='Rejoins ma course Speedy Racing ! Code : '+(TEL.code||'');if(navigator.share)navigator.share({title:'Speedy Racing',text:txt,url}).catch(()=>{});else try{navigator.clipboard.writeText(txt+' '+url).then(()=>{$('cinv').textContent='Lien copié ✓';setTimeout(()=>{$('cinv').textContent='Inviter'},2000)})}catch{}};
  if(TEL)TEL.vu=status;setInterval(()=>{if(TEL)TEL.vu=status;if(TEL&&!TEL.pousse)TEL.pousse=()=>push();if(TEL?.role==='cli'&&joined&&document.visibilityState==='visible'){const h=[...hosts.values()][0];if(h&&(h.ph==='race'||h.ph==='count'))push(1)}},50);
  $('nm').onkeydown=$('codei').onkeydown=e=>{if(e.key==='Enter')$('enter').click()};$('codei').oninput=()=>{const v=$('codei').value.replace(/\D/g,'').slice(0,4);$('codei').value=v;if(v.length===4&&!$('nm').value)$('nm').focus()};
  $('pe').onclick=()=>{$('form').hidden=false;$('play').hidden=true};
  addEventListener('pointerdown',awake,{once:true});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){awake();push()}else{inp.s=inp.g=inp.b=0;push()}});
  $('cgo').onclick=()=>act(2);$('sn').onclick=()=>act(2);$('sr').onclick=()=>act(3);$('sm').onclick=()=>act(4);$('sc').onclick=()=>act(5);
  $('pr').onclick=()=>{rs++;push();$('pr').disabled=true;setTimeout(()=>{$('pr').disabled=false},1500);try{navigator.vibrate?.([15,40,15])}catch{}};
  const partir=()=>{try{sessionStorage.removeItem('vg-salle')}catch{}location.replace(location.pathname)};
  $('pq').onclick=$('pauq').onclick=()=>{const T=t=>$('pq').textContent=$('pauq').textContent=t;if(quit){const h=[...hosts.values()][0];return TEL&&(TEL.role==='cli'||!h||h.ph==='lobby')?partir():act(4)}quit=1;T('Sûr ?');setTimeout(()=>{quit=0;T('Quitter')},2500)};$('pz').onclick=()=>act(6);$('paur').onclick=()=>act(7);
  // appli quittée en pleine course (appel, message…) : le téléphone qui fait tourner la partie la met en pause
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&TEL?.role==='host'&&!$('pz').hidden)act(6)});
  // plusieurs doigts sur la même zone : elle ne se relâche qu'au dernier, et ne reste jamais bloquée
  const zone=(el,dn,mv,up)=>{const ids=new Set();
    el.onpointerdown=e=>{e.preventDefault();ids.add(e.pointerId);try{el.setPointerCapture(e.pointerId)}catch{}el.classList.add('on');dn(e);push();try{navigator.vibrate?.(8)}catch{}};
    el.onpointermove=e=>{if(ids.has(e.pointerId)&&mv){mv(e);push()}};
    const fin=e=>{if(!ids.delete(e.pointerId)||ids.size)return;el.classList.remove('on');up();push()};el.onpointerup=el.onpointercancel=el.onlostpointercapture=fin};
  const turn=e=>{const r=$('steer').getBoundingClientRect(),v=clamp((e.clientX-r.left-r.width/2)/(r.width*.28),-1,1);inp.s=Math.round(v*20)/20;$('knob').style.left=50+v*32+'%'};
  zone($('steer'),turn,turn,()=>{inp.s=0;$('knob').style.left='50%'});
  zone($('gas'),()=>inp.g=1,null,()=>inp.g=0);
  /* gauche / droite : la direction est recalculée à chaque événement d'après les doigts réellement posés, donc aucun appui ne peut rester coincé */
  const two=$('two'),gd=v=>{const old=inp.s;inp.s=v;$('goL').classList.toggle('on',v<0);$('goR').classList.toggle('on',v>0);if(v!==old){push();if(v)try{navigator.vibrate?.(8)}catch{}}};
  let ordre=[],souris=0;const cote=x=>{const c=two.getBoundingClientRect();return x<c.left+c.width/2?-1:1};
  const doigts=e=>{if(two.hidden){ordre=[];return}const L=[...e.touches].filter(t=>two.contains(t.target)),ids=L.map(t=>t.identifier);ordre=ordre.filter(i=>ids.includes(i));for(const i of ids)if(!ordre.includes(i))ordre.push(i);const t=L.find(t=>t.identifier===ordre[ordre.length-1]);gd(t?cote(t.clientX):0)};
  for(const t of ['touchstart','touchmove','touchend','touchcancel'])two.addEventListener(t,e=>{if(e.cancelable)e.preventDefault();doigts(e)},{passive:false});
  two.onpointerdown=e=>{if(e.pointerType==='mouse'){souris=1;gd(cote(e.clientX))}};addEventListener('pointerup',e=>{if(souris&&e.pointerType==='mouse'){souris=0;gd(0)}});
  addEventListener('blur',()=>{ordre=[];souris=0;gd(0)});
  // boutons du haut (Replacer…) : utilisables d'un pouce pendant que l'autre tourne
  $('top').addEventListener('touchend',e=>{const b=e.target.closest('button');if(e.cancelable)e.preventDefault();if(!b||b.disabled)return;const t=e.changedTouches[0],c=b.getBoundingClientRect();if(t.clientX>=c.left-8&&t.clientX<=c.right+8&&t.clientY>=c.top-8&&t.clientY<=c.bottom+8)b.click()},{passive:false});
  sansZoom($('play'),'button,summary,#chef,#suite,#gars');
  // ordinateur : flèches du clavier (haut et bas pour le gaz et le frein en conduite manuelle)
  const tch={},clav=(e,d)=>{const q={ArrowLeft:'l',ArrowRight:'r',ArrowUp:'g',ArrowDown:'b'}[e.code];if(!q||!TEL||!joined)return;e.preventDefault();tch[q]=d;const v=(tch.r|0)-(tch.l|0);if(auto)gd(v);else{inp.s=v;inp.g=tch.g|0;inp.b=tch.b|0;push()}};
  addEventListener('keydown',e=>{if(!e.repeat)clav(e,1)});addEventListener('keyup',e=>clav(e,0));
  zone($('brake'),()=>inp.b=1,null,()=>inp.b=0);
  $('pad').addEventListener('contextmenu',e=>e.preventDefault());
  if(solo)creer(1);else if(me.n&&(!WEB||String(code).length===4))go();else if(!WEB)status(); // prénom déjà connu : entrée directe
}

/* ---------- Grand écran ---------- */
async function host(solo){
  const CLI=TEL?.role==='cli',MOI=TEL?.id;if(TEL){$('host').classList.add('tel','race');$('pad').classList.add('tel')}
  sansZoom($('wrap'),'button,#res,#card');
  $('choose').hidden=true;$('host').hidden=false;$('load').hidden=false;
  const low=solo||matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<600;
  try{await load('three.min.js');await load('monde.js?v=46');if(!window.buildPodium)await load('podium.js?v=39');if(!window.MUS)await load('musique.js?v=37');if(!window.MOT)await load('moteurs.js?v=46')}catch{$('load').textContent='Le jeu ne s’est pas chargé. Vérifiez la connexion, puis rechargez la page.';return}
  const cv=$('cv');let gl;cv.addEventListener('webglcontextlost',e=>e.preventDefault());
  try{gl=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'})}catch{$('load').textContent='Ce navigateur ne peut pas afficher la 3D. Essayez avec Chrome ou Safari à jour.';return}
  gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFShadowMap;gl.setScissorTest(true);
  const scene=new THREE.Scene(),hemi=new THREE.HemisphereLight(),sun=new THREE.DirectionalLight('#fff',2);scene.add(hemi,sun,sun.target);
  sun.castShadow=true;sun.shadow.mapSize.set(low?1024:2048,low?1024:2048);scene.environment=studio(gl);sun.shadow.bias=-.0006;sun.shadow.normalBias=.06;
  const S={ph:'lobby',tr:0,mode:'R',laps:3,man:3,n:0,bots:3,t:0,first:0,champ:new Map(),snd:true,auto:1,view:+(store.get('vg-view')??1),cam:TEL?1:2,split:0,sel:0,pick:0,mus:1};
  const players=new Map();let cars=[],T=null,Wd=null,send=()=>{},born=Date.now(),dpr=1,time=0;
  const fmt=t=>t==null?'—':t>=60?(t/60|0)+':'+(t%60).toFixed(2).padStart(5,'0'):t.toFixed(2)+' s';
  /* son */
  let ac;const beep=(f,d=.12,v=.12,ty='square')=>{if(!S.snd||!ac||ac.state!=='running')return;const o=ac.createOscillator(),g=ac.createGain();o.type=ty;o.frequency.value=f;g.gain.setValueAtTime(v,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+d);o.connect(g).connect(ac.destination);o.start();o.stop(ac.currentTime+d)};
  let muet=false;document.addEventListener('visibilitychange',()=>{if(!ac)return;if(document.visibilityState==='hidden')ac.suspend().catch(()=>{});else ac.resume().catch(()=>{})}); // appli en arrière-plan : silence
  const wake=()=>{try{if(!ac){ac=new AudioContext();MOT.init(ac)}ac.resume().catch(()=>{})}catch{}};
  addEventListener('pointerdown',wake);addEventListener('keydown',wake);if(TEL)for(const t of ['touchend','click'])addEventListener(t,wake,true);if(!solo)wake();
  // musique du circuit : douce dans le salon, pleine en course, en retrait sur le podium
  function musique(){const ok=ac&&ac.state==='running';$('sonb').hidden=!!ok||!!TEL||!(S.mus||S.snd);if(!ok||!T)return;MUS.jouer(ac,T.b);MUS.niveau(!S.mus?0:S.ph==='lobby'||S.ph==='garage'?.3:S.ph==='end'?(S.pod?0:.26):S.ph==='count'||S.pa?.12:.5)}
  // fanfare d'arrivée, dans la tonalité du morceau
  // un son franc à chaque feu : claquement de relais puis note tenue, grave au rouge, aiguë et longue au vert
  const sonFeu=v=>{beep(v?170:120,.05,.3,'square');const f=v?880:440,d=v?.95:.38;beep(f,d,.34,'triangle');beep(f,d,.13,'square');beep(f*2,d*.7,.1,'triangle')};
  const fanfare=()=>{const k=((MUS.M[T.b]?.k||60)%12)+60;[[0,0],[.14,4],[.28,7],[.42,12],[.74,7],[.9,12],[.9,16],[.9,19]].forEach(([d,n])=>setTimeout(()=>{if(S.ph==='end'){beep(440*Math.pow(2,(k+n-69)/12),d>.8?.9:.2,.09,'triangle');beep(440*Math.pow(2,(k+n-81)/12),d>.8?.8:.18,.05,'sawtooth')}},d*1000))};

  /* objets partagés : fumée, étincelles, traces, étiquettes */
  const NP=420,pP=new Float32Array(NP*3),pC=new Float32Array(NP*4),pS=new Float32Array(NP),pg=new THREE.BufferGeometry(),pm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{k:{value:1}},vertexShader:'attribute vec4 c;attribute float s;varying vec4 q;uniform float k;void main(){q=c;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=min(s*k,240.);}',fragmentShader:'varying vec4 q;void main(){float d=length(gl_PointCoord-.5)*2.;float a=q.a*(1.-smoothstep(.35,1.,d));if(a<.01)discard;gl_FragColor=vec4(q.rgb,a);\n#include <colorspace_fragment>\n}'});
  pg.setAttribute('position',new THREE.BufferAttribute(pP,3).setUsage(THREE.DynamicDrawUsage));pg.setAttribute('c',new THREE.BufferAttribute(pC,4).setUsage(THREE.DynamicDrawUsage));pg.setAttribute('s',new THREE.BufferAttribute(pS,1).setUsage(THREE.DynamicDrawUsage));
  const cloud=new THREE.Points(pg,pm);cloud.frustumCulled=false;cloud.renderOrder=5;scene.add(cloud);
  const puffs=Array.from({length:NP},()=>({l:0,L:1,r:1,add:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,c:null}));let pi=0;
  const puff=(x,y,z,vx,vy,vz,l,r,c,add)=>{const p=puffs[pi=(pi+1)%NP];p.l=p.L=l;p.r=r;p.add=add?1:0;p.x=x;p.y=y;p.z=z;p.vx=vx;p.vy=vy;p.vz=vz;p.c=C3(c)};
  const NS=1400,sp=new Float32Array(NS*18),sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(sp,3).setUsage(THREE.DynamicDrawUsage));const skid=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:'#100d16',transparent:true,opacity:.2,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:THREE.DoubleSide}));skid.frustumCulled=false;scene.add(skid);let si=0;
  const tags=new Map(),label=(txt,col)=>{const k=txt+col;if(tags.has(k))return new THREE.Sprite(tags.get(k));if(tags.size>40){for(const m of tags.values()){m.map.dispose();m.dispose()}tags.clear()}const c=document.createElement('canvas');c.width=384;c.height=96;const x=c.getContext('2d');x.scale(1.5,1.5);x.font='800 38px Outfit,sans-serif';x.textAlign='center';x.lineJoin='round';x.lineWidth=8;x.strokeStyle='#1d1a2b';x.strokeText(txt,128,46);x.fillStyle=col;x.fillText(txt,128,46);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false,alphaTest:.02});tags.set(k,m);return new THREE.Sprite(m)};
  const beamG=(()=>{const g=new THREE.PlaneGeometry(15,7,1,1);g.rotateX(-Math.PI/2);g.translate(9.5,0,0);const c=document.createElement('canvas');c.width=128;c.height=64;const x=c.getContext('2d'),q=x.createRadialGradient(0,32,4,0,32,126);q.addColorStop(0,'#fff3c0');q.addColorStop(1,'#fff3c000');x.fillStyle=q;x.beginPath();x.moveTo(0,22);x.lineTo(128,0);x.lineTo(128,64);x.lineTo(0,42);x.fill();return[g,new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.3,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-90000})]})();

  // ombre de contact, pour bien poser les voitures au sol
  const under=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,12,64,64,63);g.addColorStop(0,'#000000c8');g.addColorStop(.55,'#00000078');g.addColorStop(1,'#00000000');x.fillStyle=g;x.fillRect(0,0,128,128);const p=new THREE.PlaneGeometry(1,1);p.rotateX(-Math.PI/2);return[p,new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3})]})();
  /* circuit */
  const list=$('selg');let routes=0;
  function choix(o){S.sel=o?1:0;if(o)S.pick=S.tr;montre();sync()}
  function montre(){const on=S.sel&&S.ph==='lobby'&&!TEL;$('sel').hidden=!on;if(!on){if(!TEL)APERCU.stop();return}APERCU.lance(list.children[S.pick]||list.children[0],S.pick||0);$('selw').textContent=leader()?leader().n+' choisit la destination':'Cliquez sur une destination';[...list.children].forEach((b,j)=>b.setAttribute('aria-pressed',j===S.pick));
    // tracé, virages et étages : calculés une seule fois, un circuit par image
    if(!routes){routes=1;let i=0;const one=()=>{const t=build(TR[i]),b=list.children[i];let n=0,sg=0;for(const p of t.pts)if(p.c>.012&&Math.sign(p.cs)!==sg){sg=Math.sign(p.cs);n++}b.querySelector('small').textContent=n+' virages · '+(t.et3!=null?3:2)+' étages · '+(t.croix.length+t.viad.length+t.pass.length)+' ponts';if(++i<TR.length)requestAnimationFrame(one)};one()}}
  TR.forEach((t,i)=>{const b=billet(t,i);b.onclick=()=>{if(leader())return;S.sel=0;montre();if(i!==S.tr)setTrack(i);sync()};list.append(b)});$('chx').onclick=()=>choix(1);$('selx').onclick=()=>choix(0);$('selh').onclick=()=>{let i;do i=Math.random()*TR.length|0;while(i===S.tr);list.children[i].click()};
    // première image complète rendue hors écran : aucun programme graphique à compiler pendant la course
  function warm(){const hid=[];scene.traverse(o=>{if(o.frustumCulled&&(o.isMesh||o.isSprite)){o.frustumCulled=false;hid.push(o)}});puff(0,-60,0,0,0,0,.02,1,'#ffffff');for(const c of cars)c.bo=1;fete3.chauffe(true);render(.001);for(const c of cars){c.bo=0;c.M.flam.visible=false}fete3.chauffe(false);for(const o of hid)o.frustumCulled=true;views=[]}
  let loading=0,pend=0;const vueType=()=>views[0]?.cam||new THREE.PerspectiveCamera(20,1,1,900);
  function setTrack(i,now,then){loading=1;if(TEL)TEL.lt=-1;S.tr=(i+TR.length)%TR.length;S.pick=S.tr;
    T=build(TR[S.tr]);const t=T;$('load').hidden=false;{const e=document.createElement('b');titre(e,S.tr);$('load').replaceChildren(e)}const pose=W=>{Wd?.dispose();Wd=W;scene.add(Wd.root);const B=Wd.B;gl.setClearColor(B.vide?C3('#0b0726'):B.water?C3(B.water[0]):B.ground(4,.5,300,300,99));
      hemi.color.set(B.hemi[0]);hemi.groundColor.set(B.hemi[1]);hemi.intensity=B.hemi[2];CMAT.paint.envMapIntensity=CARM.glass.envMapIntensity=B.night?.4:.42;sun.color.set(B.sun[0]);sun.intensity=B.sun[1];
      {const e=document.createElement('b');titre(e,S.tr);$('name').replaceChildren(e)}const q=document.createElement('small'),b=+store.get('vg8-'+T.n);q.textContent=T.s+(b?' · record '+fmt(b):'');$('name').append(q);sp.fill(0);sg.attributes.position.clearUpdateRanges();sg.attributes.position.needsUpdate=true;spawn();views=[];const sig=()=>[...players.keys(),S.bots,S.mode].join(),s0=sig(),fin=()=>{if(!CLI&&sig()!==s0)spawn();warm();$('load').hidden=true;loading=0;if(TEL){TEL.lt=S.tr;TEL.pousse?.()}musique();tell();if(then)then();else if(pend){pend=0;start()}};if(now)return fin();const la=()=>T===t&&loading,pause=()=>new Promise(k=>setTimeout(k,0));
      // programmes graphiques puis images : préparés un par un, sans figer le téléphone
      (async()=>{try{const v=vueType();await Promise.race([gl.compileAsync(scene,v),new Promise(k=>setTimeout(k,4000))]);const X=new Set;scene.traverse(o=>{for(const m of [].concat(o.material||[]))for(const k in m){const x=m[k];if(x&&x.isTexture&&x.image&&!x.isRenderTargetTexture)X.add(x)}});for(const x of X){if(!la())return;gl.initTexture(x);await pause()}}catch{}if(la())fin()})()};
    if(now)pose(buildWorld(T,low));else{const r=prepSol(T.b);requestAnimationFrame(()=>setTimeout(()=>r.then(()=>T===t?buildDoux(t,low,()=>T===t):null).then(W=>{if(!W)return;if(T===t)pose(W);else W.dispose()}),30))}}

  /* voitures */
  const active=()=>[...players.values()].filter(p=>!p.gone);
  function freeCol(want,key){const used=new Set([...players.values()].filter(p=>p.key!==key).map(p=>p.c));if(!used.has(want))return want;for(let i=0;i<8;i++)if(!used.has(i))return i;return want}
  function dress(c){if(c.o3)scene.remove(c.o3);const M=c.M=carMesh(c.m,COL[c.c]);c.o3=new THREE.Group;c.o3.rotation.order='YZX';c.o3.add(M.g);{const h=M.hit,k=new THREE.Mesh(under[0],under[1]);k.scale.set(h.l*2.5,1,h.w*2.7);k.L=h.l*2.5;k.l=h.w*2.7;c.omb=k;k.position.y=.05;c.o3.add(k)}if(!c.bot){c.tag=label(c.n,COL[c.c]);c.tag.position.y=4;c.o3.add(c.tag)}if(Wd?.B.night){const b=new THREE.Mesh(beamG[0],beamG[1]);b.position.y=.14;c.o3.add(b)}scene.add(c.o3)}
  function mk(p,i,bot){const g=slot(T,i);const c={key:p.key,n:p.n,c:p.c,m:p.m,p,bot,x:g.x,z:g.z,y:g.y,a:g.a,vx:0,vz:0,k:((g.k%T.N)+T.N)%T.N,prog:g.k-T.N,st:0,g:0,b:0,slide:0,lat:0,sl:0,best:null,t0:0,fin:null,sk:.86+Math.random()*.13,o:(Math.random()-.5)*10,ex:0,ez:0,hit:0,maxLap:0,stuck:0,far:0,ghost:0,roll:0,sp:0,kx:0,kz:0,spin:0,bump:0,touch:0,px:g.x,pz:g.z,py:g.y,pa:g.a,rx:g.x,rz:g.z,ry:g.y,ra:g.a};dress(c);return c}
  let ros=null,rv=0; // liste des voitures reçue du créateur, et numéro de la grille
  function spawn(){fete3.non();for(const c of cars)scene.remove(c.o3);if(!CLI)rv=(Date.now()%1e8|0)*10+(rv+1)%10;else if(ros){cars=ros.map(([k,n,c,m,bot,sk,o],i)=>{const p=bot?{key:k,n,c,m}:players.get('p'+k),q=mk(p,i,bot);q.sk=sk;q.o=o;return q});return}const L=[...players.values()].slice(0,8);const used=new Set(L.map(p=>p.c)),free=COL.map((_,i)=>i).filter(i=>!used.has(i));
    const want=S.mode==='C'&&S.ph!=='lobby'?0:S.bots;const nb=Math.min(want||(!L.length?4:0),8-L.length);
    const bots=Array.from({length:nb},(_,i)=>({key:'bot'+i,n:BOTN[i],c:free[i%free.length],m:(i+S.n+S.tr)%4}));
    cars=[...bots.map(b=>[b,1]),...L.map(p=>[p,0])].map(([p,b],i)=>mk(p,i,b))}
  function toTrack(c,k,o=0){const p=T.at(k);c.prog+=wrapN(k-c.k);c.k=((k%T.N)+T.N)%T.N;c.x=p.x-Math.sin(p.a)*o;c.z=p.z+Math.cos(p.a)*o;c.y=p.y;c.a=p.a;c.vx=c.vz=c.kx=c.kz=c.spin=c.ex=c.ez=c.h=c.ph=c.G=T.rampe(c.k,0)?.[0]||0;c.air=c.mh=c.pente=0;c.wt=9;c.gl=c.gr=c.ge=c.bo=0;c.stuck=c.far=0;c.ghost=2;c.px=c.x;c.pz=c.z;c.py=c.y;c.pa=c.a}
  // bouton « Replacer » : remet la voiture au milieu de la piste, là où elle est, dans le bon sens et avec un peu d'élan
  function replace(p){if(S.ph!=='race')return;const c=cars.find(c=>c.p===p);if(!c||c.fin!=null||S.t<(c.rt||0))return;c.rt=S.t+1.5;
    // choisit la place la plus dégagée : milieu, gauche ou droite
    const q=T.at(c.k),free=o=>{const x=q.x-Math.sin(q.a)*o,z=q.z+Math.cos(q.a)*o;let m=1e9;for(const d of cars)if(d!==c&&Math.abs(d.y-q.y)<3)m=Math.min(m,Math.hypot(d.x-x,d.z-z));return Math.min(m,9)};
    const o=[0,-4,4].reduce((a,b)=>free(b)>free(a)+.5?b:a);toTrack(c,c.k,o);c.st=0;c.al=14;c.vx=Math.cos(c.a)*12;c.vz=Math.sin(c.a)*12;for(let i=0;i<6;i++)puff(c.x+(Math.random()-.5)*3,c.y+.6,c.z+(Math.random()-.5)*3,0,2,0,.5,1.6,'#ffffff');beep(520,.09,.07,'triangle')}
  const wrapN=d=>{const N=T.N;d=((d%N)+N)%N;return d>N/2?d-N:d};
  function ai(c){const sp=Math.hypot(c.vx,c.vz),q=T.at(c.k+4+Math.round(sp*.14)),tx=q.x-Math.sin(q.a)*c.o,tz=q.z+Math.cos(q.a)*c.o;
    c.st=clamp(wrap(Math.atan2(tz-c.z,tx-c.x)-c.a)*2.6,-1,1);let cu=0;for(let i=2;i<5+sp*.3;i++)cu=Math.max(cu,T.at(c.k+i).c);
    const vt=Math.min(70,(.35+.65*T.grip)*1.45/Math.max(cu,.001))*c.sk;c.g=sp<vt?.93+.07*c.sk:0;c.b=sp>vt*1.15?1:0}
  /* Chocs façon arcade. Hitbox : rectangle orienté, mesuré sur la carrosserie de chaque modèle (M.hit).
     1. séparation immédiate : deux voitures ne se chevauchent jamais ; 2. rebond sec au premier contact ;
     3. recul latéral amorti et légère embardée, sans arrêt net ni tête-à-queue. */
  const reach=(c,nx,nz)=>{const h=c.M.hit,ca=Math.cos(c.a),sa=Math.sin(c.a);return Math.abs(nx*ca+nz*sa)*h.l+Math.abs(-nx*sa+nz*ca)*h.w};
  function overlap(a,b){ // axes séparateurs : renvoie la plus petite pénétration, ou null
    const A=a.M.hit,B=b.M.hit,ca=Math.cos(a.a),sa=Math.sin(a.a),cb=Math.cos(b.a),sb=Math.sin(b.a),X=b.x+cb*B.o-a.x-ca*A.o,Z=b.z+sb*B.o-a.z-sa*A.o;let best=1e9,nx=0,nz=0;
    for(const [x,z] of [[ca,sa],[-sa,ca],[cb,sb],[-sb,cb]]){const d=X*x+Z*z,p=reach(a,x,z)+reach(b,x,z)-Math.abs(d);if(p<=0)return null;if(p<best){best=p;const s=d<0?-1:1;nx=x*s;nz=z*s}}
    return{p:best,nx,nz,s:clamp(X*ca+Z*sa,-A.l,A.l),t:clamp(-X*cb-Z*sb,-B.l,B.l)}}
  // garde toute la carrosserie à l'intérieur des barrières
  function inside(c){const p=T.at(c.k),nx=-Math.sin(p.a),nz=Math.cos(p.a),lat=(c.x-p.x)*nx+(c.z-p.z)*nz,L=LIM+.1-reach(c,nx,nz);if(Math.abs(lat)>L){const o=lat-Math.sign(lat)*Math.max(0,L);c.x-=nx*o;c.z-=nz*o}}
  const coups=new Map(); // dernier choc de chaque paire : un nouveau coup au plus toutes les 0,6 s
  function collide(){const hits=[];for(const c of cars){c.ox=c.x;c.oz=c.z}
    for(let it=0;it<5;it++){let any=0;for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const a=cars[i],b=cars[j];if(Math.abs(a.y-b.y)>3||(a.x-b.x)**2+(a.z-b.z)**2>56)continue;const o=overlap(a,b);if(!o)continue;
        if(a.ghost||b.ghost){if(a.ghost)a.ghost=Math.max(a.ghost,.15);if(b.ghost)b.ghost=Math.max(b.ghost,.15);continue} // reste fantôme tant que la place n'est pas libre
        any=1;if(!it)hits.push([a,b,o]);const m=(o.p+.01)/2;a.x-=o.nx*m;a.z-=o.nz*m;b.x+=o.nx*m;b.z+=o.nz*m}
      if(!any)break;for(const c of cars)inside(c)}
    for(const [a,b,o] of hits){const {nx,nz,s,t}=o,v=(a.vx+a.kx-b.vx-b.kx)*nx+(a.vz+a.kz-b.vz-b.kz)*nz,id=a.key+'|'+b.key,neu=S.t-(coups.get(id)??-9)>.6||S.t<(coups.get(id)??0);coups.set(id,neu?S.t:Math.max(coups.get(id),S.t-.25));
      // vitesse de rapprochement annulée, plus un rebond : franc au premier contact, faible si elles restent côte à côte
      const J=neu?Math.max(0,v)*.74+2.4:Math.max(0,v)*.5;if(J>.01){hit(a,-nx*J,-nz*J,neu?s:0,neu);hit(b,nx*J,nz*J,neu?t:0,neu)}
      if(neu&&v>1.5){const cx=(a.x+b.x)/2,cz=(a.z+b.z)/2,f=Math.min(1,v/14);for(let q=0;q<5+f*9;q++)puff(cx+(Math.random()-.5),a.y+1,cz+(Math.random()-.5),(a.vx+b.vx)*.3+(Math.random()-.5)*14,3+Math.random()*6,(a.vz+b.vz)*.3+(Math.random()-.5)*14,.4,.34,'#ffd27a',1);
        if((!a.bot||!b.bot)&&!(a.hit||b.hit)){beep(90+f*30,.1+f*.06,.09+f*.08,'sawtooth');beep(210,.04,.06,'square')}a.hit=b.hit=.2}
      a.touch=b.touch=.18}
    // la correction de position est absorbée en douceur à l'affichage : plus de tremblement
    for(const c of cars){const X=c.x-c.ox,Z=c.z-c.oz;if(X||Z){c.px+=X;c.pz+=Z;c.ex=clamp(c.ex-X,-.9,.9);c.ez=clamp(c.ez-Z,-.9,.9)}}}
  function hit(c,jx,jz,arm,neu){const ca=Math.cos(c.a),sa=Math.sin(c.a),f=clamp(jx*ca+jz*sa,-15,12),l=clamp(-jx*sa+jz*ca,-13,13);
    c.vx+=ca*f;c.vz+=sa*f;c.kx-=sa*l;c.kz+=ca*l;const m=Math.hypot(c.kx,c.kz);if(m>13){c.kx*=13/m;c.kz*=13/m}
    if(neu){c.al=(c.al||0)*.95;c.spin=clamp(c.spin+arm*l*.016,-.5,.5);c.bump=clamp(c.bump+l*.016,-.14,.14)}}
  const VIT=47;
  // allure visée : la pointe de la voiture en ligne droite, son allure de virage dès que la route tourne (lue un peu en avance)
  const courbe=c=>{let m=0;for(let i=0;i<8;i++)m=Math.max(m,T.at(c.k+i).c);return clamp((m-.01)/.02,0,1)};
  const allure=c=>{const W=VEH[c.m];return lerp(W.vmax,W.vir,courbe(c))*(c.bo>0?lerp(1.34,1.16,courbe(c)):1)*(c.fin!=null?.62:c.bot?.9+(c.sk-.86)*.5:1)};
  /* tremplins : la voiture grimpe la rampe, s'envole au bout, retombe sur la route et se redresse en oscillant.
     Tout est calculé sur chaque écran à partir de la position : rien de plus à envoyer. */
  function saut(c,p,al,vf,dt){const q=T.rampe(c.k,al),G=q?q[0]:0,v=vf*Math.cos(c.a-p.a);c.ph=c.h||0;
    // dos de la rampe pris à contresens : c'est un mur
    if(q&&!c.air&&v<-1&&!(c.G>0)&&G-(c.h||0)>1.3){c.x=c.px;c.z=c.pz;c.vx*=-.4;c.vz*=-.4;c.al=0;c.G=0;return}
    if(!c.air){if((c.h||0)-G>.25){c.air=1e-6;c.vh=clamp(c.mh||0,0,9.5);c.saute=1}else{c.h=G;c.mh=q?q[1]*v:0;c.pente=q?q[1]:0}}
    c.G=G;if(c.air){c.air+=dt;c.vh-=T.g0*dt;c.h+=c.vh*dt;c.pente=clamp(c.vh/Math.max(20,Math.abs(v)),-.34,.34);if(c.h<=G){c.h=G;c.mh=0;c.wt=c.air>.25?0:9;c.wa=clamp(-c.vh/19,.6,1)*(c.st<0||!c.st&&c.o>0?-1:1);c.air=0;c.pose=c.wt===0;if(c.pose){c.al=(c.al||0)*.84;c.vx*=.84;c.vz*=.84}}}}
  /* flaque : la voiture part de travers, glisse vers l'autre côté de la piste, puis se remet droite. Écart total nul : elle repart dans l'axe */
  const GL=.75;
  /* boost : la double flèche jaune lance la voiture pendant BOO secondes */
  const BOO=2.6;
  function boost(c,al,lat,dt){if(c.bo>0)c.bo=Math.max(0,c.bo-dt);if(c.air||c.bo>BOO-.6||c.fin!=null)return;for(const b of T.bo){let d=c.k-b.k;if(d>T.N/2)d-=T.N;else if(d<-T.N/2)d+=T.N;if(d>4||d<-4)continue;if(Math.abs(d*DS+al)<5.4&&Math.abs(lat-b.o)<3.9&&Math.cos(c.a-T.pts[c.k].a)>.3){lance(c);return}}}
  const lance=c=>{c.bo=BOO;c.boT=S.t;c.vif=1};
  function flaque(c,al,lat,vf,dt){if(c.gl>0){c.gl-=dt;const u=1-Math.max(0,c.gl)/GL,e=Math.sin(Math.PI*u)*.15*c.gd;c.a+=e-(c.ge||0);c.ge=e;if(c.gl<=0){c.a-=c.ge;c.ge=0;c.gr=.7}return}
    if(c.gr>0){c.gr-=dt;return}if(c.air||vf<14)return;for(const f of T.fl){let d=c.k-f.k;if(d>T.N/2)d-=T.N;else if(d<-T.N/2)d+=T.N;if(d>3||d<-3)continue;const s=(d*DS+al)/(f.L+.7),o=(lat-f.o)/(f.l+.75);if(s*s+o*o<1){c.gl=GL;c.gd=f.o>0?-1:1;c.ge=0;c.eclab=1;return}}}
  function step(dt,seules){const L0=seules||cars;
    for(const c of L0){c.px=c.x;c.pz=c.z;c.py=c.y;c.pa=c.a}
    const run=S.ph!=='count'&&S.ph!=='garage';
    for(const c of L0){
      if(c.bot||c.p.gone||c.fin!=null)ai(c);else if(S.auto){ // conduite simplifiée : la voiture avance seule, toujours à la même vitesse
        if(S.ph==='lobby'&&!c.p.s)ai(c);else{c.st+=(c.p.s-c.st)*Math.min(1,dt*(c.p.s?55:60));c.g=1;c.b=0;
          c.wrong=Math.abs(wrap(c.a-T.pts[c.k].a))>1.8?(c.wrong||0)+dt:0;if(c.wrong>1.2&&run){toTrack(c,c.k);c.wrong=0}}}
      else{c.st+=(c.p.s-c.st)*Math.min(1,dt*13);c.g=c.p.g;c.b=c.p.b}
      if(c.fin!=null)c.g*=.6;if(!run)c.g=c.b=0;
      const ca=Math.cos(c.a),sa=Math.sin(c.a);let vf=c.vx*ca+c.vz*sa,vl=-c.vx*sa+c.vz*ca;
      let bd=1e9,bi=0;for(let i=-5;i<=5;i++){const p=T.at(c.k+i),d=(p.x-c.x)**2+(p.z-c.z)**2;if(d<bd){bd=d;bi=i}}
      c.k=((c.k+bi)%T.N+T.N)%T.N;c.prog+=bi;
      const p=T.pts[c.k],nx=-Math.sin(p.a),nz=Math.cos(p.a),dx=c.x-p.x,dz=c.z-p.z,lat=dx*nx+dz*nz,al=dx*Math.cos(p.a)+dz*Math.sin(p.a);c.y=p.y+al*p.sl;c.sl=p.sl;c.lat=lat;if(T.bos.length&&!seules)saut(c,p,al,vf,dt);if(run&&!seules){flaque(c,al,lat,vf,dt);boost(c,al,lat,dt)}const pris=c.air?.45:c.gl>0?.75:1; // en l'air, le volant répond moins
     
      const off=Math.abs(lat)>HW+.6;
      if(Math.abs(vf)<2&&c.g&&run){c.stuck+=dt;if(c.stuck>2)toTrack(c,c.k)}else c.stuck=0;
      const W=VEH[c.m];if(S.auto){const V=run?allure(c):0,av=c.al||0;c.al=run?av+(V-av)*Math.min(1,dt*(V>av?c.bo>0?5:(av<W.vir*.94?W.rep:W.acc):2.6)):0;c.ef=run?clamp((V-c.al)/7+.45,.2,1):0;vf+=(c.al-vf)*Math.min(1,dt*7);if(run){c.g=1;c.b=0}}else{c.ef=c.g;vf+=(c.g*39*(W.vmax/51.5)*(1+(W.acc-2.3)*.12*clamp(1-vf/34,0,1))+(c.bo>0?17:0)-(c.b?(vf>1?72:24):0)-p.sl*Math.cos(c.a-p.a)*14)*dt;vf-=vf*(off?1.5:.78)*dt;if(!c.g&&!c.b)vf-=vf*.45*dt}
      const seul=c.bot||c.p.gone||c.fin!=null,easy=S.auto,grip=(c.g?4.4:6.2)*T.grip*W.grip*(easy?2.1:1)*(c.gl>0?.7:1),sl=Math.abs(vl);vl*=Math.exp(-grip*dt);if(!easy)vf+=(sl-Math.abs(vl))*.4*Math.sign(vf||1);c.slide=sl;
      if(easy){c.a+=pris*c.st*W.tour*clamp(vf/9,-1,1)*(1-.3*clamp(vf/50,0,1))*dt;
        // aucun bouton appuyé : la voiture se remet doucement dans l'axe de la route
        if(!seul&&!c.p.s&&run&&vf>4){const d=wrap(T.at(c.k+Math.round(2+vf*.07)).a-c.a);if(Math.abs(d)<1.5)c.a+=clamp(d*2.2,-.5,.5)*(W.aide||1)*dt}}
      else c.a+=pris*c.st*2.7*(W.tour/3.9)*clamp(vf/13,-1,1)*(1-.44*clamp(vf/50,0,1))*dt;
      c.vx=vf*ca-vl*sa;c.vz=vf*sa+vl*ca;c.sp=vf;
      // barrières pleines : la voiture rebondit et frotte
      const L=LIM+.1-reach(c,nx,nz);if(Math.abs(lat)>L){const s=Math.sign(lat),ov=Math.abs(lat)-L,vn=(c.vx*nx+c.vz*nz)*s;c.x-=nx*s*ov;c.z-=nz*s*ov;{const kn=(c.kx*nx+c.kz*nz)*s;if(kn>0){c.kx-=nx*s*kn;c.kz-=nz*s*kn}}if(vn>0){c.vx-=nx*s*vn*1.3;c.vz-=nz*s*vn*1.3;if(S.auto){ // glisse le long de la barrière sans perdre sa vitesse
            const m=Math.hypot(c.vx+nx*s*vn*1.3,c.vz+nz*s*vn*1.3),q=(c.vx*Math.cos(p.a)+c.vz*Math.sin(p.a))>=-2?1:-1;c.vx=Math.cos(p.a)*q*m*.98-nx*s*vn*.2;c.vz=Math.sin(p.a)*q*m*.98-nz*s*vn*.2}
          else{const f=1-Math.min(.35,vn*.013);c.vx*=f;c.vz*=f}const da=wrap(p.a-c.a);if(Math.abs(da)<(S.auto?1.75:1.4))c.a+=da*Math.min(1,dt*(S.auto?9:7));
          if(vn>3&&S.ph!=='count'&&!(c.mur>0)){c.mur=.12;c.al*=1-Math.min(.16,vn*.012)*VEH[c.m].perte;for(let i=0;i<Math.min(9,vn);i++)puff(c.x+nx*s,c.y+.7,c.z+nz*s,c.vx*.4+(Math.random()-.5)*12,3+Math.random()*7,c.vz*.4+(Math.random()-.5)*12,.45,.35,'#ffc24a',1);if(vn>7&&!c.hit&&!c.bot){c.hit=.3;beep(95,.13,.14,'sawtooth')}}}}
      {const e=Math.exp(-dt*4.6);c.x+=(c.vx+c.kx)*dt;c.z+=(c.vz+c.kz)*dt;c.kx*=e;c.kz*=e;c.a+=c.spin*dt;c.spin*=Math.exp(-dt*7);c.bump*=Math.exp(-dt*6);c.touch=Math.max(0,c.touch-dt);c.mur=Math.max(0,(c.mur||0)-dt)}c.ghost=Math.max(0,c.ghost-dt);c.hit=Math.max(0,c.hit-dt);if(c.rec)c.rec=Math.max(0,c.rec-dt);
      if(run&&!CLI){const lap=Math.floor(c.prog/T.N);if(lap>c.maxLap||(!c.t0&&c.prog>=0)){const now=S.t;if(c.t0){const lt=now-c.t0;if(c.best==null||lt<c.best)c.best=lt;
            if(!c.bot&&S.ph==='race'&&!c.p.gone){const r=+store.get('vg8-'+T.n);if(!r||lt<r){store.set('vg8-'+T.n,lt);c.rec=3}beep(880,.1,.08,'triangle')}}
          c.t0=now||1e-6;c.maxLap=Math.max(c.maxLap,lap);if(S.ph==='race'&&S.mode==='R'&&lap>=S.laps&&c.fin==null){c.fin=now;if(!S.first){S.first=now;beep(1046,.4,.15,'triangle')}}}}
    }
    if(!seules)collide();
    // allure unique : après un choc ou un frottement, chacun retrouve aussitôt la vitesse commune
    if(S.auto&&run)for(const c of L0){const m=Math.hypot(c.vx,c.vz);if(m<8||c.fin!=null)continue;const V=c.al,k=(m+(V-m)*Math.min(1,dt*(m>30?14:4)))/m;if(V<8)continue;c.vx*=k;c.vz*=k}
  }
  const rank=()=>S.mode==='C'&&S.ph!=='lobby'?[...cars].sort((a,b)=>(a.best??1e9)-(b.best??1e9)||b.prog-a.prog):[...cars].sort((a,b)=>(a.fin??1e9)-(b.fin??1e9)||b.prog-a.prog);

  /* deux caméras : 1 = plongeante en perspective, 0 = isométrique orthographique. r : droite de l'écran, f : vers la caméra (au sol) */
  const CAMS=[['Proche',50],['Normale',72],['Large',86]],VUE=[{n:'Isométrique',r:[.70710678,-.70710678],f:[.70710678,.70710678],p:PITCH,z:1},{n:'Plongeante',r:[1,0],f:[0,1],p:58*Math.PI/180,z:.88,fov:34}];let views=[];
  function focus(){if(S.ph==='end'&&cars.length)return[ligne(cars[0])];if(TEL){const m=cars.find(c=>c.key===MOI);if(m&&m.fin==null)return[m];if(m&&(m.finT==null||enFete(m)))return[ligne(m)];const A=rank().filter(c=>c.fin==null&&!c.p.gone);return[A.find(c=>!c.bot)||(m&&!A.length?m:A[0])||cars[0]]}const H=cars.filter(c=>!c.bot&&!c.p.gone);const fe=H.find(enFete);let L=H.filter(c=>c.fin==null);if(fe)L=[...L,ligne(fe)];if(!L.length)L=H;if(!L.length)L=[...cars].sort((a,b)=>b.prog-a.prog).slice(0,2);return L}
  // amortissement critique : suivi fluide, sans à-coup
  const damp=(v,k,to,T,dt)=>{const w=2/T,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x),ch=v[k]-to,vk=k+'_',t=((v[vk]||0)+w*ch)*dt;v[vk]=((v[vk]||0)-w*t)*e;v[k]=to+(ch+t)*e};
  function camera(v,L,dt,asp){
    // cadrage : boîte de toutes les voitures suivies, dans le plan de l'écran, avec anticipation
    const V=VUE[S.view],[ra,rb]=V.r,[fa,fb]=V.f,SP=Math.sin(V.p),CP=Math.cos(V.p),Z=CAMS[S.cam][1]*V.z*(L.length===1&&L[0].pres?.94:1);
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,gy=0;for(const c of L){const av=S.ph==='count'||S.ph==='garage'?24:Math.max(0,24-S.t*16),pl=S.plan??.8,px=c.rx+c.vx*pl+Math.cos(c.a)*av,pz=c.rz+c.vz*pl+Math.sin(c.a)*av; // la route devant chaque voiture reste visible
      gy+=c.ry/L.length;for(const [x,y,z] of [[c.rx,c.ry,c.rz],[px,c.ry,pz]]){const r=x*ra+z*rb,u=-(x*fa+z*fb)*SP+y*CP;x0=Math.min(x0,r);x1=Math.max(x1,r);y0=Math.min(y0,u);y1=Math.max(y1,u)}}
    const MAX=180,H=Math.min(MAX,Math.max(Z,y1-y0+26,(x1-x0+34)/asp,Z*.85/asp)),cx=(x0+x1)/2,cy=(y0+y1)/2+(V.fov?H*.03:0);
    if(!v.cam||v.view!==S.view){v.view=S.view;v.cam=V.fov?new THREE.PerspectiveCamera(V.fov,asp,20,1200):new THREE.OrthographicCamera(-1,1,1,-1,1,1400);v.r=cx;v.u=cy;v.h=H;v.gy=gy;v.r_=v.u_=v.h_=v.gy_=0;v.seul=0;v.neuf=1;v.vx=v.vz=0;v.look=new THREE.Vector3}
    if(L.length===1)return suivre(v,L[0],dt,asp,V,Z);
    if(v.seul){v.seul=0;v.r=v.look.x*ra+v.look.z*rb;v.u=-(v.look.x*fa+v.look.z*fb)*SP+v.gy*CP;v.r_=v.vx*ra+v.vz*rb;v.u_=-(v.vx*fa+v.vz*fb)*SP;v.h_=0}
    const large=H>v.h; // on s'éloigne vite, on se rapproche doucement
    damp(v,'r',cx,.38,dt);damp(v,'u',cy,.38,dt);damp(v,'h',H,large?.36:1.6,dt);damp(v,'gy',gy,.5,dt);
    // filet de sécurité : si une voiture touche malgré tout le bord, le champ s'ouvre jusqu'à elle
    {let m=0;for(const c of L){const x=c.rx*ra+c.rz*rb,u=-(c.rx*fa+c.rz*fb)*SP+c.ry*CP;m=Math.max(m,(Math.abs(x-v.r)+7)*2/asp*(V.fov?1.06:1),(Math.abs(u-v.u)+6)*2*(V.fov?1.08:1))}m=Math.min(m,MAX);if(m>v.h){v.h+=Math.min((m-v.h)*Math.min(1,dt*9),v.h*dt*.7);v.h_=Math.max(v.h_||0,0)}}
    const s=-(v.u-v.gy*CP)/SP;vise(v,v.r*ra+s*fa,v.r*rb+s*fb,asp,V)}
  /* une seule voiture à suivre : la caméra est accrochée à elle. Le champ garde la même largeur (pas de zoom qui respire dans les virages) ;
     seul le décalage vers la route à venir glisse, doucement. Un ralentissement de l'appareil déplace donc la voiture et la caméra ensemble. */
  function suivre(v,c,dt,asp,V,Z){const [ra,rb]=V.r,[fa,fb]=V.f,SP=Math.sin(V.p),H=Math.max(Z,Z*.85/asp,Math.min(118,68/asp));
    if(!v.seul){v.seul=1;v.h_=v.gy_=0;v.sx=c.vx;v.sz=c.vz;v.X=c.rx;v.Z=c.rz;v.X_=v.ax=c.vx;v.Z_=v.az=c.vz;v.cx=c.rx;v.cz=c.rz;
      if(v.neuf){v.neuf=0;v.ox=v.oz=null}else{v.ox=v.look.x-c.rx;v.oz=v.look.z-c.rz;v.ox_=v.oz_=0}}
    // changement de cible ou voiture replacée : la caméra repart d'où elle est et glisse jusqu'à elle
    const sx0=v.X+v.X_*dt,sz0=v.Z+v.Z_*dt;if(Math.hypot(c.rx-sx0,c.rz-sz0)>7){v.ox+=v.X-c.rx;v.oz+=v.Z-c.rz;v.ox_=(v.ox_||0)+v.X_-c.vx;v.oz_=(v.oz_||0)+v.Z_-c.vz;v.X=c.rx;v.Z=c.rz;v.X_=v.sx=v.ax=c.vx;v.Z_=v.sz=v.az=c.vz;v.cx=c.rx;v.cz=c.rz}
    // gomme les chocs, sans retard ; une image longue est découpée en petits pas, le long du trajet de la voiture
    const n=Math.max(1,Math.ceil(dt/.009)),q=dt/n,e=1-Math.exp(-q*7),T1=.13,x0=v.cx??c.rx,z0=v.cz??c.rz,ax=v.ax??c.vx,az=v.az??c.vz;for(let i=1;i<=n;i++){const u=i/n;v.sx+=(lerp(ax,c.vx,u)-v.sx)*e;v.sz+=(lerp(az,c.vz,u)-v.sz)*e;damp(v,'X',lerp(x0,c.rx,u)+v.sx*T1,T1,q);damp(v,'Z',lerp(z0,c.rz,u)+v.sz*T1,T1,q)}v.cx=c.rx;v.cz=c.rz;v.ax=c.vx;v.az=c.vz;
    damp(v,'h',H,.9,dt);damp(v,'gy',c.ry,.4,dt);
    const av=(S.ph==='count'||S.ph==='garage'?24:Math.max(0,24-S.t*16))*.5,dx=v.sx*.24+Math.cos(c.a)*av,dz=v.sz*.24+Math.sin(c.a)*av,mr=v.h*asp*.17,mf=v.h/SP*.11,R=dx*ra+dz*rb,F=dx*fa+dz*fb,k=1/Math.max(1,Math.hypot(R/mr,F/mf)),h=V.fov?v.h*.03/SP:0,tr=R*k,tf=F*k-h,X=tr*ra+tf*fa,Y=tr*rb+tf*fb;
    if(v.ox==null){v.ox=X;v.oz=Y;v.ox_=v.oz_=0}damp(v,'ox',X,.75,dt);damp(v,'oz',Y,.75,dt);v.vx=v.X_+v.ox_;v.vz=v.Z_+v.oz_;vise(v,v.X+v.ox,v.Z+v.oz,asp,V)}
  function vise(v,x,z,asp,V){const [fa,fb]=V.f,SP=Math.sin(V.p),CP=Math.cos(V.p);v.look.set(x,v.gy,z);const c=v.cam,D=V.fov?v.h/2/Math.tan(V.fov*Math.PI/360):520;c.position.set(v.look.x+fa*CP*D,v.look.y+SP*D,v.look.z+fb*CP*D);c.up.set(0,1,0);c.lookAt(v.look);
    if(V.fov)c.aspect=asp;else{c.top=v.h/2;c.bottom=-v.h/2;c.right=v.h*asp/2;c.left=-c.right}c.updateProjectionMatrix();
  }
  // écran commun : un joueur trop loin derrière est ramené dans le groupe
  const PJ=new THREE.Vector3();
  function gather(dt){if(TEL||S.ph!=='race'||S.split||S.mode==='C'||S.t<4)return;const H=cars.filter(c=>!c.bot&&!c.p.gone&&c.fin==null),m=views[0]?.cam;if(H.length<2||!m)return;const lead=Math.max(...H.map(c=>c.prog)),ld=H.find(c=>c.prog===lead);
    // dès que quelqu'un sort du cadre (devant ou derrière), c'est le dernier qui revient dans le groupe
    let dehors=0;for(const c of H){PJ.set(c.rx,c.ry+1,c.rz).project(m);c.hors=Math.abs(PJ.x)>.99||Math.abs(PJ.y)>.99;if(c.hors)dehors=1}const der=H.reduce((a,b)=>b.prog<a.prog?b:a);
    for(const c of H){if(c!==ld&&lead-c.prog>20&&(c.hors||dehors&&c===der)){c.far+=dt;if(c.far>.3){toTrack(c,ld.k-14,(Math.random()-.5)*10);const v=ld.sp||VIT;c.al=v;c.vx=Math.cos(c.a)*v;c.vz=Math.sin(c.a)*v;puff(c.x,c.y+1,c.z,0,2,0,.7,6,'#ffffff')}}else c.far=0}}
  let mix=1;
  /* avant le départ : des flèches s'allument l'une après l'autre dans le sens de la course */
  const sens=(()=>{const sh=new THREE.Shape;[[-1.5,-3.4],[.5,-3.4],[2.6,0],[.5,3.4],[-1.5,3.4],[.6,0]].forEach((p,i)=>i?sh.lineTo(...p):sh.moveTo(...p));const g=new THREE.ShapeGeometry(sh);g.rotateX(-PI/2);const L=[0,1,2,3].map(()=>{const o=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:'#ffe14a',transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,side:THREE.DoubleSide}));o.visible=false;o.renderOrder=2;scene.add(o);return o});
    return()=>{const on=(S.ph==='count'||S.ph==='race'&&S.t<.7)&&!!T;L.forEach((o,i)=>{o.visible=on;if(!on)return;const p=T.at(3+i*3);o.position.set(p.x,p.y+.14,p.z);o.rotation.set(0,-p.a,0);o.material.opacity=(.25+.75*Math.max(0,1-((time*1.9-i*.25)%1+1)%1*1.5))*(S.ph==='race'?1-S.t/.7:1)})}})();
  /* arrivée, dans le décor : deux drapeaux à damier derrière la ligne et des confettis au passage de chaque joueur */
  const fete3=(()=>{const NC=640,g=new THREE.PlaneGeometry(.62,.9),cm=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),NC),P=Array.from({length:NC},()=>({v:0})),m4=new THREE.Matrix4,q4=new THREE.Quaternion,eu=new THREE.Euler,v3=new THREE.Vector3,s3=new THREE.Vector3;
    cm.frustumCulled=false;cm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);cm.visible=false;for(let i=0;i<NC;i++)cm.setColorAt(i,C3(COL[(i*5+(i>>3)*3+(i>>1))%8]));scene.add(cm);
    const tx=document.createElement('canvas');tx.width=128;tx.height=80;{const x=tx.getContext('2d');for(let i=0;i<8;i++)for(let j=0;j<5;j++){x.fillStyle=(i+j)&1?'#fff':'#15131d';x.fillRect(i*16,j*16,16,16)}}const map=new THREE.CanvasTexture(tx);map.colorSpace=THREE.SRGBColorSpace;map.magFilter=THREE.NearestFilter;
    const mats=[new THREE.MeshLambertMaterial({color:'#f2e6c8'}),new THREE.MeshLambertMaterial({color:'#ffc93a'})],D=[0,1].map(()=>{const o=new THREE.Group,h=new THREE.Mesh(new THREE.CylinderGeometry(.24,.3,15,8),mats[0]),b=new THREE.Mesh(new THREE.SphereGeometry(.55,10,8),mats[1]),pg=new THREE.PlaneGeometry(10,6.4,20,4);h.position.y=7.5;b.position.y=15.3;pg.translate(5,0,0);pg.setAttribute('color',new THREE.BufferAttribute(new Float32Array(pg.attributes.position.count*3),3));const t=new THREE.Mesh(pg,new THREE.MeshBasicMaterial({map,vertexColors:true,side:THREE.DoubleSide}));t.position.y=11.6;t.frustumCulled=false;h.castShadow=true;o.add(h,b,t);o.visible=false;scene.add(o);return{o,t,u:pg.attributes.position.array.slice()}});
    let haut=0,on=0,age=9,tir=0,mot=null,coul='#ffffff',ici=null;
    // les drapeaux restent hors de la piste, et la toile part toujours du côté opposé à la route
    const place=()=>{const V=VUE[S.view],p=T.at(5);D.forEach((d,i)=>{const s=i?1:-1,nx=-Math.sin(p.a)*s,nz=Math.cos(p.a)*s,pres=Math.max(0,nx*V.f[0]+nz*V.f[1]),L=LIM+3+pres*13;d.o.position.set(p.x+nx*L,p.y-.4,p.z+nz*L);d.o.rotation.y=Math.atan2(-V.r[1],V.r[0]);d.sx=nx*V.r[0]+nz*V.r[1]>=0?1:-1;d.b=[p.x+nx*(LIM+1),p.y+1,p.z+nz*(LIM+1),-nx,-nz]})};
    // confettis tirés au ras des barrières : ils retombent et restent couchés sur la piste, les voitures les soulèvent
    let ni=0;const sol=(p,x,z)=>{let bd=1e9,y=p.sy;for(let k=p.ks-3;k<=p.ks+3;k++){const q=T.at(k),d=(q.x-x)**2+(q.z-z)**2;if(d<bd){bd=d;y=q.y;p.kn=k}}p.ks=p.kn;return y},
      canon=()=>{const r=Math.random;for(let i=0;i<120;i++){const p=P[ni=(ni+1)%NC],k=1+r()*15|0,q=T.at(k),s=i&1?1:-1,nx=-Math.sin(q.a)*s,nz=Math.cos(q.a)*s,h=3+r()*21,l=(r()-.4)*13;p.v=1;p.pose=0;p.ks=k;p.sy=q.y;p.x=q.x+nx*(LIM-.4);p.z=q.z+nz*(LIM-.4);p.y=q.y+.8;p.vx=-nx*h+Math.cos(q.a)*l;p.vz=-nz*h+Math.sin(q.a)*l;p.vy=7+r()*9;p.a=r()*6;p.w=(r()-.5)*16;p.k=1.05+r()*.6;p.o=r()*6.28}};
    return{ // une nouvelle arrivée coupe la précédente : chacun a son moment
      go(c,rang){ici=c;if(!on){place();on=1}age=0;tir=0;cm.visible=true;if(mot)scene.remove(mot);mot=rang?label((rang===1?'1er':rang+'e')+' '+c.n,COL[c.c]):null;if(mot)scene.add(mot)},
      non(){on=haut=0;age=9;cm.visible=false;for(const d of D)d.o.visible=false;for(const p of P)p.v=0;if(mot){scene.remove(mot);mot=null}},
      pas(dt){if(!on)return;haut=Math.min(1,haut+dt/.4);age+=dt;const e=1-(1-haut)**3;
        for(const d of D){d.o.visible=true;d.o.scale.set(d.sx*1.75,Math.max(.01,e*1.6),1.75);const a=d.t.geometry.attributes,p=a.position.array,c=a.color.array;for(let i=0;i<p.length;i+=3){const x=d.u[i],f=x*.72-time*7.5+d.sx,k=Math.min(1,x/4);p[i]=x*.97;p[i+1]=d.u[i+1]+Math.sin(f)*.75*k-x*.05;p[i+2]=Math.cos(f)*.6*k;c[i]=c[i+1]=c[i+2]=.82-Math.cos(f)*.18*k}a.position.needsUpdate=a.color.needsUpdate=true}
        if(tir<2&&age>[.02,.45][tir]){tir++;canon()}
        if(mot&&views[0]?.cam){const v=views[0],c=v.cam,asp=c.aspect||c.right/c.top,z=Math.min(1,age/.25),V=VUE[S.view],l=Math.min(v.h*.5,v.h*asp*.8)*z,u=v.h*.13/Math.sin(V.p);mot.visible=age<2.3;mot.position.set(v.look.x-V.f[0]*u,v.gy+5,v.look.z-V.f[1]*u);mot.scale.set(l,l/4,1);mot.material.depthTest=false;mot.renderOrder=20}
        if(!cm.visible)return;const fr=Math.exp(-dt*1.9);let ch=0;P.forEach((p,i)=>{if(p.v<=0){if(p.v===0){p.v=-1;m4.makeScale(0,0,0);cm.setMatrixAt(i,m4);ch=1}return}
          if(p.pose){for(const c of cars){const dx=p.x-c.x,dz=p.z-c.z;if(c.sp>9&&dx*dx+dz*dz<5&&Math.random()<.3){const r=Math.random;p.pose=0;p.vx=c.vx*.35+(r()-.5)*9;p.vz=c.vz*.35+(r()-.5)*9;p.vy=2+r()*5;p.y+=.1;p.w=(r()-.5)*16;break}}if(p.pose)return}
          ch=1;p.vx*=fr;p.vz*=fr;p.vy=p.vy*fr-17*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.a+=p.w*dt;const y=sol(p,p.x,p.z)+.1+(i%7)*.012;if(p.y<=y&&p.vy<0){p.y=y;p.pose=1}
          m4.compose(v3.set(p.x,p.y,p.z),q4.setFromEuler(p.pose?eu.set(-Math.PI/2,0,p.o):eu.set(p.a,p.a*.6+i,p.a*.4)),s3.set(p.k,p.k,p.k));cm.setMatrixAt(i,m4)});if(ch)cm.instanceMatrix.needsUpdate=true},
      chauffe(o){cm.visible=o;for(const d of D)d.o.visible=o},get age(){return age}}})();
  // caméra posée sur la ligne pendant la fête
  const ligne=c=>{const p=T.at(8),o=Object.create(c);o.rx=p.x;o.ry=p.y;o.rz=p.z;o.vx=o.vz=0;o.pres=1;return o};
  const FETE_S=2.4,enFete=c=>c.fin!=null&&c.finT!=null&&time-c.finT<FETE_S;
  function animate(dt){
    if(S.ph==='race')for(const c of cars)if(c.fin!=null&&c.finT==null){c.finT=time;if(!c.bot&&!c.p.gone){fete3.go(c,rank().indexOf(c)+1);if(!TEL||c.key===MOI)[523,659,784,1046].forEach((f,i)=>setTimeout(()=>beep(f,i>2?.5:.14,.12,'triangle'),i*95))}}
    fete3.pas(dt);
    for(const c of cars){c.ex*=Math.exp(-dt*15);c.ez*=Math.exp(-dt*15);c.rx=lerp(c.px,c.x,mix)+c.ex;c.rz=lerp(c.pz,c.z,mix)+c.ez;c.ry=lerp(c.py,c.y,mix)+lerp(c.ph||0,c.h||0,mix);c.ra=c.pa+wrap(c.a-c.pa)*mix;if(CLI&&c.nx!==undefined){const e=Math.max(0,1-Math.min(8,18/(Math.hypot(c.nx,c.nz)+.01)+.6)*dt);c.nx*=e;c.nz*=e;c.na*=Math.exp(-dt*8);c.rx+=c.nx;c.rz+=c.nz;c.ra+=c.na}
      const o=c.o3,M=c.M,p=T.pts[c.k];o.position.set(c.rx,c.ry+.03,c.rz);c.wt=(c.wt??9)+dt;const osc=c.wt<1.9?Math.sin(c.wt*11)*Math.exp(-c.wt*2.1)*c.wa:0,route=Math.atan(c.sl)*Math.cos(c.a-p.a),pv=route+Math.atan(c.pente||0)*Math.cos(c.a-p.a);c.pv=(c.pv??pv)+(pv-(c.pv??pv))*Math.min(1,dt*(c.air?6:18));
      const derap=c.gl>0?Math.sin((1-c.gl/GL)*Math.PI*2.5)*.3*c.gd*Math.min(1,c.gl*4):0;c.dr=(c.dr||0)+(derap-(c.dr||0))*Math.min(1,dt*16);o.rotation.set(0,-c.ra-osc*.31-c.dr,c.pv);
      if(c.eclab){c.eclab=0;const F=(window.FLAQ_?.[T.b]||['#1a1826','#7a3f86']);for(let i=0;i<14;i++)puff(c.rx+(Math.random()-.5)*2.6,c.ry+.4,c.rz+(Math.random()-.5)*2.6,c.vx*.35+(Math.random()-.5)*13,3+Math.random()*5,c.vz*.35+(Math.random()-.5)*13,.55,.42,F[i%2],1);if(TEL?c.key===MOI:!c.bot){beep(310,.28,.07,'sawtooth');beep(205,.4,.06,'triangle');if(TEL)try{navigator.vibrate?.([20,30,20])}catch{}}}
      if(c.vif){c.vif=0;for(let i=0;i<12;i++)puff(c.rx-Math.cos(c.ra)*2.6,c.ry+.6,c.rz-Math.sin(c.ra)*2.6,c.vx*.3-Math.cos(c.ra)*9+(Math.random()-.5)*9,1+Math.random()*4,c.vz*.3-Math.sin(c.ra)*9+(Math.random()-.5)*9,.5,.36,i%2?'#ffd21f':'#ff7a1a',1);if(TEL?c.key===MOI:!c.bot){if(S.snd)MOT.boost();if(TEL)try{navigator.vibrate?.([20,20,60])}catch{}}}
      {const f=M.flam,b=c.bo>0?Math.min(1,c.bo*2.2,(BOO-c.bo)*9+.2):0;f.visible=b>0;if(b)f.scale.set(b*(.8+Math.random()*.45),.85+Math.random()*.3,1)}
      if(c.omb){const g=c.air?Math.max(0,c.h-(c.G||0)):0;c.omb.position.y=.09-g;c.omb.rotation.z=route-c.pv;const e=1-Math.min(.45,g*.13);c.omb.scale.set(c.omb.L*e,1,c.omb.l*e)}
      M.g.scale.setScalar(1.16*(1+(c.air?Math.max(0,c.h-c.G):0)*.035)); // vue d'en haut : grossir un peu aide à sentir la hauteur
      const moi=TEL?c.key===MOI:!c.bot;
      if(c.saute){c.saute=0;for(let i=0;i<5;i++)puff(c.rx-Math.cos(c.ra)*2,c.ry+.2,c.rz-Math.sin(c.ra)*2,(Math.random()-.5)*5,1+Math.random()*2,(Math.random()-.5)*5,.5,1.1,'#ffffff');if(moi){beep(190,.22,.06,'triangle');beep(290,.3,.045,'triangle')}}
      if(c.pose){c.pose=0;for(let i=0;i<18;i++){const a=i*.7;puff(c.rx+Math.cos(a)*1.6,c.ry+.25,c.rz+Math.sin(a)*1.6,Math.cos(a)*6+c.vx*.2,1+Math.random()*1.6,Math.sin(a)*6+c.vz*.2,.6,1.5,['egypte','dubai'].includes(T.b)?'#ffe6bc':'#ffffff')}if(moi){beep(68,.2,.3,'triangle');beep(120,.07,.12,'square');if(TEL)try{navigator.vibrate?.(35)}catch{}}}
      o.visible=!c.ghost||Math.floor(c.ghost*9)%2===0;
      c.roll+=(-c.st*clamp(c.sp/45,0,1)*.11-c.roll)*Math.min(1,dt*9);M.body.rotation.x=c.roll+c.bump+osc*.13;const pit=(c.g?.022:0)-(c.b?.05:0);M.body.rotation.z+=(pit-M.body.rotation.z)*Math.min(1,dt*8);M.body.position.y=(c.wt<.8?-.17*Math.exp(-c.wt*7)*Math.cos(c.wt*17):0)+Math.sin(time*31+c.o)*.008*Math.min(1,c.sp/10+.4);
      for(const w of M.wh){w.q.rotation.z-=c.sp*dt/w.r;w.p.position.y=w.r-(c.air?.16:0);if(w.f)w.p.rotation.y=-c.st*.48+osc*.55+c.dr*1.2}
      const v=Math.abs(c.sp),ca=Math.cos(c.ra),sa=Math.sin(c.ra);if(!c.air&&(c.slide>4||c.gl>0||c.wt<1||(c.b&&v>18)||(c.g&&v>2&&v<11&&S.ph==='race'))&&(c.trc=(c.trc||0)+dt)>.012){const dt=Math.min(.06,c.trc);c.trc=0;
        for(const s of [-.95,.95]){const x=c.rx-ca*1.9-sa*s,z=c.rz-sa*1.9+ca*s;const l=Math.hypot(c.vx,c.vz)*dt+.1,a=Math.atan2(c.vz,c.vx),ux=Math.cos(a)*l,uz=Math.sin(a)*l,wx=-Math.sin(a)*.17,wz=Math.cos(a)*.17,pk=T.pts[c.k],yy=(X,Z)=>pk.y+((X-pk.x)*Math.cos(pk.a)+(Z-pk.z)*Math.sin(pk.a))*pk.sl+.06,y=yy(x,z),y2=yy(x-ux,z-uz),i=si*18;sp.set([x+wx,y,z+wz,x-wx,y,z-wz,x-ux-wx,y2,z-uz-wz,x+wx,y,z+wz,x-ux-wx,y2,z-uz-wz,x-ux+wx,y2,z-uz+wz],i);sg.attributes.position.addUpdateRange(i,18);si=(si+1)%NS;
          if(Math.random()<dt*(v<11?9:28))puff(x,c.ry+.3,z,-ca*3+c.vx*.05+(Math.random()-.5)*2,1.2+Math.random(),-sa*3+c.vz*.05+(Math.random()-.5)*2,1.05,1.35,['egypte','dubai'].includes(T.b)?'#ffe6bc':'#ffffff')}sg.attributes.position.needsUpdate=true}}
    let nv=0;for(let i=0;i<NP;i++){const p=puffs[i];if(p.l<=0){pS[i]=0;pC[i*4+3]=0;continue}nv++;p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.add)p.vy-=20*dt;const f=Math.max(0,p.l/p.L);pP[i*3]=p.x;pP[i*3+1]=p.y;pP[i*3+2]=p.z;pC[i*4]=p.c.r;pC[i*4+1]=p.c.g;pC[i*4+2]=p.c.b;pC[i*4+3]=p.add?Math.min(1,f*1.3):.34*Math.min(1,f*1.3)*Math.min(1,(1-f)*5);pS[i]=p.add?p.r*1.5:p.r*(1+(1-f)*2.4)}
    if(nv||nvA)pg.attributes.position.needsUpdate=pg.attributes.c.needsUpdate=pg.attributes.s.needsUpdate=true;nvA=nv;
  }
  const lD=new THREE.Vector3,lX=new THREE.Vector3,lY=new THREE.Vector3,lT=new THREE.Vector3;
  let nvA=1,pair=0; // appareil lent : ombres recalculées une image sur deux
  function render(dt){
    if(!Wd)return;const w=cv.width,h=cv.height;if(!w||!h)return;if(S.pod){gl.shadowMap.needsUpdate=true;S.pod.render(gl,dt,w,h,dpr,!$('res').hidden);if(S.pod.t>S.pod.fin+7&&$('res').hidden){$('podt').hidden=true;$('res').hidden=false;TEL?.pousse?.();TEL?.vu?.()}if(ac)MOT.maj([],0);return}time+=dt;animate(dt);sens();
    const H=cars.filter(c=>!c.bot&&!c.p.gone),n=S.split&&S.ph!=='lobby'&&H.length>1&&H.length<5?H.length:1,cols=n>1?(n===2&&w<h?1:2):1,rows=Math.ceil(n/cols);
    while(views.length<n)views.push({});views.length=n;const B=Wd.B;
    for(let i=0;i<n;i++){const v=views[i],W=w/cols*(n===3&&i===2?2:1),Q0=h/rows,X=(i%cols)*w/cols,Y=h-Q0*((i/cols|0)+1);camera(v,n>1?[H[i]]:focus(),dt,W/Q0);
      const nR=Math.max(v.h*.95,v.h*W/Q0*.62)*(S.view?1.18:1)+10;if(!v.R||nR>v.R||nR<v.R*.6)v.R=Math.ceil(nR*1.12/12)*12;const R=v.R,c=sun.shadow.camera;if(c.right!==R){c.left=c.bottom=-R;c.right=c.top=R;c.near=10;c.far=420;c.updateProjectionMatrix()}
      const g=R*2/sun.shadow.mapSize.x;lD.set(...B.sun[2]).normalize();lX.set(0,1,0).cross(lD).normalize();lY.copy(lD).cross(lX);lT.set(v.look.x,v.gy,v.look.z);const e1=lT.dot(lX),e2=lT.dot(lY);lT.addScaledVector(lX,Math.round(e1/g)*g-e1).addScaledVector(lY,Math.round(e2/g)*g-e2);sun.target.position.copy(lT);sun.position.copy(lT).addScaledVector(lD,190);
      pm.uniforms.k.value=Q0/v.h;
      VU.t.value=time;VU.k.value=Q0/v.h;VU.look.value.copy(v.look);if(i===0)for(const f of Wd.anim)f(time,v.cam.position,v.look);
      {const k=v.h/50,V=VUE[S.view],SP=Math.sin(V.p),CP=Math.cos(V.p),fait=[];for(const q of [...cars].sort((a,b)=>a.key<b.key?-1:1))if(q.tag){const X=q.rx*V.r[0]+q.rz*V.r[1],Y=-(q.rx*V.f[0]+q.rz*V.f[1])*SP+q.ry*CP,w=k*(.9+q.n.length*.42);let n=0;while(n<4&&fait.some(e=>Math.abs(e[0]-X)<(e[2]+w)/2&&Math.abs(e[1]-Y-n*k*.95)<k*.9))n++;fait.push([X,Y+n*k*.95,w]);const but=n*k*.95/CP;q.tl=(q.tl||0)+(but-(q.tl||0))*Math.min(1,dt*7);q.tag.scale.set(6.2*k,1.55*k,1);q.tag.position.y=3.1+k*.8+q.tl}}
      const pr=dpr;gl.setViewport(X/pr,Y/pr,W/pr,Q0/pr);gl.setScissor(X/pr+(X?1:0),Y/pr+(Y?1:0),W/pr-(X?1:0),Q0/pr-(Y?1:0));if(!gl.shadowMap.autoUpdate&&(pair^=1))gl.shadowMap.needsUpdate=true;gl.render(scene,v.cam)}
    // un moteur par joueur (quatre au plus), à la voix de sa voiture
    if(ac){const L=[...new Set(TEL?focus():[...focus(),...H])].filter(c=>!c.p.gone).slice(0,4);MOT.maj(L.map(c=>({k:c.key,m:c.m,v:clamp(Math.abs(c.sp)/VEH[c.m].vmax,0,1.02),e:S.ph==='count'?(Math.sin(time*5+c.o)>.2?.35:.05):c.ef||0,g:clamp((c.slide-(c.m===1?3:7))/12,0,1)})),S.snd&&!S.pa&&(S.ph==='race'||S.ph==='count'))}
  }
  let cadre='';
  function layout(){const r=$('wrap').getBoundingClientRect();if(!r.width||!r.height)return;dpr=Math.max(.6,Math.min(devicePixelRatio||1,2,Math.sqrt((low?.95e6:2.1e6)/(r.width*r.height)))*q2);const c=[r.width,r.height,dpr].join();if(c===cadre)return;cadre=c;gl.setPixelRatio(dpr);gl.setSize(r.width,r.height,false)}
  let q2=clamp(+store.get('vg-q46')||(low?.84:1),.55,1); // niveau d'image retenu : pas de nouveau réglage, donc pas d'à-coup, à la partie suivante
  if(low||q2<=.9)gl.shadowMap.autoUpdate=false;

  /* tableau de course, reconstruit seulement quand le texte change */
  let hudKey='';
  /* carte du circuit : tracé préparé une fois, puis un rond par voiture. Même orientation que la caméra. */
  const cx2=$('carte').getContext('2d'),fond=document.createElement('canvas');let cle='',CP=null,cpas=0;
  function carte(){const el=$('carte'),on=S.ph==='count'||S.ph==='race';if(el.hidden===on)el.hidden=!on;if(!on||!T||(cpas=(cpas+1)%(TEL?4:2)))return;
    const st=$('wrap').clientWidth,sh=$('wrap').clientHeight,B=TEL?Math.round(clamp(Math.min(st,sh)*.31,96,170)):Math.round(clamp(Math.min(st*.22,sh*.4),108,380)),V=VUE[S.view],px=Math.min(2,devicePixelRatio||1),k=[S.tr,S.view,B,px].join();
    const X=(x,z)=>x*V.r[0]+z*V.r[1],Y=(x,z)=>x*V.f[0]+z*V.f[1];
    if(k!==cle){cle=k;const Q=T.pts.map(p=>[X(p.x,p.z),Y(p.x,p.z),p.et]),xs=Q.map(q=>q[0]),ys=Q.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),m=B*.09,e=(B-2*m)/Math.max(x1-x0,y1-y0),w=Math.round((x1-x0)*e+2*m),h=Math.round((y1-y0)*e+2*m);
      CP={x0,y0,e,m,B,px};el.width=fond.width=w*px;el.height=fond.height=h*px;el.style.width=w+'px';el.style.height=h+'px';
      const c=fond.getContext('2d'),P=q=>[(q[0]-x0)*e+m,(q[1]-y0)*e+m],N=Q.length,l=B*.036;c.setTransform(px,0,0,px,0,0);c.lineJoin='round';
      const trait=(a,b,cap)=>{const L=[];for(let i=a;i<=b;i++)L.push(P(Q[i%N]));for(const [q,o] of [['#1d1a2b',l+B*.016],['#ffffff',l]]){c.lineCap=q==='#ffffff'?'round':cap;c.strokeStyle=q;c.lineWidth=o;c.beginPath();L.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke()}};
      trait(0,N,'round');for(let i=0;i<N;i++)if(Q[i][2]&&!Q[(i+N-1)%N][2]){let j=i;while(Q[(j+1)%N][2]&&j<i+N)j++;trait(i,j,'butt')} // les étages passent par-dessus
      const a=P(Q[0]),b=P(Q[2]),g=Math.atan2(b[1]-a[1],b[0]-a[0]),u=l*.42;c.save();c.translate(...a);c.rotate(g);for(let i=0;i<2;i++)for(let j=-2;j<2;j++){c.fillStyle=(i+j)&1?'#fff':'#1d1a2b';c.fillRect((i-1)*u,j*u,u,u)}c.restore()}
    // une voiture passe derrière la carte : la carte s'efface pour la laisser voir
    if(!TEL&&views.length===1&&views[0].cam){let d=0;const X0=el.offsetLeft-16,Y0=el.offsetTop-16,X1=X0+el.offsetWidth+32,Y1=Y0+el.offsetHeight+32;for(const c of cars)if(!c.bot&&!c.p.gone){PJ.set(c.rx,c.ry+1,c.rz).project(views[0].cam);const a=(PJ.x+1)/2*st,b=(1-PJ.y)/2*sh;if(a>X0&&a<X1&&b>Y0&&b<Y1)d=1}if(!TEL&&fete3.age<2.4)d=1;el.classList.toggle('efface',!!d)}else el.classList.remove('efface');
    const {x0,y0,e,m}=CP;cx2.setTransform(1,0,0,1,0,0);cx2.clearRect(0,0,el.width,el.height);cx2.drawImage(fond,0,0);cx2.setTransform(px,0,0,px,0,0);cx2.textAlign='center';cx2.textBaseline='middle';
    for(const c of rank().reverse().sort((a,b)=>(b.bot?1:0)-(a.bot?1:0))){const x=(X(c.rx,c.rz)-x0)*e+m,y=(Y(c.rx,c.rz)-y0)*e+m,R=B*(c.bot?.026:.045);cx2.globalAlpha=c.p.gone?.4:1;cx2.beginPath();cx2.arc(x,y,R,0,7);cx2.fillStyle=COL[c.c];cx2.fill();cx2.lineWidth=B*.011;cx2.strokeStyle='#1d1a2b';cx2.stroke();
      if(!c.bot){cx2.fillStyle='#1d1a2b';cx2.font='800 '+(R*1.35)+'px Outfit,sans-serif';cx2.fillText([...(c.n||'?')][0].toUpperCase(),x,y+R*.08)}}cx2.globalAlpha=1}
  function hud(){if(S.ph==='lobby'||S.ph==='garage')return;const R=rank(),rows=R.map((c,i)=>[c.c,i+1,c.n,S.mode==='C'?fmt(c.best):c.fin!=null?'arrivé':Math.max(1,Math.min(S.laps,c.maxLap+1))+'/'+S.laps,c.rec?1:0]);
    const left=S.mode==='C'?Math.max(0,150-S.t):S.first?Math.max(0,30-(S.t-S.first)):null,k=JSON.stringify(rows)+(left==null?'':Math.ceil(left))+S.view+'/'+S.cam+S.ph+S.split;
    const F=focus();$('spd').textContent=F.length===1&&!F[0].bot&&S.ph==='race'?Math.round(Math.abs(F[0].sp)*3)+' km/h':'';
    if(k===hudKey)return;hudKey=k;const h=$('hud');h.textContent='';
    for(const r of rows){const d=document.createElement('div');d.className='p';const i=document.createElement('i');i.style.background=COL[r[0]];i.textContent=r[1];const f=document.createElement('u');f.className='dam';d.append(i,r[2]+' ',f,r[4]?'record !':r[3]);if(S.mode==='C')f.remove();h.append(d)}
    if(left!=null&&S.ph==='race'){const d=document.createElement('b');d.textContent=Math.ceil(left)+' s';h.append(d)}
    const e=document.createElement('div');e.className='e';const b=(t,f)=>{const q=document.createElement('button');q.textContent=t;q.onclick=f;e.append(q)};if(!leader()){b('Caméra '+VUE[S.view].n.toLowerCase(),nextView);b('Zoom '+CAMS[S.cam][0].toLowerCase(),nextCam)}if(!TEL&&(S.ph==='race'||S.ph==='count'))b('Pause',()=>pause(!S.pa));if(solo&&S.ph==='race')b('Replacer',()=>replace(players.get('touch')));b('Quitter',()=>lobby());h.append(e)}
  const nextView=()=>{S.view=S.view?0:1;store.set('vg-view',S.view);sync()};const nextCam=()=>{S.cam=(S.cam+1)%3;sync()};
  // une partie = plusieurs manches ; les points s'additionnent jusqu'au podium final
  const coupeFinie=()=>S.n>=S.man;
  let hq=0,res0=null;
  function tell(){if(CLI)return;const s={};rank().forEach((c,i)=>{if(!c.bot)s[c.key]=[i+1,Math.min(S.laps,c.maxLap+1),c.p.c,c.fin!=null?1:0,S.champ.get(c.key)||0,c.p.m]});for(const p of active())if(p.tel&&!s[p.key])s[p.key]=[0,0,p.c,0,S.champ.get(p.key)||0,p.m,1];const L=leader(),msg={r:'host',hq:++hq,...(TEL?{tel:1,rv,cd:S.cd,fn:S.ph==='end'?res0:null,jr:active().map(p=>[p.n,p.c]),R:['count','race','end'].includes(S.ph)?cars.map(c=>[c.key,c.n,c.c,c.m,c.bot?1:0,+c.sk.toFixed(3),+c.o.toFixed(2)]):null}:{}),t:born,gi:S.gi||0,nx:S.nx|0,go:S.go?1:0,pr:S.pr,pa:S.pa|0,pn:S.pn||'',ver:VER,tk:active().map(p=>p.c),ld:L?L.key:'',ln:L?L.n:'',nb:active().length,n:S.n,mn:S.man,fi:coupeFinie()?1:0,cf:{tr:S.tr,mode:S.mode,man:S.man,laps:S.laps,bots:S.bots,view:S.view,cam:S.cam,split:S.split,auto:S.auto,mus:S.mus,sel:S.sel,pick:S.pick},au:S.auto,ph:S.ph,mo:S.mode,l:S.laps,tn:T?T.n:'',s};send(msg);TEL?.pad?.(msg)}
  /* ---- course partagée entre téléphones ---- */
  let tf=0,fq=0,n0=0;const A2=v=>Math.round(v*100)/100,A3=v=>Math.round(v*1000)/1000;
  // créateur : une « photo » de toutes les voitures, vingt fois par seconde
  function photo(){const n=performance.now();if(!send.brut)return;send.brut({r:'f',q:++fq,rv,t:A2(S.t),f:A2(S.first),L:cars.map(c=>[A2(c.x),A2(c.z),A3(wrap(c.a)),A2(c.vx),A2(c.vz),A2(c.kx),A2(c.kz),c.k,A2(c.al||0),A2(c.st),c.bot?0:c.p.s,Math.round(c.prog-c.k),c.maxLap,c.best&&A3(c.best),c.fin&&A3(c.fin),A2(c.ghost),c.p.ct?Math.round(c.p.ct+n-c.p.cr):0,c.p.gone?1:0,c.bot?0:c.p.g|0,c.bot?0:c.p.b|0,A2(c.bo||0)])})}
  // ami : état général (circuit, grille, feux, arrivée)
  let vu=0,hist=[],avc=0,pauseT=0;
  function recv(h){TEL.ld=h.ld;if((h.pa|0)!==(S.pa|0)){S.pa=h.pa|0;pim=99;vu=performance.now();hist=[];rest=0;musique()}S.mode=h.mo;S.auto=h.au?1:0;S.laps=h.l;S.man=h.mn;S.view=h.cf.view;S.cam=h.cf.cam;if(!T||h.cf.tr!==S.tr){if(!loading){$('res').hidden=true;setTrack(h.cf.tr)}return}if(loading||!Wd)return;
    if(h.ph==='lobby'||h.ph==='garage'){if(S.ph!==h.ph){clearTimeout(S.tm);finPodium();feux(-1);$('res').hidden=true;$('msg').textContent='';$('spd').textContent='';S.ph=h.ph;musique()}return}
    if(h.R&&h.rv!==rv&&h.ph!=='end'){rv=h.rv;clearTimeout(S.tm);finPodium();$('res').hidden=true;$('msg').textContent='';$('name').hidden=true;ros=h.R;players.clear();for(const [k,n,c,m,b] of ros)if(!b)players.set('p'+k,{key:k,n,c,m,s:0,g:0,b:0,tel:1});S.n=h.n;if(!S.n)S.champ.clear();S.t=0;S.first=0;S.last=9;S.cd=h.cd;hudKey='';hist=[];vu=performance.now();$('hud').hidden=false;S.ph=h.ph;feux(h.ph==='count'?0:-1);spawn();views=[];layout();sync();return}
    if(h.ph==='race'&&S.ph==='count')S.cd=Math.min(S.cd,.6);
    if(h.ph==='end'&&S.ph!=='end'&&h.fn&&h.fn.rv===rv){finish(h.fn);sync()}}
  const passe=t=>{for(let i=hist.length-1;i>0;i--)if(hist[i-1][0]<=t){const a=hist[i-1],b=hist[i],k=clamp((t-a[0])/Math.max(1,b[0]-a[0]),0,1);return[t,lerp(a[1],b[1],k),lerp(a[2],b[2],k),a[3]+wrap(b[3]-a[3])*k,lerp(a[4],b[4],k)]}return null};
  // ami : une photo arrive. Les autres voitures sont avancées du temps de trajet du message ; la mienne, déjà jouée ici, est seulement corrigée en douceur
  function recale(p){if(p.rv!==rv||p.q<=fq&&fq-p.q<1e4||!ros||p.L.length!==cars.length||S.ph!=='race'&&S.ph!=='count')return;fq=p.q;const n=performance.now();vu=n;S.first=p.f;
    const im=cars.findIndex(c=>c.key===MOI),ack=im>=0?p.L[im][16]:0;if(ack){const l=clamp((n-ack)/1000,0,.35);avc=avc?avc+(l-avc)*.12:l}if(Math.abs(p.t+avc-S.t)>.12)S.t=p.t+avc;
    const pose=(c,l)=>{c.x=c.px=l[0];c.z=c.pz=l[1];c.a=c.pa=l[2];c.vx=l[3];c.vz=l[4];c.kx=l[5];c.kz=l[6];c.k=l[7];c.y=c.py=T.pts[c.k].y;c.al=l[8];c.st=l[9]},loin=[];
    cars.forEach((c,i)=>{const l=p.L[i];c.maxLap=l[12];c.best=l[13];c.fin=l[14]||null;c.p.gone=!!l[17];const X=c.rx??c.x,Z=c.rz??c.z,A=c.ra??c.a;c.nx=c.nx||0;c.nz=c.nz||0;c.na=c.na||0;
      if(i===im&&c.fin==null){const h=l[16]&&passe(l[16]);if(!h){if(!hist.length||S.ph==='count')return;}
        const dx=h?l[0]-h[1]:99,dz=h?l[1]-h[2]:99,d=Math.hypot(dx,dz);
        if(d<26){const k=d>9?.3:d>4?.2:.12,ka=wrap(l[2]-h[3])*k,kl=((S.auto?l[8]:l[3]*Math.cos(l[2])+l[4]*Math.sin(l[2]))-h[4])*k;if(!S.auto){c.vx+=Math.cos(c.a)*kl;c.vz+=Math.sin(c.a)*kl}c.x+=dx*k;c.px+=dx*k;c.z+=dz*k;c.pz+=dz*k;c.a+=ka;c.pa+=ka;c.al+=kl;c.nx-=dx*k;c.nz-=dz*k;c.na-=ka;for(const q of hist){q[1]+=dx*k;q[2]+=dz*k;q[3]+=ka;q[4]+=kl}c.prog=l[11]+l[7]+wrapN(c.k-l[7]);if(l[15]>c.ghost)c.ghost=l[15];if(l[20]>avc+.5&&!(c.bo>0)&&!(S.t-c.boT<4&&S.t>=c.boT))lance(c);return}
        hist=[]}
      if(i!==im){c.p.s=l[10];c.p.g=l[18];c.p.b=l[19]}c.ghost=l[15];if(l[20]>(c.bo||0)+.6)c.vif=1;c.bo=l[20]||0;pose(c,l);c.prog=l[11]+l[7];c.vX=X;c.vZ=Z;c.vA=A;loin.push(c)});
    if(S.ph==='race')for(let k=Math.round(avc*120);k>0;k--)step(1/120,loin);
    for(const c of loin){const x=c.vX-c.x,z=c.vZ-c.z;if(x*x+z*z>900)c.nx=c.nz=c.na=0;else{c.nx=x;c.nz=z;c.na=wrap(c.vA-c.a)}}}
  function avance(now,dt){if(!Wd||S.ph!=='race'&&S.ph!=='count')return;if(S.pa){vu=now;mix=1;rest=0;return}const c=cars.find(c=>c.key===MOI);if(c&&TEL.inp){c.p.s=TEL.inp.s;c.p.g=TEL.inp.g;c.p.b=TEL.inp.b}
    const att=now-vu;if(att>2500&&now-pauseT>1000){pauseT=now;$('info').textContent='En pause…'}if(att>2200&&S.ph==='race'){rest=0;mix=1;return} // plus de nouvelles du créateur : on attend sans dériver
    if(att>280&&S.auto)for(const o of cars)if(o!==c&&!o.bot)o.p.s=0; // sans nouvelles, les autres suivent la route
    rest+=dt;while(rest>=1/120){rest-=1/120;if(S.ph!=='count')S.t+=1/120;step(1/120)}mix=rest*120;
    if(c){hist.push([now-rest*1000,c.x,c.z,c.a,S.auto?c.al||0:c.sp]);if(hist.length>200)hist.shift()}}

  /* déroulé */
  // pause : tout s'arrête chez tout le monde ; n'importe quel pilote peut reprendre, après un court « Prêt ? »
  let pim=0;function pause(v,n){if(!['race','count'].includes(S.ph))return;if(v){if(S.pa)return;S.pa=1;S.pn=n||''}else{if(S.pa!==1)return;S.pa=2;S.rp=performance.now()+1300}pim=99;pauseTV();musique();tell()}
  const pauseTV=()=>{const e=$('paut');e.hidden=!!TEL||!S.pa;if(S.pa)e.firstChild.textContent=S.pa===2?'Prêt ?':'Pause'};
  function lobby(garde){S.pa=0;pauseTV();S.go=S.force=S.att0=0;finPodium();clearTimeout(S.tm);if(garde!==1||coupeFinie()){S.n=0;S.champ.clear()}S.cam=2;S.ph='lobby';garage();feux(-1);S.t=0;S.first=0;$('host').classList.remove('race');$('hud').hidden=true;$('res').hidden=true;$('name').hidden=false;$('msg').textContent='';$('spd').textContent='';for(const [k,p] of players)if(p.gone)players.delete(k);sync();layout();spawn();views=[];tell()}
  // feux de départ : -1 rangés, 0 éteints, 1 et 2 rouges, 3 vert
  function feux(n){const f=$('feux');f.className=n<0?'':'la e'+n;f.setAttribute('aria-label',n===3?'Vert, partez':n>0?'Rouge':'')}
  /* garage : avant chaque manche, chacun choisit sa voiture et sa couleur ; départ quand tout le monde est prêt, ou à la fin du décompte */
  function start(){if(['garage','count','race'].includes(S.ph))return;if(!Wd||loading){pend=1;return}if(solo&&!players.size)local('touch','Moi');
    if(coupeFinie()){S.n=0;S.champ.clear()}clearTimeout(S.tm);S.sel=0;finPodium();if(!active().length)return depart();S.ph='garage';S.go=S.force=S.att0=0;S.gi=Date.now()%2e9|0;for(const p of players.values())p.ok=0;$('host').classList.add('race');$('hud').hidden=true;$('res').hidden=true;$('name').hidden=true;$('msg').textContent='';$('spd').textContent='';layout();spawn();views=[];garage();tell()}
  const change=(p,m,c)=>{m=clamp(m|0,0,3);c=freeCol(clamp(c|0,0,7),p.key);if(!['lobby','garage','end'].includes(S.ph)||m===p.m&&c===p.c)return;p.m=m;p.c=c;const q=S.ph!=='end'&&cars.find(q=>q.p===p);if(q){q.m=m;q.c=c;dress(q)}sync();garage()};
  const cartes=VEH.map((v,m)=>{const b=document.createElement('button'),im=new Image,v3=document.createElement('div'),c3=document.createElement('canvas'),h=document.createElement('b'),t=document.createElement('small'),d=document.createElement('div');b.className='veh';h.textContent=v.n;t.textContent=v.s;d.className='qui';v3.className='tourne';v3.append(im,c3);b.append(v3,h,t,barres(v),d);b.onclick=()=>{const p=sansTel();if(p)change(p,m,p.c)};$('garl').append(b);return{b,im,d,c3}});
  const sansTel=()=>[...players.values()].filter(p=>!p.tel).pop();
  COL.forEach((c,i)=>{const b=document.createElement('button');b.style.background=c;b.setAttribute('aria-label',COULEURS[i]);b.onclick=()=>{const p=sansTel();if(p)change(p,p.m,i)};$('garc').append(b)});$('garo').onclick=()=>{if(S.ph==='garage')depart()};
  function garage(){const on=S.ph==='garage'&&!TEL,av=$('gar').hidden;$('gar').hidden=!on;if(!on)return;if(av)vitrine(()=>$('gar').hidden?[]:cartes.map((k,m)=>({cv:k.c3,m,c:k.c})));const A=active(),L=sansTel(),tel=A.some(p=>p.tel);$('garo').hidden=tel;$('garc').hidden=!L;$('gart').hidden=!tel;
    cartes.forEach((k,m)=>{const Q=A.filter(p=>p.m===m),u='autos/'+m+(Q[0]?.c??[0,1,2,7][m])+'.webp?v=32';if(k.u!==u)k.im.src=k.u=u;k.c=Q[0]?.c??[0,1,2,7][m];k.d.textContent='';for(const p of Q){const e=document.createElement('span');e.style.background=COL[p.c];e.textContent=p.n+(p.ok?' ✓':p.tel&&p.vieux?' : rechargez la page du téléphone':'');k.d.append(e)}k.b.setAttribute('aria-pressed',!!L&&L.m===m)});
    [...$('garc').children].forEach((b,i)=>{b.setAttribute('aria-pressed',!!L&&L.c===i);b.disabled=!!L&&A.some(p=>p!==L&&p.c===i)})}
  /* départ d'une manche : on attend que chacun soit prêt, puis que chaque téléphone ait fini de charger le circuit */
  function pretes(){const A=active().filter(p=>p.tel&&!p.vieux),n=A.filter(p=>p.ok).length;S.pr=[n,A.length];const t=S.ph==='end'&&coupeFinie()?'':S.ph==='garage'?n+' / '+A.length+' prêts':leader()?'Prochain circuit : '+TR[S.nx|0].n+' · '+n+' / '+A.length+' prêts':'',e=$(S.ph==='garage'?'gart':'resw');if(e.textContent!==t)e.textContent=t;
    if(!A.length||loading||going||!(S.force||n===A.length))return;
    if(S.ph==='end'&&!S.go){S.go=1;if(coupeFinie()){S.n=0;S.champ.clear()}clearTimeout(S.tm);S.sel=0;finPodium();$('res').hidden=true;$('msg').textContent='';if(S.nx!==S.tr)setTrack(S.nx,0);tell();return}
    if(TEL){S.att0=S.att0||performance.now();if(A.some(p=>p.key!==MOI&&p.lt!==S.tr)&&performance.now()-S.att0<20000)return}
    S.go=S.force=S.att0=0;depart()}
  function depart(){if(S.ph==='count'||S.ph==='race')return;S.pa=0;pauseTV();if(S.n>=S.man-1&&ac)CEREM.charge(ac);finPodium();S.ph='count';garage();S.cd=3.3;feux(0);S.t=0;S.first=0;S.last=9;hudKey='';$('host').classList.add('race');$('hud').hidden=false;$('res').hidden=true;$('name').hidden=true;layout();spawn();views=[];tell()}
  const finPodium=()=>{$('msg').className='big';if(S.pod){S.pod.dispose();S.pod=null;CEREM.stop()}$('podt').hidden=true;$('host').classList.remove('fini')};
  function finish(x){S.ph='end';S.pa=0;pauseTV();feux(-1);if(!x){S.go=S.force=S.att0=0;S.gi=Date.now()%2e9|0;S.nx=(S.tr+1)%TR.length;for(const p of players.values())p.ok=0}if(x)S.n=x.n;else S.n++;const R=x?x.L.map(l=>cars.find(c=>c.key===l[0])).filter(Boolean):rank(),P=[10,8,6,5,4,3,2,1],C=S.mode==='C';$('msg').textContent='';const fini=coupeFinie();
    if(x)for(const [k,f,b,p,t] of x.L){const c=cars.find(c=>c.key===k);if(c){c.fin=f;c.best=b;c.pts=p;S.champ.set(k,t)}}
    else R.forEach((c,i)=>{c.pts=C&&c.best==null?0:P[i];S.champ.set(c.key,(S.champ.get(c.key)||0)+c.pts)});
    if(TEL&&!x)res0={rv,n:S.n,L:R.map(c=>[c.key,c.fin,c.best,c.pts,S.champ.get(c.key)])};
    const cell=(t,v,k)=>{const e=document.createElement(t);e.textContent=v;if(k)e.className=k;return e},badge=(c,i)=>{const e=cell('i',i+1);e.style.background=COL[c.c];return e},w=R[0];
    $('rt').textContent=fini&&S.man>1?'Dernière manche':S.man>1?'Manche '+S.n+' sur '+S.man:'Classement';$('rs').textContent=T.n+' · '+(C?'meilleur tour en 2 min 30':S.laps+(S.laps>1?' tours':' tour'));$('rl').textContent='';
    const h=cell('li','','tete');for(const x of ['','Pilote',C?'Écart':'Temps','Meilleur tour','Points'])h.append(cell('span',x));$('rl').append(h);
    R.forEach((c,i)=>{const li=document.createElement('li');if(i<3)li.className='m'+(i+1);const t=C?(c.best==null?'—':i?'+'+(c.best-w.best).toFixed(2)+' s':'1er'):c.fin==null?'non arrivé':i?'+'+(c.fin-w.fin).toFixed(2)+' s':fmt(c.fin);li.append(badge(c,i),cell('b',c.n),cell('span',t),cell('span',fmt(c.best)),cell('em','+'+c.pts));$('rl').append(li)});
    // classement général, dès la deuxième course
    const G=[...R].sort((a,b)=>S.champ.get(b.key)-S.champ.get(a.key));$('rg').hidden=S.n<2;$('rgt').textContent=fini?'Classement final':'Général après '+S.n+' manches';$('next').textContent=fini?'Nouvelle partie':'Manche suivante';$('rgl').textContent='';G.forEach((c,i)=>{const li=document.createElement('li');li.append(badge(c,i),cell('b',c.n),cell('em',S.champ.get(c.key)+' pts'));$('rgl').append(li)});
    finPodium();$('spd').textContent='';$('res').hidden=true;
    if(fini){ // fin de la partie : podium des trois meilleurs au total des points
      const g=G[0];$('host').classList.add('fini');const pt=$('podt'),dit=(t,k)=>{pt.className='big '+k;pt.textContent='';const e=document.createElement('span');e.textContent=t;pt.append(e);pt.hidden=false};pt.hidden=true;wake();CEREM.charge(ac);
      const dire=(q,i,d)=>{const vit=()=>S.ph==='end'&&S.pod&&!(TEL&&TEL.ouvert);if(!vit())return;if(q==='roule'){dit(i?'3e2e'.slice(i===2?0:2,i===2?2:4)+' place…':'Et le vainqueur est…','att');CEREM.lire('suspense',{vol:i?.55:.7,de:Math.max(0,4.02-d),si:vit})}
        else if(q==='sort'){const c=G[i];CEREM.lire('revele',{vol:.75,ton:i===2?.9:i===1?.95:1,si:vit});if(i)dit(i+1+'e place !','m'+(i+1));else{dit(c.n==='Moi'?'Victoire !':c.n+(S.man>1?' remporte la partie !':' gagne !'),'m1');setTimeout(()=>CEREM.lire('victoire',{vol:.62,boucle:1,si:vit}),420)}}
        else CEREM.lire('artifice',{vol:.1+Math.random()*.13,ton:.8+Math.random()*.4,si:vit})};
      S.pod=buildPodium(G.map(c=>({n:c.n,c:c.c,m:c.m})),Wd.B,cv.width/cv.height,{low,dire})}
    else{const m=$('msg');m.textContent='';m.className='big gagne';if(w){const n=cell('b',w.n),d=document.createElement('div');n.style.color=COL[w.c];d.append(n,cell('span',w.n==='Moi'?'Victoire !':'gagne la course !'));m.append(d)}
      fanfare();if(w)fete3.go(w,0);S.tm=setTimeout(()=>{if(S.ph==='end'){m.textContent='';m.className='big';$('host').classList.add('fini');$('res').hidden=false}},2400)}
    tell()}
  let going=0;const nextT=()=>{if(going)return;going=1;$('res').hidden=true;setTrack(S.tr+1,0,()=>{going=0;start()})};
  $('next').onclick=nextT;$('again').onclick=start;$('autre').onclick=()=>{lobby(1);choix(1)};$('menu').onclick=()=>lobby();$('start').onclick=start;
  /* joueurs */
  // le premier téléphone connecté règle la partie ; s'il part, c'est au suivant, et il la retrouve en revenant
  const ords=new Map(),leader=()=>{if(CLI)return players.get('p'+TEL.ld)||null;let L=null;for(const p of players.values())if(p.tel&&!p.gone&&(!L||ords.get(p.key)<ords.get(L.key)))L=p;return L};
  function local(key,n){if(players.has(key)||players.size>=8)return players.get(key);const c=freeCol(0,key),p={key,n,c,m:c%4,s:0,g:0,b:0};players.set(key,p);sync();if((S.ph==='lobby'||S.ph==='garage')&&Wd&&!loading)spawn();return p}
  function sync(){const w=$('who');w.textContent='';const A=active();if(!A.length)w.textContent='Aucun pilote pour le moment';for(const p of A){const s=document.createElement('span');s.style.background=COL[p.c];s.textContent=p.n;w.append(s)}
    $('mR').setAttribute('aria-pressed',S.mode==='R');$('mC').setAttribute('aria-pressed',S.mode==='C');$('rowL').hidden=$('rowB').hidden=S.mode==='C';$('bots').textContent=S.bots;
    $('s0').setAttribute('aria-pressed',!S.split);$('s1').setAttribute('aria-pressed',!!S.split);$('a1').setAttribute('aria-pressed',!!S.auto);$('a0').setAttribute('aria-pressed',!S.auto);if(solo){$('help').textContent=S.auto?'La voiture avance seule : touchez à gauche ou à droite de l’écran pour tourner.':'Glissez le pouce gauche pour tourner, appuyez à droite pour accélérer.';$('thumb').children[0].textContent=S.auto?'◀ Gauche':'◀ Tourner ▶';$('thumb').children[1].textContent=S.auto?'Droite ▶':'Accélérer'}$('camb').textContent=CAMS[S.cam][0];$('v1').setAttribute('aria-pressed',!!S.view);$('v0').setAttribute('aria-pressed',!S.view);
    $('manv').textContent=S.man;$('lapv').textContent=S.laps;const L=leader();$('regl').hidden=!!L;$('chefi').hidden=!L;$('resb').hidden=!!TEL||!!L;$('resw').hidden=!!TEL||!L;$('selx').hidden=$('selh').hidden=!!L;$('mus').textContent=S.mus?'Musique activée':'Musique coupée';montre();musique();
    if(L){$('chefn').textContent=L.n;$('chefr').textContent=(S.mode==='C'?'Chrono de 2 min 30':(S.man>1?(S.n?'Manche '+(S.n+1)+' sur '+S.man:S.man+' manches')+' · ':'')+S.laps+(S.laps>1?' tours · ':' tour · ')+Math.min(S.bots,8-A.length)+' voiture'+(Math.min(S.bots,8-A.length)>1?'s':'')+' ordi')+' · écran '+(S.split&&A.length<5?'divisé':'commun')}
    if(T)tell()}
  $('mR').onclick=()=>{S.mode='R';sync()};$('mC').onclick=()=>{S.mode='C';sync()};$('s0').onclick=()=>{S.split=0;sync()};$('s1').onclick=()=>{S.split=1;sync()};$('camb').onclick=nextCam;for(const n of [0,1])$('v'+n).onclick=()=>{if(S.view!==n)nextView()};for(const v of [0,1])$('a'+v).onclick=()=>{S.auto=v;store.set('vg-auto',v);sync()};
  for(const [i,d] of [['m-',-1],['m+',1]])$(i).onclick=()=>{S.man=clamp(S.man+d,1,8);S.n=0;S.champ.clear();sync()};
  for(const [i,d] of [['l-',-1],['l+',1]])$(i).onclick=()=>{S.laps=clamp(S.laps+d,1,10);sync()};
  $('b-').onclick=()=>{S.bots=Math.max(0,S.bots-1);spawn();sync()};$('b+').onclick=()=>{S.bots=Math.min(7,S.bots+1);spawn();sync()};
  $('mus').onclick=()=>{S.mus=S.mus?0:1;store.set('vg-mus',S.mus);sync()};$('mute').onclick=()=>{S.snd=!S.snd;$('mute').textContent=S.snd?'Son activé':'Son coupé'};
  $('full').onclick=()=>{try{(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{})}catch{}};
  /* clavier */
  const K={ArrowLeft:['k1','l'],ArrowRight:['k1','r'],ArrowUp:['k1','g'],ArrowDown:['k1','b'],KeyA:['k2','l'],KeyD:['k2','r'],KeyW:['k2','g'],KeyS:['k2','b']},held={};
  const key=(e,d)=>{if(TEL)return;if(d&&e.code==='KeyP'&&!e.repeat)return pause(!S.pa);if(d&&e.code==='KeyC'&&!e.repeat)return nextCam();if(d&&e.code==='KeyV'&&!e.repeat)return nextView();if(d&&!e.repeat&&(e.code==='ShiftRight'||e.code==='KeyR')){const p=players.get(e.code==='KeyR'?'k2':'k1');if(p)replace(p);return}const q=K[e.code];if(!q)return;e.preventDefault();if(S.ph==='garage'){const p=players.get(q[0]);if(d&&p&&!e.repeat){if(q[1]==='l'||q[1]==='r')change(p,(p.m+(q[1]==='r'?1:3))%4,p.c);else change(p,p.m,(p.c+1)%8)}return}if(d&&!players.has(q[0])&&(S.ph!=='lobby'||e.repeat))return;const p=d?local(q[0],q[0]==='k1'?'Flèches':'ZQSD'):players.get(q[0]);if(!p)return;const h=held[q[0]]=held[q[0]]||{};h[q[1]]=d?1:0;p.s=(h.r||0)-(h.l||0);p.g=h.g||0;p.b=h.b||0};
  addEventListener('keydown',e=>key(e,true));addEventListener('keyup',e=>key(e,false));
  addEventListener('blur',()=>{for(const k in held){held[k]={};const p=players.get(k);if(p)p.s=p.g=p.b=0}});
  /* jeu seul au doigt */
  if(solo){$('join').hidden=$('rowS').hidden=true;$('thumb').hidden=false;const f=new Map(),up=()=>{const p=players.get('touch');if(!p)return;p.s=p.g=0;for(const q of f.values())if(S.auto)p.s=q.side?1:-1;else if(q.side)p.g=1;else p.s=clamp((q.x-q.x0)/42,-1,1)};
    const w=$('wrap');w.addEventListener('pointerdown',e=>{if(e.target.closest('#res'))return;const r=w.getBoundingClientRect();try{w.setPointerCapture(e.pointerId)}catch{}f.set(e.pointerId,{side:e.clientX>r.left+r.width/2,x0:e.clientX,x:e.clientX});up()});
    w.addEventListener('pointermove',e=>{const q=f.get(e.pointerId);if(q){q.x=e.clientX;up()}});for(const t of ['pointerup','pointercancel'])w.addEventListener(t,e=>{f.delete(e.pointerId);up()})}
  /* téléphones */
  const peerKey=new Map(),cmds=new Map();
  // réglages reçus du premier connecté : chaque valeur est vérifiée avant usage
  function apply(c){if(S.ph!=='lobby')return;if(TEL)c={...c,split:0};const pick=(v,L,d)=>L.includes(v)?v:d;S.mode=pick(c.mode,['R','C'],S.mode);S.laps=clamp(c.laps|0||S.laps,1,10);{const m=clamp(c.man|0||S.man,1,8);if(m!==S.man){S.man=m;S.n=0;S.champ.clear()}}S.view=pick(c.view,[0,1],S.view);S.cam=pick(c.cam,[0,1,2],S.cam);S.auto=pick(c.auto,[0,1],S.auto);S.split=pick(c.split,[0,1],S.split);S.sel=pick(c.sel,[0,1],0);S.pick=clamp(c.pick|0,0,TR.length-1);
    const b=clamp(c.bots|0,0,7),t=clamp(c.tr|0,0,TR.length-1),nb=b!==S.bots;S.bots=b;if(t!==S.tr)setTrack(t);else if(nb&&Wd&&!loading)spawn();sync()}
  function onPeer(id,p){
    if(!p||p.r!=='pad'){const k=peerKey.get(id);if(k&&(!p||p.r)){peerKey.delete(id);if(![...peerKey.values()].includes(k)){const q=players.get(k);if(q){if(S.ph==='lobby'){players.delete(k);if(Wd&&!loading)spawn()}else{q.gone=true;q.s=q.g=q.b=0}sync()}}}return}
    const pid=String(p.id).slice(0,16),k='p'+pid;let q=players.get(k);if(!ords.has(pid))ords.set(pid,ords.size);const n=String(p.n||'').trim().slice(0,10)||'Joueur '+(ords.get(pid)+1);
    if(!q){if(players.size>=8)return;const c=freeCol(0,pid);q={key:pid,n,c,m:c%4,s:0,g:0,b:0,tel:1};players.set(k,q);if((S.ph==='lobby'||S.ph==='garage')&&Wd&&!loading)spawn();sync();beep(660,.1)}
    else if(q.gone){q.gone=false;sync()}
    if(q.n!==n){q.n=n;for(const x of cars)if(x.p===q){x.n=n;dress(x)}sync()}
    peerKey.set(id,k);if(p.q){const e=(q.lq||0)-p.q;if(e>0&&e<5e4)return;q.lq=p.q} // message arrivé en retard : on garde le plus récent
    if(p.ct){q.ct=p.ct;q.cr=performance.now()}
    q.s=clamp(+p.s||0,-1,1);q.g=p.g?1:0;q.b=p.b?1:0;
    if(q.vieux!==!(p.ver>=VER)){q.vieux=!(p.ver>=VER);garage()}
    if(Number.isInteger(p.v)&&Number.isInteger(p.co)&&(p.v!==q.m||p.co!==q.c))change(q,p.v,p.co);if(p.lt!==undefined)q.lt=p.lt;if(S.ph==='garage'||S.ph==='end'){const o=p.rd===S.gi?1:0;if(o!==(q.ok|0)){q.ok=o;if(o)beep(780,.09,.08,'triangle');garage();pretes();tell()}}
    const o=cmds.get(k),cm=p.k|0;cmds.set(k,cm);const nr=p.rs|0;if(q.rs===undefined)q.rs=nr;else if(nr!==q.rs){q.rs=nr;replace(q)}
    if(o!==undefined&&cm!==o&&(cm%10===6||cm%10===7))pause(cm%10===6,q.n);
    if(leader()!==q)return;if(p.cf&&typeof p.cf==='object'&&(p.cn|0)!==(q.cn|0)){q.cn=p.cn|0;apply(p.cf)}
    if(S.ph==='end'&&!S.go&&p.ng===S.gi&&Number.isInteger(p.nx)&&TR[p.nx]&&p.nx!==S.nx){S.nx=p.nx;tell()}
    if(o!==undefined&&cm!==o){const a=cm%10;if(a===2){if(S.ph==='lobby')start();else if(S.ph==='garage'||S.ph==='end')S.force=1}if(a===4&&S.ph!=='lobby')lobby();if(a===5&&S.ph==='end'){lobby(1);choix(1)}}
  }
  function showQR(link,txt){$('addr').textContent=txt;if(!link||!window.qrcode)return;const q=qrcode(0,'M');q.addData(link);q.make();$('qr').innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true})}
  if(LOCAL)showQR(LOCAL+'/manette',(LOCAL+'/manette').replace('http://',''));else if(CLAUDE)showQR(SHARE+'#manette','');else $('how').textContent='Ouverture du salon…';
  if(TEL){S.auto=1;S.split=0;if(!CLI){TEL.entre=onPeer;if(TEL.moi)onPeer('moi',TEL.moi)}}
  if(!solo&&!CLI&&!TEL?.seul)connect('host',onPeer,(s,code)=>{if(TEL){if(s&&code)TEL.code=code;if(T)tell();return}
    if(s===null)$('how').textContent='Téléphones indisponibles ici : jouez au clavier, ou utilisez la version web ou Wi-Fi.';
    else if(CLAUDE&&s)$('how').textContent='Scannez avec un téléphone connecté à Claude et invité au jeu';
    else if(WEB&&s){$('join').classList.add('web');$('how').textContent='Sur votre téléphone, ouvrez '+location.host+location.pathname.replace(/\/(index\.html)?$/,'')+' puis entrez ce code :';$('addr').textContent=code}
    else if(WEB)$('how').textContent='Salon indisponible, nouvel essai…'}).then(f=>{send=f;if(T)tell()});
  /* boucle */
  let last=performance.now(),rest=0,tick=0,som=0,nim=0,essai=null,fige=0,ecran=1/60,der=0,cad=[],nf=0,tf2=0;const ombres=()=>{gl.shadowMap.autoUpdate=!low&&q2>.9};
  function frame(now){const brut=Math.max(0,(now-last)/1000),dt=Math.min(.05,brut);last=now;let raw=brut;{const N=[1/120,1/90,1/60].find(n=>Math.abs(ecran/n-1)<.09);if(N&&brut<.12){const u=Math.max(1,Math.round((brut+der)/N))*N;if(Math.abs(u-brut-der)<N*.4){der+=brut-u;raw=u}else der=0}else der=0}
    if(brut>.004&&brut<.05){cad.push(brut);if(cad.length>=40){const m=cad.sort((a,b)=>a-b)[20];if(m<ecran){if(m<ecran*.8){fige=0;essai=null}ecran=Math.max(1/122,m)}cad=[]}}
    if(voirFps()){nf++;if((tf2+=raw)>.5){$('fps').textContent=Math.round(nf/tf2)+' fps';nf=tf2=0}}
    const cache=!!loading||TEL&&(S.ph==='lobby'||S.ph==='garage'||S.ph==='end'&&TEL.ouvert);if(cache&&S.pod&&!S.pod.mu){S.pod.mu=1;CEREM.stop()} // un panneau recouvre la course : rien à calculer ni à dessiner
    if(raw<.25&&Wd&&!cache&&!S.pod&&!S.pa&&document.visibilityState==='visible'){som+=raw;nim++;if(som>2.2){const m=som/nim;som=nim=0; // un écran bridé à 30 images par seconde (mode économie) n'y gagne rien : on lui rend sa netteté
        if(essai){if(m>essai[1]*.93){q2=essai[0];fige=1;ombres();layout()}else store.set('vg-q46',q2);essai=null}
        else if(!fige&&m>ecran*1.23&&q2>.6){essai=[q2,m];q2=q2>.9?.84:q2>.8?.7:.58;ombres();layout()}}}else som=nim=0
    if((S.ph==='garage'||S.ph==='end')&&!CLI)pretes();
    const vrai=TEL?Math.min(.4,raw):dt; // un téléphone qui ralentit un instant rattrape, au lieu de tirer tout le monde en arrière
    if(S.pa===2&&!CLI&&now>S.rp){S.pa=0;pauseTV();musique();tell()}
    if(S.ph==='count'&&!S.pa){S.cd-=vrai;const n=S.cd>2.6?0:S.cd>1.6?1:S.cd>.6?2:3;if(n!==S.last){S.last=n;feux(n);if(n)sonFeu(n===3)}if(n===3){S.ph='race';tell();setTimeout(()=>{if(S.ph==='race')feux(-1)},1300)}}
    if(CLI)avance(now,vrai);else if(Wd&&!cache&&!S.pa){rest+=vrai;while(rest>=1/120){rest-=1/120;if(S.ph!=='count')S.t+=1/120;step(1/120)}mix=rest*120;gather(dt)}
    if(TEL&&!CLI&&!S.pa&&(S.ph==='race'||S.ph==='count')&&(tf+=raw)>.045){tf=0;photo()}
    if(S.ph==='race'&&!CLI){const hu=cars.filter(c=>!c.bot&&!c.p.gone),fete=hu.some(c=>c.fin!=null&&(c.finT==null||enFete(c)));if(S.mode==='C'?S.t>150:S.first&&(S.t-S.first>32||!fete&&(cars.every(c=>c.fin!=null)||hu.length&&hu.every(c=>c.fin!=null))))finish()}
    if(cache&&ac&&!muet)MOT.maj([],0);muet=cache; // course quittée ou panneau ouvert : les moteurs se taisent, ils repartent avec la course
    if(!window.__pause&&!cache&&(!S.pa||++pim>14)){pim=0;render(S.pa?0:vrai)}carte();if((tick+=dt)>.2){tick=0;hud();musique();if(T)tell()}requestAnimationFrame(frame)}
  new ResizeObserver(()=>layout()).observe($('wrap'));
  layout();setTrack(0);sync();if(solo)local('touch','Moi');requestAnimationFrame(frame);if(CLI){TEL.recv=recv;TEL.f=recale}
  window.__vg={animate,fete3,get T(){return T},gather,depart,spawn,finish,choix,get ac(){return ac},S,leader,step,players,render,setTrack,start,overlap,get cars(){return cars},get W(){return Wd},mix:v=>{mix=v},views:()=>views,gl};
}

/* ---------- Démarrage ---------- */
// petit drapeau à damier tenu par un manche court ; il ne s'anime que lorsqu'il est visible
function fanion(gauche){const cv=document.createElement('canvas'),k=Math.min(3,devicePixelRatio||1)*1.3,W=74,H=84,x=cv.getContext('2d');cv.width=W*k;cv.height=H*k;cv.className='fanion'+(gauche?' g':'');cv.setAttribute('aria-hidden','true');let raf=0;
  const trace=t=>{x.setTransform(k,0,0,k,0,0);x.clearRect(0,0,W,H);x.translate(9,80);x.rotate(.17+Math.sin(t*1.9)*.055);x.lineCap='round';
    x.strokeStyle='#14133a';x.lineWidth=6.4;x.beginPath();x.moveTo(0,0);x.lineTo(0,-66);x.stroke();x.strokeStyle='#d99a55';x.lineWidth=3.6;x.stroke();x.strokeStyle='#ff6b57';x.lineWidth=5;x.beginPath();x.moveTo(0,-2);x.lineTo(0,-15);x.stroke();x.fillStyle='#ffd45c';x.beginPath();x.arc(0,-68,3.6,0,7);x.fill();
    const C=6,N=4,w=48,h=33,f=t*6.2,P=(u,v)=>[1.5+u*w+Math.cos(u*6.2-f)*1.1*u,-64+v*h+Math.sin(u*6.2-f)*4.4*Math.min(1,u*1.7)+u*3],n=24,tour=()=>{x.beginPath();for(let i=0;i<=n;i++)x.lineTo(...P(i/n,0));for(let i=n;i>=0;i--)x.lineTo(...P(i/n,1));x.closePath()};
    tour();x.fillStyle='#fff';x.fill();x.fillStyle='#16151f';x.beginPath();for(let c=0;c<C;c++)for(let l=0;l<N;l++)if((c+l)%2===0){for(let q=0;q<=4;q++){const p=P((c+q/4)/C,l/N);q?x.lineTo(...p):x.moveTo(...p)}for(let q=4;q>=0;q--)x.lineTo(...P((c+q/4)/C,(l+1)/N));x.closePath()}x.fill();
    for(let i=0;i<n;i++){const o=Math.cos((i+.5)/n*6.2-f);x.fillStyle=o>0?`rgba(24,20,70,${(o*.3).toFixed(2)})`:`rgba(255,255,255,${(-o*.22).toFixed(2)})`;x.beginPath();x.moveTo(...P(i/n,0));x.lineTo(...P((i+1)/n,0));x.lineTo(...P((i+1)/n,1));x.lineTo(...P(i/n,1));x.fill()}
    tour();x.lineJoin='round';x.lineWidth=1.6;x.strokeStyle='#14133a';x.stroke()};
  const pas=n=>{raf=requestAnimationFrame(pas);trace(n/1000+(gauche?.5:0))};trace(.4);
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches)new IntersectionObserver(e=>{const v=e[e.length-1].isIntersecting;if(v&&!raf)raf=requestAnimationFrame(pas);else if(!v&&raf){cancelAnimationFrame(raf);raf=0}}).observe(cv);return cv}
// titre : chaque lettre a sa couleur, ondule, et un reflet la traverse
for(const h of document.querySelectorAll('h1')){const t=h.textContent;h.textContent='';h.className='titre';h.setAttribute('aria-label',t);let i=0;const tx=document.createElement('span');tx.className='lettres';for(const m of t.split(' ')){const w=document.createElement('span');w.className='mot';w.setAttribute('aria-hidden','true');for(const l of m){const e=document.createElement('i');e.textContent=e.dataset.l=l;e.style.setProperty('--i',i);e.style.color=['#ff6b57','#ffb02e','#ffe14a','#4fe08a','#45b8ff','#a98bff','#ff86c8'][i%7];i++;w.append(e)}tx.append(w,' ')}h.append(fanion(1),tx,fanion(0))}
if(location.hostname.endsWith('.netlify.app'))document.documentElement.classList.add('badge');
verif();addEventListener('pageshow',e=>{if(e.persisted)verif()});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&$('host').hidden)verif()});
const hash=location.hash.slice(1).toLowerCase(),phone=matchMedia('(pointer:coarse)').matches&&Math.min(innerWidth,innerHeight)<600;
$('asPad').onclick=()=>pad();$('asSolo').onclick=()=>{$('choose').hidden=true;pad('',1)};$('asHost').onclick=$('gHost').onclick=()=>host(false);$('gHost').onclick=()=>{$('pad').hidden=true;host(false)};
if(hash==='manette'&&!WEB||location.pathname.endsWith('/manette'))pad();
else if(WEB&&(phone||/^\d{4}$/.test(hash)))pad(/^\d{4}$/.test(hash)?hash:'');
else if(phone)$('choose').hidden=false;
else host(false);
