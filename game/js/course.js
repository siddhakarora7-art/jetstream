// Race lines. A few hand-picked points per place become a smooth line that finds its own way between walls and stays clear of the ground.
import {clamp,lerp,rng} from './util.js';
const ALONG=(R,a,b,k)=>{const o=[];for(let i=a;i<=b;i+=k)o.push([R[i][0],R[i][1]]);return o};
/** p: x, z, and optionally a fixed height. agl: usual height over the ground. */
export const COURSES={
  canyon:{pts:m=>ALONG(m.canyon.river,40,232,7),agl:52,look:34,search:[260,26],smooth:230,vs:260,slope:.42,gateEvery:760,gr:46,free:120},
  everest:{pts:()=>[[-5400,8000],[-5700,7000],[-6750,5300],[-7300,3300],[-6900,900],[-5700,-1700],[-4300,-3700],[-2700,-4950],[-1350,-4500],[-350,-3500],[900,-2650],[2300,-2150],[3500,-1950],[4700,-2010],[5900,-2300],[7300,-3100],[8700,-4100]],agl:85,look:60,search:[330,33],smooth:260,vs:420,slope:.62,pace:.975,gateEvery:800,gr:52,free:140},
  newyork:{pts:()=>[[-5700,7560,95],[-5120,6700,90],[-4200,6050,60],[-3000,5650,45],[-2050,5270,32],[-1406,4896,28],[-908,4766,29],[-150,4560,40],[624,4027,29],[960,3100,42],[1040,2100,46],[1160,1300,60],[1240,700,95],[1090,290,125],[700,20,132],[60,-319,136],[-420,-590,142],[-640,-880,150],[-500,-1300,150],[-100,-1760,120],[270,-2200,58],[420,-2800,62],[150,-3380,120],[-500,-3620,128],[-1150,-3480,70],[-1650,-2850,42],[-2150,-1700,34],[-2660,-600,36],[-3020,700,42],[-3280,2000,55],[-3480,3100,80],[-3420,4000,115],[-3160,4750,130]],agl:34,look:13,search:[42,6],smooth:210,vs:170,slope:.36,gateEvery:690,gr:27,free:60,flat:true},
  borabora:{pts:()=>[[4824,-5165,60],[4077,-3806,34],[3261,-2786,24],[2989,-1767,20],[3288,-408,18],[3125,1223,18],[2745,2989,18],[2106,4321,20],[815,5096,20],[-680,4375,20],[-1699,3125,18],[-2066,1766,22],[-2256,679,24],[-2691,-204,20],[-2718,-1224,18],[-2637,-2107,18],[-2555,-2990,20],[-1794,-3887,20],[-925,-4594,22],[67,-3914,22],[475,-2922,34],[924,-1767,170],[1359,-952,300],[2242,-204,215],[3057,407,95],[3397,2038,22],[4077,4212,30],[5571,5571,50]],agl:34,look:22,search:[60,10],smooth:240,vs:300,slope:.40,gateEvery:760,gr:36,free:120,flat:true}
};
const cr=(a,b,c,d,t)=>{const u=t*t,v=u*t;return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*u+(-a+3*b-3*c+d)*v)};
const gauss=(A,sig)=>{const n=A.length,r=Math.ceil(sig*2.5),o=new Float64Array(n);if(r<1)return Float64Array.from(A);const W=[];for(let k=-r;k<=r;k++)W.push(Math.exp(-k*k/(2*sig*sig)));for(let i=0;i<n;i++){let s=0,w=0;for(let k=-r;k<=r;k++){const j=i+k;const v=j<0?2*A[0]-A[Math.min(n-1,-j)]:j>=n?2*A[n-1]-A[Math.max(0,2*n-2-j)]:A[j];s+=v*W[k+r];w+=W[k+r]}o[i]=s/w}return o};
function resample(P,ds){const o=[P[0]];let need=ds;for(let i=1;i<P.length;i++){let a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);while(l>=need){const t=need/l;a=a.map((v,k)=>lerp(v,b[k],t));o.push(a);l-=need;need=ds}need-=l}return o}
const topAt=world=>(x,z,r)=>{let g=world.ground(x,z);for(let a=0;a<6;a++)g=Math.max(g,world.ground(x+Math.cos(a*1.047)*r,z+Math.sin(a*1.047)*r));return g};
/** Finds the line on the map: [x, z, fixed height] every 20 m. */
export function layout(def,meta,world){
    const C=def.pts(meta),fixed=C[0].length>2;
    let P=[];for(let i=0;i<C.length-1;i++){const g=j=>C[clamp(j,0,C.length-1)];for(let k=0;k<24;k++){const t=k/24;P.push(C[0].map((_,q)=>cr(g(i-1)[q],g(i)[q],g(i+1)[q],g(i+2)[q],t)))}}P.push(C.at(-1));
    P=resample(P,50);const n0=P.length,[rg,st]=def.search,K=Math.round(rg/st),m=2*K+1;
    const nrm=i=>{const a=P[Math.max(0,i-1)],b=P[Math.min(n0-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[-(b[1]-a[1])/l,(b[0]-a[0])/l]};
    const top=topAt(world);
    // cheapest way through: stay low, stay near the drawn line, don't swerve
    const cost=[],from=[];for(let i=0;i<n0;i++){const[nx,nz]=nrm(i),G=[],row=new Float64Array(m),fr=new Int16Array(m);let lo=1e9;for(let k=0;k<m;k++){const o=(k-K)*st,g=Math.max(top(P[i][0]+nx*o,P[i][1]+nz*o,def.look),top(P[i][0]+nx*o+nz*25,P[i][1]+nz*o-nx*25,def.look));G.push(g);lo=Math.min(lo,g)}
      for(let k=0;k<m;k++){const o=(k-K)*st,c=(fixed?Math.max(0,G[k]+18-P[i][2])**2/90:((G[k]-lo)/26)**2)+(o/rg)**2*(fixed?2.5:1.2);let b=1e18,f=0;if(!i){b=Math.abs(k-K)*.5;f=k}else for(let q=Math.max(0,k-4);q<=Math.min(m-1,k+4);q++){const v=cost[i-1][q]+((k-q)*st/50)**2*26;if(v<b){b=v;f=q}}row[k]=b+c;fr[k]=f}cost.push(row);from.push(fr)}
    let k=0;for(let q=0;q<m;q++)if(cost.at(-1)[q]<cost.at(-1)[k])k=q;const off=new Float64Array(n0);for(let i=n0-1;i>=0;i--){off[i]=(k-K)*st;k=from[i][k]}
    let Q=P.map((p,i)=>{const[nx,nz]=nrm(i);return[p[0]+nx*off[i],p[1]+nz*off[i],p[2]??0]});Q=resample(Q,20);const s0=def.smooth/20/2.2;let X=gauss(Q.map(q=>q[0]),s0),Z=gauss(Q.map(q=>q[1]),s0),Y0=Q.map(q=>q[2]);const Y1=gauss(Y0,fixed?5:0);return resample([...X].map((x,i)=>[x,Z[i],Y1[i]]),20);
}
export class Course{
  constructor(def,meta,world,reverse=false){this.pace=def.pace||1;
    this.def=def;const Q=[...(world.line||layout(def,meta,world))],fixed=!!def.flat,top=topAt(world);
    const n=this.n=Q.length,ds=this.ds=20;this.len=(n-1)*ds;const need=new Float64Array(n);for(let i=0;i<n;i++)need[i]=top(Q[i][0],Q[i][1],def.look)+(fixed?18:def.agl*.62);
    let Y=Float64Array.from(Q,(q,i)=>fixed?Math.max(q[2],need[i]):need[i]+def.agl*(.40+.42*Math.sin(i*20/520)));const mx=def.slope*ds;const env=()=>{for(let i=1;i<n;i++)Y[i]=Math.max(Y[i],Y[i-1]-mx);for(let i=n-2;i>=0;i--)Y[i]=Math.max(Y[i],Y[i+1]-mx)};env();const sg=def.vs/ds/2.2;for(let r=0;r<3;r++){Y=gauss(Y,sg/(r+1));for(let i=0;i<n;i++)Y[i]=Math.max(Y[i],need[i])}Y=gauss(Y,3);if(reverse){Q.reverse();Y.reverse()}
    this.P=new Float32Array(n*3);this.T=new Float32Array(n*3);for(let i=0;i<n;i++)this.P.set([Q[i][0],Y[i],Q[i][1]],i*3);
    for(let i=0;i<n;i++){const a=Math.max(0,i-1)*3,b=Math.min(n-1,i+1)*3,d=[0,1,2].map(q=>this.P[b+q]-this.P[a+q]),l=Math.hypot(...d);this.T.set(d.map(v=>v/l),i*3)}
    // bend at each point, and how much room there is on either side
    this.K=new Float32Array(n);for(let i=2;i<n-2;i++){const a=(i-2)*3,b=(i+2)*3;let d=Math.atan2(this.T[b],-this.T[b+2])-Math.atan2(this.T[a],-this.T[a+2]);d=Math.atan2(Math.sin(d),Math.cos(d));this.K[i]=d/(4*ds)}
    this.W=[new Float32Array(n),new Float32Array(n)];for(let i=0;i<n;i++){const x=Q[i][0],z=Q[i][1],y=Y[i],tx=this.T[i*3],tz=this.T[i*3+2],l=Math.hypot(tx,tz)||1;for(const s of[0,1]){let w=6;while(w<def.free&&world.ground(x-tz/l*w*(s?1:-1),z+tx/l*w*(s?1:-1))<y-7)w+=5;this.W[s][i]=w-6}}
    for(const w of this.W){const c=Float32Array.from(w);for(let i=0;i<n;i++){let v=1e9;for(let j=Math.max(0,i-6);j<=Math.min(n-1,i+6);j++)v=Math.min(v,c[j]);w[i]=v}w.set(gauss(w,3))}
    this.gates=[];const start=900,end=this.len-260;const c=Math.round((end-start)/def.gateEvery);for(let g=0;g<=c;g++){const s=start+(end-start)*g/c,a=this.at(s);this.gates.push({s,p:a.p,t:a.t,r:def.gr,last:g===c})}
    this.finish=this.gates.at(-1).s;
  }
  at(s,o={p:[0,0,0],t:[0,0,0]}){const f=clamp(s/this.ds,0,this.n-1.001),i=f|0,t=f-i,a=i*3;for(let q=0;q<3;q++){o.p[q]=lerp(this.P[a+q],this.P[a+3+q],t);o.t[q]=lerp(this.T[a+q],this.T[a+3+q],t)}o.k=lerp(this.K[i],this.K[i+1],t);o.wl=lerp(this.W[0][i],this.W[0][i+1],t);o.wr=lerp(this.W[1][i],this.W[1][i+1],t);if(s>this.len){const e=s-this.len;for(let q=0;q<3;q++)o.p[q]+=o.t[q]*e}return o}
  /** Where on the line is this point? Looks near the last answer first. */
  nearest(p,hint=-1){let a=0,b=this.n-1;if(hint>=0){a=Math.max(0,(hint-500)/this.ds|0);b=Math.min(this.n-1,(hint+700)/this.ds|0)}let best=1e18,k=a;for(let i=a;i<=b;i++){const d=(this.P[i*3]-p[0])**2+(this.P[i*3+2]-p[2])**2+((this.P[i*3+1]-p[1])*.6)**2;if(d<best){best=d;k=i}}
    const q=k*3,tx=this.T[q],tz=this.T[q+2],h=Math.hypot(tx,tz)||1,dx=p[0]-this.P[q],dz=p[2]-this.P[q+2],along=(dx*tx+dz*tz)/h;return{s:clamp(k*this.ds+along,0,this.len),lat:(-dx*tz+dz*tx)/h,dy:p[1]-this.P[q+1],d:Math.sqrt(best)}}
}
/** A pilot that can fly the line by itself: used for test flights and for the scenes before and after a race. */
export function autopilot(s,course,at,o={}){
  const look=clamp(s.speed*(o.look||.85),110,330),a=course.at(at+look),dx=a.p[0]+(o.lat||0)*-a.t[2]-s.p[0],dz=a.p[2]+(o.lat||0)*a.t[0]-s.p[2],dy=a.p[1]-s.p[1],h=Math.hypot(dx,dz);let e=Math.atan2(dx,-dz)-s.yaw;e=Math.atan2(Math.sin(e),Math.cos(e));
  return{x:clamp(e*2.7,-1,1),y:clamp((Math.atan2(dy,h)-s.pitch)*3.2,-1,1),brake:Math.abs(e)>.42?1:0,roll:0,err:e};
}
