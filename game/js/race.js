// The rules of a race: places, gates, boost earned from brave flying, rivals, crashes, stars and ghosts. No drawing in here.
import {clamp,lerp,damp,smooth,rng,wrapPi} from './util.js';import {newBoost,fill,pressBoost,stepBoost,boostMul} from './boost.js';import {newFlight,stepFlight} from './flight.js';import {stepFree,parkAt,stand} from './wheels.js';import {afloat,onWater} from './float.js';import {parked,nearest,endFor,spot,slopeAt} from './fields.js';
export const TIERS=[{id:'rookie',name:'Open Race',pace:1.09,band:.10,gap:62,early:.18,rev:false,txt:'Six rivals. A good first race.'},{id:'pro',name:'Return Leg',pace:1.155,band:.09,gap:58,early:.13,rev:true,txt:'The same place, flown the other way.'},{id:'ace',name:'Ace Race',pace:1.215,band:.08,gap:55,early:.10,rev:false,txt:'Rivals who rarely make mistakes.'},{id:'ghost',name:'Time Trial',ghost:true,rev:false,txt:'Just you, the clock and your best run.'}];
export const RIVALS=[['Mara Voss',1,['#e6b020','#1a1a1c','#f4f0e4']],['Ilya Brandt',2,['#3a3f4a','#e2452f','#f1ede2']],['Coco Lindqvist',3,['#f05a78','#fff3ea','#2a1740']],['Tomas Reyes',1,['#1c7a4a','#f2efe2','#e0b23a']],['Wren Okafor',2,['#f2f2ee','#7a2bd0','#16151c']],['Dax Moreno',3,['#0e1a34','#35c0e8','#f6f4ee']]];
/** Fair times for each star in a time trial: worked out from the length of the course and the plane you brought. */
export const starTimes=(len,plane)=>{const v=plane.speed;return[len/(v*1.11),len/(v*1.20),len/(v*1.28)]};
export class Race{
  constructor({course,plane,tier=0,world,seed=1,ghost=null,assist=1,free=false,fields=[],home=0}){
    if(free)world=afloat(world);Object.assign(this,{course,plane,world,ghost,assist,free,fields});this.home=fields[home]||null;this.tier=TIERS[tier];this.R=rng(seed*977+13);this.b=newBoost();this.time=0;this.state='count';this.count=3.2;this.gate=0;this.streak=0;this.best=0;this.s=120;this.crashes=0;this.place=1;this.ev=[];this.top=0;this.stat={near:0,low:0,roll:0,slip:0,gate:0,perfect:0,pass:0,air:0};this.rec=[];this.recT=0;this.combo=0;this.comboT=0;this.respawn=0;this.hold={near:0,low:0,slip:0};this.rollT=9;this.off=0;this.offY=0;this.boostTime=0;
    const a=course.at(this.s),yaw=Math.atan2(a.t[0],-a.t[2]);this.f=newFlight(a.p,yaw,plane.speed*.8);this.f.pitch=Math.asin(a.t[1]);
    this.rivals=this.tier.ghost||free?[]:RIVALS.map(([name,pl,cols],i)=>{const row=i;return{name,pl,cols,i,s:this.s+60+row*this.tier.gap,v:plane.speed*.8,lat:(i%2?1:-1)*(16+(i>>1)*9),dy:(i%3-1)*8,tl:0,td:0,nt:2+this.R()*4,skill:.958+.0155*i+this.R()*.012,bt:3+this.R()*5,boost:0,roll:0,pitch:0,yaw,p:[0,0,0],px:0,done:0,fade:course.len/(plane.speed*1.22)*(.12+.088*i),spin:0,ahead:true,rt:0,barrel:0}});this.place=this.rivals.length+1;this.pose(0);if(this.home){const k=parked(this.home);parkAt(this.f,k.p,k.yaw,plane);if(this.home.kind===4)this.moor()}
  }
  say(t,d={}){this.ev.push({t,...d})}
  /** Sits still on the water where it is. */
  moor(){onWater(this.f,this.world,stand(this.plane));this.f.settled=1;this.f.fl=1;this.f.gear=this.f.gk=1;this.f.land=null}
  /** Comes in from far away, already flying, with the airfield ahead. */
  arrive(edge){const q=this.home,f=this.f;let x,z,bd=0;for(const e of q.ends)for(let d=5600;d>=3000&&d>bd;d-=200){const[a,b]=spot(q,e.aim+e.s*d,420);if(Math.max(Math.abs(a),Math.abs(b))<edge-1300){bd=d;x=a;z=b}}if(!bd){const l=Math.hypot(q.x,q.z)||1;x=q.x-q.x/l*4800;z=q.z-q.z/l*4800}let g=q.y;for(let k=0;k<=1;k+=.1)g=Math.max(g,this.world.ground(lerp(x,q.x,k*.6),lerp(z,q.z,k*.6)));const y=g+430,yaw=Math.atan2(q.x-x,-(q.z-z));Object.assign(f,newFlight([x,y,z],yaw,this.plane.speed*.95));Object.assign(f,{gnd:0,sea:0,gear:0,gk:0,fl:0,land:null,auto:0,hop:0,tk:0});this.state='run';this.count=0;this.flew=0;fill(this.b,.6)}
  /** Adds boost and keeps the chain going. */
  earn(kind,v,label){const m=1+Math.min(this.combo,10)*.05;const got=fill(this.b,v*m);this.stat[kind]=(this.stat[kind]||0)+1;this.combo++;this.comboT=4.2;this.best=Math.max(this.best,this.combo);this.say('earn',{kind,label,combo:this.combo,got})}
  step(dt,inp){
    this.ev.length=0;const f=this.f,c=this.course;
    if(this.state==='count'&&this.home){this.count-=dt;stepFree(f,{x:0,y:0},dt,this.world,this.plane,{mul:1,on:false},1,this.fields);if(this.count<=0){this.state='run';this.say('ready')}return this.ev}
    if(this.state==='count'){const was=Math.ceil(this.count);this.count-=dt;const now=Math.ceil(this.count);if(now!==was&&now>0&&now<=3)this.say('count',{n:now});if(this.count<=0){this.state='run';this.say('go')}
      const a=c.at(this.s);this.s+=this.plane.speed*.55*dt;const w=c.at(this.s);f.p=[...w.p];f.yaw=Math.atan2(w.t[0],-w.t[2]);f.pitch=Math.asin(clamp(w.t[1],-1,1));f.speed=this.plane.speed*.8;f.v=w.t.map(v=>v*f.speed);f.roll=damp(f.roll,clamp(w.k*f.speed*1.4,-1,1),3,dt);for(const r of this.rivals){r.s+=this.plane.speed*.55*dt}this.pose(dt);return this.ev}
    if(this.state==='done'){this.time+=dt;this.after=(this.after||0)+dt;const a=c.at(this.s),f=this.f,sp=f.speed=damp(f.speed,this.plane.speed*.9,.8,dt);this.s+=sp*dt;this.off*=Math.exp(-dt*.7);this.offY*=Math.exp(-dt*.7);const w=c.at(this.s),h=Math.hypot(w.t[0],w.t[2])||1,up=Math.max(0,this.s-c.finish)**2*.00012;const o=[...f.p];f.p=[w.p[0]-w.t[2]/h*this.off,Math.max(w.p[1]+this.offY+up,this.world.ground(w.p[0],w.p[2])+14),w.p[2]+w.t[0]/h*this.off];const d=f.p.map((v,i)=>(v-o[i])/Math.max(dt,1e-4)),l=Math.hypot(...d)||1;f.v=d.map(v=>v/l*sp);f.yaw+=wrapPi(Math.atan2(d[0],-d[2])-f.yaw)*(1-Math.exp(-5*dt));f.pitch=damp(f.pitch,Math.asin(clamp(d[1]/l,-1,1)),5,dt);f.roll=damp(f.roll,clamp(w.k*sp*1.3,-1,1),3,dt);f.ix=damp(f.ix,0,4,dt);f.iy=damp(f.iy,0,4,dt);f.near=f.low=0;stepBoost(this.b,dt);this.rivalsStep(dt);return this.ev}
    if(this.respawn>0){this.respawn-=dt;this.time+=this.state==='run'?dt:0;if(this.respawn<=0)this.put();this.rivalsStep(dt);return this.ev}
    const run=this.state==='run';if(run)this.time+=dt;if(this.home&&run)return this.roam(dt,inp);
    if(inp.boost&&run){const q=pressBoost(this.b);this.say('boost',{q,lvl:this.b.lvl})}stepBoost(this.b,dt);if(this.b.lvl)this.boostTime+=dt;
    const i={...inp};if(this.assist&&!this.free){const a=c.at(this.s+f.speed*.55);let e=wrapPi(Math.atan2(a.t[0],-a.t[2])-f.yaw);const near=c.at(this.s),off=Math.abs(this.off);if(Math.abs(e)<.9&&off<260){const k=(1-Math.min(1,Math.abs(inp.x)*1.6))*this.assist;i.x=clamp(inp.x+clamp(e*1.5-this.off/420,-.62,.62)*k,-1,1);const ky=(1-Math.min(1,Math.abs(inp.y)*1.8))*this.assist;const wy=Math.asin(clamp(a.t[1],-1,1))-clamp(this.offY/330,-.25,.25);i.y=clamp(inp.y+clamp((wy-f.pitch)*1.5,-.6,.6)*ky,-1,1)}}
    const slip=this.slip(dt);const mul=boostMul(this.b,this.plane)*(1+.05*slip);stepFlight(f,i,dt,this.world,this.plane,{mul,on:this.b.lvl>0||slip>.3},this.assist?1:.6);
    this.top=Math.max(this.top,f.speed);if(f.crash){this.crash();this.rivalsStep(dt);return this.ev}
    if(f.scrape>0){this.say('scrape',{v:f.scrape,side:f.hitSide||1});this.combo=0}
    if(!this.free){const q=c.nearest(f.p,this.s);this.s=q.s;this.off=q.lat;this.offY=q.dy;if(q.d>620){this.lost=(this.lost||0)+dt;if(this.lost>.05&&!this.warned){this.warned=true;this.say('lost')}if(this.lost>3.2){this.lost=0;this.warned=false;this.respawn=.35;this.say('reset')}}else{this.lost=0;this.warned=false}this.gates()}
    this.style(dt,slip);this.rivalsStep(dt);this.bump(dt);
    if(run&&!this.free){this.recT-=dt;if(this.recT<=0){this.recT+=.125;this.rec.push(f.p[0],f.p[1],f.p[2],f.yaw,f.pitch,f.roll+(f.brD?f.brD*f.br*6.283:0))}}
    return this.ev;
  }
  /** Free flight: the runway, the air and back again. */
  roam(dt,inp){
    const f=this.f,down=f.gnd||f.gear;if(inp.boost&&(!f.gnd||f.sea&&f.speed>20)){if(f.sea){const q=pressBoost(this.b);this.say('boost',{q,lvl:this.b.lvl})}else{if(f.gear&&f.air>14){f.gear=0;f.auto=0;this.say('gear',{on:0})}if(!f.gear){const q=pressBoost(this.b);this.say('boost',{q,lvl:this.b.lvl})}}}
    stepBoost(this.b,dt);if(this.b.lvl)this.boostTime+=dt;const mul=boostMul(this.b,this.plane);stepFree(f,{...inp,power:inp.power||(f.gnd&&inp.y>.3&&!inp.brake?1:0)},dt,this.world,this.plane,{mul,on:this.b.lvl>0},this.assist?1:.6,this.fields);this.top=Math.max(this.top,f.speed);
    for(const e of f.say){this.say(e.t,e);if(e.t==='liftoff'){this.flew=this.time;fill(this.b,.35)}if(e.t==='landed')fill(this.b,.2+.2*e.score);if(e.t==='slap'&&e.air>.55)this.earn('air',.05+.05*Math.min(2,e.air),e.air>1.5?'Huge air':e.air>.95?'Big air':'Nice jump')}
    if(f.crash){this.sunk=!!(this.world.sea&&this.world.wet(f.p[0],f.p[2])&&f.splash)&&[f.p[0],f.p[2],f.yaw];this.far=down?nearest(this.fields,f.p):null;this.wasG=f.gnd||this.time-(this.flew??-99)<7;this.crash();return this.ev}
    if(f.scrape>0){if(this.world.sea&&this.world.wet(f.p[0],f.p[2]))this.say('skim',{v:f.scrape});else{this.say('scrape',{v:f.scrape,side:f.hitSide||1});this.combo=0}}if(f.sea){fill(this.b,dt*(.02+clamp(f.speed/80)*.05));if(f.rolled)this.earn('roll',.1,'Water roll')}if(!f.gnd&&!f.gear)this.style(dt,0);else if((this.comboT-=dt)<=0)this.combo=0;return this.ev;
  }
  style(dt,slip){
    const f=this.f,h=this.hold;fill(this.b,dt*(.010+f.near*.075+f.low*.060+slip*.13+(this.free?.05:0)));
    if((this.comboT-=dt)<=0&&this.combo){this.combo=0;this.say('chainEnd')}
    h.near=f.near>.22?h.near+dt:0;if(h.near>.30&&!h.nd){h.nd=1;this.earn('near',.055,f.near>.75?'So close!':'Near miss')}if(!h.near)h.nd=0;
    h.low=f.low>.45?h.low+dt:0;if(h.low>.8){h.low=-1.6;this.earn('low',.045,'Low pass')}
    h.slip=slip>.35?h.slip+dt:0;if(h.slip>.7){h.slip=-1.8;this.earn('slip',.05,'Slipstream')}
    this.rollT+=dt;if(f.rolled){const v=this.rollT>2.6?.085:.02;this.rollT=0;this.earn('roll',v,'Barrel roll')}
  }
  slip(dt){let k=0;const f=this.f;for(const r of this.rivals){const d=[r.p[0]-f.p[0],r.p[1]-f.p[1],r.p[2]-f.p[2]],L=Math.hypot(...d);if(L<16||L>210)continue;const q=(d[0]*f.v[0]+d[1]*f.v[1]+d[2]*f.v[2])/(L*f.speed);if(q<.9)continue;const side=L*Math.sqrt(Math.max(0,1-q*q));k=Math.max(k,smooth(26,9,side)*smooth(210,120,L))}this.slipK=damp(this.slipK||0,k,7,dt);return this.slipK}
  gates(){const g=this.course.gates[this.gate];if(!g||this.s<g.s)return;const d=Math.hypot(this.f.p[0]-g.p[0],this.f.p[1]-g.p[1],this.f.p[2]-g.p[2]),lat=Math.sqrt(Math.max(0,d*d-((this.f.p[0]-g.p[0])*g.t[0]+(this.f.p[1]-g.p[1])*g.t[1]+(this.f.p[2]-g.p[2])*g.t[2])**2));this.gate++;
    if(g.last){if(this.state==='run'){this.state='done';this.finishTime=this.time;this.place=1+this.rivals.filter(r=>r.done).length;this.say('finish',{place:this.place,time:this.time})}return}
    if(lat<g.r+5){const pf=lat<g.r*.36;this.streak++;g.hit=pf?2:1;this.earn(pf?'perfect':'gate',pf?.13:.085,pf?'Dead centre':'Ring');this.say('gate',{perfect:pf,n:this.gate-1,streak:this.streak})}else{this.streak=0;g.hit=-1;this.say('miss',{n:this.gate-1})}}
  crash(){this.crashes++;this.combo=0;this.b.lvl=0;this.b.tank=clamp(this.b.tank-.12);this.respawn=.95;this.say('crash',{p:[...this.f.p],v:[...this.f.v]})}
  put(){const f=this.f,c=this.course;let p,yaw,pitch;f.gnd=0;f.gear=0;f.gk=0;f.land=null;f.splash=0;f.sea=0;
    if(this.sunk){let[x,z,y]=this.sunk;this.sunk=null;const W=this.world,ok=(a,b)=>W.wet(a,b)&&!W.blocked(a,1.5,b,4),dx=Math.sin(y),dz=-Math.cos(y);for(let d=0;d<=120;d+=12)if(ok(x-dx*d,z-dz*d)){x-=dx*d;z-=dz*d;break}if(!ok(x+dx*45,z+dz*45)||!ok(x+dx*90,z+dz*90))y+=Math.PI; // never left facing a wall
      parkAt(f,[x,0,z],y,this.plane);this.moor();return this.say('back')}
    if(this.home&&this.far&&this.far.d<4200){const q=this.far.f;this.far=null;if(this.wasG){const k=parked(q);parkAt(f,k.p,k.yaw,this.plane);return this.say('back')}
      const e=endFor(q,f.p,f.yaw),d=1900,[x,z]=spot(q,e.aim+e.s*d,0);Object.assign(f,newFlight([x,Math.max(slopeAt(q,e,d)+14,this.world.ground(x,z)+40),z],e.yaw,84));f.gear=1;f.gk=1;f.gnd=0;f.auto=0;f.thr=.4;f.pitch=-e.deg*.0175*.8;f.v=[Math.sin(f.yaw)*Math.cos(f.pitch),Math.sin(f.pitch),-Math.cos(f.yaw)*Math.cos(f.pitch)].map(v=>v*84);return this.say('back',{again:1})}
    if(this.free){const g=this.world.ground(f.p[0],f.p[2]);p=[f.p[0]-f.v[0]*.6,0,f.p[2]-f.v[2]*.6];p[1]=Math.max(f.p[1],g,this.world.ground(p[0],p[2]))+90;yaw=f.yaw;pitch=.05}else{const a=c.at(Math.max(60,this.s-30));p=[...a.p];yaw=Math.atan2(a.t[0],-a.t[2]);pitch=Math.asin(clamp(a.t[1],-1,1))}Object.assign(f,newFlight(p,yaw,this.plane.speed*.92));f.pitch=pitch;f.v=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)].map(v=>v*f.speed);this.say('back')}
  bump(dt){const f=this.f;for(const r of this.rivals){const d=[f.p[0]-r.p[0],f.p[1]-r.p[1],f.p[2]-r.p[2]],L=Math.hypot(...d);if(L<9.5&&L>.01&&!(r.bt2>0)){const k=(9.5-L)/L;for(let i=0;i<3;i++){f.p[i]+=d[i]*k*.6;f.v[i]+=d[i]/L*16}const lat=Math.sign(r.lat-this.off)||1;r.lv=(r.lv||0)+lat*22;r.bt2=.6;this.say('bump',{side:-lat})}r.bt2=(r.bt2||0)-dt}}
  rivalsStep(dt){
    const run=this.state!=='count',P=this.plane.speed,pace=((this.tier.pace||1)+(this.plane.boost-1.36)*.38)*(this.course.pace||1);for(const r of this.rivals){
      if(run){r.bt-=dt;if(r.bt<0){if(r.boost){r.boost=0;r.bt=4+this.R()*6}else{r.boost=1;r.bt=1.6+this.R()*1.4}}r.nt-=dt;if(r.nt<0){r.nt=2.4+this.R()*3.6;r.tl=(this.R()*2-1);r.td=(this.R()*2-1);if(this.R()<.16)r.barrel=this.R()<.5?1:-1}
        const gap=r.s-this.s,T=this.tier;let band=gap>0?-Math.min(1,gap/700)*T.band:Math.min(1,-gap/600)*T.band*1.25;band+=T.early*smooth(r.fade+7,r.fade-3,this.time);const ah=this.course.at(r.s+120),bend=Math.min(.10,Math.abs(ah.k)*34);const v=P*pace*r.skill*(1+band-bend+(r.boost?.17:0))-ah.t[1]*34;r.v=damp(r.v,v,1.1,dt);r.s+=r.v*dt*Math.hypot(ah.t[0],ah.t[2]);if(!r.done&&r.s>=this.course.finish){r.done=this.time||1}}
    }
    this.pose(dt);if(run&&this.state==='run'){let pl=1;for(const r of this.rivals){const ah=r.s>this.s+1;if(ah||r.done)pl++;if(r.ahead!==ah){r.ahead=ah;r.rt=this.time;if(!ah&&this.time>1.5&&this.time-(r.lastPass||-9)>5){r.lastPass=this.time;this.earn('pass',.07,'Passed '+r.name.split(' ')[1])}}}this.place=pl}
  }
  pose(dt){for(const r of this.rivals){const a=this.course.at(r.s,r.o||(r.o={p:[0,0,0],t:[0,0,0]})),w=.72,t=this.state==='count'?r.lat:r.tl>0?r.tl*a.wr*w:r.tl*a.wl*w,lim=clamp(t,-a.wl*w-4,a.wr*w+4);r.lv=damp(r.lv||0,(lim-r.lat)*.75,2.2,dt||.001);r.lat+=r.lv*dt;r.dy=damp(r.dy,r.td*9,.7,dt);const h=Math.hypot(a.t[0],a.t[2])||1,x=a.p[0]-a.t[2]/h*r.lat,z=a.p[2]+a.t[0]/h*r.lat;let y=a.p[1]+r.dy;const g=this.world.ground(x,z)+12;if(y<g)y=g;r.y=r.y==null?y:Math.max(g-4,damp(r.y,y,6,dt));const op=r.p;r.p=[x,r.y,z];
      const yaw=Math.atan2(a.t[0],-a.t[2])+Math.atan2(r.lv||0,r.v);r.yaw=yaw;r.pitch=Math.asin(clamp(a.t[1],-1,1));r.roll=damp(r.roll,clamp(a.k*r.v*1.25+(r.lv||0)*.055,-1.25,1.25),4.5,dt);if(r.barrel){r.spin+=dt/.75*r.barrel;if(Math.abs(r.spin)>=1){r.spin=0;r.barrel=0}}}}
  stars(){if(this.state!=='done')return 0;if(this.tier.ghost){const t=starTimes(this.course.finish-120,this.plane);return t.filter(v=>this.finishTime<=v).length}return(this.place<=3?1:0)+(this.place===1?1:0)+(this.place===1&&!this.crashes?1:0)}
  ghostAt(t,o){const g=this.ghost;if(!g)return null;const k=t/.125,i=k|0;if(i<0||(i+1)*6+5>=g.length)return null;const u=k-i,a=i*6;for(let q=0;q<3;q++)o.p[q]=lerp(g[a+q],g[a+6+q],u);o.yaw=g[a+3]+wrapPi(g[a+9]-g[a+3])*u;o.pitch=lerp(g[a+4],g[a+10],u);o.roll=g[a+5]+wrapPi(g[a+11]-g[a+5])*u;return o}
}
