// The sea round Bora Bora: long swells outside the reef, still turquoise water inside it, and waves that break where the two meet.
import * as THREE from 'three';import {G3,pngBytes} from './gpu.js';import {U,use,LIT,LAND,PLN,PLU,TSH,TSU} from './glsl.js';import {clamp} from './util.js';
// each wave: direction x, z, length in metres, height, how much of it reaches the lagoon
const W=[[.80,.60,67,.50,0],[-.45,.89,39,.26,0],[.97,-.22,22,.12,.10],[-.62,-.78,9.5,.045,1],[.35,.94,5.9,.026,1]].map(([x,z,l,a,k])=>({x,z,a,k,q:6.28318/l,w:Math.sqrt(9.81*6.28318/l)}));
const FN=W.map(w=>`{float f=dot(p,vec2(${w.x.toFixed(3)},${w.z.toFixed(3)}))*${w.q.toFixed(5)}-uTime*${w.w.toFixed(4)},a=${w.a.toFixed(3)}*mix(A,1.,${w.k.toFixed(2)});h+=a*sin(f);g+=vec2(${w.x.toFixed(3)},${w.z.toFixed(3)})*(a*${w.q.toFixed(5)}*cos(f))*smoothstep(${(6.28/w.q*42).toFixed(0)}.,${(6.28/w.q*9).toFixed(0)}.,D);}`).join('');
/** Shader version of the same waves. zn: r is 0 far out at sea to 1 inside, .5 is the outer edge of the reef. */
export const WAVE=`uniform sampler2D tSea;vec2 zn(vec2 p){return textureLod(tSea,p/(2.*uHalf)+.5,0.).rg;}float swell(float r){return smoothstep(.56,.40,r);}float wave(vec2 p,float A,float D,out vec2 g){float h=0.;g=vec2(0.);${FN}return h;}`;
export class Sea{
  async load(url,half){const{w,h,rgb}=await pngBytes(url),d=new Uint8Array(w*h*4);this.n=w;this.half=half;this.z=new Uint8Array(w*h);for(let i=0;i<w*h;i++){d[i*4]=this.z[i]=rgb[i*3];d[i*4+1]=rgb[i*3+1];d[i*4+3]=255}const t=this.tex=new THREE.DataTexture(d,w,h,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.MirroredRepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true}
  mir(v){v=((v/(2*this.half)+.5)%2+2)%2;return v>1?2-v:v}
  /** How open the water is here: 0 in the lagoon, 1 out at sea. */
  open(x,z){const n=this.n,u=clamp(this.mir(x)*n-.5,0,n-1.001),v=clamp(this.mir(z)*n-.5,0,n-1.001),i=u|0,j=v|0,f=u-i,g=v-j,q=this.z,b=j*n+i,r=((q[b]*(1-f)+q[b+1]*f)*(1-g)+(q[b+n]*(1-f)+q[b+n+1]*f)*g)/255,t=clamp((.56-r)/.16);return t*t*(3-2*t)}
  at(x,z){const A=this.open(x,z),t=U.uTime.value;let h=0;for(const w of W){const a=w.a*(A+(1-A)*w.k);if(a>.001)h+=a*Math.sin((x*w.x+z*w.z)*w.q-t*w.w)}return h}
  build(sky,phone){
    const rings=phone?96:136,sec=phone?120:190,P=[0,0,0],I=[];let r=0,st=phone?2.2:1.5;const gr=phone?1.088:1.0615;for(let i=0;i<rings;i++){r+=st;st*=gr;for(let k=0;k<sec;k++){const a=(k+(i&1)*.5)/sec*6.28318;P.push(Math.cos(a)*r,0,Math.sin(a)*r)}}
    for(let k=0;k<sec;k++)I.push(0,1+(k+1)%sec,1+k);for(let i=0;i<rings-1;i++)for(let k=0;k<sec;k++){const a=1+i*sec+k,b=1+i*sec+(k+1)%sec,c=a+sec,d=b+sec;if(i&1)I.push(a,b,d,a,d,c);else I.push(a,b,c,b,d,c)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);
    const m=new THREE.ShaderMaterial({glslVersion:G3,toneMapped:false,side:THREE.DoubleSide,uniforms:{...use('uTime','uSun','uSunE','uSH','uCam','tNoise','tHt','tNA','tSh','uHalf','uBounce',...PLU,...TSU),tSea:{value:this.tex},tSky:{value:sky.lut.texture}},
      vertexShader:`${LAND}uniform float uTime;uniform vec3 uCam;${WAVE}out vec3 wp;void main(){vec2 p=position.xz+uCam.xz,g;float D=length(position.xz),A=swell(zn(p).r);float y=wave(p,A,D,g)*smoothstep(1500.,500.,D);wp=vec3(p.x,y,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader:`precision highp float;in vec3 wp;layout(location=0) out vec4 o;uniform sampler2D tNoise,tSky,tNA;${LIT}${LAND}${PLN}${phone?'':TSH}${WAVE}
        vec3 lut(vec3 v){float e=asin(clamp(v.y,-1.,1.))/1.5707963;return textureLod(tSky,vec2(atan(v.x,-v.z)/6.2831853+.5,sign(e)*sqrt(abs(e))*.5+.5),0.).rgb;}
        void main(){vec3 V=uCam-wp;float D=length(V);V/=D;vec2 z=zn(wp.xz);float A=swell(z.r),fa=1.-smoothstep(500.,4500.,D),fb=1.-smoothstep(90.,900.,D);vec2 g;wave(wp.xz,A,D,g);
          vec2 p=wp.xz,a=texture(tNoise,p/97.+uTime*vec2(.010,.006)).rb-.5,b=texture(tNoise,p/31.-uTime*vec2(.016,.024)).rb-.5,c=texture(tNoise,p/8.3+uTime*vec2(.055,-.040)).rb-.5;float rf=mix(.62,1.15,A);vec2 n2=(a*.13+b*.17*mix(.35,1.,fa)+c*.13*fb)*rf;vec3 N=normalize(vec3(-g.x+n2.x,1.,-g.y+n2.y));if(dot(N,V)<.02)N=normalize(N+V*(.02-dot(N,V)));
          float F=.02+.98*pow(1.-max(dot(N,V),0.),5.);F*=mix(1.,.55,smoothstep(300.,6000.,D));
          // down through the water to the sand, and back up
          vec3 T=refract(-V,N,.75);float h0=wp.y-H(wp.xz,0.),dp=max(h0,0.);float ry=max(-T.y,.42);vec2 bp=wp.xz+T.xz/ry*min(dp,9.);float d2=clamp(wp.y-H(bp,0.),0.,dp*2.+.4);d2=mix(dp,d2,step(.05,d2));float l=d2*(1./ry+1.12);vec3 K=vec3(.300,.052,.030);
          vec4 q1=texture(tNoise,bp/190.),q2=texture(tNoise,bp/37.),q3=texture(tNoise,bp/9.);vec3 bed=vec3(.80,.73,.60)*(.80+.34*q2.r)*(.90+.18*sin(dot(bp,vec2(.9,.5))*2.1+q2.b*9.)*smoothstep(7.,1.,d2)*smoothstep(150.,40.,D));
          float edge=smoothstep(.50,.53,z.r)*smoothstep(.70,.55,z.r),co=smoothstep(.60,.70,q2.a*.55+q1.b*.50+edge*.17+smoothstep(4.,11.,d2)*.09)*smoothstep(.35,1.1,d2);bed=mix(bed,mix(vec3(.17,.135,.085),vec3(.10,.15,.10),q3.r)*(.6+.9*q3.b),co*.86);
          float sh=sunAt(wp+vec3(0.,1.5,0.),8.),su=sh*max(uSun.y,0.);vec3 bpos=vec3(bp.x,wp.y-d2,bp.y);float ps=plSun(bpos)${phone?'':'*treeSh(bpos)'};vec2 cq=bp/11.;float c1=texture(tNoise,cq+uTime*vec2(.021,.013)).g,c2=texture(tNoise,cq*1.31+.4-uTime*vec2(.017,.023)).g;float ca=mix(1.,.55+2.6*pow(min(c1,c2)*1.25,3.2),fb*smoothstep(.1,.9,d2)*exp(-d2*.10));
          vec3 up=sky(vec3(0.,1.,0.)),Ld=uSunE*su*ps*ca*.95+up,Le=uSunE*su*.95+up;vec3 at=exp(-K*l);vec3 col=bed/PI*Ld*at;vec3 deep=mix(vec3(.0060,.060,.082),vec3(.0022,.0190,.048),smoothstep(6.,60.,d2));col+=deep/PI*Le*(1.-exp(-K*l*1.6))*1.35;col+=vec3(.012,.11,.10)/PI*Le*A*smoothstep(.1,.9,wp.y)*.55;
          // what it mirrors: the sky, and the mountain if it is in the way
          vec3 R=reflect(-V,N);R.y=abs(R.y)+.015;R=normalize(R);vec3 rc=lut(R);${phone?'':`if(F>.05&&D<14000.){float t=60.;for(int i=0;i<15;i++){vec3 q=wp+R*t;if(q.y>760.)break;float h=H(q.xz,2.);if(q.y<h){vec4 na=texture(tNA,luv(q.xz));vec3 n;n.xz=na.xy*2.-1.;n.y=sqrt(max(.02,1.-dot(n.xz,n.xz)));rc=mix(rc,mix(vec3(.045,.075,.024),vec3(.09,.078,.066),smoothstep(.8,.55,n.y))/PI*(uSunE*sunAt(q,30.)*max(dot(n,uSun),0.)+sky(n)*na.z),.74*exp(-t/7000.));break;}t*=1.42;}}`}
          col=col*(1.-F)+rc*F;col+=uSunE*sh*ggx(N,V,uSun,mix(.085,.16,smoothstep(100.,3000.,D)))*.020;
          // foam: lapping on the sand, breaking on the reef, and white caps far out
          float n=texture(tNoise,p/13.+uTime*.012).g*.55+texture(tNoise,p/4.1-uTime*.02).b*.45,nn=texture(tNoise,p/140.).r;float sw=dp-.20-.16*sin(uTime*.95+nn*22.);float fo=smoothstep(.34,.0,abs(sw))*smoothstep(.46,.66,n+.12)*.85*step(-.02,h0);fo*=1.-smoothstep(1800.,5000.,D)*.6;
          float rd=(z.r-.502)*1020.,fr=rd/58.-uTime*.115+nn*2.6,ph=fract(fr);float cr=smoothstep(.0,.10,ph)*smoothstep(.62,.10,ph)*smoothstep(-75.,-20.,rd)*smoothstep(135.,10.,rd);float br=smoothstep(.30,.80,cr*(.62+.9*n));br=max(br,smoothstep(-34.,6.,rd)*smoothstep(80.,8.,rd)*smoothstep(.42,.72,n*.8+nn*.35));
          float wc=A*smoothstep(.55,1.05,wp.y+(n-.5)*1.3)*smoothstep(.52,.68,n)*.60*smoothstep(2500.,600.,D)+A*smoothstep(.70,.80,texture(tNoise,p/63.+uTime*.013).g*.6+nn*.4)*.28*smoothstep(600.,2000.,D)*smoothstep(14000.,5000.,D);fo=clamp(max(max(fo,br*step(.05,h0)),wc),0.,1.);
          col=mix(col,vec3(.86)/PI*(uSunE*su*.95*ps+up),fo*.92);o=vec4(col,1.);}`});
    const me=this.mesh=new THREE.Mesh(g,m);me.frustumCulled=false;me.renderOrder=5;return me}
  dispose(){this.tex?.dispose();this.mesh?.geometry.dispose();this.mesh?.material.dispose()}
}
