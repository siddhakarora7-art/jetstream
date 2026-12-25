// What you see at an airfield besides the tarmac: hangars, tower, windsock, parked planes and every light, each one doing its real job.
import * as THREE from 'three';import {G3} from './gpu.js';import {U,use,LIT,LAND,PLN,PLU} from './glsl.js';import {spot} from './fields.js';import {rng} from './util.js';
/** Collects simple shapes with their own colour and glow into one mesh. */
export class Kit{
  constructor(){this.P=[];this.N=[];this.C=[];this.E=[]}
  add(g,c,e=[0,0,0],k=0){g=g.index?g.toNonIndexed():g;const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){this.P.push(p.getX(i),p.getY(i),p.getZ(i));this.N.push(n.getX(i),n.getY(i),n.getZ(i));this.C.push(...c,k);this.E.push(...e)}g.dispose();return this}
  box(x,y,z,w,h,d,c,e,k){return this.add(new THREE.BoxGeometry(w,h,d).translate(x,y+h/2,z),c,e,k)}
  cyl(x,y,z,a,b,h,c,e,s=12,k){return this.add(new THREE.CylinderGeometry(a,b,h,s).translate(x,y+h/2,z),c,e,k)}
  mesh(mat){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.N,3));g.setAttribute('cc',new THREE.Float32BufferAttribute(this.C,4));g.setAttribute('ee',new THREE.Float32BufferAttribute(this.E,3));return new THREE.Mesh(g,mat)}
}
/** Paint, metal and lit windows, under the same sun and sky as the ground. cc.w: 1 ridged metal, 2 window glass, 3 brick. */
export function kitMat(city,lum,flood){return new THREE.ShaderMaterial({glslVersion:G3,toneMapped:false,side:THREE.DoubleSide,uniforms:{...use('uTime','uSun','uSunE','uSH','uCam','uBounce','tNoise','tHt','tSh','uHalf',...PLU),uC:{value:city?1:0},lum:{value:lum},fl:{value:flood||new THREE.Vector4()}},
  vertexShader:'in vec4 cc;in vec3 ee;out vec3 wp,vN,E,lp;out vec4 vC;void main(){vec4 p=modelMatrix*vec4(position,1.);lp=position;wp=p.xyz;vN=mat3(modelMatrix)*normal;vC=cc;E=ee;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:`precision highp float;in vec3 wp,vN,E,lp;in vec4 vC;layout(location=0) out vec4 o;uniform sampler2D tNoise;uniform float uC,lum;uniform vec4 fl;${LIT}${LAND}${PLN}
    void main(){vec3 V=normalize(uCam-wp),N=normalize(vN);if(dot(N,V)<0.)N=-N;float k=vC.w,D=length(uCam-wp);vec3 al=vC.rgb;float n=texture(tNoise,(lp.xz+lp.y)/9.).r,n2=texture(tNoise,vec2((lp.x+lp.z)/3.,lp.y/14.)).b;al*=.72+.4*n;al*=1.-.35*smoothstep(.55,.8,n2);
      if(k>.5&&k<1.5){float a=lp.z*7.,f=smoothstep(260.,60.,D);N=normalize(N+vec3(0.,0.,1.)*cos(a)*.34*f*step(abs(N.z),.9));al*=1.+sin(a)*.10*f;}
      if(k>2.5){vec2 q=vec2((lp.x+lp.z)*2.2,lp.y*4.5);q.x+=step(1.,mod(q.y,2.))*.5;vec2 f=fract(q);al*=mix(1.,.72+.28*step(.06,f.x)*step(.12,f.y),smoothstep(170.,40.,D));}
      float sh=uC>.5?1.:sunAt(wp+vec3(0.,1.,0.),4.);float ao=.55+.45*smoothstep(0.,5.,lp.y);vec3 F=fl.rgb*(.35+.65*max(0.,N.y*.6+.4))*exp(-length(wp.xz-uCam.xz)*0.)*smoothstep(26.,0.,lp.y);
      vec3 c=al/PI*(uSunE*sh*max(dot(N,uSun),0.)+sky(N)*ao+uBounce*1.6*(1.-N.y)*.5+F*lum+plLamp(wp,N));
      if(k>1.5&&k<2.5){vec3 R=reflect(-V,N);float f=.05+.95*pow(1.-max(dot(N,V),0.),5.);c=c*.35+sky(R)/PI*f*2.2+uSunE*sh*ggx(N,V,uSun,.12)*.05;}
      c+=E*lum;o=vec4(c,1.);}`})}
/** Every lamp on the field in one go. Slope lights turn white or red with your height, and the strobes run towards the runway. */
function lampMat(lum,px){return new THREE.ShaderMaterial({glslVersion:G3,toneMapped:false,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{...use('uTime','uCam'),uPx:px,lum:{value:lum}},
  vertexShader:`in vec4 cl,md;uniform float uTime,uPx,lum;uniform vec3 uCam;out vec3 vc;out float gl;void main(){vec3 V=uCam-position;float D=length(V);V/=D;float mode=md.x;vec3 c=cl.rgb;float s=cl.w,on=1.;vec2 dr=md.yz;
      if(mode==1.){float f=dot(normalize(V.xz),dr);c=f>0.?vec3(.15,1.,.35)*1.2:vec3(1.,.10,.05)*1.3;}
      else if(mode==2.){float f=dot(normalize(V.xz+1e-5),dr);on=smoothstep(.2,.55,f);float a=atan(V.y,length(V.xz))*57.29578;c=mix(vec3(1.,.07,.03)*1.5,vec3(1.,.95,.86)*1.4,smoothstep(-.05,.05,a-md.w));}
      else if(mode==3.){float t=fract(uTime*1.25-md.w);on=smoothstep(.0,.02,t)*smoothstep(.16,.05,t)*6.*smoothstep(-.1,.3,dot(normalize(V.xz+1e-5),dr));}
      else if(mode==4.){float t=fract(uTime*.45);c=t<.5?vec3(.25,1.,.45):vec3(1.,.98,.9);on=pow(max(0.,cos((fract(t*2.)-.5)*6.283)),9.)*7.;}
      else if(mode==5.){on=.15+.85*step(.5,fract(uTime*.8+md.w));}
      float q=s*uPx/max(D,.1),mn=1.7;float k=min(1.,q*q/(mn*mn));gl=smoothstep(3.,11.,q);gl_PointSize=min(max(q,mn)*2.6,220.);vc=c*lum*on*max(k,.10)*smoothstep(1.,6.,D);if(on<.004)gl_PointSize=0.;vec4 p=projectionMatrix*viewMatrix*vec4(position,1.);p.z-=.0006*p.w;gl_Position=p;}`,
  fragmentShader:'precision highp float;in vec3 vc;in float gl;layout(location=0) out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;float h=smoothstep(.40,.22,r),g=max(0.,1.-r);o=vec4(vc*(h*1.5+g*g*g*.55),1.);}'})}
const WHITE=[1,.88,.66],AMBER=[1,.52,.12],BLUE=[.12,.30,1];
export class Airfield{
  /** o: city, lum, px (dot size), world, plane(i) makes a parked plane. */
  constructor(f,o){
    this.f=f;this.group=new THREE.Group();this.o=o;const s=f.side,hw=f.hw,R=rng(f.x*7+f.z|0),K=new Kit(),snow=f.kind===2,city=o.city,L=[];
    // positions: across, along, height. Local x is across, local z is minus along.
    const at=(ac,al,h=0)=>{const[x,z]=spot(f,al,ac);return[x,f.y+h,z]},lamp=(ac,al,h,c,sz,mode=0,dr=0,w=0)=>L.push([...at(ac,al,h),...c,sz,mode,f.dx*dr,f.dz*dr,w]);
    const pk=f.park,bx=(lx,pa,y,w,h,d,c,e,k)=>K.box(lx*s,y,-(pk+pa),w,h,d,c,e,k),wall=snow?[.36,.20,.13]:[.52,.50,.46],roof=snow?[.62,.66,.70]:[.42,.43,.44];
    // two round-roofed hangars, lit inside
    for(const[pa,sc]of[[-58,1],[-14,.82]]){const lx=hw+146,w=36*sc,h=12.5*sc,d=32;const g=new THREE.CylinderGeometry(1,1,d,28,1,true,0,Math.PI).rotateX(Math.PI/2).rotateY(Math.PI/2).rotateX(0);
        {const p=g.attributes.position,n=g.attributes.normal,P=[],N=[],ix=[];for(let i=0;i<=26;i++)for(let j=0;j<=1;j++){const a=i/26*Math.PI,ca=Math.cos(a),sa=Math.sin(a);P.push((j-.5)*d,sa*h,ca*w/2);N.push(0,sa/h,ca/(w/2))}for(let i=0;i<26;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(P,3));q.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));q.setIndex(ix);q.translate(lx*s,0,-(pk+pa));K.add(q,snow?[.40,.45,.50]:[.46,.47,.48],[0,0,0],1);g.dispose()}
        const back=(ox,c,e)=>{const q=new THREE.BufferGeometry(),P=[],ix=[],N=[];P.push(0,0,0);N.push(-s,0,0);for(let i=0;i<=26;i++){const a=i/26*Math.PI;P.push(0,Math.sin(a)*h*.99,Math.cos(a)*w/2*.99);N.push(-s,0,0)}for(let i=1;i<=26;i++)ix.push(0,i,i+1);q.setAttribute('position',new THREE.Float32BufferAttribute(P,3));q.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));q.setIndex(ix);q.translate(lx*s+ox*s,0,-(pk+pa));K.add(q,c,e)};back(d*.42,[.30,.27,.22],[.30,.20,.10]);bx(lx+d*.10,pa,0,d*.7,.12,w*.92,[.30,.28,.25],[.16,.11,.055]);for(let i=0;i<4;i++)bx(lx-d*.25+i*7,pa,h*.80,1.2,.25,5,[.8,.8,.8],[2.2,1.7,1.0]);
        for(const q of[-1,1]){bx(lx-d/2-.4,pa+q*w*.43,0,.5,h*.62,w*.16,[.62,.60,.55],[0,0,0],1);lamp((lx-d/2-1.2)*s,pk+pa+q*w*.30,h*.92,WHITE,1.5)}}
    // tower with a glass room on top
    {const lx=hw+140,pa=34;bx(lx,pa,0,7,16,7,wall,undefined,snow?3:0);bx(lx,pa,16,10.5,.8,10.5,roof);bx(lx,pa,16.8,8.6,3.4,8.6,[.05,.07,.08],[.05,.09,.08],2);for(const a of[-1,1])for(const b of[-1,1])bx(lx+a*4.3,pa+b*4.3,16.8,.35,3.4,.35,[.2,.2,.2]);bx(lx,pa,20.2,10.8,.6,10.8,roof);K.cyl(lx*s,20.8,-(pk+pa),.08,.12,7,[.7,.7,.7]);K.add(new THREE.SphereGeometry(1.5,12,8).translate((lx+2.6)*s,22.2,-(pk+pa)+2.5),[.85,.85,.85]);lamp(lx*s,pk+pa,22.4,[1,1,1],3.4,4);lamp(lx*s,pk+pa,27.9,[1,.08,.04],1.8,5)}
    // low building with lit windows, fuel tanks, truck, crates
    {const lx=hw+143,pa=64;bx(lx,pa,0,12,5.2,30,wall,undefined,3);bx(lx,pa,5.2,13.4,.5,31.6,roof);for(let i=0;i<7;i++){const on=R()<.8;bx(lx-6.05,pa-12.6+i*4.2,1.5,.12,1.9,2.6,[.06,.07,.08],on?[1.15,.76,.36]:[.02,.02,.02],2)}bx(lx-6.1,pa+14.2,0,.2,2.6,1.4,[.2,.12,.08]);for(let i=0;i<2;i++)K.add(new THREE.CapsuleGeometry(1.7,7,6,16).rotateX(Math.PI/2).translate((hw+130)*s,2.4,-(pk+88+i*5)),[.72,.72,.70]);
      const T=(a,b,y,w,h,d,c,e,k)=>bx(hw+66+a,72+b,y,w,h,d,c,e,k);T(0,0,.7,2.3,2.2,5.4,[.72,.70,.66]);T(0,3.9,.6,2.3,2.0,2.0,[.70,.30,.05]);T(0,4.85,1.5,2.1,.9,.2,[.04,.05,.06],undefined,2);for(const a of[-1,1])for(const b of[-1.9,1.2,3.8])K.add(new THREE.CylinderGeometry(.48,.48,.35,14).rotateZ(Math.PI/2).translate((hw+66+a*1.05)*s,.48,-(pk+72+b)),[.03,.03,.03]);
      for(let i=0;i<9;i++)bx(hw+124+R()*5,-88+R()*16,0,1.2+R(),1+R()*1.3,1.2+R()*1.4,[[.36,.24,.12],[.14,.22,.12],[.30,.30,.32]][i%3])}
    for(let i=0;i<14;i++){const a=(i-6.5)*14.5;K.cyl((hw+36)*s,0,-(pk+a),.12,.12,.9,[.8,.75,.6],undefined,6)}
    // windsock pole
    K.cyl((hw+24)*s,0,-(pk-118),.10,.14,7,[.86,.84,.80],undefined,8);lamp((hw+24)*s,pk-118,7.4,WHITE,1.2);
    const M=this.mat=kitMat(city,o.lum,city?new THREE.Vector4(.50,.40,.27,0):new THREE.Vector4(.05,.038,.022,0));const kit=K.mesh(M);kit.position.set(f.x,f.y,f.z);kit.rotation.y=-f.yaw;this.group.add(kit);this.kit=kit;
    {const W=new Kit();for(let i=0;i<5;i++)W.add(new THREE.CylinderGeometry(.62-i*.09,.53-i*.09,.95,14,1,true).rotateZ(Math.PI/2).translate(.5+i*.95,0,0),i%2?[.85,.84,.80]:[.95,.28,.04]);const k=this.sock=W.mesh(M);k.position.set(...at((hw+24)*s,pk-118,6.7));this.group.add(k)}
    // runway lights
    const n=Math.round(f.len/40);for(let i=0;i<=n;i++)for(const q of[-1,1])lamp(q*(hw+1.4),-f.hl+i*f.len/n,.35,WHITE,.62);
    for(const e of f.ends||[]){const x=e.s,al=x*f.hl;for(let i=0;i<14;i++)lamp((i/13*2-1)*(hw+1),al+x*1.5,.3,[1,1,1],.72,1,x);const aim=x*(f.hl-Math.min(260,f.len*.22));for(let i=0;i<4;i++)lamp(x*(hw+9+i*4.2)*1,aim,.8,[1,1,1],1.25,2,x,e.deg+(1.5-i)*.42);
      for(let i=1;i<=13;i++){const a=al+x*i*30,p=at(0,a),g=Math.max(o.world.ground(p[0],p[2]),o.city?0:-1e9);if(Math.abs(g-f.y)>13)break;const h=Math.max(.5,g-f.y+1.3);for(const q of i===6?[-3,-2,-1,0,1,2,3]:[-.35,0,.35])lamp(q*4.4,a,h,WHITE,.66);lamp(0,a,h+.4,[1,1,1],1.0,3,x,-i/14)}}
    for(let i=0;i<=10;i++){lamp((hw+36)*s,pk-95+i*19,.4,BLUE,.55);lamp((hw+122)*s,pk-95+i*19,.4,BLUE,.55)}for(const a of[-88,-68,68,88])for(let i=1;i<4;i++)lamp((hw+i*9)*s,pk+a,.4,BLUE,.55);
    this.lamps=lamps(L,o.lum,o.px);this.group.add(this.lamps);
    // planes parked with their wheels down
    this.parked=[];(o.phone?[[-38,0]]:[[-38,3],[0,1],[38,0]]).forEach(([pa,k],i)=>{const p=o.plane?.(k,i);if(!p)return;const q=at((hw+92)*s,pk+pa,p.def.gear.h);p.root.position.set(...q);p.root.rotation.set(0,-(f.yaw-s*Math.PI/2)+(R()-.5)*.12,0);this.group.add(p.root);this.parked.push(p)});
  }
  update(t,cam){const w=Math.sin(t*.7)*.12+Math.sin(t*1.9)*.05;this.sock.rotation.set(0,.6+w,-.16-.10*Math.sin(t*2.3));const d=Math.hypot(cam.x-this.f.x,cam.z-this.f.z);for(const p of this.parked)p.root.visible=d<2600;this.kit.visible=this.sock.visible=d<9000}
  dispose(){this.group.traverse(o=>{o.geometry?.dispose();if(o.material&&!Array.isArray(o.material))o.material.dispose()});for(const p of this.parked)p.dispose()}
}
export function lamps(L,lum,px){const n=L.length,p=new Float32Array(n*3),c=new Float32Array(n*4),m=new Float32Array(n*4);L.forEach((l,i)=>{p.set(l.slice(0,3),i*3);c.set(l.slice(3,7),i*4);m.set(l.slice(7,11),i*4)});const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('cl',new THREE.BufferAttribute(c,4));g.setAttribute('md',new THREE.BufferAttribute(m,4));const o=new THREE.Points(g,lampMat(lum,px));o.frustumCulled=false;o.renderOrder=62;return o}
/** Digits for the runway numbers. */
export function digits(){const c=document.createElement('canvas');c.width=1280;c.height=192;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,1280,192);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font='700 236px "Arial Narrow","Helvetica Neue",Arial,sans-serif';for(let i=0;i<10;i++){x.save();x.translate(64+i*128,100);x.scale(.86,1);x.fillText(String(i),0,0,120);x.restore()}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t}
/** The outline of a plane from above, used for its shadow on the ground. */
export function outline(d){const S=256,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d'),R=Math.max(d.len,d.span)*.62,k=S/2/R,q=(X,Z)=>[S/2+X*k,S/2+Z*k];x.fillStyle='#000';x.fillRect(0,0,S,S);x.fillStyle='#fff';const poly=P=>{x.beginPath();P.forEach((p,i)=>i?x.lineTo(...q(...p)):x.moveTo(...q(...p)));x.closePath();x.fill()};poly([...d.hull.map(h=>[h[2],h[0]]),...[...d.hull].reverse().map(h=>[-h[2],h[0]])]);for(const w of d.wings)for(const s of[1,-1])poly([[w.r[0]*s*.4,w.r[2]],[w.t[0]*s,w.t[2]],[w.t[0]*s,w.t[2]+w.t[3]],[w.r[0]*s*.4,w.r[2]+w.r[3]]]);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.userData={R};return t}
