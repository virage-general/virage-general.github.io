// Recalcule traces.js (dessin des circuits sur les cartes) : node outils/traces.js — à relancer si un circuit change
const fs=require('fs'),p=require('path'),R=p.join(__dirname,'..'),src=fs.readFileSync(p.join(R,'circuits.js'),'utf8').replace(/'use strict';?/,'');
const {TR,build}=new Function('window','THREE',src+';return{TR,build}')({},undefined),f=x=>+x.toFixed(1);
const O=TR.map(t=>{const Q=build(t).pts,xs=Q.map(q=>q.x),ys=Q.map(q=>q.z),x0=Math.min(...xs),y0=Math.min(...ys),e=100/Math.max(Math.max(...xs)-x0,Math.max(...ys)-y0),P=i=>{const q=Q[(i+Q.length)%Q.length];return f((q.x-x0)*e)+' '+f((q.z-y0)*e)},N=Q.length,L=(a,b)=>{let s='M'+P(a);for(let i=a+3;i<b;i+=3)s+='L'+P(i);return s+'L'+P(b)};
  let h='';for(let i=0;i<N;i++)if(Q[i].et&&!Q[(i+N-1)%N].et){let j=i;while(Q[(j+1)%N].et&&j<i+N)j++;h+=L(i,j)}
  return{w:f((Math.max(...xs)-x0)*e),h:f((Math.max(...ys)-y0)*e),d:L(0,N)+'Z',e:h,s:P(0).split(' ').map(Number)}});
fs.writeFileSync(p.join(R,'traces.js'),"'use strict';\n// dessin de chaque circuit, calculé par outils/traces.js\nconst TRACES="+JSON.stringify(O)+';\n');
