// Air you can see: haze with sun shafts, mist and thick clouds, marched through at half size and smoothed over time.
import * as THREE from 'three';import {fsMat,draw,rt,makeNoise3} from './gpu.js';import {U,use,LIT,LAND} from './glsl.js';
const M4=()=>({value:new THREE.Matrix4()});
export class Air{
  constructor(r,sky,q){
    this.r=r;this.n3=makeNoise3(r,q.phone?48:64);this.fi=0;this.prev=new THREE.Matrix4();
    this.u={...use('uTime','uSun','uSunE','uSH','uCam','uBounce','tNoise','tHt','tSh','uHalf','uNight'),tD:{value:null},tSky:{value:sky.lut.texture},t3:{value:this.n3.texture},iv:M4(),nf:{value:new THREE.Vector2(2,9e4)},fr:{value:0},
      fog:{value:new THREE.Vector4(2e-5,800,900,.5)},mist:{value:new THREE.Vector4(0,0,1,0)},cl:{value:new THREE.Vector4(4000,5500,.5,.02)},cs:{value:new THREE.Vector3(2600,420,14)},gl:{value:new THREE.Vector4()},land:{value:1},steps:{value:1}};
    this.m=fsMat(`uniform sampler2D tD,tSky,tNoise;uniform sampler3D t3;uniform mat4 iv;uniform vec2 nf;uniform vec4 fog,mist,cl,gl;uniform vec3 cs;uniform float fr,uNight,land,steps;${LIT}${LAND}
      vec3 lut(vec3 v){float e=asin(clamp(v.y,-1.,1.))/1.5707963;return texture(tSky,vec2(atan(v.x,-v.z)/6.2831853+.5,sign(e)*sqrt(abs(e))*.5+.5)).rgb;}
      float hg(float m,float g){float k=1.+g*g-2.*g*m;return (1.-g*g)/(4.*PI*k*sqrt(k));}
      float dens(vec3 p,float lod){float h=(p.y-cl.x)/(cl.y-cl.x);if(h<0.||h>1.)return 0.;vec2 w=p.xz+vec2(uTime*cs.z,0.);float c=texture(tNoise,w/(cs.x*7.)).r*.62+texture(tNoise,w/(cs.x*2.3)+.4).r*.38;
        float cov=smoothstep(1.-cl.z,1.-cl.z+.22,c);float sh=smoothstep(0.,.12,h)*smoothstep(1.,mix(.35,.75,cov),h);float d=cov*sh;if(d<.02)return 0.;
        float n=texture(t3,vec3(w.x,p.y*1.25,w.y)/cs.x).r*.72+texture(t3,vec3(w.y,p.y*1.4,w.x)/(cs.x*.37)+.31).r*.28;float th=1.-d*.92;d=clamp((n-th*.86)/.34,0.,1.);if(d<=0.)return 0.;if(lod<1.){float e=texture(t3,vec3(w.x,p.y*1.2,w.y)/cs.y+vec3(0.,uTime*.0006,0.)).g*.65+texture(t3,vec3(w.y,p.y,w.x)/(cs.y*.36)).g*.35;d=clamp(d-(1.-d)*(1.-d)*mix(e,1.-e,clamp(h*2.5,0.,1.))*.62,0.,1.);}d*=mix(.5,1.,h);return d*cl.w;}
      void main(){float z=texture(tD,vUv).r;vec4 q=iv*vec4(vUv*2.-1.,.5,1.);vec3 v=normalize(q.xyz/q.w-uCam);vec4 f=iv*vec4(0.,0.,.5,1.);float D;
        if(z<.0202)D=0.;else if(z>=.9999999)D=6e4;else{vec4 e=iv*vec4(vUv*2.-1.,z*2.-1.,1.);D=length(e.xyz/e.w-uCam);}
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(fr,8.),vec2(.06711056,.00583715))));float mu=dot(v,uSun);
        vec3 S=vec3(0.),hz=lut(normalize(vec3(v.x,max(v.y,.02)*.6,v.z)));float T=1.;
        float ph=mix(hg(mu,.78),hg(mu,.25),.55),Dm=min(D,4.2e4);const int N=22;vec3 up=sky(vec3(0,1,0))/PI;float pt=0.;
        if(D>1.)for(int i=0;i<N;i++){float x=(float(i)+j)/float(N);float t=Dm*x*x;float dt=t-pt;pt=t;vec3 p=uCam+v*t;float d=fog.x*exp(-max(p.y-fog.y,0.)/fog.z);
          if(mist.x>0.){float mh=exp(-max(p.y-mist.y-(land>.5?0.:0.),0.)/mist.z);float n=texture(t3,vec3(p.x+uTime*6.,p.y*2.,p.z)/3300.).r;d+=mist.x*mh*smoothstep(.15,.85,n);}
          float s=land>.5?sunAt(p,40.):1.;vec3 L=hz*(.45+.55*s)*fog.w+uSunE*ph*s*.55*(1.-uNight);if(gl.w>0.)L+=gl.rgb*exp(-max(p.y,0.)/gl.w)*smoothstep(7500.,2500.,length(p.xz-vec2(-600.,-500.)));
          float k=exp(-d*dt);S+=T*(1.-k)*L;T*=k;}
        if(D>4.2e4){float k=exp(-fog.x*(D-4.2e4)*exp(-max(uCam.y+v.y*5e4-fog.y,0.)/fog.z));S+=T*(1.-k)*hz;T*=k;if(z>=.9999999){float a=smoothstep(.10,.0,abs(v.y));T=mix(T,T,a);}}
        // clouds
        float a=(cl.x-uCam.y)/v.y,b=(cl.y-uCam.y)/v.y;float t0=max(0.,min(a,b)),t1=min(max(a,b),D);if(uCam.y>cl.x&&uCam.y<cl.y)t0=0.;t1=min(t1,t0+3.4e4);
        if(t1>t0&&cl.w>0.&&D>1.){float CT=1.;vec3 C=vec3(0.);float cp=hg(mu,.74)*.75+hg(mu,-.15)*.25+.02;float wd=0.,ws=0.;float dl=(cl.y-cl.x)*.05;int em=9;float t=t0+max(60.,t0*.014)*j;int n=int(84.*steps);
          for(int i=0;i<n;i++){if(t>t1||CT<.02)break;float st0=max(55.,t*.0135)/steps;vec3 p=uCam+v*t;float d=dens(p,(t>9000.||em>3)?1.:0.);if(d<=1e-6){em++;t+=st0*(em>3?2.6:1.);continue;}if(em>3){em=0;t-=st0*1.7;continue;}em=0;
              float od=0.,st=dl;vec3 lp=p;for(int k=0;k<4;k++){lp+=uSun*st;od+=dens(lp,1.)*st;st*=2.1;}
              float s=land>.5?sunAt(p,60.):1.;float h=clamp((p.y-cl.x)/(cl.y-cl.x),0.,1.);float be=exp(-od),b2=exp(-od*.28),b3=exp(-od*.07);float pw=1.-.7*exp(-d*st0*2.5);
              vec3 L=uSunE*s*(be*cp*1.1*pw+b2*mix(cp,.08,.55)*.42+b3*.018)+up*(.26+.50*h)+gl.rgb*(1.-h)*(1.-h)*.9;
              float k=exp(-d*st0);C+=CT*(1.-k)*L;wd+=t*CT*(1.-k);ws+=CT*(1.-k);CT*=k;t+=st0;}
          if(ws>0.){float m=wd/ws;float ff=exp(-fog.x*m*.8*exp(-max(mix(uCam.y,cl.x,.5)-fog.y,0.)/fog.z));C=mix(hz*(1.-CT),C,ff);}
          S+=T*C;T*=CT;}
        o=vec4(S,T);}`,this.u);
    this.t=fsMat(`uniform sampler2D t,hs,tD;uniform mat4 iv,pv;uniform vec2 px;uniform float k;void main(){vec4 c=texture(t,vUv),a=c,b=c,m=c;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){if(x==0&&y==0)continue;vec4 s=texture(t,vUv+vec2(x,y)*px);a=min(a,s);b=max(b,s);m+=s;}
      float z=texture(tD,vUv).r;z=clamp(z,.9985,.99985);vec4 w=iv*vec4(vUv*2.-1.,z*2.-1.,1.);w/=w.w;vec4 p=pv*w;vec2 u=p.xy/p.w*.5+.5;float q=k;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.||p.w<0.)q=1.;vec4 e=(b-a)*.35;vec4 h=clamp(texture(hs,u),a-e,b+e);o=mix(h,mix(c,m/9.,.6),q);}`,{t:{value:null},hs:{value:null},tD:{value:null},iv:M4(),pv:M4(),px:{value:new THREE.Vector2()},k:{value:1}});
  }
  set(p){const u=this.u;u.fog.value.set(...p.fog);u.mist.value.set(...(p.mist||[0,0,1,0]));u.cl.value.set(...p.clouds);u.cs.value.set(...(p.cloudScale||[2600,420,14]));u.gl.value.set(...(p.airGlow||[0,0,0,0]));u.land.value=p.flat?0:1;this.fresh=true}
  resize(w,h){if(this.w===w&&this.h===h)return;this.w=w;this.h=h;for(const x of[this.a,this.b,this.c])x?.dispose();this.a=rt(w,h);this.b=rt(w,h);this.c=rt(w,h);this.fresh=true}
  render(cam,depth,cut){
    const u=this.u,vp=(this.vp||(this.vp=new THREE.Matrix4())).multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);u.iv.value.copy(vp).invert();u.tD.value=depth;u.fr.value=this.fi++;u.nf.value.set(cam.near,cam.far);draw(this.r,this.m,this.a);
    const q=this.t.uniforms;q.t.value=this.a.texture;q.hs.value=this.b.texture;q.tD.value=depth;q.iv.value.copy(u.iv.value);q.pv.value.copy(this.prev);q.px.value.set(1/this.w,1/this.h);q.k.value=this.fresh||cut?1:.14;this.fresh=false;draw(this.r,this.t,this.c);[this.b,this.c]=[this.c,this.b];this.prev.copy(vp);return this.b.texture;
  }
}
