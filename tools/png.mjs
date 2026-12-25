// Minimal PNG reader/writer (8-bit RGB/RGBA/grey), so no image library is needed.
import zlib from 'node:zlib';import fs from 'node:fs';
export function readPNG(file){
  const b=fs.readFileSync(file);let p=8,w,h,ct,bd,pal,id=[];
  while(p<b.length){const n=b.readUInt32BE(p),t=b.toString('latin1',p+4,p+8),d=b.subarray(p+8,p+8+n);if(t==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);bd=d[8];ct=d[9]}else if(t==='PLTE')pal=d;else if(t==='IDAT')id.push(d);p+=12+n}
  const ch={0:1,2:3,3:1,4:2,6:4}[ct];if(bd!==8)throw Error('bit depth '+bd+' in '+file);
  const r=zlib.inflateSync(Buffer.concat(id)),s=w*ch,o=Buffer.alloc(s*h);
  for(let y=0;y<h;y++){const f=r[y*(s+1)];for(let x=0;x<s;x++){const a=x>=ch?o[y*s+x-ch]:0,u=y?o[(y-1)*s+x]:0,c=x>=ch&&y?o[(y-1)*s+x-ch]:0;let q=0;if(f===1)q=a;else if(f===2)q=u;else if(f===3)q=(a+u)>>1;else if(f===4){const e=a+u-c,A=Math.abs(e-a),B=Math.abs(e-u),C=Math.abs(e-c);q=A<=B&&A<=C?a:B<=C?u:c}o[y*s+x]=r[y*(s+1)+1+x]+q}}
  const rgb=Buffer.alloc(w*h*3);for(let i=0;i<w*h;i++)for(let k=0;k<3;k++)rgb[i*3+k]=ct===3?pal[o[i]*3+k]:ch<3?o[i*ch]:o[i*ch+k];
  return{w,h,rgb};
}
const T=(()=>{const t=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[i]=c>>>0}return t})();
const crc=b=>{let c=~0;for(const x of b)c=T[(c^x)&255]^(c>>>8);return(~c)>>>0};
/** plain: keep the bytes as they are, for data that is already packed. */
export function writePNG(file,w,h,rgb,plain=false){
  const s=w*3,o=Buffer.alloc((s+1)*h);
  for(let y=0;y<h;y++){if(plain){rgb.copy(o,y*(s+1)+1,y*s,y*s+s);continue}o[y*(s+1)]=4;for(let x=0;x<s;x++){const a=x>=3?rgb[y*s+x-3]:0,u=y?rgb[(y-1)*s+x]:0,c=x>=3&&y?rgb[(y-1)*s+x-3]:0,e=a+u-c,A=Math.abs(e-a),B=Math.abs(e-u),C=Math.abs(e-c);o[y*(s+1)+1+x]=rgb[y*s+x]-(A<=B&&A<=C?a:B<=C?u:c)}}
  const ck=(t,d)=>{const q=Buffer.alloc(12+d.length);q.writeUInt32BE(d.length,0);q.write(t,4,'latin1');d.copy(q,8);q.writeUInt32BE(crc(q.subarray(4,8+d.length)),8+d.length);return q};
  const H=Buffer.alloc(13);H.writeUInt32BE(w,0);H.writeUInt32BE(h,4);H[8]=8;H[9]=2;
  fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ck('IHDR',H),ck('IDAT',zlib.deflateSync(o,{level:9})),ck('IEND',Buffer.alloc(0))]));
}
