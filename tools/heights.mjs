// Packs a height picture small: heights in 25 cm steps, each stored as the difference from what its neighbours suggest.
// The game undoes this in js/heights.js. Usage: node tools/heights.mjs <canyon|everest>  (repacks game/data/<name>.png in place)
import fs from 'node:fs';import path from 'node:path';import {readPNG,writePNG} from './png.mjs';import {unpack,guess} from '../game/js/heights.js';
export const STEP=.25;
/** h: metres above the lowest point, n by n. */
export function pack(file,h,n){
  const q=new Int32Array(n*n);for(let i=0;i<n*n;i++)q[i]=Math.round(h[i]/STEP);
  const lo=new Uint8Array(n*n),hi=new Uint8Array(n*n);for(let i=0;i<n*n;i++){const d=q[i]-guess(q,i,n),z=d>=0?d*2:-d*2-1;if(z>65535)throw Error('jump too big');lo[i]=z&255;hi[i]=z>>8}
  const rows=Math.ceil(2*n*n/(3*n)),o=Buffer.alloc(rows*n*3);o.set(lo,0);o.set(hi,n*n);writePNG(file,n,rows,o,true);return q}
if(process.argv[1]===import.meta.filename){
  const name=process.argv[2],f=path.join(import.meta.dirname,'../game/data',name+'.png'),T=path.join(import.meta.dirname,'../game/data/terrain.json'),J=JSON.parse(fs.readFileSync(T)),m=J[name];if(m.step)throw Error('already packed');
  const p=readPNG(f),n=p.w,h=new Float32Array(n*n);for(let i=0;i<n*n;i++)h[i]=(p.rgb[i*3]*256+p.rgb[i*3+1])/65535*m.range;
  const a=fs.statSync(f).size;pack(f,h,n);const b=readPNG(f),g=unpack(b.rgb,n,STEP);let e=0;for(let i=0;i<n*n;i++)e=Math.max(e,Math.abs(g[i]-h[i]));
  if(e>STEP*.51)throw Error('lost detail: '+e);m.step=STEP;fs.writeFileSync(T,JSON.stringify(J));console.log(name,a,'to',fs.statSync(f).size,'bytes, biggest height change',e.toFixed(3),'m')}
