// The sky: light scattering through real air, thin high cloud, sun, moon and stars. Also works out the light that falls on everything else.
import * as THREE from 'three';import {fsMat,draw,rt,G3} from './gpu.js';import {U,use} from './glsl.js';
const AIR=`
const float Re=6371e3,Ra=6451e3;const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6);uniform float uMie;
vec2 rs(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 od(vec3 p){float h=length(p)-Re;return vec3(exp(-h/8000.),exp(-h/1300.),max(0.,1.-abs(h-25e3)/15e3));}
const vec3 bO=vec3(.65e-6,1.881e-6,.085e-6);
vec3 trans(vec3 p,vec3 d){float t=rs(p,d,Ra).y/10.;vec3 s=vec3(0.);for(int i=0;i<10;i++)s+=od(p+d*(float(i)+.5)*t)*t;return exp(-(bR*s.x+uMie*1.1*s.y+bO*s.z));}
vec3 scat(vec3 ro,vec3 rd,vec3 sd,out vec3 T){vec2 a=rs(ro,rd,Ra),g=rs(ro,rd,Re);float L=g.x>0.&&g.x<g.y?g.x:a.y;float dt=L/24.;vec3 s=vec3(0.),R=vec3(0.),M=vec3(0.),ms=vec3(0.);float mu=dot(rd,sd),q=.78;
  float pR=3./(16.*PI)*(1.+mu*mu),pM=3./(8.*PI)*((1.-q*q)*(1.+mu*mu))/((2.+q*q)*pow(1.+q*q-2.*q*mu,1.5));
  for(int i=0;i<24;i++){vec3 p=ro+rd*(float(i)+.5)*dt;vec3 d=od(p)*dt;s+=d*.5;vec3 at=exp(-(bR*s.x+uMie*1.1*s.y+bO*s.z));vec3 st=trans(p,sd);vec2 sh=rs(p,sd,Re);if(sh.x>0.&&sh.x<sh.y)st*=exp(-sh.x*0.-4.);R+=at*st*d.x;M+=at*st*d.y;ms+=at*(st*.55+.45*trans(p,vec3(0,1,0))*max(sd.y+.12,0.))*(d.x*bR+d.y*uMie);s+=d*.5;}
  T=exp(-(bR*s.x+uMie*1.1*s.y+bO*s.z));return R*bR*pR+M*uMie*pM+ms*.085;}
`;
export class Sky{
  constructor(r){
    this.r=r;this.lut=rt(512,256,{wrapS:THREE.RepeatWrapping});
    this.u={uSun:U.uSun,uMie:{value:4e-6},uAlt:{value:800},uE:{value:20},uTint:{value:new THREE.Vector3(1,1,1)}};
    this.bake=fsMat(`#define PI 3.14159265\nuniform vec3 uSun,uTint;uniform float uAlt,uE;${AIR}
      void main(){float a=(vUv.x-.5)*2.*PI,e=(vUv.y-.5)*2.;e=sign(e)*e*e*PI*.5;vec3 d=vec3(cos(e)*sin(a),sin(e),-cos(e)*cos(a));vec3 T;vec3 c=scat(vec3(0.,Re+uAlt,0.),d,uSun,T);o=vec4(c*uE*uTint,1.);}`,this.u);
    this.ext=fsMat(`#define PI 3.14159265\nuniform vec3 uSun;uniform float uAlt;${AIR}void main(){o=vec4(trans(vec3(0.,Re+uAlt,0.),uSun),1.);}`,this.u);
    this.dome=new THREE.Mesh(new THREE.IcosahedronGeometry(1,4),new THREE.ShaderMaterial({glslVersion:G3,side:THREE.BackSide,depthWrite:false,toneMapped:false,
      uniforms:{...use('uSun','uSunE','uTime','tNoise','uCam','uNight'),tSky:{value:this.lut.texture},uDisc:{value:1},uCir:{value:.5},uMoon:{value:new THREE.Vector3(.3,.5,-.6).normalize()},uGlow:{value:new THREE.Vector3()},uGnd:{value:new THREE.Vector3()},uEnv:{value:0}},
      vertexShader:'out vec3 d;void main(){d=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
      fragmentShader:`precision highp float;in vec3 d;out vec4 o;uniform sampler2D tSky,tNoise;uniform vec3 uSun,uSunE,uCam,uMoon,uGlow,uGnd;uniform float uTime,uDisc,uCir,uNight,uEnv;
        vec3 lut(vec3 v){float e=asin(clamp(v.y,-1.,1.))/1.5707963;return texture(tSky,vec2(atan(v.x,-v.z)/6.2831853+.5,sign(e)*sqrt(abs(e))*.5+.5)).rgb;}
        float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        void main(){vec3 v=normalize(d);vec3 c=lut(vec3(v.x,max(v.y,.0012),v.z));float mu=dot(v,uSun);
          if(uNight>.01){vec3 q=v*210.;vec3 i=floor(q);float s=h(i);vec3 f=fract(q)-.5;float tw=.7+.3*sin(uTime*3.+s*90.);c+=vec3(.8,.9,1.)*step(.9955,s)*smoothstep(.32,.0,length(f))*tw*.10*uNight*smoothstep(.05,.4,v.y);
            float m=dot(v,uMoon);float r=acos(clamp(m,-1.,1.));vec3 mc=vec3(1.,.95,.85);float cr=texture(tNoise,(v.xy-uMoon.xy)*9.+.3).r;c+=mc*(smoothstep(.0125,.0118,r)*(1.4+cr*1.6)+exp(-r*26.)*.05+exp(-r*7.)*.012)*uNight;c+=uGlow*exp(-max(v.y,0.)*5.5);}
          c+=uSunE*uDisc*(smoothstep(.99995,.99998,mu)*160.+pow(max(mu,0.),2600.)*3.+pow(max(mu,0.),240.)*.10);
          if(v.y>.01&&uCir>.01){vec2 p=v.xz/(v.y+.06)*.11+uCam.xz*2e-6+uTime*.0004;float w=texture(tNoise,p*.7).r;vec4 n=texture(tNoise,p*vec2(.6,1.7)+w*.16),n2=texture(tNoise,p*vec2(2.1,6.3)+w*.5);float k=smoothstep(.44,.80,n.r*.62+n2.b*.22+w*.24)*smoothstep(.01,.14,v.y)*uCir;
            float ph=.10+.9*pow(max(mu,0.),6.)+.22*pow(max(mu,0.),1.5);c=mix(c,c*.7+uSunE*ph*.085+lut(vec3(0,1,0))*.4,k*.85);}
          if(v.y<0.)c=mix(c,uGnd,uEnv*smoothstep(0.,-.10,v.y));
          o=vec4(c,1.);}`}));
    this.dome.frustumCulled=false;this.dome.renderOrder=50;
  }
  /** Sets sun and air for a place, then measures the sky so land, water and planes are lit by it. */
  set(p){
    const r=this.r,az=p.sunAz*Math.PI/180,el=p.sunEl*Math.PI/180;U.uSun.value.set(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
    this.u.uMie.value=p.mie;this.u.uAlt.value=p.alt;this.u.uE.value=p.sunI;this.u.uTint.value.set(...(p.skyTint||[1,1,1]));draw(r,this.bake,this.lut);
    const one=rt(1,1,{type:THREE.FloatType});draw(r,this.ext,one);const b=new Float32Array(4);r.readRenderTargetPixels(one,0,0,1,1,b);r.setRenderTarget(null);one.dispose();
    const st=p.sunTint||[1,1,1];U.uSunE.value.set(b[0]*st[0],b[1]*st[1],b[2]*st[2]).multiplyScalar(p.sunI);
    if(p.moonE){U.uSun.value.set(...p.moon).normalize();U.uSunE.value.set(...p.moonE)}
    // sky light as nine smooth numbers per colour
    const W=64,H=32,s=rt(W,H,{type:THREE.FloatType}),m=fsMat('uniform sampler2D t;void main(){float e=(vUv.y-.5)*2.;o=vec4(texture(t,vec2(vUv.x,sign(e)*sqrt(abs(e))*.5+.5)).rgb,1.);}',{t:{value:this.lut.texture}});draw(r,m,s);const px=new Float32Array(W*H*4);r.readRenderTargetPixels(s,0,0,W,H,px);r.setRenderTarget(null);s.dispose();m.dispose();
    const c=Array.from({length:9},()=>[0,0,0]),g=p.ground||[.2,.15,.1];let up=[0,0,0];const smp=[];
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){const a=((i+.5)/W-.5)*2*Math.PI,e=((j+.5)/H-.5)*Math.PI,ce=Math.cos(e),d=[ce*Math.sin(a),Math.sin(e),-ce*Math.cos(a)],w=ce*2*Math.PI*Math.PI/(W*H),q=(j*W+i)*4;smp.push([d,w,[px[q],px[q+1],px[q+2]]]);if(d[1]>0)for(let k=0;k<3;k++)up[k]+=px[q+k]*w*d[1]}
    const sl=Math.max(0,U.uSun.value.y),E=U.uSunE.value.toArray(),amb=p.ambient||[0,0,0];const gr=[0,1,2].map(k=>g[k]*(up[k]+E[k]*(sl*.8+.10)+amb[k]*3)/Math.PI);this.gnd=gr;
    for(const[d,w,L]of smp){const[x,y,z]=d,l=d[1]>0?L.map((v,k)=>v+amb[k]):gr,Y=[.282095,.488603*y,.488603*z,.488603*x,1.092548*x*y,1.092548*y*z,.315392*(3*z*z-1),1.092548*x*z,.546274*(x*x-y*y)];for(let n=0;n<9;n++)for(let k=0;k<3;k++)c[n][k]+=l[k]*Y[n]*w}
    const A=[Math.PI,2.094395,2.094395,2.094395,.785398,.785398,.785398,.785398,.785398],K=[.282095,.488603,.488603,.488603,1.092548,1.092548,.315392,1.092548,.546274];U.uSH.value.forEach((v,n)=>v.set(...c[n].map(q=>q*A[n]*K[n])));
    U.uBounce.value.set(...gr);U.uNight.value=p.night||0;
    const du=this.dome.material.uniforms;du.uCir.value=p.cirrus??.5;du.uDisc.value=p.night?0:1;du.uGlow.value.set(...(p.glow||[0,0,0]));du.uGnd.value.set(...gr);if(p.moon)du.uMoon.value.set(...p.moon).normalize();
    // reflections for planes and cockpit glass
    const sc=new THREE.Scene(),dm=this.dome.clone();sc.add(dm);du.uEnv.value=1;const dk=du.uDisc.value;du.uDisc.value=0;this.env?.dispose();{const pm=new THREE.PMREMGenerator(this.r);this.env=pm.fromScene(sc,0,.1,10,{size:256});pm.dispose()}du.uEnv.value=0;du.uDisc.value=dk;
  }
}
