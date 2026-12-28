// Shader pieces shared by everything in the world, and the one set of values they all read.
import * as THREE from 'three';
export const U={uTime:{value:0},uSun:{value:new THREE.Vector3(0,1,0)},uSunE:{value:new THREE.Vector3(1,1,1)},uSH:{value:Array.from({length:9},()=>new THREE.Vector3())},uCam:{value:new THREE.Vector3()},
  tNoise:{value:null},tRock:{value:null},tSoil:{value:null},tHt:{value:null},tNA:{value:null},tSh:{value:null},uHalf:{value:16000},uBounce:{value:new THREE.Vector3()},uNight:{value:0},uSpeed:{value:0},
  uRw:{value:[0,1,2].map(()=>new THREE.Vector4())},uRq:{value:[0,1,2].map(()=>new THREE.Vector4())},uRk:{value:[0,1,2].map(()=>new THREE.Vector4())},tDig:{value:null},
  uPl:{value:new THREE.Vector4()},uPf:{value:new THREE.Vector4(0,1,1,9)},tPl:{value:null},uLl:{value:new THREE.Vector4()},uLd:{value:new THREE.Vector3(0,-1,0)},
  tTs:{value:null},uTs:{value:new THREE.Matrix4()},uTk:{value:new THREE.Vector4()},uTc:{value:new THREE.Vector3()}};
export const TSU=['tTs','uTs','uTk'];
export const RWU=['uRw','uRq','uRk','tDig'],PLU=['uPl','uPf','tPl','uLl','uLd'];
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

/** Shadows of trees and buildings close by. */
export const TSH=`
precision highp sampler2DShadow;uniform sampler2DShadow tTs;uniform mat4 uTs;uniform vec4 uTk;
float treeSh(vec3 p){if(uTk.x<.5)return 1.;vec3 q=(uTs*vec4(p,1.)).xyz;vec2 e=abs(q.xy*2.-1.);float m=max(e.x,e.y);if(m>.995)return 1.;q.z-=.0002;vec2 w=uTk.yy*1.1;float s=texture(tTs,q+vec3(-.6*w.x,-1.*w.y,0.))+texture(tTs,q+vec3(1.*w.x,-.6*w.y,0.))+texture(tTs,q+vec3(.6*w.x,1.*w.y,0.))+texture(tTs,q+vec3(-1.*w.x,.6*w.y,0.));return mix(s*.25,1.,smoothstep(.80,.99,m));}
`;
/** Your plane's shadow, the dark patch right under it, and its landing light on the ground. */
export const PLN=`
uniform vec4 uPl,uPf,uLl;uniform vec3 uLd;uniform sampler2D tPl;
float plSil(vec2 d,float l){vec2 q=vec2(dot(d,vec2(uPf.y,uPf.x))/(uPf.w*uPf.z),dot(d,vec2(uPf.x,-uPf.y))/uPf.w);if(max(abs(q.x),abs(q.y))>1.)return 0.;return textureLod(tPl,q*.5+.5,l).r;}
float plSun(vec3 p){float h=uPl.y-p.y;if(uPl.w<.5||h<-3.||h>420.||uSun.y<.02)return 1.;float s=max(h,.3)/uSun.y;return 1.-plSil(p.xz+uSun.xz*s-uPl.xz,clamp(log2(s*.0093/(uPf.w*.0078)),0.,6.))*smoothstep(420.,200.,h)*.96;}
float plAO(vec3 p){float h=uPl.y-p.y;if(uPl.w<.5||h>16.||h<-3.)return 1.;float k=1.-max(h,0.)/16.;return 1.-.86*k*k*plSil(p.xz-uPl.xz,clamp(1.6+h*.34,0.,6.5));}

vec3 plLamp(vec3 p,vec3 n){if(uLl.w<=0.)return vec3(0.);vec3 d=p-uLl.xyz;float r=length(d);d/=r;return vec3(1.,.93,.80)*uLl.w*smoothstep(.86,.985,dot(d,uLd))*max(.12,dot(n,-d))/(r*r+30.);}
`;
/** Where the airfields are: shared by the ground, the trees and the height map. */
export const RWB=`
uniform vec4 uRw[3],uRq[3],uRk[3];
vec2 rwL(int i,vec2 p){vec2 d=p-uRw[i].xy,k=uRw[i].zw;return vec2(d.y*k.x-d.x*k.y,dot(d,k));}
/** 0 where trees and rocks must stay away from an airfield. */
float clearOf(vec2 p){float o=1.;for(int i=0;i<3;i++){vec4 q=uRq[i];if(q.w<.5)continue;vec2 l=rwL(i,p);float s=l.x*uRk[i].x>0.?172.:32.,e=abs(l.y)-q.x;if((e<95.&&abs(l.x)<q.y+s)||(e<420.&&abs(l.x)<q.y+16.))o=0.;}return o;}
/** Levels the ground under an airfield. Must match level() in fields.js. */
float levelled(vec2 p,float h){for(int i=0;i<3;i++){vec4 q=uRq[i];if(q.w<.5||q.w>4.5)continue;vec2 l=rwL(i,p);float s=l.x*uRk[i].x>0.?178.:46.;vec2 a=max(vec2(0.),abs(l.yx)-vec2(q.x+70.,q.y+s));h=mix(h,q.z,1.-smoothstep(0.,230.,length(a)));}return h;}
`;
/** Runways and parking, painted straight onto the ground so they can never flicker or float. */
export const RWY=`
uniform sampler2D tDig;
float bx(float v,float a,float b,float w){return smoothstep(a-w,a+w,v)*smoothstep(b+w,b-w,v);}
float rwH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float digit(float n,vec2 u,vec2 a,vec2 b){if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 0.;return textureGrad(tDig,vec2((n+u.x)/10.,u.y),a*vec2(.1,1.),b*vec2(.1,1.)).r;}
float runway(vec3 wp,sampler2D tn,inout vec3 al,inout float rough,inout float spec){
  vec2 p=wp.xz,dx=dFdx(p),dy=dFdy(p);float cov=0.;
  for(int i=0;i<3;i++){vec4 q=uRq[i];if(q.w<.5)continue;vec2 l=rwL(i,p),k=uRw[i].zw;float ax=abs(l.x),e=q.x-abs(l.y);if(e<-90.||ax>230.)continue;
    vec2 r=vec2(-k.y,k.x);vec2 w=vec2(abs(dot(dx,r))+abs(dot(dy,r)),abs(dot(dx,k))+abs(dot(dy,k)))*.6+.025;float hw=q.y,sc=hw/22.,lx=l.x*uRk[i].x,pa=l.y-uRk[i].y,snow=step(1.5,q.w)*step(q.w,2.5);
    float n=textureGrad(tn,p/37.,dx/37.,dy/37.).b,n2=textureGrad(tn,p/170.,dx/170.,dy/170.).r,n3=textureGrad(tn,p/6.1,dx/6.1,dy/6.1).b*.62+textureGrad(tn,p/1.13,dx/1.13,dy/1.13).b*.38,ed=(n-.5)*1.6;
    float run=smoothstep(hw+2.6+ed+w.x,hw+2.6+ed-w.x,ax)*smoothstep(-(14.+ed+w.y),-(14.+ed-w.y),e);
    float link=bx(lx,hw-2.,hw+38.,w.x)*bx(abs(pa),69.+ed*.5,87.-ed*.5,w.y),ap=bx(lx,hw+34.+ed*.4,hw+124.-ed*.4,w.x)*bx(pa,-98.+ed*.4,98.-ed*.4,w.y);
    float c=max(run,max(link,ap));if(c<=0.)continue;
    // old tarmac: patches, seams, tyre marks
    vec2 pc=floor(vec2(l.x/7.3+.5,l.y/23.));vec3 tar=vec3(.082,.080,.080)*(.62+.72*n3)*(.80+.40*n2)*(1.+(rwH(pc+q.x)-.5)*.30);float fx=abs(fract(l.x/7.3)-.5)*7.3,fy=abs(fract(l.y/23.)-.5)*23.;tar*=1.-.42*max(bx(fx,-.09,.09,w.x),bx(fy,-.09,.09,w.y))*run;
    float te=q.x*.46,st=textureGrad(tn,vec2(l.x/5.,l.y/260.),vec2(dot(dx,r)/5.,dot(dx,k)/260.),vec2(dot(dy,r)/5.,dot(dy,k)/260.)).b;float rb=smoothstep(60.,te*.75,e)*smoothstep(te*2.0,te*1.1,e)*(exp(-pow((ax-2.7)/1.5,2.))+.45*exp(-pow(ax/5.,2.)))*smoothstep(.25,.62,st);tar*=1.-.62*rb*run;
    vec3 con=vec3(.30,.285,.262)*(.72+.42*n3)*(.82+.34*n2)*(1.+(rwH(floor(vec2(l.x,l.y)/9.))-.5)*.16);float jx=abs(fract(l.x/9.)-.5)*9.,jy=abs(fract(l.y/9.)-.5)*9.;con*=1.-.45*max(bx(jx,4.42,4.6,w.x),bx(jy,4.42,4.6,w.y));con*=1.-.45*smoothstep(.60,.80,n2*.6+n*.5);
    vec3 s=mix(con,tar,max(run,link*step(lx,hw+34.)));
    // paint
    float m=0.;if(ax<hw+3.&&e>-2.){m=bx(ax,hw-1.6*sc,hw-.5*sc,w.x)*smoothstep(0.,2.,e);float sx=abs(fract(ax/(3.5*sc)-.18)-.5)*3.5*sc;m=max(m,bx(e,7.,33.,w.y)*bx(ax,1.4*sc,hw-2.6*sc,w.x)*smoothstep(.86*sc+w.x,.86*sc-w.x,sx));
      float u=l.x*(l.y>0.?-1.:1.)/sc,sg=l.y>0.?-1.:1.;vec2 ga=vec2(dot(dx,r)*sg/(5.4*sc),dot(dx,k)*sg/15.),gb=vec2(dot(dy,r)*sg/(5.4*sc),dot(dy,k)*sg/15.);float nu=l.y>0.?uRk[i].w:uRk[i].z,v=(e-42.)/15.;if(v>0.&&v<1.)m=max(m,max(digit(floor(nu/10.),vec2((u+6.4)/5.4,v),ga,gb),digit(mod(nu,10.),vec2((u-1.)/5.4,v),ga,gb)));
      m=max(m,smoothstep(.45*sc+w.x,.45*sc-w.x,ax)*step(70.,e)*bx(abs(fract(l.y/50.)-.5)*50.,-1.,15.,w.y));float am=min(260.,q.x*.44);m=max(m,bx(e,am-22.,am+22.,w.y)*bx(ax,5.2*sc,10.*sc,w.x));
      m=max(m,bx(e,150.,172.,w.y)*step(400.,q.x)*bx(ax,6.*sc,hw-6.*sc,w.x)*smoothstep(.75+w.x,.75-w.x,abs(fract(ax/3.2)-.5)*3.2));}
    m*=smoothstep(.14,.50,n*.55+n3*.45)*.92*(1.-.5*rb);
    float y=max(bx(abs(lx-hw-54.),-.1,.17,w.x)*bx(abs(pa),-1.,87.,w.y),bx(abs(abs(pa)-78.),-.1,.17,w.y)*bx(lx,hw+1.,hw+54.,w.x));for(int j=0;j<4;j++)y=max(y,bx(abs(pa+57.-38.*float(j)),-.1,.17,w.y)*bx(lx,hw+54.,hw+88.,w.x));
    s=mix(s,vec3(.60,.59,.55),m);s=mix(s,vec3(.62,.40,.05),y*(1.-run)*.85*smoothstep(.1,.4,n3));
    if(snow>.5){float dr=smoothstep(.50,.72,n2*.55+n*.35+n3*.18+smoothstep(hw-9.,hw+4.,ax)*.26*run+(1.-run)*.17-run*.11);s=mix(s,vec3(.80,.84,.90),dr*.94);rough=mix(rough,.62,c);}else rough=mix(rough,.50+.25*n3-.12*rb,c);
    spec=mix(spec,.045*(1.-m*.4),c);al=mix(al,s,c);cov=max(cov,c);}
  return cov;}`;
