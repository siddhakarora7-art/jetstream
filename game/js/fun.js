// Things to do while you fly around: balloons to pop, people who need a lift, ramps on the water, and the ring that takes you to another place. No drawing in here.
import {rng,clamp} from './util.js';import {local,onRunway} from './fields.js';
/** Places you can be sent to that are not runways. All on open water. */
export const SPOTS={
  canyon:{ranch:['the river bend',-1,-1]},everest:{},
  newyork:{liberty:['the Statue of Liberty',-4950,6350],bridge:['the East River',1010,2500],hudson:['the Hudson piers',-2560,-700]},
  borabora:{huts:['the huts on stilts',3180,-2050],diver:['outside the reef',-5250,-900],matira:['Matira beach',620,5450],toopua:['Motu Toopua',-2150,2150],anau:['Anau village',2650,1250]}};
/** who, where from, where to, what they say when you deliver them. A number is a runway, a word is a spot on the water. raft: they are drifting and waving. */
export const JOBS={
  canyon:[['A geologist',0,2,'She has rocks to count. Thank you!'],['Rafters who lost their raft','ranch',0,'Dry land at last!',1],['The mail',1,0,'Only two days late.']],
  everest:[['A doctor',0,1,'Straight to the clinic. Thank you!'],['Oxygen for the climbers',1,2,'They were running low.'],['Two frozen climbers',2,0,'Hot soup. Finally!']],
  newyork:[['A pilot who missed the ship',0,1,'Just in time!'],['A rower without oars','bridge',0,'Never again.',1],['A film crew','hudson','liberty','That is the shot!']],
  borabora:[['Two honeymooners',1,'huts','This is paradise!'],['A diver far from the boat','diver',2,'I thought nobody saw me.',1],['Fresh pineapples','matira','toopua','Breakfast is saved.'],['A doctor',2,'anau','The baby is on its way!']]};
/** x, z, heading, length, height: wooden ramps floating on the water. */
export const RAMPS={borabora:[[1230,-2350,199,30,5.2],[2900,-2000,170,30,5.2],[-2050,300,172,34,6.4],[3300,900,180,30,5.2]],newyork:[[-3600,3600,10,34,6],[-2900,300,205,34,6]]};
export const BALLOONS=12;
const ramp_=([x,z,hd,len,h])=>{const a=hd*Math.PI/180;return{x,z,yaw:a,dx:Math.sin(a),dz:-Math.cos(a),len,h,w:5.4}};
export const ramps=id=>(RAMPS[id]||[]).map(ramp_);
/** Height of the ramps above the water at a point. */
export const rampAt=list=>(x,z)=>{for(const r of list){const a=x-r.x,b=z-r.z,al=a*r.dx+b*r.dz,ac=-a*r.dz+b*r.dx;if(al>0&&al<r.len&&Math.abs(ac)<r.w)return r.h*Math.pow(al/r.len,1.25)}return 0};
/** Where the balloons float: beside the race line, some low enough to catch from the water. */
export function balloons(id,course,world){const R=rng(id.length*71+5),o=[];for(let i=0;i<BALLOONS;i++){const s=course.len*(.05+.90*(i+.2+R()*.6)/BALLOONS),a=course.at(s),h=Math.hypot(a.t[0],a.t[2])||1,side=R()<.5?-1:1,w=(side>0?a.wr:a.wl)*(.25+R()*.5),x=a.p[0]-a.t[2]/h*w*side,z=a.p[2]+a.t[0]/h*w*side,g=Math.max(world.ground(x,z),world.sea?.(x,z)??-1e9),wet=world.sea&&world.sea(x,z)>world.ground(x,z);let y=a.p[1]+(R()-.2)*34;if(wet&&i%2)y=g+4.2;y=Math.max(y,g+4.2);o.push({x,y,z,i})}return o}
export class Fun{
  /** o: race, id, course, world, fields, save {pop, jobs}, line (river points for the canyon). */
  constructor(o){Object.assign(this,o);const s=o.save;this.all=balloons(o.id,o.course,o.world);const p=s.pop[o.id]||[];this.b=this.all.map(q=>({...q,got:p.includes(q.i)}));if(this.b.every(q=>q.got)){this.b.forEach(q=>q.got=false);this.again=1}this.chain=0;this.ct=0;this.ev=[];this.k=(s.jobs[o.id]|0)%JOBS[o.id].length;this.has=0;this.wait=0;this.gate=null;this.target()}
  popped(){return this.b.filter(q=>q.got).length}
  /** The job on offer, and where to go next for it. */
  target(){const j=this.job=JOBS[this.id][this.k],s=j[this.has?2:1];let t;if(typeof s==='number'){const f=this.fields[s];t={f,name:f.name,x:f.x,y:f.y,z:f.z,water:f.kind===4}}else{const q=SPOTS[this.id][s];let[,x,z]=q;if(x===-1&&this.line){const p=this.line[Math.floor(this.line.length*.68)];x=p[0];z=p[1]}t={name:q[0],x,z,y:Math.max(0,this.world.sea?.(x,z)??0),water:true,r:150}}t.has=this.has;t.who=j[0];t.raft=!this.has&&!!j[4];return this.t=t}
  near(f){const t=this.t;if(t.f&&t.f.kind!==4)return onRunway(t.f,f.p[0],f.p[2],30);const d=Math.hypot(t.x-f.p[0],t.z-f.p[2]);return t.f?onRunway(t.f,f.p[0],f.p[2],170):d<t.r}
  say(t,d={}){this.ev.push({t,...d})}
  step(dt){
    const r=this.race,f=r.f;if(r.respawn>0||r.state!=='run')return[];if((this.ct-=dt)<=0)this.chain=0;
    const s=Math.max(1,Math.ceil(f.speed*dt/8));for(const b of this.b){if(b.got)continue;const dx=b.x-f.p[0],dy=b.y-f.p[1],dz=b.z-f.p[2];if(Math.abs(dx)>60||Math.abs(dz)>60||Math.abs(dy)>40)continue;for(let i=0;i<=s;i++){const k=i/s*dt;if(Math.hypot(dx+f.v[0]*k,dy+f.v[1]*k,dz+f.v[2]*k)<11){b.got=true;this.chain++;this.ct=9;const n=this.popped();this.say('balloon',{p:[b.x,b.y,b.z],n,of:BALLOONS,chain:this.chain});const L=this.save.pop[this.id]||(this.save.pop[this.id]=[]);if(!L.includes(b.i))L.push(b.i);if(n===BALLOONS)this.say('allballoons');break}}}
    // stop beside them and they climb in or out
    if(f.gnd&&f.speed<5&&this.near(f)){this.wait+=dt;if(this.wait>1.1){this.wait=0;if(!this.has){this.has=1;const who=this.job[0];this.target();this.say('pickup',{who,to:this.t.name})}else{this.has=0;const j=this.job;this.save.jobs[this.id]=(this.save.jobs[this.id]|0)+1;this.k=(this.k+1)%JOBS[this.id].length;this.target();this.say('deliver',{who:j[0],txt:j[3],n:this.save.jobs[this.id]})}}}else this.wait=0;
    if(this.gate){const g=this.gate,dx=g.p[0]-f.p[0],dy=g.p[1]-f.p[1],dz=g.p[2]-f.p[2],d=Math.hypot(dx,dy,dz);if(d<g.r+f.speed*dt){this.gate=null;this.say('trip',{to:g.to})}else if(!f.gnd&&!f.gear&&(d>3400||(d>400&&(dx*f.v[0]+dy*f.v[1]+dz*f.v[2])/(d*Math.max(f.speed,1))<-.3)))this.ring(g.to)}else if(this.want&&!f.gnd&&f.air>40){const to=this.want;this.want=null;this.ring(to)}
    const o=this.ev;this.ev=[];return o}
  /** Hangs the travel ring in the sky ahead of you, or waits until you have taken off. */
  ring(to){const f=this.race.f;if(f.gnd||f.air<40){this.want=to;this.gate=null;this.say('ring');return}const y0=f.yaw,D=1500,x=f.p[0]+Math.sin(y0)*D,z=f.p[2]-Math.cos(y0)*D;let g=-1e9;for(let k=.2;k<=1.2;k+=.1)g=Math.max(g,this.world.ground(f.p[0]+Math.sin(y0)*D*k,f.p[2]-Math.cos(y0)*D*k));const y=Math.max(f.p[1]+90,g+150),c=Math.hypot(D,y-f.p[1]);this.gate={to,p:[x,y,z],t:[Math.sin(y0)*D/c,(y-f.p[1])/c,-Math.cos(y0)*D/c],r:70,hit:0,last:true,s:0};this.want=null;this.say('ring')}
  cancel(){this.gate=this.want=null;this.say('ring')}
}
/** Stars for flying around: one for every runway landed on, one for all the balloons, one for three jobs. */
export function freeStars(id,save,fields){return(fields.every(f=>save.land[id+'.'+f.name])?1:0)+((save.pop[id]||[]).length>=BALLOONS?1:0)+((save.jobs[id]|0)>=3?1:0)}
