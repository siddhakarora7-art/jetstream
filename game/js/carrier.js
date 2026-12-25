// The aircraft carrier in the Hudson: hull, deck with its paint and wires, the island with lit rooms, radars, parked planes and deck lights.
import * as THREE from 'three';import {G3} from './gpu.js';import {use,LIT,PLN,PLU} from './glsl.js';import {spot} from './fields.js';import {Kit,kitMat,lamps} from './airfield.js';import {rng} from './util.js';
const OUT=[[-14,-172],[14,-172],[20,-120],[24,-60],[38,-30],[39,86],[34,118],[27,150],[24,164],[-18,164],[-27,150],[-39,110],[-41,-6],[-33,-62],[-21,-118]]; // deck outline: across, back
export class Carrier{
  constructor(f,o){
    this.f=f;this.group=new THREE.Group();const K=new Kit(),L=[],R=rng(19),Y=f.y,G=[.165,.175,.185],put=(ac,al,h)=>{const[x,z]=spot(f,al,ac);return[x,h,z]},lamp=(ac,al,h,c,s,mode=0,dr=0,w=0)=>L.push([...put(ac,al,h),...c,s,mode,f.dx*dr,f.dz*dr,w]);
    // hull: rings from the waterline up to the deck, so the bow flares out
    const ring=(k,y)=>OUT.map(([a,b])=>[a*(b<-100?k*.42+.10:k*.80)+0,y,b<-150?b+(1-k)*16:b>150?b-(1-k)*5:b]),RS=[[.62,-3],[.72,6],[.86,12.5],[1.16,17.2],[1.25,18.6]].map(q=>ring(...q));RS[4]=OUT.map(([a,b])=>[a,18.7,b]);RS.push(OUT.map(([a,b])=>[a,20,b]));
    {const P=[],I=[],n=OUT.length;for(const r of RS)for(const p of r)P.push(...p);for(let i=0;i<RS.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;I.push(a,a+n,b,b,a+n,b+n)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);const q=g.toNonIndexed();q.computeVertexNormals();K.add(q,G)}
    // openings along the side: the hangar bays glow
    for(const[s,z,w]of[[1,-48,24],[1,52,26],[-1,20,26]]){K.box(s*32.4,8.2,z,.6,7.6,w,[.2,.16,.1],[.62,.40,.17]);for(let i=0;i<4;i++)K.box(s*32.9,8.2,z-w*.36+i*w*.24,.5,7.6,.7,G)}for(let i=0;i<26;i++)for(const s of[-1,1])if(R()<.6)K.box(s*(30.5+R()*.2),13.4,-88+i*9.5,.5,.55,.55,G,[1.2,.85,.45]);
    for(const s of[-1,1])for(let i=0;i<9;i++)K.box(s*(39.6-(i<2?6:0)),18.2,-46+i*18,2.6,.25,7,[.12,.13,.14]);
    // island
    const X=32,Z=34,B=(x,y,z,w,h,d,c=G,e,k)=>K.box(X+x,Y+y-0,Z+z,w,h,d,c,e,k);B(0,0,0,10,9,40);B(0,9,-2,9.5,4,32);B(0,13,-5,9,4,24);B(0,17,-6,10.5,1,22);B(0,18,-7,8.4,3.2,18,[.03,.04,.05],[.10,.16,.15],2);B(0,21.2,-7,10.2,.8,20);B(-.3,22,-7,6,4,10);
    for(let y=0;y<3;y++)for(let i=0;i<9;i++)if(R()<.72)B(-5.05+(y>1?.5:y?.25:0),2.6+y*4.6,-15+i*3.4,.12,.9,1.1,[.05,.05,.05],R()<.8?[1.3,.86,.42]:[.5,.7,1.2],2);
    K.cyl(X,Y+26,Z-7,.5,.9,17,G);for(const[y,w]of[[31,7],[35,5],[39,3.4]])K.box(X,Y+y,Z-7,w,.3,.3,G);K.add(new THREE.SphereGeometry(2.1,14,10).translate(X,Y+24.4,Z+5),[.62,.64,.65]);this.dish=new Kit().box(0,0,0,7.5,3.4,.4,[.30,.31,.32]).mesh(this.mat=kitMat(true,o.lum,new THREE.Vector4(.66,.50,.31,0)));this.dish.position.set(X,Y+43,Z-7);
    B(-4.6,2.5,14,.15,5.5,5.2,[.1,.1,.1],[.3,.3,.3]);for(const y of[2,4.4])B(-5.2,y,-16,.15,.25,7,[.9,.9,.9]);
    // lift, tow tractors, crates
    for(let i=0;i<4;i++){const x=[27,29,-31,24][i],z=[-6,72,-20,98][i];K.box(x,Y,z,1.8,1.1,3.2,[.55,.42,.03]);K.box(x,Y+1.1,z+.5,1.5,.6,1,[.12,.12,.12])}
    // painted deck
    const dg=new THREE.ShapeGeometry(new THREE.Shape(OUT.map(([a,b])=>new THREE.Vector2(a,-b)))).rotateX(-Math.PI/2),dm=new THREE.ShaderMaterial({glslVersion:G3,toneMapped:false,uniforms:{...use('uTime','uSun','uSunE','uSH','uCam','uBounce','tNoise','tDig',...PLU),lum:{value:o.lum},hl:{value:f.hl}},vertexShader:'out vec3 wp;out vec2 l;void main(){l=vec2(position.x,-position.z);vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader:`precision highp float;in vec3 wp;in vec2 l;layout(location=0) out vec4 o;uniform sampler2D tNoise,tDig;uniform float lum,hl;${LIT}${PLN}
        float bx(float v,float a,float b,float w){return smoothstep(a-w,a+w,v)*smoothstep(b+w,b-w,v);}float dg(float n,vec2 u){if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 0.;return textureLod(tDig,vec2((n+u.x)/10.,u.y),1.).r;}
        void main(){vec3 V=uCam-wp;float D=length(V);V/=D;vec2 w=fwidth(l)*.6+.02;float n=texture(tNoise,l/23.).r,n2=texture(tNoise,l/3.1).b,st=texture(tNoise,vec2(l.x/3.7,l.y/150.)).b;vec3 al=vec3(.052,.054,.058)*(.6+.8*n2)*(.75+.5*n);
          float ax=abs(l.x);al*=1.-.45*exp(-pow((ax-2.6)/2.2,2.))*smoothstep(.2,.6,st);float m=bx(ax,14.4,15.1,w.x)*step(abs(l.y),158.)*(l.x>0.?1.:1.);m=max(m,bx(ax,-.4,.4,w.x)*step(.45,fract(l.y/16.))*step(abs(l.y),150.));float red=0.;
          red=bx(l.x,18.2,18.7,w.x)*step(abs(l.y),146.);m=max(m,bx(l.x,17.4,17.9,w.x)*step(.5,fract(l.y/6.))*step(abs(l.y),146.));for(int e=0;e<2;e++){float q=e==0?l.y+158.:158.-l.y;m=max(m,bx(q,0.,6.,w.y)*step(ax,14.)*step(.5,fract(l.x/3.6)));}
          m=max(m,max(dg(8.,(l-vec2(-9.6,108.))/vec2(9.,20.)),dg(6.,(l-vec2(.6,108.))/vec2(9.,20.))));for(int i=0;i<4;i++){float c=abs(l.y)-(118.-float(i)*11.);al=mix(al,vec3(.30,.27,.20),bx(c,-.12,.12,w.y)*step(ax,15.)*step(l.y,0.));}
          float cat=bx(abs(ax-7.),-.35,.35,w.x)*step(-20.,l.y);al=mix(al,vec3(.13,.12,.10),cat);al=mix(al,vec3(.50,.50,.47),m*.80*smoothstep(.1,.5,n2*.7+n*.4));al=mix(al,vec3(.42,.05,.03),red*.85);
          float wet=smoothstep(.45,.62,texture(tNoise,l/41.).r);vec3 N=vec3(0.,1.,0.);float fl=exp(-pow(length(l-vec2(24.,-30.))/52.,2.))+.55*exp(-pow(length(l-vec2(-24.,40.))/60.,2.))+.4*exp(-pow(length(l-vec2(14.,-120.))/50.,2.));
          vec3 F=vec3(1.,.74,.44)*(.16+1.15*fl)*lum;vec3 c=al/PI*(uSunE*max(uSun.y,0.)+sky(N)*1.4+F)*plAO(wp);c+=al/PI*plLamp(wp,N);float fr=.03+.9*pow(1.-max(V.y,0.),4.);c+=(sky(reflect(-V,N))/PI*1.3+F*.05)*fr*wet*.55;o=vec4(c,1.);}`});
    const deck=this.deck=new THREE.Mesh(dg,dm);deck.position.y=Y+.02;const S=this.ship=new THREE.Group();const kit=K.mesh(this.mat);S.add(kit,deck,this.dish);S.position.set(f.x,0,f.z);S.rotation.y=-f.yaw;this.group.add(S);
    for(let i=0;i<=18;i++)for(const q of[-1,1])lamp(q*15.4,-f.hl+4+i*(f.len-8)/18,Y+.2,[1,.88,.66],.34);for(let i=0;i<=12;i++)lamp(0,-f.hl+4+i*(f.len-8)/12,Y+.2,[1,.96,.9],.30);for(let i=0;i<OUT.length;i++){const a=OUT[i],b=OUT[(i+1)%OUT.length],n=Math.max(1,Math.hypot(b[0]-a[0],b[1]-a[1])/14|0);for(let j=0;j<n;j++)lamp((a[0]+(b[0]-a[0])*j/n)*.985,-(a[1]+(b[1]-a[1])*j/n)*.992,Y+.25,[.12,.30,1],.30)}
    for(const e of f.ends||[]){for(let i=0;i<8;i++)lamp((i/7*2-1)*14,e.s*(f.hl-1),Y+.2,[1,1,1],.45,1,e.s);for(let i=0;i<4;i++)lamp(-e.s*22,e.aim+(e.s*4),Y+1+i*1.1,[1,1,1],1.1,2,e.s,e.deg+(i-1.5)*-.5);for(let i=0;i<6;i++)lamp(0,e.s*(f.hl+4),Y-2-i*2.2,[1,.12,.06],.5)}
    lamp(X,-(Z-7),Y+44,[1,.05,.03],2.4,5);lamp(X,-(Z-7),Y+39.4,[1,.95,.85],.9);for(const z of[-18,0,18])lamp(X-5.6,-(Z+z),Y+15,[1,.78,.48],1.5);lamp(-12,168,Y-3,[1,.05,.03],1);lamp(12,168,Y-3,[.1,1,.3],1);
    this.lamps=lamps(L,o.lum,o.px);this.group.add(this.lamps);this.parked=[];
    (o.phone?[[-24,-6,1]]:[[-25,-34,3],[-27,-12,2],[-28,10,1],[27,68,3],[25,90,1]]).forEach(([ac,al,k],i)=>{const p=o.plane?.(k,i);if(!p)return;p.root.position.set(...put(ac,al,Y+p.def.gear.h));p.root.rotation.set(0,-(f.yaw+(ac<0?.62:-.62)),0);this.group.add(p.root);this.parked.push(p)});
  }
  /** Tells the city what is solid: the deck you land on and the tower you don't want to hit. */
  stamp(city){const f=this.f,P=(pts)=>pts.map(([a,b])=>spot(f,-b,a));city.stamp(P(OUT.map(([a,b])=>[a*1.03,b*1.012])),f.y);city.stamp(P([[26,14],[38,14],[38,56],[26,56]]),f.y+24);city.stamp(P([[29,20],[35,20],[35,34],[29,34]]),f.y+44)}
  update(t,cam){this.dish.rotation.y=t*1.1;const d=Math.hypot(cam.x-this.f.x,cam.z-this.f.z);for(const p of this.parked)p.root.visible=d<2200;this.ship.visible=d<12000}
  dispose(){this.group.traverse(o=>{o.geometry?.dispose();if(o.material&&!Array.isArray(o.material))o.material.dispose()});for(const p of this.parked)p.dispose()}
}
