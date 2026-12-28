// Riding on water: every plane can land on it, skim across it like a speedboat, jump off waves and take off again. Only numbers in here, no drawing.
import {clamp,damp,smooth,lerp} from './util.js';
export const LIFTW=50,DRAFT=.34;
/** The world as free flight feels it: water is something you can touch. A place with no sea() stays as it is. */
export function afloat(w){
  if(!w.sea)return w;const o=Object.create(w);o.bed=(x,z)=>w.ground(x,z);o.sea=(x,z)=>w.sea(x,z);o.ground=(x,z)=>Math.max(w.ground(x,z),w.sea(x,z));o.wet=(x,z)=>w.sea(x,z)>w.ground(x,z)+.02;return o}
/** Height of the water, plus any ramp floating on it. */
export const surf=(w,x,z)=>w.sea(x,z)+(w.ramp?.(x,z)||0);
export function onWater(s,w,H,vy=0){Object.assign(s,{gnd:1,sea:1,settled:0,vy,hop:0,sf:surf(w,s.p[0],s.p[2]),wire:0,slip:0});s.p[1]=s.sf+H-DRAFT}
/** One small moment on the water. H: height of the plane's middle above its keel. */
export function sail(s,inp,h,w,H,boost,assist=1){
  s.ix=damp(s.ix,clamp(inp.x,-1,1),7,h);s.iy=damp(s.iy,clamp(inp.y,-1,1),6,h);s.brCool=Math.max(0,(s.brCool||0)-h);
  // a nudge away from the bank when you are fast and about to run out of water
  if(assist>=1&&s.speed>20&&Math.abs(inp.x)<.6){if((s.pk=(s.pk||0)-h)<=0){s.pk=.08;const D=Math.max(28,s.speed*1.25),see=(a,d)=>w.wet(s.p[0]+Math.sin(s.yaw+a)*d,s.p[2]-Math.cos(s.yaw+a)*d);s.away=0;if(!see(0,D)||!see(0,D*.55))for(const a of[.22,.45,.75,1.1]){const r=see(a,D)&&see(a,D*.5),l=see(-a,D)&&see(-a,D*.5);if(r||l){s.away=r&&l?(Math.sign(s.away_||1)):r?1:-1;s.away_=s.away;break}}}if(s.away)s.ix=damp(s.ix,clamp(inp.x+s.away*.95,-1,1),7,h)}else s.away=0;
  const v=s.speed,up=s.hop>.10,fast=boost?.on?1:0,pow=inp.power?1:0;s.thr=damp(s.thr||0,Math.max(pow,fast),3.2,h);
  const top=fast?132:80,push=s.thr*(fast?36:18.5)*clamp(1.10-v/top)*(up?.35:1),hump=3.4*Math.exp(-(((v-11)/6)**2)),drag=up?.3:(.5+v*.024+v*v*.00105)*(pow||fast?.30:1)+hump*.6+(inp.brake&&!fast?8.5+v*.07:0);
  s.yaw+=s.ix*lerp(1.42,.66,clamp(v/85))*Math.max(clamp(v/6),.38)*(up?.35:1)*h;s.g=damp(s.g,Math.abs(s.ix)*clamp(v/50)*.55+Math.abs(s.slip||0)*.012,5,h);
  // it slides: the hull keeps going the old way for a moment, then bites
  const fx=Math.sin(s.yaw),fz=-Math.cos(s.yaw);let a=s.v[0]*fx+s.v[2]*fz,b=-s.v[0]*fz+s.v[2]*fx;a=Math.max(0,a+push*h);a=Math.max(0,a-Math.min(a,drag*h));if(!up)b*=Math.exp(-lerp(4.2,1.9,clamp(v/75))*(inp.brake?.7:1)*h);if(a<.2&&!pow)a=0;s.slip=b;
  const o=[...s.p];s.p[0]+=(fx*a-fz*b)*h;s.p[2]+=(fz*a+fx*b)*h;s.speed=Math.hypot(a,b);s.v[0]=fx*a-fz*b;s.v[2]=fz*a+fx*b;
  if(w.blocked(s.p[0],s.p[1]+1,s.p[2],2)&&!w.blocked(o[0],o[1]+1,o[2],2))return bump(s,o,v,w);
  if(!w.wet(s.p[0],s.p[2])){const g=w.bed(s.p[0],s.p[2]);if(up&&s.p[1]-H-g>1){}else if(g-s.sf>1.1||v>8&&w.bed(s.p[0]*2-o[0]+s.v[0]/v*5,s.p[2]*2-o[2]+s.v[2]/v*5)-g>2)return bump(s,o,v,w);else{s.sea=0;s.hop=0;s.speed=a;s.p[1]=g+H;s.bump=0;s.say.push({t:'beach'});return}}
  const sf=surf(w,s.p[0],s.p[2]);if(sf-s.sf>1.3&&s.p[1]-H<sf-1)return bump(s,o,v,w);const vs=clamp((sf-s.sf)/h,-34,34);s.sf=sf;s.vy=(s.vy||0)-15.5*h;if(up&&s.vy<-10)s.vy=damp(s.vy,-10,3.4,h);s.p[1]+=s.vy*h;const base=sf+H-DRAFT;
  if(s.p[1]<=base){const hit=vs-s.vy;s.p[1]=base;if(s.hop>.12&&hit>1.5){s.shake=clamp(hit/11);s.say.push({t:'slap',hit,air:s.hop});if(hit>24){s.crash=1;s.splash=1;return}}s.vy=hit>4.2&&s.hop>.12?vs+hit*.24:vs;s.hop=0}else s.hop+=h;
  s.shake=damp(s.shake||0,up?0:clamp(v/120)*.16,4,h);
  // nose and lean follow the water, and the nose rides high while it climbs onto the surface
  const e=4.5,W=(x,z)=>surf(w,x,z),sl=Math.atan((W(s.p[0]+fx*e,s.p[2]+fz*e)-W(s.p[0]-fx*e,s.p[2]-fz*e))/(2*e)),sd=Math.atan((W(s.p[0]-fz*e,s.p[2]+fx*e)-W(s.p[0]+fz*e,s.p[2]-fx*e))/(2*e));
  s.rot=damp(s.rot||0,v>LIFTW*.8?Math.max(0,s.iy)*.24:0,s.iy>.05?3.4:2,h);const trim=.10*Math.exp(-(((v-15)/9)**2))*(.3+.7*s.thr)+.030*clamp(v/50);
  s.pitch=damp(s.pitch,s.hop>.10?clamp(s.vy/Math.max(v,20)*.55+s.iy*.12,-.22,.4):clamp(sl,-.4,.4)*.8+trim+s.rot,s.hop>.10?3:9,h);
  if(inp.roll&&s.hop>.10&&!s.brD&&!s.brCool){s.brD=Math.sign(inp.roll);s.br=0}if(s.brD){s.br+=h/.62;if(s.br>=1){s.br=0;s.brD=0;s.brCool=.2;s.rolled=1}}
  s.roll=damp(s.roll,s.ix*lerp(.10,.40,clamp(v/45))-sd*.6-b*.006,up?2:5,h);s.v[1]=s.vy;
  if(v>LIFTW&&(s.rot>.085&&s.iy>.15)){s.gnd=0;s.sea=0;s.auto=1;s.took=1;s.pitch=Math.max(s.pitch,s.rot);const c=Math.cos(s.pitch);s.v=[fx*c*v,Math.sin(s.pitch)*v,fz*c*v];s.p[1]=Math.max(s.p[1],sf+H+.2);s.hop=0;s.tk=.9;if(s.land)s.land.over=1;s.say.push({t:'liftoff',water:1,field:null});return}
  if(!s.settled&&s.speed<2.5&&!pow){s.settled=1;const q=s.land;if(q&&!q.told){q.told=1;s.say.push({t:'landed',water:1,field:q.field?.kind===4?q.field:null,...gradeW(q)})}}
}
/** Ran into something solid: gently is a stop, harder is a bounce, and really fast is a crash. */
function bump(s,o,v,w){
  const e=4,[x,,z]=s.p;let nx=w.ground(x-e,z)-w.ground(x+e,z),nz=w.ground(x,z-e)-w.ground(x,z+e),l=Math.hypot(nx,nz);s.p=o;if(v>60){s.crash=1;s.splash=1;s.v=[0,0,0];s.speed=0;return}
  if(v<7){s.v=[0,0,0];s.speed=0;if(v>1.5)s.say.push({t:'knock',v});return}
  if(l<.6){nx=-s.v[0];nz=-s.v[2];l=Math.hypot(nx,nz)||1}nx/=l;nz/=l;const d=s.v[0]*nx+s.v[2]*nz;if(d<0){s.v[0]-=1.55*d*nx;s.v[2]-=1.55*d*nz}s.v[0]=s.v[0]*.62+nx*2;s.v[2]=s.v[2]*.62+nz*2;s.speed=Math.hypot(s.v[0],s.v[2]);const a=Math.atan2(s.v[0],-s.v[2])-s.yaw;s.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*.75;s.shake=clamp(v/50);s.say.push({t:'knock',v})}
export function gradeW(q){const n=q.sink<1.9&&!q.hops?3:q.sink<4&&q.hops<2?2:1;return{score:n,sink:q.sink,off:0,hops:q.hops,text:n===3?'Perfect splashdown':n===2?'Smooth splashdown':'Big splash'}}
