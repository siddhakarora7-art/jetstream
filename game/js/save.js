// Remembers stars, best times, ghosts and settings on this device. If the browser refuses, the game still plays.
const K='jetstream.v1';const base=()=>({stars:{},best:{},land:{},home:{},pop:{},jobs:{},plane:0,place:0,seen:{},set:{music:.6,engine:.7,fx:.85,graphics:'auto',assist:true,line:true,invert:false,calm:false,mph:false,view:'chase'}});
let D=base();
try{const s=JSON.parse(localStorage.getItem(K)||'null');if(s&&typeof s==='object'){D={...D,...s,set:{...D.set,...s.set}}}}catch{}
export const save=D;const w=(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}};
export const store=()=>w(K,JSON.stringify(D));
export const total=()=>Object.values(D.stars).reduce((a,b)=>a+(b|0),0);
export const key=(place,tier)=>place+'.'+tier;
export function ghostSave(k,plane,rec){const f=new Float32Array(rec),b=new Uint8Array(f.buffer);let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return w(K+'.g.'+k,plane+'|'+btoa(s))}
export function ghostLoad(k){try{const s=localStorage.getItem(K+'.g.'+k);if(!s)return null;const i=s.indexOf('|'),b=atob(s.slice(i+1)),u=new Uint8Array(b.length);for(let j=0;j<b.length;j++)u[j]=b.charCodeAt(j);const f=new Float32Array(u.buffer);return f.length>=12&&f.every(Number.isFinite)?{plane:+s.slice(0,i)||0,rec:f}:null}catch{return null}}
