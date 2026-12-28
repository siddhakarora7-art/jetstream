// Taking off, landing and rolling. Only used in free flight, so races fly exactly as before.
import {clamp,damp,smooth,lerp} from './util.js';import {forward,stepFlight,sense} from './flight.js';import {local,onRunway} from './fields.js';import {sail,onWater} from './float.js';
export const LIFT=52,SLOW=84;
/** How high the middle of the plane sits when its wheels are on the ground. */
export const stand=d=>d.gear?.h||1.7;
export function parkAt(s,p,yaw,d){Object.assign(s,{p:[p[0],p[1]+stand(d),p[2]],yaw,pitch:0,roll:0,speed:0,ix:0,iy:0,br:0,brD:0,g:0,near:0,low:0,air:0,gnd:1,gear:1,gk:1,thr:0,land:null,hop:0,wire:0,trip:0,settled:1,took:0,rot:0,sea:0,vy:0,fl:0,slip:0});s.v=forward(s).map(v=>v*.01);return s}
/** One moment of free flight. inp.power: engine held on. inp.gear: wheels up or down. Leaves notes in s.say for the game to show. */
export function stepFree(s,inp,dt,w,d,boost,assist,fields=[]){
  s.say=[];s.gk=clamp((s.gk||0)+(s.gear?dt:-dt)/1.5);
  if(inp.gear&&!s.gnd){s.gear=s.gear?0:1;s.auto=0;s.say.push({t:'gear',on:s.gear})}
  // low and braking over water: the floats come out by themselves
  const wet=!!w.wet?.(s.p[0]+s.v[0]*.8,s.p[2]+s.v[2]*.8);if(!s.gnd&&!s.gear&&wet&&inp.brake&&s.air<55&&s.speed<190&&w.sea){s.gear=1;s.auto=0;s.say.push({t:'gear',on:1})}
  s.fl=damp(s.fl||0,s.sea||!s.gnd&&wet?1:s.gnd?Math.round(s.fl||0):0,5,dt);
  if(!s.gnd&&!s.gear){s.thr=damp(s.thr||0,1,3,dt);return stepFlight(s,inp,dt,w,d,boost,assist)}
  s.crash=0;s.scrape=0;s.rolled=0;const n=Math.max(1,Math.ceil(dt*120-1e-6)),h=dt/n;
  for(let i=0;i<n&&!s.crash;i++)s.sea?sail(s,inp,h,w,stand(d),boost,assist):s.gnd?roll(s,inp,h,w,d,fields):glide(s,inp,h,w,d,assist,fields);
  if(!s.crash)sense(s,w,d);if(s.gnd){s.air=0;s.low=s.near=0}
  // after a take off the wheels tuck themselves away once you are well clear
  if(!s.gnd&&s.gear&&s.auto&&s.air>150&&s.speed>70){s.gear=0;s.auto=0;s.say.push({t:'gear',on:0})}
  return s;
}
/** Slow flight with the wheels down: gentler, and it stays pointed where you leave it. */
function glide(s,inp,h,w,d,assist,fields){
  s.ix=damp(s.ix,clamp(inp.x,-1,1),6,h);s.iy=damp(s.iy,clamp(inp.y,-1,1),5,h);if(s.brD){s.br+=h/.72;if(s.br>=1){s.br=0;s.brD=0}}
  const low=smooth(4,30,s.p[1]-w.ground(s.p[0],s.p[2]));s.roll=damp(s.roll,s.ix*lerp(.22,.78,low),4.2,h);
  s.yaw+=.60*d.turn*(s.roll/.78)*Math.sqrt(84/Math.max(50,s.speed))*h+(1-low)*s.ix*.10*h;s.g=damp(s.g,Math.abs(s.roll)*.4,5,h);
  s.pitch+=s.iy*.50*h;if(Math.abs(s.iy)<.06)s.pitch=damp(s.pitch,clamp(s.pitch,-.16,.10),.8,h);s.pitch=clamp(s.pitch,-.55,.5);
  const top=(inp.power?124:inp.brake?60:SLOW)-Math.sin(s.pitch)*30;s.speed=damp(s.speed,top,s.speed<top?(inp.power?.9:.45):(inp.brake?.95:.55),h);s.thr=damp(s.thr,inp.power?1:inp.brake?.12:.45,4,h);
  const f=forward(s),k=1-Math.exp(-4.2*h);let L=0;f[1]-=(inp.brake?2.1*smooth(76,63,s.speed):inp.power?0:.7*smooth(95,84,s.speed))/s.speed; // idling engine: it settles by itself
  for(let i=0;i<3;i++){s.v[i]+=(f[i]*s.speed-s.v[i])*k;L+=s.v[i]**2}L=s.speed/Math.sqrt(L);for(let i=0;i<3;i++)s.v[i]*=L;
  // air squeezed under the wings near the ground softens the last few metres
  const H=stand(d),g0=w.ground(s.p[0],s.p[2]),up=s.p[1]-H-g0;if(up<26&&up>=0){const m=-((assist>=1?2.3:4.2)+up*(assist>=1?.46:.7));if(s.v[1]<m)s.v[1]=damp(s.v[1],m,9,h)}
  // a helping hand over the back of the ship, so you don't clip the edge of the deck
  if(assist>=1)for(const q of fields)if(q.kind===3){const l=local(q,s.p[0],s.p[2]),a=Math.abs(l.al)-q.hl;if(a>-8&&a<150&&Math.abs(l.ac)<40&&up>8&&s.iy>-.7){const y=s.p[1]-H-q.y;if(y<3.4&&y>-9)s.v[1]=Math.max(s.v[1],(3.4-y)*1.6)}}
  const o=[...s.p];for(let i=0;i<3;i++)s.p[i]+=s.v[i]*h;const g=w.ground(s.p[0],s.p[2]);
  if(w.blocked(s.p[0],s.p[1],s.p[2],3)){s.p=o;s.crash=1;return}
  if(s.tk>0){s.tk-=h;if(s.p[1]-H<g+.1){s.p[1]=g+H+.1;s.v[1]=Math.max(s.v[1],1.2)}return} // skimming clear of the last few waves
  if(s.p[1]-H<=g)touch(s,o,g,w,d,fields);
}
/** Ground height ahead, behind and either side, as a slope. */
function lie(s,w,e=5){const fx=Math.sin(s.yaw),fz=-Math.cos(s.yaw),a=w.ground(s.p[0]+fx*e,s.p[2]+fz*e),b=w.ground(s.p[0]-fx*e,s.p[2]-fz*e),c=w.ground(s.p[0]-fz*e,s.p[2]+fx*e),q=w.ground(s.p[0]+fz*e,s.p[2]-fx*e);return{up:(a-b)/(2*e),side:(c-q)/(2*e)}}
function touch(s,o,g,w,d,fields){
  const l=lie(s,w),wall=g-w.ground(o[0],o[2])>2.5,vh=Math.hypot(s.v[0],s.v[2]),into=-(s.v[1]-l.up*vh)/Math.hypot(1,l.up,l.side),f=fields.find(q=>onRunway(q,s.p[0],s.p[2],6));
  if(w.sea&&w.wet(s.p[0],s.p[2]))return dive_(s,o,into,w,d,fields);
  if(wall||into>12.5||Math.abs(s.roll)>.62||s.pitch<-.30||Math.hypot(l.up,l.side)>.42||s.gk<.8||w.wet?.(s.p[0],s.p[2])){s.p=o;s.p[1]=Math.max(s.p[1],w.ground(o[0],o[2])+1.2);s.crash=1;s.splash=!!w.wet?.(s.p[0],s.p[2]);return}
  const sink=Math.max(0,into),first=!s.land||s.land.over;if(first)s.land={sink,hops:0,field:f||null,off:f?Math.abs(local(f,s.p[0],s.p[2]).ac):0,over:0,speed:s.speed};else{s.land.hops++;s.land.sink=Math.max(s.land.sink,sink)}
  s.p[1]=g+stand(d);s.say.push({t:'touch',sink,first,field:f||null});s.auto=0;s.shake=clamp(sink/9);s.speed=Math.hypot(...s.v);
  if(sink>4.6&&s.land.hops<3){s.v[1]=sink*.34;s.p[1]+=.05;s.pitch=Math.max(s.pitch,.02);return} // a hop
  s.gnd=1;s.settled=0;s.rot=Math.max(0,s.pitch-Math.atan(l.up));s.wire=f?.kind===3&&s.speed>25?1:0;if(s.wire)s.say.push({t:'wire'});
}
/** Floats meet the water: settle, skip or, if you really drop it in, a big splash. */
function dive_(s,o,into,w,d,fields){
  if(into>13||Math.abs(s.roll)>.78||s.pitch<-.38||s.gk<.55){s.p=o;s.p[1]=Math.max(s.p[1],w.ground(o[0],o[2])+1.2);s.crash=1;s.splash=1;return}
  const sink=Math.max(0,into),first=!s.land||s.land.over,f=fields.find(q=>q.kind===4&&onRunway(q,s.p[0],s.p[2],60))||null;if(first)s.land={sink,hops:0,field:f,off:0,over:0,speed:s.speed,water:1};else{s.land.hops++;s.land.sink=Math.max(s.land.sink,sink)}
  s.auto=0;s.shake=clamp(sink/9);const v=Math.hypot(s.v[0],s.v[2]);s.say.push({t:'touch',sink,first,field:f,water:1});onWater(s,w,stand(d),sink>3.4?sink*.30:0);s.speed=v;s.rot=Math.max(0,s.pitch);s.brD=0;s.br=0;
}
/** Wheels on the ground: power, brakes, steering and the moment you lift off. */
function roll(s,inp,h,w,d,fields){
  s.ix=damp(s.ix,clamp(inp.x,-1,1),7,h);s.iy=damp(s.iy,clamp(inp.y,-1,1),6,h);const v=s.speed,f=fields.find(q=>onRunway(q,s.p[0],s.p[2],q.kind===3?8:130)),ship=f?.kind===3,strip=f&&onRunway(f,s.p[0],s.p[2],7);
  if(s.wire&&(v<1.5||inp.power&&v<8))s.wire=0;const pow=inp.power&&!s.wire?1:0;s.thr=damp(s.thr,pow,pow?2.6:3.4,h);
  const push=s.thr*(ship?31:12.5)*clamp(1.12-v/150),drag=.35+v*v*.00042+(pow?0:1.9)+(inp.brake&&!pow?10.5:0)+(s.wire?27:0)+(f?0:2.6+v*.05);
  s.speed=Math.max(0,v+(push-(v>0||push>drag?drag:0))*h);if(!pow&&s.speed<.25)s.speed=0;
  s.yaw+=s.ix*lerp(.95,.16,clamp(v/70))*Math.max(clamp(v/7),pow?.30:0)*h;s.g=damp(s.g,Math.abs(s.ix)*clamp(v/60)*.3,5,h);
  const l=lie(s,w),sl=Math.atan(l.up);s.rot=damp(s.rot||0,v>LIFT*.72?Math.max(0,s.iy)*.24:0,s.iy>.05?3.2:1.7,h);
  s.pitch=damp(s.pitch,sl+s.rot,14,h);s.roll=damp(s.roll,Math.atan(-l.side)*.9+s.ix*.035*clamp(v/40),10,h);
  if(!strip&&v>6){s.shake=clamp(v/90)*(f?.25:1);s.bump=(s.bump||0)+v*h;if(!f)s.pitch+=Math.sin(s.bump*1.7)*.010*clamp(v/40)}else s.shake=0;
  const fx=Math.sin(s.yaw),fz=-Math.cos(s.yaw),o=[...s.p],g0=w.ground(s.p[0],s.p[2]);s.p[0]+=fx*s.speed*h;s.p[2]+=fz*s.speed*h;const H=stand(d),g=w.ground(s.p[0],s.p[2]),keep=Math.max(s.speed,.01),off=()=>{s.gnd=0;s.auto=1;s.wire=0;if(s.land)s.land.over=1};
  s.v=[fx*keep,(g-g0)/h*(s.speed>.1?1:0),fz*keep];
  if(g-g0>1.4||w.blocked(s.p[0],s.p[1]+1,s.p[2],2)){s.p=o;if(v>16)s.crash=1;else s.speed=0;return}
  if(!w.sea&&v>12&&w.wet?.(s.p[0],s.p[2])){s.crash=1;s.splash=1;return}
  if(s.speed>LIFT&&s.rot>.085&&s.iy>.15){s.p[1]=g+H+.12;s.pitch=sl+s.rot;const q=forward(s);s.v=q.map(a=>a*s.speed);off();s.took=1;s.say.push({t:'liftoff',field:f||null});return}
  if(s.p[1]-H-g>.55&&(s.speed>9||s.p[1]-H-g>1.5)){off();s.v[1]=Math.min(0,(g0-o[1]+H)/h)*0;s.p[1]=o[1];s.say.push({t:'drop'});return} // ran off a ledge or the deck
  s.p[1]=g+H;
  if(w.sea&&w.wet(s.p[0],s.p[2])){onWater(s,w,H);s.v=[fx*s.speed,0,fz*s.speed];s.settled=1;s.say.push({t:'dip'});return}
  if(!s.settled&&s.speed<2.5){s.settled=1;const q=s.land;if(q&&!q.told){q.told=1;s.say.push({t:'landed',field:strip?f:null,...grade(q,strip)})}}
}
/** How good was it? 3 is the best. */
export function grade(q,strip){const n=!strip?0:q.sink<1.75&&q.off<8&&!q.hops?3:q.sink<3.3&&q.hops<1&&q.off<14?2:1;return{score:n,sink:q.sink,off:q.off,hops:q.hops,text:n===3?'Perfect landing':n===2?'Smooth landing':n===1?(q.hops?'Bouncy landing':q.sink>5?'Rough landing':'Good landing'):'Landed in the wild'}}
