// The three places: where they are, how the light falls, and what the air is like.
import * as THREE from 'three';import {Terrain,CANYON,EVEREST,ISLAND} from './terrain.js';import {Sea} from './ocean.js';import {Town} from './town.js';import {take} from './gpu.js';import {river} from './water.js';import {City} from './city.js';import {scatter} from './scatter.js';import {Shade} from './shade.js';import {U} from './glsl.js';import {FIELDS,paths,pack} from './fields.js';import {Airfield} from './airfield.js';
export const PLACES={
  canyon:{name:'Grand Canyon',where:'Arizona, USA',when:'Sunset',lat:36.1,lon:-112.0,
    sky:{sunAz:248,sunEl:16,mie:7e-6,alt:900,sunI:20,sunTint:[1.12,.98,.86],skyTint:[1,1,1.02],ground:[.42,.24,.14],cirrus:.75},
    air:{fog:[3.0e-5,900,1100,.8],mist:[3.5e-5,760,170,0],clouds:[4200,6600,.50,.0075],cloudScale:[4300,620,12]},
    grade:{expo:.62,key:.17,con:.46,sat:1.16,lift:[.004,.002,.010],gain:[1.05,1,.95],bloom:.036,rays:.30},
    look:{lum:5,trail:[2.6,2.3,2.0,.5],dust:[1.5,1.0,.68],spray:[2.6,2.4,2.2],smoke:[.5,.36,.28],fx:{speck:[4,3,2,.42],w:.016,box:80,len:.011,ring:[1,.62,.10],ring2:[1,.96,.86],smoke:[.5,.36,.28]}}},
  everest:{name:'Himalayas',where:'Mount Everest, Nepal',when:'Dawn',lat:27.99,lon:86.93,
    sky:{sunAz:128,sunEl:10,mie:2.6e-6,alt:5000,sunI:21,sunTint:[1.15,.96,.80],skyTint:[.96,1,1.06],ground:[.46,.46,.50],cirrus:.35},
    air:{fog:[.8e-5,4300,1500,.75],mist:[2.2e-5,4500,260,0],clouds:[2900,3950,.74,.009],cloudScale:[3600,520,16]},
    grade:{expo:.56,key:.20,con:.42,sat:1.12,lift:[.002,.006,.018],gain:[1.02,1,1.0],bloom:.036,rays:.26},
    look:{lum:5.5,trail:[3.2,3.3,3.5,.5],dust:[3.4,3.6,4.0],spray:[3.4,3.6,4.0],smoke:[1.6,1.7,1.9],fx:{speck:[5,5.2,5.6,.7],w:.022,fall:3,box:85,len:.010,ring:[1,.42,.12],ring2:[1,.97,.92],smoke:[1.6,1.7,1.9]}}},
  newyork:{name:'New York',where:'Manhattan, USA',when:'Night',lat:40.75,lon:-73.98,
    sky:{sunAz:300,sunEl:-3.2,mie:9e-6,alt:20,sunI:30,skyTint:[.8,.95,1.25],ground:[.05,.045,.04],cirrus:.0,night:1,moon:[.55,.62,-.42],moonE:[.055,.075,.12],glow:[.020,.013,.013],ambient:[.003,.004,.008]},
    air:{fog:[3.2e-5,0,420,1],mist:[2.6e-5,0,60,0],clouds:[950,1700,.50,.010],cloudScale:[1900,330,10],airGlow:[.040,.026,.019,210],flat:true},
    grade:{expo:1.7,key:.085,con:.50,sat:1.18,lift:[.004,.007,.018],gain:[1.02,1,1.02],bloom:.060,rays:0},
    look:{lum:.55,env:2.2,rain:.42,hemi:[[.10,.12,.22],[.34,.20,.11]],trail:[.20,.21,.26,.4],dust:[.05,.045,.045],spray:[.16,.17,.21],smoke:[.05,.045,.045],fx:{speck:[.32,.36,.46,.40],w:.011,fall:9,box:70,len:.013,ring:[.10,.85,1],ring2:[1,.35,.62],smoke:[.05,.045,.045]}}},
  borabora:{name:'Bora Bora',where:'French Polynesia',when:'Morning',lat:-16.4965,lon:-151.7415,
    sky:{sunAz:62,sunEl:41,mie:4.2e-6,alt:20,sunI:20,sunTint:[1.05,1,.93],skyTint:[.97,1,1.04],ground:[.16,.30,.30],cirrus:.45},
    air:{fog:[1.5e-5,120,900,.85],mist:[0,0,1,0],clouds:[1250,2500,.44,.0085],cloudScale:[2900,480,11]},
    grade:{expo:.46,key:.20,con:.42,sat:1.20,lift:[.002,.005,.012],gain:[1.01,1,1.0],bloom:.030,rays:.16},
    look:{lum:7,trail:[4.4,4.5,4.7,.5],dust:[4.6,4.2,3.4],spray:[5.2,5.6,5.8],smoke:[1.2,1.2,1.2],fx:{speck:[7,7.2,7.4,.34],w:.014,box:80,len:.010,ring:[1,.36,.10],ring2:[1,.97,.90],smoke:[1.2,1.2,1.2]}}}
};
export class Land{
  constructor(ctx,id){this.ctx=ctx;this.id=id;this.def=PLACES[id];this.group=new THREE.Group()}
  async load(tick){
    const{r,sky,air,post,q,meta}=this.ctx,d=this.def;sky.set(d.sky);air.set(d.air);post.g=d.grade;await tick?.(.2);this.fields=FIELDS[this.id];pack(this.fields,U);
    const m=meta[this.id],t=this.t=new Terrain(r,q.land);if(d.sky&&this.pre)await this.pre();await t.load(this.id,m,{canyon:CANYON,everest:EVEREST,borabora:ISLAND}[this.id]);this.group.add(t.group,this.sc=scatter(this.id,r,q.phone,this.shade=q.phone?null:new Shade(r)));if(m.river){this.group.add(this.river=river(m.river,sky));this.river_()}await this.more?.(m,sky,q);paths(this.fields,this);this.px={value:900};this.ports=this.fields.filter(f=>f.kind!==4).map(f=>new Airfield(f,{lum:d.look.lum,px:this.px,world:this,plane:this.ctx.parkedPlane,phone:q.phone}));for(const p of this.ports){this.group.add(p.group);this.shade?.cast(p.kit)}await tick?.(.9);
  }
  ground(x,z){return this.t.ground(x,z)}
  sun(x,y,z){return this.t.sun(x,y,z)}
  blocked(){return false}
  /** The river's height at a spot, or far below everything if the spot is not over the river. */
  water(x,z){
    const R=this.ctx.meta[this.id].river;if(!R)return-1e9;const near=this._q&&Math.abs(x-this._q[0])+Math.abs(z-this._q[1])<260,a=near?Math.max(0,this._w-5):0,b=near?Math.min(R.length-2,this._w+5):R.length-2;let bd=1e12,lv=0;
    for(let i=a;i<=b;i++){const p=R[i],q=R[i+1],dx=q[0]-p[0],dz=q[1]-p[1],t=Math.max(0,Math.min(1,((x-p[0])*dx+(z-p[1])*dz)/(dx*dx+dz*dz))),d=(p[0]+dx*t-x)**2+(p[1]+dz*t-z)**2;if(d<bd){bd=d;lv=p[2]+(q[2]-p[2])*t;this._w=i}}
    this._q=[x,z];return bd<92*92&&this.t.ground(x,z)<lv?lv:-1e9}
  wet(x,z){return this.water(x,z)>-1e8}
  /** Height of the water here, or far below everything where there is none. Only places with water have this. */
  river_(){this.sea=(x,z)=>this.water(x,z)}
  update(cam,camera,size){this.t.update(cam);this.shade?.update(cam,camera.getWorldDirection(this.fw||=new THREE.Vector3()),(x,z)=>this.t.ground(x,z));this.px.value=size.h/(2*Math.tan(camera.fov*Math.PI/360));for(const p of this.ports)p.update(U.uTime.value,cam)}
  dispose(){this.shade?.dispose();for(const p of this.ports||[])p.dispose();this.t?.dispose();this.sc?.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});this.river?.geometry.dispose();this.river?.material.dispose()}
}
/** Bora Bora: land with a living sea round it. */
class Island extends Land{
  async pre(){this.water_=new Sea();await this.water_.load('data/borabora-sea.png',this.ctx.meta.borabora.size*this.ctx.meta.borabora.mpp/2)}
  async more(m,sky,q){this.group.add(this.water_.build(sky,q.phone));this.town=new Town(JSON.parse(await(await take('data/borabora.json')).text()),{ground:(x,z)=>this.t.ground(x,z),phone:q.phone,shade:this.shade,boats:[[-1750,650,9],[-1500,2900,6],[-2600,-1500,5],[3050,1400,5],[-900,-4300,4],[2700,-2500,4],[-3900,-1100,2]]});this.group.add(this.town.g)}
  ground(x,z){return Math.max(this.t.ground(x,z),-1.4)}
  depth(x,z){return this.sea(x,z)-this.t.ground(x,z)}
  sea(x,z){return this.water_.at(x,z)}
  wet(x,z){return this.sea(x,z)>this.t.ground(x,z)}
  water(x,z){return this.wet(x,z)?0:-1e9}
  blocked(x,y,z,r=4){return this.town.hit(x,y,z,r)}
  update(cam,camera,size){super.update(cam,camera,size);this.town.update((x,z)=>this.sea(x,z))}
  dispose(){super.dispose();this.water_.dispose();this.town?.dispose()}
}
export const makePlace=(ctx,id)=>id==='newyork'?new City(ctx,PLACES[id]):id==='borabora'?new Island(ctx,id):new Land(ctx,id);
