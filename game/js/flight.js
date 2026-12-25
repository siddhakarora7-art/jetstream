// How a plane flies. Built for fun: it never stalls, holds its height, leans into turns and slides a little on the way out.
import {clamp,damp,smooth} from './util.js';
const LEAN=1.28;
export const forward=s=>{const c=Math.cos(s.pitch);return[Math.sin(s.yaw)*c,Math.sin(s.pitch),-Math.cos(s.yaw)*c]};
export function newFlight(p,yaw,speed=200){const s={p:[...p],yaw,pitch:0,roll:0,speed,ix:0,iy:0,br:0,brD:0,brCool:0,near:0,nearSide:0,low:0,scrape:0,crash:0,g:0,air:0,v:[0,0,0],rolled:0,shake:0};s.v=forward(s).map(v=>v*speed);return s}
export function stepFlight(s,inp,dt,world,d,boost,assist=1){s.crash=0;s.scrape=0;s.rolled=0;const n=Math.max(1,Math.ceil(dt*120-1e-6)),h=dt/n;for(let i=0;i<n&&!s.crash;i++)sub(s,inp,h,world,d,boost,assist);sense(s,world,d);return s}
function sub(s,inp,h,w,d,boost,assist){
  s.ix=damp(s.ix,clamp(inp.x,-1,1),8,h);s.iy=damp(s.iy,clamp(inp.y,-1,1),7,h);
  s.brCool=Math.max(0,s.brCool-h);if(inp.roll&&!s.brD&&s.brCool<=0){s.brD=Math.sign(inp.roll);s.br=0}
  if(s.brD){s.br+=h/.72;if(s.br>=1){s.br=0;s.brD=0;s.brCool=.35;s.rolled=1}}
  s.roll=damp(s.roll,s.ix*LEAN,5.2*d.roll,h);
  const slow=Math.sqrt(210/Math.max(120,s.speed)),br=inp.brake?1.42:1,rate=1.06*d.turn*slow*br*(s.roll/LEAN);s.yaw+=rate*h;s.g=damp(s.g,Math.abs(rate)+Math.abs(s.iy)*.7,6,h);
  let py=s.iy*1.02*d.turn*slow;
  if(assist){let up=0;for(const t of[.45,.9,1.5]){const x=s.p[0]+s.v[0]*t,z=s.p[2]+s.v[2]*t,y=s.p[1]+s.v[1]*t,g=w.ground(x,z),rise=g-w.ground(s.p[0],s.p[2]);if(rise>s.speed*t*1.5)continue;up=Math.max(up,(g+20-y)/(26+t*30))}s.lift=damp(s.lift||0,clamp(up,0,1.5)*assist,9,h);py+=s.lift*(1-Math.max(0,-s.iy)*.35)}
  s.pitch+=py*h;if(Math.abs(s.iy)<.08&&!(s.lift>.05))s.pitch=damp(s.pitch,0,.55,h);s.pitch=clamp(s.pitch,-1.15,1.15);
  const top=d.speed*boost.mul*(inp.brake?.66:1)*(1-.05*Math.abs(s.roll/LEAN))-Math.sin(s.pitch)*34;s.speed=damp(s.speed,top,s.speed<top?(boost.on?2.3:.95):(inp.brake?1.7:.75),h);
  const f=forward(s);if(s.brD){const k=Math.sin(s.br*Math.PI)*.20*s.brD;f[0]+=Math.cos(s.yaw)*k;f[2]+=Math.sin(s.yaw)*k}
  const k=1-Math.exp(-4.6*h);let L=0;for(let i=0;i<3;i++){s.v[i]+=(f[i]*s.speed-s.v[i])*k;L+=s.v[i]**2}L=s.speed/Math.sqrt(L);for(let i=0;i<3;i++)s.v[i]*=L;
  const o=[...s.p];for(let i=0;i<3;i++)s.p[i]+=s.v[i]*h;hit(s,o,h,w,d);
}
const right=s=>[Math.cos(s.yaw),0,Math.sin(s.yaw)];
function inside(s,w,d){const r=right(s),q=d.span*.42,cr=Math.cos(s.roll),sr=Math.sin(s.roll);for(const k of[0,1,-1]){const x=s.p[0]+r[0]*q*k*cr,z=s.p[2]+r[2]*q*k*cr,y=s.p[1]-1.3-q*k*sr;if(w.ground(x,z)>y)return[x,z,w.ground(x,z)-y,k];if(w.blocked(x,y,z,2))return[x,z,0,k,1]}return null}
function hit(s,o,h,w,d){
  const c=inside(s,w,d);if(!c)return;const[x,z,,k,br]=c,e=7;let n;
  if(br)n=[-s.v[0]/s.speed,0,-s.v[2]/s.speed];else{let gx=w.ground(x+e,z)-w.ground(x-e,z),gz=w.ground(x,z+e)-w.ground(x,z-e);if(!gx&&!gz&&s.p[1]-w.ground(o[0],o[2])>2){gx=s.v[0];gz=s.v[2]}const l=Math.hypot(gx,gz,2*e);n=[-gx/l,2*e/l,-gz/l]}
  let into=-(s.v[0]*n[0]+s.v[1]*n[1]+s.v[2]*n[2])/s.speed;s.p=o;
  if(into>.46){s.crash=1;const lim=60;for(let i=0;i<lim&&(w.ground(s.p[0],s.p[2])>s.p[1]-1||w.blocked(s.p[0],s.p[1],s.p[2],2));i++)for(let j=0;j<3;j++)s.p[j]-=s.v[j]*.01;return}
  s.scrape=Math.max(s.scrape,.3+into);s.hitSide=k||Math.sign(right(s)[0]*-n[0]+right(s)[2]*-n[2])||1;into=Math.max(into,.02);for(let i=0;i<3;i++)s.v[i]+=n[i]*into*s.speed*1.55;const L=Math.hypot(...s.v)||1;for(let i=0;i<3;i++)s.v[i]*=s.speed/L;
  s.yaw=Math.atan2(s.v[0],-s.v[2]);s.pitch=clamp(Math.asin(clamp(s.v[1]/s.speed,-1,1)),-1.1,1.1);s.speed*=1-Math.min(.12,.03+into*.18);for(let i=0;i<3;i++)s.p[i]+=n[i]*1.6;
  for(let i=0;i<14&&inside(s,w,d);i++){for(let j=0;j<3;j++)s.p[j]+=n[j]*1.2;s.p[1]+=.5}
  if(inside(s,w,d))s.p=[o[0]+n[0]*6,Math.max(o[1],w.ground(o[0]+n[0]*6,o[2]+n[2]*6)+6),o[2]+n[2]*6];
}
/** What the pilot feels: walls sliding past, ground rushing below. */
export function sense(s,w,d){
  const r=right(s);let near=0,side=0;for(const k of[1,-1])for(const q of[9,15,22,31]){const x=s.p[0]+r[0]*q*k,z=s.p[2]+r[2]*q*k;if(w.ground(x,z)>s.p[1]+1||w.blocked(x,s.p[1],z,1)){const v=1-(q-9)/30;if(v>near){near=v;side=k}break}}
  const over=w.blocked(s.p[0],s.p[1]+16,s.p[2],8)?.8:0;if(over>near){near=over;side=0}s.near=near;s.nearSide=side;s.air=s.p[1]-w.ground(s.p[0],s.p[2]);s.low=smooth(48,9,s.air);
}
