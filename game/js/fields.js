// Airfields: where they are, how they lie, and the way down to each one. Only numbers in here, no drawing.
import {clamp,smooth} from './util.js';
const RAD=Math.PI/180;
/** x, z: middle of the runway. hdg: way you take off, in degrees from north. y: height. side: which side the parking is on. kind: 1 tarmac, 2 tarmac with snow, 3 ship, 4 open water, 5 tarmac on ground that is already flat. */
export const FIELDS={
  canyon:[
    {name:'South Rim',txt:'The ground drops 1,200 metres just past the end',x:-5900,z:5750,hdg:0,len:1200,wid:44,y:2199,side:1,park:-330,kind:1},
    {name:'North Rim',txt:'High and quiet, with a forest on three sides',x:5571,z:-4085,hdg:143,len:1200,wid:44,y:2443.5,side:1,park:-300,kind:1},
    {name:'Tonto',txt:'A short strip halfway down the canyon wall',x:7671,z:5285,hdg:60,len:760,wid:34,y:1284,side:-1,park:-150,kind:1}],
  everest:[
    {name:'Imja',txt:'Under the south wall of Lhotse',x:2842,z:5828,hdg:285,len:1050,wid:40,y:5195,side:1,park:-280,kind:2},
    {name:'Syangboche',txt:'A shelf above Namche, with a long drop at both ends',x:-15545,z:15535,hdg:53,len:900,wid:34,y:3706,side:1,park:-160,kind:2},
    {name:'Nup La',txt:'A snow pass as high as anyone should land',x:-12242,z:-11414,hdg:105,len:1050,wid:40,y:6250,side:-1,park:-260,kind:2}],
  newyork:[
    {name:'Governors Island',txt:'Wilbur Wright took off from here in 1909',x:-3134,z:6773,hdg:38,len:960,wid:42,y:3,side:1,park:-120,kind:1,island:true},
    {name:'the carrier',txt:'A ship\u2019s deck in the Hudson. Four wires stop you',x:-250,z:-5450,hdg:30,len:318,wid:30,y:20,side:1,park:20,kind:3}],
  borabora:[
    {name:'the lagoon',txt:'Two metres of clear water over white sand',x:1650,z:-3560,hdg:199,len:900,wid:70,y:0,side:1,park:0,kind:4},
    {name:'Motu Mute',txt:'The real airport. American sailors built it in 1943',x:-1042,z:-5802,hdg:124.6,len:1450,wid:36,y:2.6,side:1,park:-275,kind:5},
    {name:'Vaitape bay',txt:'Deep, sheltered water beside the main village',x:-1950,z:1500,hdg:172,len:1000,wid:80,y:0,side:-1,park:0,kind:4}]
};
const prep=f=>{const a=f.hdg*RAD;f.yaw=a;f.dx=Math.sin(a);f.dz=-Math.cos(a);f.hl=f.len/2;f.hw=f.wid/2;return f};
for(const k in FIELDS)FIELDS[k].forEach(prep);
/** Along the runway and across it (right is positive), in metres from its middle. */
export const local=(f,x,z)=>{const a=x-f.x,b=z-f.z;return{al:a*f.dx+b*f.dz,ac:-a*f.dz+b*f.dx}};
export const spot=(f,al,ac)=>[f.x+f.dx*al-f.dz*ac,f.z+f.dz*al+f.dx*ac];
/** How much the land is levelled here: 1 on the field, 0 well away from it. */
export function level(f,x,z){if(f.kind>2||f.island)return 0;const{al,ac}=local(f,x,z),R=230,p=ac*f.side>0?178:46,a=Math.max(0,Math.abs(al)-f.hl-70),c=Math.max(0,Math.abs(ac)-f.hw-p);return 1-smooth(0,R,Math.hypot(a,c))}
export const onRunway=(f,x,z,m=0)=>{const{al,ac}=local(f,x,z);return Math.abs(al)<f.hl+m&&Math.abs(ac)<f.hw+m};
/** Works out the way down to both ends: steep enough to clear the ground, never steeper than a plane can fly. */
export function paths(list,world){
  for(const f of list)f.ends=[-1,1].map(s=>{ // s: which end you come in over. -1 lands in the direction you take off
    let need=f.kind===3?4.4:3.6;const aim=f.hl-Math.min(260,f.len*.22);for(let d=250;d<4200;d+=50){const[x,z]=spot(f,s*(f.hl+d),0),g=world.ground(x,z)-f.y+22;need=Math.max(need,Math.atan2(g,d+f.hl-aim)/RAD)}
    return{s,aim:s*aim,deg:clamp(need,3.6,11),ok:need<11,yaw:f.yaw+(s>0?Math.PI:0)}});
  return list}
/** Parked at the start of the runway, facing down it. */
export function parked(f){const[x,z]=spot(f,-f.hl+(f.kind===3?52:60),0);return{p:[x,f.y,z],yaw:f.yaw}}
/** Nearest airfield, how far it is, and which end suits the way you are coming from. */
export function nearest(list,p){let b=null,d=1e9;for(const f of list){const q=Math.hypot(f.x-p[0],f.z-p[2]);if(q<d){d=q;b=f}}return b&&{f:b,d}}
export function endFor(f,p,yaw){const{al}=local(f,p[0],p[2]);let best=null,v=-1e9;for(const e of f.ends||[]){const u=(e.ok?1:0)*1.2+clamp(al*e.s/(f.hl+900),-1,1)+.45*Math.cos(yaw-e.yaw);if(u>v){v=u;best=e}}return best}
/** Height of the way down at a distance before the aiming point. */
export const slopeAt=(f,e,d)=>f.y+Math.tan(e.deg*RAD)*Math.max(0,d);
/** The way down as a line of points, so it can be drawn like the race line. */
export function approach(f,e){const n=Math.ceil(Math.min(4600,1100/Math.tan(e.deg*RAD))/20),P=new Float32Array(n*3),T=new Float32Array(n*3),t=Math.tan(e.deg*RAD);for(let i=0;i<n;i++){const d=(n-1-i)*20,[x,z]=spot(f,e.aim+e.s*d,0);P.set([x,f.y+Math.max(7.7,t*d+2),z],i*3);T.set([-e.s*f.dx,-t,-e.s*f.dz],i*3)}return{n,ds:20,P,T,len:(n-1)*20}}
/** The same facts, packed for the graphics card. */
export function pack(list,U){for(let i=0;i<3;i++){const f=list[i],on=f&&f.kind!==3&&f.kind!==4;if(!on){U.uRq.value[i].set(0,0,0,0);continue}const n=Math.round(f.hdg/10)||36;U.uRw.value[i].set(f.x,f.z,f.dx,f.dz);U.uRq.value[i].set(f.hl,f.hw,f.y,f.kind);U.uRk.value[i].set(f.side,f.park,n,((n+17)%36)+1)}}
