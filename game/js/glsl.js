// Shader pieces shared by everything in the world, and the one set of values they all read.
import * as THREE from 'three';
export const U={uTime:{value:0},uSun:{value:new THREE.Vector3(0,1,0)},uSunE:{value:new THREE.Vector3(1,1,1)},uSH:{value:Array.from({length:9},()=>new THREE.Vector3())},uCam:{value:new THREE.Vector3()},
  tNoise:{value:null},tRock:{value:null},tHt:{value:null},tNA:{value:null},tSh:{value:null},uHalf:{value:16000},uBounce:{value:new THREE.Vector3()},uNight:{value:0},uSpeed:{value:0}};
export const use=(...k)=>Object.fromEntries(k.map(q=>[q,U[q]]));
export const LIT=`
uniform vec3 uSun,uSunE,uSH[9],uCam,uBounce;uniform float uTime;
#define PI 3.14159265
vec3 sky(vec3 n){return max(vec3(0.),uSH[0]+uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x+uSH[4]*(n.x*n.y)+uSH[5]*(n.y*n.z)+uSH[6]*(3.*n.z*n.z-1.)+uSH[7]*(n.x*n.z)+uSH[8]*(n.x*n.x-n.y*n.y));}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float ggx(vec3 n,vec3 v,vec3 l,float r){vec3 h=normalize(v+l);float a=r*r,d=max(dot(n,h),0.);float k=d*d*(a*a-1.)+1.;float D=a*a/(PI*k*k);float nl=max(dot(n,l),0.),nv=max(dot(n,v),1e-3);float g=.5/mix(2.*nl*nv,nl+nv,a);return D*g*nl;}
`;
/** Height, sky visibility and sun shadow of the land, all looked up from pictures baked when a place loads. */
export const LAND=`
uniform sampler2D tHt,tSh;uniform float uHalf;
vec2 luv(vec2 p){return p/(2.*uHalf)+.5;}
float H(vec2 p,float l){vec2 s=textureLod(tHt,luv(p),l).rg;return s.r+s.g;}
float sunAt(vec3 p,float soft){vec2 s=textureLod(tSh,luv(p.xz),0.).rg;float d=p.y-(s.r+s.g);return smoothstep(-soft,soft,d);}
`;
