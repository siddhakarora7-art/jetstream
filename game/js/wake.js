// The white trail a plane leaves on the water, and the spray it throws up.
import * as THREE from 'three';import {G3} from './gpu.js';import {use,LIT} from './glsl.js';import {clamp} from './util.js';
const N=110,M=7,LIFE=11;
export class Wake{
  constructor(lum,night){
    this.h=[];this.acc=0;const g=this.g=new THREE.BufferGeometry(),I=[];this.p=new Float32Array(N*M*3);this.a=new Float32Array(N*M*4);for(let i=0;i<N-1;i++)for(let j=0;j<M-1;j++){const q=i*M+j;I.push(q,q+1,q+M,q+1,q+M+1,q+M)}
    g.setIndex(I);g.setAttribute('position',new THREE.BufferAttribute(this.p,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('q',new THREE.BufferAttribute(this.a,4).setUsage(THREE.DynamicDrawUsage));
    this.m=new THREE.Mesh(g,new THREE.ShaderMaterial({glslVersion:G3,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,uniforms:{...use('uTime','uSun','uSunE','uSH','uCam','uBounce','tNoise')},vertexShader:'in vec4 q;out vec4 k;out vec3 wp;void main(){k=q;wp=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:`precision highp float;in vec4 k;in vec3 wp;uniform sampler2D tNoise;layout(location=0) out vec4 o;${LIT}void main(){float s=abs(k.x),age=k.y,w=k.z,st=k.w;float n=texture(tNoise,wp.xz/7.3).g,n2=texture(tNoise,wp.xz/2.1+uTime*.01).b,n3=texture(tNoise,wp.xz/19.).r;
        float mid=smoothstep(.62,.0,s)*exp(-age*.42),arm=exp(-pow((s-.80)/.13,2.))*exp(-age*.30),a=(mid*1.15+arm*.95)*st;float br=n*.55+n2*.45;a=smoothstep(1.-a*1.05,1.35-a*.75,br+.12*n3)*min(1.,a*2.2)*smoothstep(${LIFE}.,${LIFE*.6},age);if(a<.01)discard;vec3 L=uSunE*max(uSun.y,.12)*.9+sky(vec3(0.,1.,0.));o=vec4(vec3(.80,.86,.88)/PI*L,a*.92);}`}));
    this.m.frustumCulled=false;this.m.renderOrder=24;
  }
  cut(){if(this.h.length&&this.h[0].st)this.h.unshift({...this.h[0],st:0});this.gap=1}
  /** on: how strongly it is being drawn right now, 0 for not at all. */
  update(dt,f,on,sea,wide=1){
    for(const q of this.h)q.t+=dt;while(this.h.length&&this.h.at(-1).t>LIFE)this.h.pop();const x=f.p[0]-Math.sin(f.yaw)*-1.2,z=f.p[2]+Math.cos(f.yaw)*-1.2,rx=Math.cos(f.yaw),rz=Math.sin(f.yaw);
    if(this.h.length&&Math.hypot(this.h[0].x-x,this.h[0].z-z)>Math.max(60,f.speed*1.2)&&on>0)this.h.length=0;
    if(on>0||this.was>0){const l=this.h[0];const q={x,z,rx,rz,t:0,st:this.gap?0:on,w:wide,b:clamp(f.speed/60)};if(this.gap&&l){this.h.unshift({...l,st:0,t:l.t},{...q,st:0});this.gap=0}if(!l||Math.hypot(l.x-x,l.z-z)>Math.max(1.6,f.speed*.045)||this.h.length<2)this.h.unshift(q);else Object.assign(l,{x,z,rx,rz,t:0,st:on});if(this.h.length>N)this.h.length=N}
    this.was=on;const n=this.h.length;this.m.visible=n>1;if(n<2)return;
    for(let i=0;i<N;i++){const q=this.h[Math.min(i,n-1)],W=(1.5+Math.pow(q.t,.72)*(2.2+3.4*q.b))*q.w;for(let j=0;j<M;j++){const s=j/(M-1)*2-1,k=i*M+j,a=q.x+q.rx*s*W,b=q.z+q.rz*s*W,y=j%2&&this.ly!=null?this.ly:(this.ly=sea(a,b));this.p[k*3]=a;this.p[k*3+1]=y>-1e8?y+.10:-1e4;this.p[k*3+2]=b;this.a[k*4]=s;this.a[k*4+1]=q.t;this.a[k*4+2]=W;this.a[k*4+3]=i<n?q.st:0}}
    this.g.attributes.position.needsUpdate=this.g.attributes.q.needsUpdate=true;
  }
  dispose(){this.g.dispose();this.m.material.dispose()}
}
