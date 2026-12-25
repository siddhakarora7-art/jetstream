// Turns the drawn scene into the final picture: air, bloom, sun rays, speed blur, exposure, film colour.
import * as THREE from 'three';import {fsMat,draw,rt} from './gpu.js';import {U} from './glsl.js';
const T=()=>({value:null}),V2=()=>({value:new THREE.Vector2()}),M4=()=>({value:new THREE.Matrix4()}),F=(v=0)=>({value:v});
export class Post{
  constructor(r,air){
    this.r=r;this.air=air;this.samples=4;this.o={blur:1,boost:0,flash:0,fade:0,sat:1,vig:1,expo:1,grain:1,dof:0,rain:0,hit:0,warp:0,mono:0};this.g={expo:1,lift:[0,0,0],gain:[1,1,1],con:1,sat:1};
    this.comp=fsMat(`uniform sampler2D t,v,d;uniform vec2 px;uniform float nr,fa;float L(float z){return nr*fa/(fa-z*(fa-nr));}void main(){vec4 c=texture(t,vUv);float z=texture(d,vUv).r;vec4 s=texture(v,vUv);if(z<.0202)s=vec4(0,0,0,1);else{float l=L(z);vec4 a=vec4(0.);float w=0.;for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec2 u=vUv+(vec2(x,y)-.5)*px*1.4;float q=texture(d,u).r;float k=q<.0202?1e-5:1./(1e-3+abs(L(q)-l)/l);a+=texture(v,u)*k;w+=k;}s=a/w;}o=vec4(min(c.rgb*s.a+s.rgb,vec3(300.)),1.);}`,{t:T(),v:T(),d:T(),px:V2(),nr:F(2),fa:F(9e4)});
    this.dn=fsMat(`uniform sampler2D t;uniform vec2 px;uniform float f;vec3 s(vec2 q){vec3 c=min(texture(t,vUv+q*px).rgb,vec3(80.));if(f>.5)c/=1.+max(c.r,max(c.g,c.b))*.05;return c;}void main(){vec3 e=s(vec2(0));vec3 a=s(vec2(-2,2))+s(vec2(2,2))+s(vec2(-2,-2))+s(vec2(2,-2)),b=s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2)),c=s(vec2(-1,1))+s(vec2(1,1))+s(vec2(-1,-1))+s(vec2(1,-1));o=vec4(e*.125+a*.03125+b*.0625+c*.125,1.);}`,{t:T(),px:V2(),f:F()});
    this.up=fsMat(`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture(t,vUv+vec2(x,y)*px).rgb*(2.-abs(float(x)))*(2.-abs(float(y)))/16.;o=vec4(texture(b,vUv).rgb+c*k,1.);}`,{t:T(),b:T(),px:V2(),k:F(.9)});
    this.rm=fsMat(`uniform sampler2D t,d;uniform vec2 s;uniform float a;void main(){float z=texture(d,vUv).r;vec2 q=(vUv-s)*vec2(a,1.);o=vec4(z>.99999?min(texture(t,vUv).rgb,vec3(16.))*exp(-dot(q,q)*6.):vec3(0.),1.);}`,{t:T(),d:T(),s:V2(),a:F(1.7)});
    this.rb=fsMat(`uniform sampler2D t;uniform vec2 s;uniform float k;void main(){vec2 d=(s-vUv)*k;vec3 c=vec3(0.);float w=1.,n=0.;for(int i=0;i<10;i++){c+=texture(t,vUv+d*float(i)).rgb*w;n+=w;w*=.94;}o=vec4(c/n,1.);}`,{t:T(),s:V2(),k:F()});
    this.ad=fsMat(`uniform sampler2D t,p;uniform float k;void main(){float s=0.,w=0.;for(int y=0;y<6;y++)for(int x=0;x<8;x++){vec2 u=(vec2(x,y)+.5)/vec2(8.,6.);float e=1.-.7*length(u-.5);s+=log(max(dot(texture(t,u).rgb,vec3(.2126,.7152,.0722)),.0008))*e;w+=e;}o=vec4(mix(texture(p,vec2(.5)).r,exp(s/w),k),0.,0.,1.);}`,{t:T(),p:T(),k:F(1)});
    this.a1=rt(1,1);this.a2=rt(1,1);this.prev=new THREE.Matrix4();this.vp=new THREE.Matrix4();
    this.fin=fsMat(`uniform sampler2D t,d,bl,ry,ad,tNoise;uniform mat4 inv,prv;uniform vec2 px,sp;uniform vec3 sc,lift,gain;uniform float ex,mb,bo,asp,fl,flash,fade,sat,vig,gr,tm,con,key,rain,hit,mono,sm,rays,bk;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      vec3 agx(vec3 c){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);c=A*c;c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x=c*c,y=x*x;c=15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;return c;}
      vec3 agxE(vec3 c){const mat3 A=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return A*c;}
      void main(){vec2 u=vUv,r=u-.5;float rl=dot(r,r);float z0=texture(d,u).r;bool hero=z0<.0202;
        if(rain>.01&&!hero){vec2 g=vec2(u.x*asp,u.y);vec2 rr=vec2(0.);for(int k=0;k<2;k++){float n=k==0?9.:19.;vec2 c0=normalize(r*vec2(asp,1.)+1e-5);float an=atan(c0.y,c0.x)/6.2832*n*3.,ra=log(length(r*vec2(asp,1.))+.05)*n*.55-tm*(k==0?1.1:.7);vec2 q=vec2(an,ra),i=floor(q),f=fract(q)-.5;float s=h(i+float(k)*7.);f+=(vec2(h(i+3.),h(i+5.))-.5)*.5;float dd=length(f*vec2(1.7,.55+.3*s));float e=smoothstep(.30,.0,dd)*step(.55,s);rr+=f*e*(k==0?.10:.05);}u+=rr*rain;}
        vec3 c=texture(t,u).rgb;
        if(sm>.0){vec3 n=texture(t,u+vec2(px.x,0.)).rgb+texture(t,u-vec2(px.x,0.)).rgb+texture(t,u+vec2(0.,px.y)).rgb+texture(t,u-vec2(0.,px.y)).rgb;float mc=max(c.r,max(c.g,c.b));c=max(c+clamp((c-n*.25)*sm,-.25*c,.3*c+.01)*step(mc,8.),0.);}
        vec2 vel=vec2(0.);if(!hero){vec4 w=inv*vec4(u*2.-1.,min(z0,.99999)*2.-1.,1.);w/=w.w;vec4 p=prv*w;vel=(u-(p.xy/p.w*.5+.5))*mb;vel+=r*smoothstep(.03,.32,rl)*bo*.10;float l=length(vel);vel*=min(1.,(.030+.05*bo)/max(l,1e-5));
          if(l>.0007){float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*floor(mod(tm*60.,16.)),vec2(.06711056,.00583715))))-.5;vec3 a=c;float k=1.;for(int i=0;i<11;i++){vec2 q=u-vel*((float(i)+.5+j)/11.-.4);float zz=texture(d,q).r;float m=step(.0202,zz);vec3 s=texture(t,q).rgb;if(bo>.05){vec2 e=r*rl*bo*.05;s.r=texture(t,q-e).r;s.b=texture(t,q+e).b;}a+=s*m;k+=m;}c=a/k;}}
        c+=texture(bl,u).rgb*bk*(hero?.55:1.);c+=texture(ry,u).rgb*sc*rays;
        if(fl>.004){vec2 A=vec2(asp,1.),s0=(u-sp)*A;float q=length(s0),an=atan(s0.y,s0.x);vec3 g=sc*(exp(-q*8.)*.11+pow(max(0.,cos(an*3.+.6)),70.)*exp(-q*6.)*.13+exp(-abs(s0.y)*170.)*exp(-abs(s0.x)*2.2)*.05);vec2 ax=.5-sp;for(int i=0;i<6;i++){float f=float(i);vec2 p=sp+ax*(.5+f*.38+step(2.5,f)*.35);float e=length((u-p)*A),R=.016+.024*mod(f*2.3,3.);g+=mix(vec3(1.,.5,.2),vec3(.3,.7,1.),f/5.)*sc*smoothstep(R,R*.82,e)*(.3+.7*smoothstep(R*.3,R,e))*.010;}c+=g*fl;}
        float a=texture(ad,vec2(.5)).r;c*=ex*clamp(pow(key/max(a*ex,.004),.42),.62,1.7);c*=mix(1.,smoothstep(1.02,.25,length(r*vec2(1.,.9))),.5*vig);if(hit>.0)c*=1.+hit*.8;
        c=agx(c*gain);{float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=mix(c,c*c*(3.-2.*c),con);c=c+lift*(1.-c);}c=clamp(agxE(c),0.,1.);
        float l=dot(c,vec3(.2126,.7152,.0722));c=mix(c,vec3(l)*vec3(1.02,1.,.97),mono);c=mix(c,vec3(1.,.97,.92),flash);c*=1.-fade;c+=(h(gl_FragCoord.xy+fract(tm)*61.)-.5)*.022*gr*(1.-.6*l);o=vec4(c,1.);}`,
      {t:T(),d:T(),bl:T(),ry:T(),ad:T(),tNoise:U.tNoise,inv:M4(),prv:M4(),px:V2(),sp:V2(),sc:{value:new THREE.Vector3()},lift:{value:new THREE.Vector3()},gain:{value:new THREE.Vector3(1,1,1)},ex:F(1),mb:F(),bo:F(),asp:F(1.7),fl:F(),flash:F(),fade:F(),sat:F(1),vig:F(1),gr:F(1),tm:F(),con:F(.4),key:F(.18),rain:F(),hit:F(),mono:F(),sm:F(.5),rays:F(1),bk:F(.04)});
    this.sun=new THREE.Vector3();this.f=new THREE.Vector3();
  }
  resize(w,h){
    w=Math.max(2,w|0);h=Math.max(2,h|0);if(this.w===w&&this.h===h&&this.sm===this.samples)return;this.w=w;this.h=h;this.sm=this.samples;this.all?.forEach(x=>x.dispose());
    this.main=rt(w,h,{depthBuffer:true,samples:this.samples,depthTexture:new THREE.DepthTexture(w,h,THREE.FloatType)});this.col=rt(w,h);this.b=[];this.bu=[];for(let i=1;i<=6;i++){this.b.push(rt(w>>i,h>>i));this.bu.push(rt(w>>i,h>>i))}this.ra=rt(w>>2,h>>2);this.rb2=rt(w>>2,h>>2);this.all=[this.main,this.col,...this.b,...this.bu,this.ra,this.rb2];this.air.resize(w>>1,h>>1);this.cut=true;
  }
  /** world: everything outside. hero: your own plane or cockpit, drawn in a thin slice of depth right in front. glass: see-through hero parts, drawn last. */
  render(world,cam,hero,heroCam,glass,dt){
    const r=this.r,gl=r.getContext(),o=this.o,P=(m,k,v)=>{m.uniforms[k].value=v};r.autoClear=false;r.setRenderTarget(this.main);r.setClearColor(0,1);r.clear();
    if(hero){gl.depthRange(0,.02);r.render(hero,heroCam);gl.depthRange(0,1)}r.shadowMap.autoUpdate=false;r.render(world,cam);if(glass){gl.depthRange(0,.02);r.render(glass,heroCam);gl.depthRange(0,1)}r.shadowMap.autoUpdate=true;
    const dep=this.main.depthTexture,cut=this.cut;this.cut=false;const v=this.air.render(cam,dep,cut);
    P(this.comp,'t',this.main.texture);P(this.comp,'v',v);P(this.comp,'d',dep);P(this.comp,'nr',cam.near);P(this.comp,'fa',cam.far);this.comp.uniforms.px.value.set(2/this.w,2/this.h);draw(r,this.comp,this.col);const src=this.col.texture;
    let s=src,w=this.w,h=this.h;for(let i=0;i<6;i++){P(this.dn,'t',s);P(this.dn,'f',i?0:1);this.dn.uniforms.px.value.set(1/w,1/h);draw(r,this.dn,this.b[i]);s=this.b[i].texture;w=this.b[i].width;h=this.b[i].height}
    for(let i=4;i>=0;i--){P(this.up,'t',s);P(this.up,'b',this.b[i].texture);this.up.uniforms.px.value.set(1/this.b[i+1].width,1/this.b[i+1].height);draw(r,this.up,this.bu[i]);s=this.bu[i].texture}
    P(this.ad,'t',this.b[5].texture);P(this.ad,'p',this.a1.texture);P(this.ad,'k',cut?1:1-Math.exp(-dt*1.8));draw(r,this.ad,this.a2);[this.a1,this.a2]=[this.a2,this.a1];
    const L=U.uSun.value,q=this.sun.copy(cam.position).addScaledVector(L,5e3).project(cam),fw=this.f.set(0,0,-1).applyQuaternion(cam.quaternion).dot(L),off=Math.max(Math.abs(q.x),Math.abs(q.y));let k=fw>.05?Math.min(1,(fw-.05)*2)*Math.max(0,1-Math.max(0,off-1)*1.2)*(1-U.uNight.value):0;const asp=this.w/this.h;
    if(k>.01){for(const m of[this.rm,this.rb])m.uniforms.s.value.set(q.x*.5+.5,q.y*.5+.5);P(this.rm,'t',src);P(this.rm,'d',dep);P(this.rm,'a',asp);draw(r,this.rm,this.ra);for(const[a,b,st]of[[this.ra,this.rb2,.06],[this.rb2,this.ra,.018],[this.ra,this.rb2,.006]]){P(this.rb,'t',a.texture);P(this.rb,'k',st);draw(r,this.rb,b)}}
    const f=this.fin,u=f.uniforms,g=this.g;this.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);u.inv.value.copy(this.vp).invert();u.prv.value.copy(cut?this.vp:this.prev);this.prev.copy(this.vp);
    P(f,'t',src);P(f,'d',dep);P(f,'bl',s);P(f,'ry',this.rb2.texture);P(f,'ad',this.a1.texture);u.px.value.set(1/this.w,1/this.h);u.sp.value.set(q.x*.5+.5,q.y*.5+.5);u.sc.value.copy(U.uSunE.value).multiplyScalar(1/Math.max(1e-3,Math.max(...U.uSunE.value.toArray())));u.lift.value.set(...g.lift);u.gain.value.set(...g.gain);
    P(f,'ex',g.expo*o.expo);P(f,'key',g.key||.18);P(f,'mb',o.blur*Math.min(.9,.0075/Math.max(dt,.004)));P(f,'bo',o.boost);P(f,'asp',asp);P(f,'fl',off<1.15?k*(o.flare??1):0);P(f,'rays',k*(g.rays??.22));P(f,'flash',o.flash);P(f,'fade',o.fade);P(f,'sat',g.sat*o.sat);P(f,'vig',o.vig);P(f,'gr',o.grain);P(f,'tm',U.uTime.value%100);P(f,'con',g.con);P(f,'rain',o.rain);P(f,'hit',o.hit);P(f,'mono',o.mono);P(f,'bk',g.bloom??.04);
    this.up.uniforms.k.value=.9;draw(r,f,null);
  }
}
