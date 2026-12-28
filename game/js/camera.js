// Four ways to see the flight: cockpit, nose, chase and wide. The camera leans, lags and shakes a little so speed is something you feel.
import * as THREE from 'three';import {clamp,lerp,damp,smooth} from './util.js';
export const VIEWS=['cockpit','chase','wide','nose'];const V=THREE.Vector3,Q=THREE.Quaternion;
export class Rig{
  constructor(){this.view='chase';this.pos=new V();this.q=new Q();this.look=[0,0];this.fov=70;this.sh=0;this.t=0;this.dir=new V(0,0,-1);this.head=new V();this.roll=0;this.k=1;this.eye=new V();this.sw=1;this.kick=0;this.back=0}
  set(v){if(v!==this.view){this.view=v;this.sw=0;this.snap=true}}
  shake(v){this.sh=Math.min(1.4,this.sh+v)}
  /** pq: the plane's own turn in space. base: field of view that suits the screen. */
  update(dt,f,pq,def,boost,aspect,motion=1){
    this.t+=dt;this.sw=Math.min(1,this.sw+dt*3);const P=new V(...f.p),vel=new V(...f.v).normalize(),sp=clamp((f.speed-150)/260),in_=this.view==='cockpit'||this.view==='nose';if(this.snap||this.pos.distanceTo(P)>900){this.dir.copy(vel);this.snap=true}
    const n=(a,b)=>Math.sin(this.t*a)*Math.sin(this.t*b+1.3),amp=(this.sh*.9+sp*sp*.10+boost*.22+f.low*.16*sp+f.near*.10+(f.gnd?clamp(f.speed/70)*.045+(f.shake||0)*.5:0))*motion;this.sh=damp(this.sh,0,3.4,dt);this.kick=damp(this.kick,boost,boost>this.kick?7:2.4,dt);
    const tall=aspect<1?1.18:1;let base=in_?(this.view==='cockpit'?67:78):this.view==='wide'?58:64;base*=tall;this.fov=damp(this.fov,base+sp*9+this.kick*13,this.snap?1e3:6,dt);
    if(in_){const e=this.view==='cockpit'?def.eye:[0,def.hull[3][1]+def.hull[3][3]*.55+.25,def.hull[2][0]-.2];const g=this.head;g.x=damp(g.x,-f.ix*.016-Math.sin(f.roll)*.010,5,dt);g.y=damp(g.y,-f.iy*.030-Math.min(.03,f.g*.012),5,dt);g.z=damp(g.z,-boost*-.045,4,dt);this.eye.set(g.x+n(31,23)*.004*amp*6,g.y+n(37,19)*.005*amp*6,g.z);
      this.pos.copy(this.eye).add(new V(...e)).applyQuaternion(pq).add(P);const lk=new Q().setFromEuler(new THREE.Euler(-.075+this.look[1]+f.iy*.045+n(29,17)*.006*amp,-this.look[0]-f.ix*.11,f.ix*.05+n(23,31)*.006*amp,'YXZ'));this.q.copy(pq).multiply(lk);this.dir.copy(vel)}
    else{const wide=this.view==='wide',L=def.len,dist=(wide?L*1.9+17:L*.92+6.4)*(1-.10*this.kick)*(aspect<1?1.25:1),up=wide?5.6:2.55;this.dir.lerp(vel,1-Math.exp(-(wide?3.4:6.2)*dt)).normalize();if(this.snap)this.dir.copy(vel);
      this.roll=this.snap?f.roll*.3:damp(this.roll,f.roll*(wide?.18:.36),4.5,dt);const d=this.dir.clone();if(this.look[0]||this.look[1])d.applyAxisAngle(new V(0,1,0),-this.look[0]);const m=new THREE.Matrix4().lookAt(new V(),d,new V(0,1,0)),q=new Q().setFromRotationMatrix(m).multiply(new Q().setFromAxisAngle(new V(0,0,1),-this.roll));const off=new V(-f.ix*1.4*motion,up-f.iy*1.1+this.look[1]*-9,dist+sp*1.8+boost*1.6).applyQuaternion(q);this.pos.copy(P).add(off);
      const aim=P.clone().add(new V(0,wide?1.6:1.25,-L*1.2).applyQuaternion(q));this.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(this.pos,aim,new V(0,1,0).applyQuaternion(q)));this.q.multiply(new Q().setFromEuler(new THREE.Euler(n(29,17)*.011*amp,n(23,13)*.009*amp,n(19,31)*.014*amp)))}
    this.snap=false;
  }
  /** Keeps an outside camera from dipping into the ground. */
  clear(world){if(this.view==='cockpit'||this.view==='nose')return;const s=world.sea?.(this.pos.x,this.pos.z)??-1e9,q=world.ground(this.pos.x,this.pos.z),g=s>q?s+1.25:q+2.4;if(this.pos.y<g)this.pos.y=g}
}
export const planeQ=(f,extra=0)=>new Q().setFromEuler(new THREE.Euler(f.pitch,-f.yaw,-(f.roll+(f.brD?f.brD*smooth(0,1,f.br)*6.28318:0))+extra,'YXZ'));
