// Real land. Loads a height picture, sharpens it into cliffs and ledges, bakes sun shadow and sky light, and draws it with detail that follows the camera.
import * as THREE from 'three';import {fsMat,draw,rt,G3,pngBytes} from './gpu.js';import {U,use,LIT,LAND,RWB,RWY,PLN,RWU,PLU,TSH,TSU} from './glsl.js';import {unpack} from './heights.js';import {clamp} from './util.js';
const RG=(n,o={})=>rt(n,n,{format:THREE.RGFormat,wrapS:THREE.MirroredRepeatWrapping,wrapT:THREE.MirroredRepeatWrapping,minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true,...o});
const SPLIT='vec2 sp(float h){float r=floor(h/8.)*8.;return vec2(r,h-r);}';
export class Terrain{
  constructor(r,res=4096){this.r=r;this.res=res;this.group=new THREE.Group()}
  async load(name,meta,style){
    const {rgb}=await pngBytes(`data/${name}.png`),w=meta.size,r=this.r,N=this.res;this.meta=meta;this.half=meta.size*meta.mpp/2;U.uHalf.value=this.half;
    const f=unpack(rgb,w,meta.step);for(let i=0;i<w*w;i++)f[i]+=meta.lo;
    const src=new THREE.DataTexture(f,w,w,THREE.RedFormat,THREE.FloatType);src.needsUpdate=true;
    // river drawn as a soft line: how close, and how high the water is there
    let rv=null;if(meta.river){const c=new OffscreenCanvas(2048,2048),x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,2048,2048);x.lineCap='round';const s=2048/(2*this.half),P=meta.river.map(q=>[q[0]*s+1024,q[1]*s+1024,q[2]]);
      for(let k=0;k<14;k++){const v=(k+1)/14;x.lineWidth=(17-k*1.2);for(let i=1;i<P.length;i++){x.strokeStyle=`rgb(${v*255|0},${Math.round((P[i][2]-meta.lo)/160*255)},0)`;x.beginPath();x.moveTo(P[i-1][0],P[i-1][1]);x.lineTo(P[i][0],P[i][1]);x.stroke()}}
      rv=new THREE.CanvasTexture(c);rv.flipY=false;rv.colorSpace=THREE.NoColorSpace;rv.minFilter=THREE.LinearFilter;rv.generateMipmaps=false}
    const ht=this.ht=RG(N);const enh=fsMat(`uniform sampler2D t,tNoise,rv;uniform float n,half_,lo;uniform vec4 st;${SPLIT}${RWB}
      float g(ivec2 p){return texelFetch(t,clamp(p,ivec2(0),ivec2(int(n)-1)),0).r;}
      vec4 w4(float x){float a=x*x,b=a*x;return vec4(-.5*b+a-.5*x,1.5*b-2.5*a+1.,-1.5*b+2.*a+.5*x,.5*b-.5*a);}
      float bi(vec2 uv){vec2 p=uv*n-.5,i=floor(p),f=p-i;vec4 a=w4(f.x),b=w4(f.y);float s=0.;for(int y=0;y<4;y++){float q=0.;for(int x=0;x<4;x++)q+=g(ivec2(i)+ivec2(x-1,y-1))*a[x];s+=q*b[y];}return s;}
      float stair(float x,float k){float i=floor(x),f=x-i;return i+smoothstep(.5-k,.5+k,f);}
      void main(){float e=1./n;float h=bi(vUv);float hx=bi(vUv+vec2(e,0.))-bi(vUv-vec2(e,0.)),hy=bi(vUv+vec2(0.,e))-bi(vUv-vec2(0.,e));float m=2.*half_/n;float s=length(vec2(hx,hy))/(2.*m);vec2 p=(vUv-.5)*2.*half_;
        float sl=smoothstep(.22,1.1,s);
        float r1=texture(tNoise,p/2300.).g,r2=texture(tNoise,p/760.+.31).g,r3=texture(tNoise,p/260.).r;
        h+=sl*((r1-.55)*st.x+(r2-.55)*st.x*.5+(r3-.5)*st.x*.35)*2.;
        if(st.y>0.){float w=(texture(tNoise,p/1900.).r-.5)*50.,u=h+w+.02*(p.y-5000.);float a=u/62.,b=u/23.;h+=((stair(a,.17)-a)*62.*.72+(stair(b,.2)-b)*23.*.55)*smoothstep(.28,.8,s)*st.y;}
        h+=(texture(tNoise,p/420.).b-.5)*st.z;if(st.w>0.){float rg=texture(tNoise,p/1500.+.2).g,rh=texture(tNoise,p/560.+.6).g;h+=sl*((rg-.5)*95.+(rh-.5)*42.);h=4400.+(h-4400.)*st.w;}
        ${rv?`vec2 q=texture(rv,vUv).rg;float lv=lo+q.y*160.;h=mix(h,lv-7.,smoothstep(.55,.80,q.x));h=max(h,mix(0.,lv+1.5,step(.02,q.x))*(1.-smoothstep(.40,.60,q.x)));`:''}
        h=levelled(p,h);o=vec4(sp(h),0.,1.);}`,{...use('uRw','uRq','uRk'),t:{value:src},tNoise:U.tNoise,rv:{value:rv},n:{value:w},half_:{value:this.half},lo:{value:meta.lo},st:{value:new THREE.Vector4(...style.enhance)}});
    draw(r,enh,ht);enh.dispose();src.dispose();rv?.dispose();U.tHt.value=ht.texture;
    // copy back so flight can feel exactly the ground that is drawn
    const H=this.H=new Uint16Array(N*N),lo=this.lo=meta.lo-900,k=this.k=65535/(meta.range*1.32+1400),row=new Float32Array(N*256*4),rb=rt(N,256,{type:THREE.FloatType}),cp=fsMat('uniform sampler2D t;uniform float y;void main(){vec2 s=texelFetch(t,ivec2(gl_FragCoord.xy)+ivec2(0,int(y)),0).rg;o=vec4(s.r+s.g,0.,0.,1.);}',{t:{value:ht.texture},y:{value:0}});
    for(let y=0;y<N;y+=256){cp.uniforms.y.value=y;draw(r,cp,rb);r.readRenderTargetPixels(rb,0,0,N,256,row);for(let i=0,b=y*N;i<N*256;i++)H[b+i]=clamp((row[i*4]-lo)*k,0,65535)}rb.dispose();cp.dispose();
    const na=this.na=rt(N,N,{type:THREE.UnsignedByteType,wrapS:THREE.MirroredRepeatWrapping,wrapT:THREE.MirroredRepeatWrapping,minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true,anisotropy:8});
    const nm=fsMat(`uniform float uHalf,n;uniform sampler2D tHt;float H(vec2 u,float l){vec2 s=textureLod(tHt,u,l).rg;return s.r+s.g;}
      void main(){float e=1./n,m=2.*uHalf/n;float h=H(vUv,0.);vec3 N=normalize(vec3(H(vUv-vec2(e,0),0.)-H(vUv+vec2(e,0),0.),2.*m,H(vUv-vec2(0,e),0.)-H(vUv+vec2(0,e),0.)));
        float a=0.,c=0.;for(int i=0;i<12;i++){float t=(float(i)+.5)*.5235988;vec2 d=vec2(cos(t),sin(t));float mx=0.;for(int j=0;j<9;j++){float q=m*1.5*pow(1.75,float(j));float hh=H(vUv+d*q/(2.*uHalf),clamp(float(j)*.75-.6,0.,6.));mx=max(mx,(hh-h)/q);}a+=1.-mx/sqrt(1.+mx*mx);}
        c=H(vUv,0.)-H(vUv,3.5);o=vec4(N.xz*.5+.5,a/12.,clamp(.5+c/50.,0.,1.));}`,{uHalf:U.uHalf,n:{value:N},tHt:U.tHt});
    draw(r,nm,na);nm.dispose();U.tNA.value=na.texture;
    this.sh=RG(N/2);this.bakeSun();this.build(style);this.cpuSun=null;
  }
  bakeSun(){
    const s=U.uSun.value,m=fsMat(`uniform float uHalf,n,tl;uniform vec2 sd;uniform sampler2D tHt;${SPLIT}float H(vec2 u,float l){vec2 s=textureLod(tHt,u,l).rg;return s.r+s.g;}
      void main(){float h=H(vUv,0.);float q=2.*uHalf/n*1.2,g=1.022,mx=-1e4;float t=q;for(int i=0;i<230;i++){float hh=H(vUv+sd*t/(2.*uHalf),clamp(log2(t*.012/(2.*uHalf/n)),0.,5.))-t*tl;mx=max(mx,hh);t+=q;q*=g;}o=vec4(sp(max(mx,h-400.)),0.,1.);}`,{uHalf:U.uHalf,n:{value:this.res},tHt:U.tHt,tl:{value:s.y/Math.hypot(s.x,s.z)},sd:{value:new THREE.Vector2(s.x,s.z).normalize()}});
    draw(this.r,m,this.sh);m.dispose();U.tSh.value=this.sh.texture;
    const M=512,q=rt(M,M,{type:THREE.FloatType}),c=fsMat('uniform sampler2D t;void main(){vec2 s=texture(t,vUv).rg;o=vec4(s.r+s.g,0.,0.,1.);}',{t:{value:this.sh.texture}});draw(this.r,c,q);const b=new Float32Array(M*M*4);this.r.readRenderTargetPixels(q,0,0,M,M,b);this.shC=new Float32Array(M*M);for(let i=0;i<M*M;i++)this.shC[i]=b[i*4];q.dispose();c.dispose();
  }
  mir(v){v=v/(2*this.half)+.5;v=((v%2)+2)%2;return v>1?2-v:v}
  ground(x,z){const N=this.res,u=clamp(this.mir(x)*N-.5,0,N-1.001),v=clamp(this.mir(z)*N-.5,0,N-1.001),i=u|0,j=v|0,f=u-i,g=v-j,H=this.H,b=j*N+i;return this.lo+((H[b]*(1-f)+H[b+1]*f)*(1-g)+(H[b+N]*(1-f)+H[b+N+1]*f)*g)/this.k}
  /** 1 in sunlight, 0 in the shadow of the land. */
  sun(x,y,z){const M=512,i=clamp(this.mir(x)*M|0,0,M-1),j=clamp(this.mir(z)*M|0,0,M-1);return clamp((y-this.shC[j*M+i])/50+.5)}
  build(style){
    this.group.clear();const n=160,s0=4,levels=9,pos=[],idx=[],idF=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)pos.push(i-n/2,0,j-n/2);
    const at=(i,j)=>j*(n+1)+i,q=n/4-1;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=at(i,j),b=at(i+1,j),c=at(i,j+1),d=at(i+1,j+1),t=(i+j)&1?[a,c,b,b,c,d]:[a,c,d,a,d,b];idF.push(...t);const x=i-n/2,y=j-n/2;if(x>=-q&&x<q&&y>=-q&&y<q)continue;idx.push(...t)}
    const mk=ix=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(ix);return g},ring=mk(idx),full=mk(idF);
    this.levels=[];for(let l=0;l<levels;l++){const s=s0*2**l,m=new THREE.ShaderMaterial({glslVersion:G3,toneMapped:false,uniforms:{...use('uTime','uSun','uSunE','uSH','uCam','tNoise','tRock','tSoil','tHt','tNA','tSh','uHalf','uBounce',...RWU,...PLU,...TSU),uS:{value:s},uC:{value:new THREE.Vector2()},uL:{value:Math.max(0,Math.log2(s/(2*this.half/this.res)))},uEnd:{value:l===levels-1?0:1},uA:{value:style.a||0}},
      vertexShader:`${LAND}uniform float uS,uL,uEnd;uniform vec2 uC;uniform vec3 uCam;uniform sampler2D tNoise;out vec3 wp;
        void main(){vec2 g=position.xz,w=g*uS+uC;vec2 d=abs(w-uCam.xz)/(uS*${n/2}.);float m=smoothstep(.70,.93,max(d.x,d.y))*uEnd;vec2 gi=w/uS;w-=fract(gi*.5)*2.*uS*m;float y=H(w,uL+m);
          float D0=length(w-uCam.xz),far=max(0.,D0-26000.);${style.sea?'y-=smoothstep(-.10,-1.5,y)*(.25+D0*.0026);':''}y-=far*far*2e-6;wp=vec3(w.x,y,w.y);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader:`precision highp float;in vec3 wp;layout(location=0) out vec4 o;uniform sampler2D tNA,tNoise,tRock,tSoil;const float uBed=${style.bed};${LIT}${LAND}${PLN}${l<5?TSH:''}${l<6?RWB+RWY:''}
        vec4 R3(vec3 p,vec3 n,float s,out vec3 g){vec3 b=pow(abs(n),vec3(5.));b/=b.x+b.y+b.z;float uB=s>.05?mix(1.,uBed,.25):s>.01?mix(1.,uBed,.6):uBed;vec4 h=vec4(0.);g=vec3(0.);vec4 q;
          if(b.x>.04){q=texture(tRock,p.zy*vec2(s,s*uB));h+=q*b.x;q.xy=q.xy*2.-1.;g+=b.x*vec3(0.,q.y,q.x);}if(b.y>.04){float so=smoothstep(.78,.93,n.y);q=so>.99?vec4(.5):texture(tRock,p.xz*s);if(so>.01){vec4 e=texture(tSoil,p.xz*s*(s>.05?2.6:s>.01?1.1:.7));e.xy=mix(vec2(.5),e.xy,s>.05?1.:.55);e.zw=mix(vec2(.5,1.),e.zw,s>.05?1.:.6);q=mix(q,e,so);}h+=q*b.y;q.xy=q.xy*2.-1.;g+=b.y*vec3(q.x,0.,q.y);}if(b.z>.04){q=texture(tRock,p.xy*vec2(s,s*uB));h+=q*b.z;q.xy=q.xy*2.-1.;g+=b.z*vec3(q.x,q.y,0.);}return h;}
        ${style.albedo}
        void main(){vec4 q=texture(tNA,luv(wp.xz));vec3 N;N.xz=q.xy*2.-1.;N.y=sqrt(max(.02,1.-dot(N.xz,N.xz)));N=normalize(N);float D=length(wp-uCam);vec3 V=(uCam-wp)/D;
          float ao=q.z,cv=(q.w-.5)*2.;vec3 G=N;
          float cl0=mix(${style.flat},1.,1.-smoothstep(.60,.90,G.y));vec3 g1,g2=vec3(0.),g3=vec3(0.);vec4 r1=R3(wp,G,.0021,g1),r2=vec4(.5,.5,.5,1.),r3=r2;float w2=1.-smoothstep(2600.,6500.,D),w3=1.-smoothstep(350.,1300.,D);if(w2>0.)r2=mix(r2,R3(wp,G,.0113,g2),w2);if(w3>0.)r3=mix(r3,R3(wp,G,.067,g3),w3);
          vec3 g=(g1*1.15*(1.-smoothstep(12000.,30000.,D))+g2*w2*1.05+g3*w3*.85)*cl0*${style.bump};N=normalize(N-(g-N*dot(g,N)));float dt=(r1.b-.5)*.8+(r2.b-.5)*w2*1.1+(r3.b-.5)*w3*.9,ck=mix(1.,r2.a,w2*.7*cl0)*mix(1.,r3.a,w3*.6*cl0);
          vec3 al;float rough,spec,wrap;surf(wp,G,N,cv,ao,D,dt,al,rough,spec,wrap);al*=mix(.45,1.,ck);${l<6?'float rc=runway(wp,tNoise,al,rough,spec);if(rc>0.){N=normalize(mix(N,G+(g3-G*dot(g3,G))*.035*w3,rc));wrap*=1.-rc;ao=mix(ao,1.,rc*.6);}':''}
          al*=plAO(wp);float sh=plSun(wp)*sunAt(wp+vec3(0.,1.5,0.),mix(5.,16.,smoothstep(500.,6000.,D)))${l<5?'*treeSh(wp)':''};float ndl=dot(N,uSun);float cl=.62+.38*smoothstep(.40,.62,texture(tNoise,wp.xz/21000.+uTime*.00012).r);
          vec3 sunL=uSunE*sh*cl;vec3 c=al/PI*(sunL*max(0.,(ndl+wrap)/(1.+wrap))+sky(N)*ao*mix(1.,ao,.4));
          c+=al/PI*uBounce*5.2*(1.-ao*.75)*(.65-.35*N.y)*(.5+.5*smoothstep(-400.,600.,wp.y-(texture(tSh,luv(wp.xz)).r)));
          if(spec>0.)c+=sunL*ggx(N,V,uSun,rough)*spec;c+=al/PI*plLamp(wp,N);
          o=vec4(c,1.);}`});
      const me=new THREE.Mesh(l?ring:full,m);me.frustumCulled=false;me.renderOrder=10+l;this.group.add(me);this.levels.push({s,m,me})}
  }
  update(cam){for(const{s,m}of this.levels){const q=2*s;m.uniforms.uC.value.set(Math.round(cam.x/q)*q,Math.round(cam.z/q)*q)}}
  dispose(){this.ht?.dispose();this.na?.dispose();this.sh?.dispose();this.group.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.()});this.group.clear();this.H=null}
}
/** Rock and plant colours of the Grand Canyon by layer, oldest at the bottom. */
export const CANYON={enhance:[13,1,2.4,0],bump:'.95',bed:'2.4',flat:'.30',albedo:`
  vec3 lay(float s){
    vec3 c=mix(vec3(.105,.078,.072),vec3(.17,.115,.10),smoothstep(820.,1040.,s));
    c=mix(c,vec3(.34,.19,.105),smoothstep(1050.,1075.,s));c=mix(c,vec3(.30,.255,.16),smoothstep(1130.,1175.,s));c=mix(c,vec3(.40,.30,.19),smoothstep(1270.,1300.,s));
    c=mix(c,vec3(.52,.235,.135),smoothstep(1345.,1372.,s));c=mix(c,vec3(.48,.205,.115),smoothstep(1505.,1530.,s));c=mix(c,vec3(.56,.30,.175),smoothstep(1590.,1600.,s)*(1.-smoothstep(1640.,1650.,s)));c=mix(c,vec3(.46,.175,.10),smoothstep(1720.,1760.,s));
    c=mix(c,vec3(.72,.57,.40),smoothstep(1838.,1856.,s));c=mix(c,vec3(.55,.40,.265),smoothstep(1945.,1970.,s));c=mix(c,vec3(.68,.585,.44),smoothstep(2010.,2030.,s));return c;}
  void surf(vec3 p,vec3 G,vec3 N,float cv,float ao,float D,float dt,out vec3 al,out float r,out float sp,out float wr){
    vec4 n1=texture(tNoise,p.xz/3100.),n2=texture(tNoise,p.xz/390.),n3=texture(tNoise,p.xz/47.);float s=p.y+.02*(p.z-5000.)+(n1.r-.5)*46.+(n2.r-.5)*12.;
    al=lay(s);float b=texture(tNoise,vec2(s/310.,.37+n1.r*.08)).b,b2=texture(tNoise,vec2(s/64.,.71)).r;float cl=1.-smoothstep(.55,.86,G.y);
    al*=mix(1.,.55+.95*b,.85*cl)*mix(1.,.70+.6*b2,cl*(1.-smoothstep(1500.,7000.,D)));
    float st=texture(tNoise,vec2((p.x+p.z)*.012,p.y*.0009+n2.r*.2)).b;al*=mix(1.,smoothstep(.22,.62,st)*.55+.52,cl*.6);
    vec3 tal=mix(al*.85+vec3(.045,.030,.018),vec3(.36,.255,.165),.35);float fl=smoothstep(.62,.88,G.y);al=mix(al,tal,fl*.75);
    float sc=smoothstep(.50,.70,n3.a*.6+n2.b*.55);sc=mix(sc,.35,smoothstep(900.,3500.,D));al=mix(al,vec3(.115,.118,.058),fl*sc*.62);
    float top=smoothstep(2060.,2130.,s)*smoothstep(.86,.95,G.y);float fo=smoothstep(.40,.58,n2.r*.6+n1.b*.45);vec3 f=mix(vec3(.30,.235,.125),mix(vec3(.125,.088,.050),vec3(.036,.052,.025),smoothstep(1100.,1900.,D)),fo*mix(smoothstep(.70,.30,n3.a)*.85,.80,smoothstep(500.,2000.,D)));al=mix(al,f,top*.92);
    al*=.72+.42*smoothstep(-.6,.5,cv);al*=1.+dt*.62*mix(.5,1.,cl);r=.85;sp=0.;wr=0.;}`};
/** Snow, rock and glacier ice around Everest. */
export const EVEREST={enhance:[16,0,3,1.28],bump:'1.15',bed:'1.2',flat:'.22',albedo:`
  void surf(vec3 p,vec3 G,vec3 N,float cv,float ao,float D,float dt,out vec3 al,out float r,out float sp,out float wr){
    vec4 n1=texture(tNoise,p.xz/4100.),n2=texture(tNoise,p.xz/520.),n3=texture(tNoise,p.xz/61.);float y=p.y+(n1.r-.5)*340.;
    float u=dot(p,vec3(.10,1.,.17))+(n2.r-.5)*60.;float b=texture(tNoise,vec2(u/520.,.2)).b,b2=texture(tNoise,vec2(u/95.,.6)).r;
    vec3 rock=mix(vec3(.085,.080,.082),vec3(.205,.182,.165),b);rock*=.62+.75*b2;rock*=1.+dt*.9;rock=mix(rock,vec3(.46,.37,.23)*(.7+.6*b2),smoothstep(8040.,8110.,y)*(1.-smoothstep(8330.,8400.,y)));
    float low=1.-smoothstep(4300.,5000.,y);vec3 gr=mix(vec3(.20,.155,.085),vec3(.062,.070,.034),smoothstep(.42,.60,n2.r)*(1.-smoothstep(3900.,4300.,y)));rock=mix(rock,gr,low*smoothstep(.55,.80,G.y));
    float sn=smoothstep(4850.,5700.,y);float hold=G.y+.16*(N.y-G.y)+(n2.g-.55)*.30+dt*.20*(1.-smoothstep(.9,.97,G.y))+cv*.16;float hi=smoothstep(5600.,6600.,y);float s=smoothstep(mix(1.02,mix(.52,.38,hi),sn),mix(1.07,mix(.585,.455,hi),sn),hold+(n3.b-.5)*.16);
    float gl=smoothstep(.90,.97,G.y)*smoothstep(4850.,5000.,p.y)*(1.-smoothstep(5500.,5900.,p.y));float rb=smoothstep(.40,.62,n3.a*.5+n2.b*.6);vec3 ice=mix(vec3(.17,.165,.16),vec3(.50,.62,.68),smoothstep(.55,.75,n2.g+n3.r*.2));rock=mix(rock,mix(ice,vec3(.20,.19,.18),rb),gl*.8);s*=1.-gl*.55*rb;
    vec3 snow=mix(vec3(.80,.86,.94),vec3(.93,.94,.95),smoothstep(-.4,.4,cv));al=mix(rock,snow,s);r=mix(.8,.42,s);sp=s*.045;wr=s*.18;}`};
/** Green slopes, dark volcanic rock and white sand. */
export const ISLAND={sea:1,enhance:[9,0,0,0],bump:'1.05',bed:'.8',flat:'.35',albedo:`
  void surf(vec3 p,vec3 G,vec3 N,float cv,float ao,float D,float dt,out vec3 al,out float r,out float sp,out float wr){
    vec4 n1=texture(tNoise,p.xz/2300.),n2=texture(tNoise,p.xz/310.),n3=texture(tNoise,p.xz/43.);float st=texture(tNoise,vec2((p.x+p.z)*.010,p.y*.0016+n2.r*.2)).b;
    vec3 ju=mix(vec3(.026,.052,.015),vec3(.056,.098,.026),smoothstep(.34,.66,n2.r*.55+n3.b*.45));ju=mix(ju,vec3(.120,.128,.045),smoothstep(.52,.70,n1.b*.6+n2.b*.4)*smoothstep(20.,90.,p.y)*.65);
    vec3 ro=mix(vec3(.050,.044,.040),vec3(.140,.115,.092),smoothstep(.25,.75,st*.6+n3.r*.4));ro=mix(ro,ju*1.05,smoothstep(.42,.62,n2.b*.5+n3.r*.5)*.62);
    float rk=1.-smoothstep(.50,.72,G.y+(n2.b-.5)*.22);al=mix(ju,ro,rk);float s=smoothstep(2.5,1.3,p.y+(n3.b-.5)*1.7)*smoothstep(.72,.92,G.y);vec3 sa=vec3(.76,.68,.545)*(.84+.24*n3.r);al=mix(al,sa,s);al*=mix(.60,1.,smoothstep(.12,.60,p.y+(n3.r-.5)*.3));
    float cn=texture(tNoise,p.xz/118.).a*.6+texture(tNoise,p.xz/51.).a*.4;al*=mix(1.,.52+1.0*smoothstep(.62,.18,cn),(1.-s)*(1.-rk*.8)*smoothstep(3.,14.,p.y)*(1.-smoothstep(6000.,14000.,D)*.6));
    al*=.74+.40*smoothstep(-.6,.5,cv);al*=1.+dt*mix(.55,.22,s);r=.85;sp=0.;wr=.10;}`};
