// The river: a ribbon that follows the real course of the Colorado and mirrors the canyon walls above it.
import * as THREE from 'three';import {G3} from './gpu.js';import {U,use,LIT,LAND} from './glsl.js';
export function river(line,sky){
  const P=line.map(p=>new THREE.Vector3(p[0],p[2],p[1])),c=new THREE.CatmullRomCurve3(P,false,'centripetal'),n=line.length*3,pos=[],uv=[],ix=[],W=95;let L=0,pr=null;
  for(let i=0;i<=n;i++){const p=c.getPoint(i/n),t=c.getTangent(i/n);if(pr)L+=p.distanceTo(pr);pr=p;const s=1/Math.hypot(t.x,t.z);for(let k=0;k<5;k++){const o=(k/2-1)*W;pos.push(p.x-t.z*s*o,p.y,p.z+t.x*s*o);uv.push(o,L)}if(i<n)for(let k=0;k<4;k++){const a=i*5+k;ix.push(a,a+1,a+5,a+1,a+6,a+5)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);
  const m=new THREE.ShaderMaterial({glslVersion:G3,side:THREE.DoubleSide,toneMapped:false,uniforms:{...use('uTime','uSun','uSunE','uSH','uCam','tNoise','tHt','tNA','tSh','uHalf','uBounce'),tSky:{value:sky.lut.texture}},
    vertexShader:'out vec3 wp;out vec2 q;void main(){wp=position;q=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader:`precision highp float;in vec3 wp;in vec2 q;layout(location=0) out vec4 o;uniform sampler2D tNoise,tSky,tNA;${LIT}${LAND}
      vec3 lut(vec3 v){float e=asin(clamp(v.y,-1.,1.))/1.5707963;return textureLod(tSky,vec2(atan(v.x,-v.z)/6.2831853+.5,sign(e)*sqrt(abs(e))*.5+.5),0.).rgb;}
      vec3 lay(float s){vec3 c=mix(vec3(.12,.085,.075),vec3(.30,.18,.11),smoothstep(980.,1080.,s));c=mix(c,vec3(.36,.27,.17),smoothstep(1130.,1175.,s));c=mix(c,vec3(.50,.20,.11),smoothstep(1345.,1372.,s));c=mix(c,vec3(.66,.52,.37),smoothstep(1838.,1856.,s));return c;}
      void main(){vec3 V=uCam-wp;float D=length(V);V/=D;vec2 f=vec2(q.x,q.y-uTime*5.);float fa=1.-smoothstep(600.,5000.,D);
        vec2 a=texture(tNoise,f/vec2(38.,70.)).rb-.5,b=texture(tNoise,f/vec2(11.,17.)+uTime*.02).rb-.5,c=texture(tNoise,wp.xz/130.+uTime*.006).rb-.5;vec3 N=normalize(vec3((a*.16+b*.12*fa+c*.08)*(.35+.65*fa),1.).xzy);
        float dp=wp.y-H(wp.xz,0.);float F=.02+.98*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);R.y=abs(R.y)+.02;R=normalize(R);
        vec3 rc=lut(R);float t=14.;for(int i=0;i<26;i++){vec3 p=wp+R*t;float h=H(p.xz,1.);if(p.y<h){vec4 na=texture(tNA,luv(p.xz));vec3 n;n.xz=na.xy*2.-1.;n.y=sqrt(max(.02,1.-dot(n.xz,n.xz)));vec3 al=lay(p.y+.02*(p.z-5000.));rc=al/PI*(uSunE*sunAt(p,30.)*max(dot(n,uSun),0.)+sky(n)*na.z)+al*uBounce*.6*(1.-na.z);break;}if(p.y>2700.)break;t*=1.23;}
        vec3 body=mix(vec3(.16,.125,.07),vec3(.045,.075,.052),smoothstep(.5,6.,dp));float sh=sunAt(wp,12.);vec3 col=body/PI*(uSunE*sh*max(uSun.y,0.)+sky(vec3(0,1,0))*.8)*(1.-F)+rc*F;col+=uSunE*sh*ggx(N,V,uSun,.13)*.03;
        float fo=smoothstep(.74,.98,texture(tNoise,f/vec2(23.,52.)).g*.7+texture(tNoise,f/9.).b*.35+(1.-smoothstep(0.,3.,dp))*.32);col=mix(col,vec3(.62)/PI*(uSunE*sh*max(uSun.y,.1)+sky(vec3(0,1,0))),fo*.42*(.3+.7*fa));
        o=vec4(col,1.);}`});
  const me=new THREE.Mesh(g,m);me.frustumCulled=false;me.renderOrder=20;return me;
}
