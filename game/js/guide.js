// Helps you find an airfield and get down onto it: name tags in the sky, the pink line to the runway, and one short tip at a time.
import * as THREE from 'three';import {nearest,endFor,approach,spot,local} from './fields.js';import {LIFT} from './wheels.js';import {clamp,smooth} from './util.js';
const v=new THREE.Vector3(),kbd=k=>`<kbd>${k}</kbd>`;
export class Guide{
  /** o: race, stage, box (where tags go), set (settings), save, metric. */
  constructor(o){Object.assign(this,o);this.f=this.end=null;this.t=0;this.near=0;this.key='';this.el=this.race.fields.map(f=>{const p=document.createElement('p');p.className='port';p.innerHTML='<b></b><small></small>';p.firstChild.textContent=f.name[0].toUpperCase()+f.name.slice(1);this.box.append(p);return p});this.fd=[]}
  drop(){for(const p of this.el)p.remove();this.stage.fx?.route(null)}
  km(m){return this.set.mph?(m/1609.34).toFixed(1)+' mi':(m/1000).toFixed(1)+' km'}
  update(dt,cam,w,h){
    const r=this.race,f=r.f,p=f.p,live=r.respawn<=0,n=nearest(r.fields,p);this.t+=dt;if(!n)return;
    // which runway, and from which side. Once you are lined up it stops changing its mind.
    if(this.f!==n.f){this.f=n.f;this.end=null}const L=local(n.f,p[0],p[2]),far=n.d>n.f.hl+1500;if(!this.end||(far&&(this.re=(this.re||0)+dt)>.7)){this.re=0;this.end=endFor(n.f,p,f.yaw)}
    this.d=n.d;const[ax,az]=spot(n.f,this.end.aim,0);r.aim=f.gnd?null:[ax,n.f.y,az];r.port=n.f;r.portD=n.d;r.portEnd=this.end;
    const want=this.set.line&&live&&!f.gnd&&f.gear&&n.d<9000?n.f.name+this.end.s:'';if(want!==this.key){this.key=want;this.stage.fx.route(want?r.way=approach(n.f,this.end):(r.way=null),3600)}
    r.fields.forEach((q,i)=>{const e=this.el[i],D=Math.hypot(q.x-p[0],q.y-p[1],q.z-p[2]),me=q===n.f;if(!live||r.state!=='run'||f.gnd||D<q.hl*1.1||(!me&&D>16000)){if(this.fd[i]!==0){e.style.opacity=0;this.fd[i]=0}return}
      v.set(q.x,q.y+16+D*.012,q.z);const back=v.clone().sub(cam.position).dot(cam.getWorldDirection(new THREE.Vector3()))<0;v.project(cam);let x=v.x,y=v.y,side=0;if(back){x=-x;y=-y}if(back||Math.abs(x)>.86){side=x<0?-1:1;x=side*.86;y=clamp(y,-.2,.45)}y=clamp(y,-.55,.72);if(side&&!me){if(this.fd[i]!==0){e.style.opacity=0;this.fd[i]=0}return}
      e.style.opacity=me?1:.62;this.fd[i]=1;e.style.transform=`translate(${((x*.5+.5)*w).toFixed(1)}px,${((-y*.5+.5)*h).toFixed(1)}px) translate(-50%,-100%)`;const t=(side<0?'\u2190 ':'')+this.km(D)+(side>0?' \u2192':'');if(e.t!==t){e.t=t;e.lastChild.textContent=t}if(e.sd!==side){e.sd=side;e.classList.toggle('off',!!side)}});
  }
  /** The one thing worth knowing right now, or an empty string. kind: keys, touch or pad. */
  tip(kind,inp){
    const r=this.race,f=r.f,T=(a,b,c)=>kind==='touch'?b:kind==='pad'?c:a,up=this.set.invert?'\u2193':'\u2191',old=Object.keys(this.save.land).length>=2;if(r.respawn>0||r.state!=='run')return'';
    if(f.gnd){const landed=f.land&&!f.land.over;
      if(f.speed<3)return f.wire?'':T(`Hold ${kbd('Space')} for full power`,'Hold Boost for full power','Hold A for full power');
      if(landed&&f.thr<.2)return f.wire||f.speed<14?'':T(`Hold ${kbd('Shift')} to brake`,'Hold Brake to stop','Hold the left trigger to brake');
      if(f.speed>=LIFT-1)return T(`${kbd(up)} to lift off`,`Push your left thumb ${this.set.invert?'down':'up'} to lift off`,`Left stick ${this.set.invert?'down':'up'} to lift off`);return f.speed>12&&f.thr>.5&&!old?T('Keep it straight with the arrows','Keep it straight with your left thumb','Keep it straight with the left stick'):''}
    if(f.gear){const h=f.p[1]-this.f.y,al=local(this.f,f.p[0],f.p[2]);if(f.auto)return r.time-(r.flew||0)<7&&!old?T(`${kbd('Space')} tucks the wheels in and boosts`,'Boost tucks the wheels in','A tucks the wheels in and boosts'):'';if(old&&this.t>1e9)return'';
      const D=(al.al-this.end.aim)*this.end.s;if(f.air<14&&D<900)return T(`Let go and hold ${kbd('Shift')}. It will settle`,'Let go and hold Brake. It will settle','Hold the left trigger. It will settle');if(D>0&&D<5200&&f.speed>74&&f.air<450)return T(`Hold ${kbd('Shift')} to slow down`,'Hold Brake to slow down','Hold the left trigger to slow down');if(D<-150&&this.d<2600){this.past=(this.past||0)+.016;return this.past<6?'You passed it. Turn around and try again':''}this.past=0;return this.set.line?'Follow the pink line down to the runway':''}
    // flying free: offer the wheels when a runway is close
    const close=this.d<4200&&r.time-(r.flew||-99)>16&&f.p[1]-this.f.y<1900;if(!close){this.near=0;return''}this.near+=.016;return this.near<7?T(`${kbd('G')} for wheels down to land at ${this.f.name}`,`Tap Wheels to land at ${this.f.name}`,`X for wheels down to land at ${this.f.name}`):''}
}
