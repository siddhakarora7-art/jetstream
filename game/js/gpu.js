// Small helpers for drawing full-screen steps, shared noise pictures and unpacking data stored in PNG files.
import * as THREE from 'three';
export const G3=THREE.GLSL3;
const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),quad=new THREE.Mesh(new THREE.BufferGeometry()),scene=new THREE.Scene();
quad.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));quad.frustumCulled=false;scene.add(quad);
export function fsMat(frag,uniforms={},defines={}){
  return new THREE.ShaderMaterial({glslVersion:G3,uniforms,defines,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false,
    vertexShader:'out vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'precision highp float;precision highp sampler2D;precision highp sampler3D;in vec2 vUv;layout(location=0) out vec4 o;\n'+frag});
}
export function draw(r,mat,target=null,layer){quad.material=mat;r.setRenderTarget(target,layer);r.render(scene,cam)}
export function rt(w,h,o={}){return new THREE.WebGLRenderTarget(Math.max(1,w|0),Math.max(1,h|0),{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,...o})}
const early=new Map();
/** Starts downloading files before they are needed. A failed one is forgotten, so the next try starts again. */
export function warm(urls){for(const url of urls)if(!early.has(url)){const d={got:0,all:0};
  const load=async from=>{d.got=d.all=0;const a=await fetch(from+url);if(!a.ok)throw Error(url+' '+a.status);d.all=+a.headers.get('content-length')||0;if(!a.body)return a.blob();const L=[],rd=a.body.getReader();for(;;){const{done,value}=await rd.read();if(done)break;L.push(value);d.got+=value.length}return new Blob(L)};
  const far=globalThis.FAR||'';d.p=(far?load(far).catch(()=>load('')):load('')).then(b=>{d.done=true;return b});d.p.catch(()=>early.delete(url));early.set(url,d)}}
/** How much of these files has arrived, 0 to 1, or null when that can't be told. */
export function warmed(urls){let g=0,a=0;for(const u of urls){const d=early.get(u);if(!d)continue;if(!d.all&&!d.done)return null;g+=d.got;a+=d.done?d.got:d.all}return a?Math.min(1,g/a):null}
/** The file itself, from the early download if there is one. */
export async function take(url){warm([url]);const b=await early.get(url).p;early.delete(url);return b}
/** Reads a PNG as raw RGB bytes, untouched by colour management. */
export async function pngBytes(url){
  const b=await take(url),im=await createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'}),w=im.width,h=im.height;
  const c=new OffscreenCanvas(w,Math.min(h,1024)),x=c.getContext('2d',{willReadFrequently:true}),out=new Uint8Array(w*h*3);
  for(let y=0;y<h;y+=1024){const n=Math.min(1024,h-y);x.drawImage(im,0,y,w,n,0,0,w,n);const d=x.getImageData(0,0,w,n).data;for(let i=0,o=y*w*3,e=w*n*4;i<e;i+=4){out[o++]=d[i];out[o++]=d[i+1];out[o++]=d[i+2]}}
  im.close();return{w,h,rgb:out};
}
/** Tiling noise: r soft hills, g ridges, b finer hills, a cells. Every texture in the game is mixed from this. */
export function makeNoise(r,size=512){
  const t=rt(size,size,{type:THREE.UnsignedByteType,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true,anisotropy:8});
  const m=fsMat(`vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
    float per(vec2 p,float n){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);
      #define G(a) dot(normalize(h2(mod(i+a,n)+n*7.13)-.5),f-a)
      return mix(mix(G(vec2(0,0)),G(vec2(1,0)),u.x),mix(G(vec2(0,1)),G(vec2(1,1)),u.x),u.y)*1.4;}
    float fb(vec2 p,float n,int k){float a=.5,s=0.;for(int i=0;i<k;i++){s+=a*per(p*n+float(i)*3.7*0.,n);n*=2.;a*=.5;}return s;}
    float rd(vec2 p,float n){float a=.5,s=0.,w=1.;for(int i=0;i<6;i++){float v=1.-abs(per(p*n,n));v*=v*w;w=clamp(v*1.8,0.,1.);s+=a*v;n*=2.;a*=.5;}return s;}
    float wo(vec2 p,float n){p*=n;vec2 i=floor(p),f=p-i;float d=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 q=g+h2(mod(i+g,n)+3.1)-f;d=min(d,dot(q,q));}return sqrt(d);}
    void main(){vec2 p=vUv;o=vec4(fb(p,4.,7)*.9+.5,rd(p,4.),fb(p+.37,16.,5)*.9+.5,.6*wo(p,24.)+.4*wo(p,53.));}`);
  draw(r,m,t);m.dispose();return t;
}
/** Tiling 3D noise for clouds: r puffy base, g detail. */
export function makeNoise3(r,n=64){
  const t=new THREE.WebGL3DRenderTarget(n,n,n,{type:THREE.UnsignedByteType,depthBuffer:false});const x=t.texture;x.wrapS=x.wrapT=x.wrapR=THREE.RepeatWrapping;x.minFilter=x.magFilter=THREE.LinearFilter;x.generateMipmaps=false;
  const m=fsMat(`uniform float z;vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
    float wo(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i;float d=9.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){vec3 g=vec3(a,b,c);vec3 q=g+h3(mod(i+g,n)+1.7)-f;d=min(d,dot(q,q));}return 1.-min(1.,sqrt(d));}
    float pe(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i,u=f*f*(3.-2.*f);float s=0.;for(int a=0;a<2;a++)for(int b=0;b<2;b++)for(int c=0;c<2;c++){vec3 g=vec3(a,b,c);vec3 w=mix(1.-u,u,g);s+=dot(normalize(h3(mod(i+g,n)+5.3)-.5),f-g)*w.x*w.y*w.z;}return s*.8+.5;}
    void main(){vec3 p=vec3(vUv,z);float w=wo(p,4.)*.6+wo(p,8.)*.27+wo(p,16.)*.13,q=pe(p,4.)*.6+pe(p,8.)*.3+pe(p,16.)*.1;float b=clamp((q-(1.-w)*.62)/(1.-(1.-w)*.62)*1.25,0.,1.);float d=wo(p,10.)*.6+wo(p,20.)*.4;o=vec4(b,d,q,1.);}`,{z:{value:0}});
  for(let i=0;i<n;i++){m.uniforms.z.value=(i+.5)/n;draw(r,m,t,i)}m.dispose();return t;
}
/** Tiling loose ground: pebbles, grit and soft dirt. Same layout as makeRock. */
export function makeSoil(r,noise,size=1024){
  const o={type:THREE.UnsignedByteType,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping},h=rt(size,size,{...o,type:THREE.HalfFloatType}),t=rt(size,size,{...o,minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true,anisotropy:8});
  const a=fsMat(`uniform sampler2D n;vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
    vec2 st(vec2 p,float k,float den,float sd){p*=k;vec2 i=floor(p),f=p-i;float b=0.,c=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),id=mod(i+g,k),r=h2(id+sd),r2=h2(id+sd+31.);if(r2.x>den)continue;vec2 q=g+r-f;float a=r2.y*6.28;q=vec2(q.x*cos(a)+q.y*sin(a),(q.y*cos(a)-q.x*sin(a))*(1.2+.8*r.x));float R=.16+.30*r2.y*r2.y,d=length(q)/R;if(d<1.){float v=sqrt(1.-d*d)*R;if(v>b){b=v;c=.35+.65*r.y;}}}return vec2(b,c);}
    void main(){vec2 w=vUv+(texture(n,vUv*3.).rb-.5)*.02;vec2 a1=st(w,18.,.30,1.),a2=st(w,47.,.42,7.),a3=st(w,120.,.55,13.);float so=texture(n,vUv).r*.35+texture(n,vUv*4.).b*.22+texture(n,vUv*11.).b*.12;float h=so+a1.x*.75+a2.x*.42+a3.x*.20;float sh=max(max(a1.x*2.,a2.x*2.),a3.x*1.2);o=vec4(h,clamp(.62+so*.35+(a1.y*step(.001,a1.x)-.5)*.35*step(.001,a1.x)+(a2.y-.5)*.25*step(.001,a2.x),0.,1.),0.,1.);}`,{n:{value:noise}});draw(r,a,h);
  const b=fsMat(`uniform sampler2D t;uniform float n;void main(){float e=1./n;float x=texture(t,vUv+vec2(e,0.)).r-texture(t,vUv-vec2(e,0.)).r,y=texture(t,vUv+vec2(0.,e)).r-texture(t,vUv-vec2(0.,e)).r;vec4 c=texture(t,vUv);o=vec4(clamp(vec2(x,y)*5.+.5,0.,1.),clamp(c.r*1.3-.05,0.,1.),c.g);}`,{t:{value:h.texture},n:{value:size}});draw(r,b,t);
  a.dispose();b.dispose();h.dispose();return t;
}
/** Tiling rock surface: rg which way it leans, b how high it stands, a cracks. One lookup replaces a dozen noise reads. */
export function makeRock(r,noise,size=1024){
  const o={type:THREE.UnsignedByteType,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping},h=rt(size,size,{...o,type:THREE.HalfFloatType}),t=rt(size,size,{...o,minFilter:THREE.LinearMipmapLinearFilter,generateMipmaps:true,anisotropy:8});
  const a=fsMat(`uniform sampler2D n;vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
    vec3 vo(vec2 p,float k){p*=k;vec2 i=floor(p),f=p-i;float a=9.,b=9.;vec2 id=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,k),q=g+h2(c+9.1)*.9-f;float d=length(q);if(d<a){b=a;a=d;id=c;}else if(d<b)b=d;}return vec3(b-a,h2(id+2.3));}
    void main(){vec2 w=(texture(n,vUv).rb-.5)*.09;vec3 c1=vo(vUv+w,9.),c2=vo(vUv*1.+w*.7+.3,23.),c3=vo(vUv+w*.4,61.);float cr=smoothstep(.0,.10,c1.x)*.5+smoothstep(0.,.14,c2.x)*.3+smoothstep(0.,.2,c3.x)*.2;
      float h=texture(n,vUv).g*.42+texture(n,vUv*2.).b*.26+texture(n,vUv*5.).r*.12+c1.y*.17+c2.y*.11+c3.y*.055+cr*.20;o=vec4(h,cr,0.,1.);}`,{n:{value:noise}});draw(r,a,h);
  const b=fsMat(`uniform sampler2D t;uniform float n;void main(){float e=1./n;float x=texture(t,vUv+vec2(e,0.)).r-texture(t,vUv-vec2(e,0.)).r,y=texture(t,vUv+vec2(0.,e)).r-texture(t,vUv-vec2(0.,e)).r;vec4 c=texture(t,vUv);o=vec4(clamp(vec2(x,y)*7.+.5,0.,1.),clamp(c.r*1.05-.1,0.,1.),c.g);}`,{t:{value:h.texture},n:{value:size}});draw(r,b,t);
  a.dispose();b.dispose();h.dispose();return t;
}
