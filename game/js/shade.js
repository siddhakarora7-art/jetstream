// Real shadows from trees and buildings near the camera: the scene is photographed once from the sun, and the ground asks that picture whether the sun can see it.
import * as THREE from 'three';import {G3} from './gpu.js';import {U} from './glsl.js';
export class Shade{
  constructor(r,size=2048){this.r=r;this.R=380;this.Rv=250;const d=new THREE.DepthTexture(size,size,THREE.UnsignedIntType);d.compareFunction=THREE.LessEqualCompare;d.minFilter=d.magFilter=THREE.LinearFilter;this.rt=new THREE.WebGLRenderTarget(size,size,{depthTexture:d,depthBuffer:true,generateMipmaps:false});this.size=size;this.scene=new THREE.Scene();this.cam=new THREE.OrthographicCamera(-this.R,this.R,this.Rv,-this.Rv,1,5000);this.a=new THREE.Vector3();this.b=new THREE.Vector3();this.c=new THREE.Vector3();this.m=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
    this.solid=new THREE.ShaderMaterial({glslVersion:G3,side:THREE.DoubleSide,colorWrite:false,vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'precision highp float;layout(location=0) out vec4 o;void main(){o=vec4(1.);}'})}
  add(...m){this.scene.add(...m)}
  /** Something solid that throws a shadow. */
  cast(mesh){const m=new THREE.Mesh(mesh.geometry,this.solid);mesh.updateMatrixWorld(true);m.matrixAutoUpdate=false;m.matrix.copy(mesh.matrixWorld);m.matrixWorldNeedsUpdate=true;this.scene.add(m)}
  update(cam,fwd,ground){
    const s=U.uSun.value,g=ground(cam.x,cam.z),on=s.y>.04&&cam.y-g<900;U.uTk.value.set(on?1:0,1/this.size,this.R,0);if(!on)return;
    const l=Math.hypot(fwd.x,fwd.z)||1,x=cam.x+fwd.x/l*this.R*.72,z=cam.z+fwd.z/l*this.R*.72,c=this.c.set(x,ground(x,z),z),R=this.a.set(s.z,0,-s.x).normalize(),up=this.b.crossVectors(s,R),q=2*this.R/this.size,v=2*this.Rv/this.size,e=c.dot(R),f=c.dot(up);
    c.addScaledVector(R,Math.round(e/q)*q-e).addScaledVector(up,Math.round(f/v)*v-f);U.uTc.value.copy(c);const o=this.cam;o.position.copy(c).addScaledVector(s,2500);o.up.set(0,1,0);o.lookAt(c);o.updateMatrixWorld();o.matrixWorldInverse.copy(o.matrixWorld).invert();U.uTs.value.multiplyMatrices(this.m,o.projectionMatrix).multiply(o.matrixWorldInverse);
    const r=this.r,A=r.autoClear;r.autoClear=true;r.shadowMap.autoUpdate=false;U.tTs.value=null;r.setRenderTarget(this.rt);r.render(this.scene,o);r.setRenderTarget(null);r.shadowMap.autoUpdate=true;r.autoClear=A;U.tTs.value=this.rt.depthTexture;
  }
  dispose(){U.uTk.value.set(0,0,0,0);U.tTs.value=null;this.rt.depthTexture.dispose();this.rt.dispose();this.solid.dispose()}
}
