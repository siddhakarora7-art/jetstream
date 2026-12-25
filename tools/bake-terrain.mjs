// Turns downloaded height tiles into one compact height picture per place, plus the river line for the canyon.
// Usage: node tools/bake-terrain.mjs <raw folder> <preview folder>
import fs from 'node:fs';import path from 'node:path';import {readPNG,writePNG} from './png.mjs';
const [raw,prev]=process.argv.slice(2),out=path.join(import.meta.dirname,'../game/data');
const lon2x=(l,n)=>(l+180)/360*n,lat2y=(a,n)=>{const r=a*Math.PI/180;return(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*n},y2lat=(y,n)=>Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI;
const meta={};
for(const name of['canyon','everest']){
  const L=fs.readdirSync(path.join(raw,name)).filter(f=>f.endsWith('.png')).map(f=>f.replace('.png','').split('_').map(Number)),z=L[0][0],x0=Math.min(...L.map(q=>q[1])),y0=Math.min(...L.map(q=>q[2])),K=Math.max(...L.map(q=>q[1]))-x0+1,N=K*256;
  const h=new Float32Array(N*N);
  for(const[,x,y]of L){const p=readPNG(path.join(raw,name,`${z}_${x}_${y}.png`));for(let j=0;j<256;j++)for(let i=0;i<256;i++){const q=(j*256+i)*3;h[((y-y0)*256+j)*N+(x-x0)*256+i]=p.rgb[q]*256+p.rgb[q+1]+p.rgb[q+2]/256-32768}}
  const n=2**z,lat=y2lat(y0+K/2,n),lon=(x0+K/2)/n*360-180,mpp=40075016.686*Math.cos(lat*Math.PI/180)/(256*n);
  let lo=1e9,hi=-1e9;for(const v of h){lo=Math.min(lo,v);hi=Math.max(hi,v)}
  const at=(la,lo)=>{const i=Math.round((lon2x(lo,n)-x0)*256),j=Math.round((lat2y(la,n)-y0)*256);return[i,j]};
  const m=meta[name]={size:N,mpp:+mpp.toFixed(4),lo:Math.floor(lo),range:Math.ceil(hi)-Math.floor(lo),lat:+lat.toFixed(6),lon:+lon.toFixed(6)};
  const B=new Uint8Array(N*N);
  if(name==='canyon'){ // follow the Colorado: cheapest low path from the east edge to the west edge, on a half-size grid
    const S=2,M=N/S,c=new Float32Array(M*M);for(let j=0;j<M;j++)for(let i=0;i<M;i++){let q=1e9;for(let b=0;b<S;b++)for(let a=0;a<S;a++)q=Math.min(q,h[(j*S+b)*N+i*S+a]);c[j*M+i]=q}
    const low=col=>{let b=0;for(let j=1;j<M;j++)if(c[j*M+col]<c[b*M+col])b=j;return b*M+col},s=low(M-1),e=low(0);
    const D=new Float64Array(M*M).fill(Infinity),P=new Int32Array(M*M).fill(-1),heap=[[0,s]];D[s]=0;
    const push=v=>{let i=heap.push(v)-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p}},pop=()=>{const t=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let i=0;for(;;){let a=2*i+1;if(a>=heap.length)break;if(a+1<heap.length&&heap[a+1][0]<heap[a][0])a++;if(heap[i][0]<=heap[a][0])break;[heap[a],heap[i]]=[heap[i],heap[a]];i=a}}return t};
    while(heap.length){const[d,u]=pop();if(d>D[u])continue;if(u===e)break;const i=u%M,j=u/M|0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const x=i+a,y=j+b;if(x<0||y<0||x>=M||y>=M)continue;const v=y*M+x,up=Math.max(0,c[v]-c[u]),w=Math.hypot(a,b)*(1+((c[v]-660)/45)**3*(c[v]>660?1:0))+up*up*30;if(d+w<D[v]){D[v]=d+w;P[v]=u;push([D[v],v])}}}
    let path_=[];for(let u=e;u>=0;u=P[u])path_.push([(u%M+.5)*S,((u/M|0)+.5)*S,c[u]]);path_.reverse();
    for(let k=0;k<6;k++)path_=path_.map((p,i)=>{const a=path_[Math.max(0,i-1)],b=path_[Math.min(path_.length-1,i+1)];return[(a[0]+2*p[0]+b[0])/4,(a[1]+2*p[1]+b[1])/4,p[2]]});
    let mn=1e9;const lev=path_.map(p=>mn=Math.min(mn,p[2]));{let mx=-1e9;for(let i=lev.length-1;i>=0;i--){mx=Math.max(mx,lev[i])}}
    const sm=lev.map((_,i)=>{let s=0,w=0;for(let k=-60;k<=60;k++){const q=lev[Math.min(lev.length-1,Math.max(0,i+k))];s+=q;w++}return s/w});
    m.river=path_.filter((_,i)=>i%4===0||i===path_.length-1).map(p=>{const i=path_.indexOf(p);return[+((p[0]-N/2)*mpp).toFixed(1),+((p[1]-N/2)*mpp).toFixed(1),+sm[i].toFixed(1)]});
    console.log('river points',m.river.length,'level',m.river[0][2],'to',m.river.at(-1)[2]);
  }
  const rgb=Buffer.alloc(N*N*3);for(let i=0;i<N*N;i++){const v=Math.round((h[i]-m.lo)/m.range*65535);rgb[i*3]=v>>8;rgb[i*3+1]=v&255;rgb[i*3+2]=B[i]}
  writePNG(path.join(out,name+'.png'),N,N,rgb);
  // shaded preview, half size
  const M=N/2,pv=Buffer.alloc(M*M*3),riv=new Set((m.river||[]).flatMap(r=>{const i=Math.round((r[0]/mpp+N/2)/2),j=Math.round((r[1]/mpp+N/2)/2);return[j*M+i,j*M+i+1,j*M+M+i]}));
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){const a=h[j*2*N+i*2],dx=(h[j*2*N+Math.min(N-1,i*2+2)]-a)/(2*mpp),dy=(h[Math.min(N-1,j*2+2)*N+i*2]-a)/(2*mpp),s=Math.max(0,(.6+dx*.7+dy*.7)/Math.hypot(1,dx,dy))*200+20,t=(a-m.lo)/m.range,q=(j*M+i)*3;pv[q]=Math.min(255,s*(.7+.5*t));pv[q+1]=Math.min(255,s*(.7+.3*t));pv[q+2]=Math.min(255,s*.75);if(riv.has(j*M+i)){pv[q]=0;pv[q+1]=160;pv[q+2]=255}}
  writePNG(path.join(prev,name+'-preview.png'),M,M,pv);
  const pts=name==='canyon'?{phantomRanchRiver:[36.0985,-112.0935],southRim:[36.0579,-112.1251]}:{everest:[27.9881,86.925],amaDablam:[27.8614,86.8612],lhotse:[27.9617,86.9333],tengboche:[27.8362,86.7644]};
  for(const[k,[a,b]]of Object.entries(pts)){const[i,j]=at(a,b);let mx=-1e9,mi=1e9;for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){const v=h[(j+y)*N+i+x];mx=Math.max(mx,v);mi=Math.min(mi,v)}console.log(name,k,'low',mi.toFixed(0),'high',mx.toFixed(0),'local',((i-N/2)*mpp).toFixed(0),((j-N/2)*mpp).toFixed(0))}
}
fs.writeFileSync(path.join(out,'terrain.json'),JSON.stringify(meta));
