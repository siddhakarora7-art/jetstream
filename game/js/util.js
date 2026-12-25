export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
/** Move a toward b so the result doesn't depend on frame rate. */
export const damp=(a,b,rate,dt)=>b+(a-b)*Math.exp(-rate*dt);
export const wrapPi=a=>{a=(a+Math.PI)%(2*Math.PI);return a<0?a+Math.PI:a-Math.PI};
export function rng(seed){let s=seed>>>0||1;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const fmtTime=t=>{if(t==null||!isFinite(t))return'–';const m=t/60|0,s=t-m*60;return`${m}:${s<10?'0':''}${s.toFixed(2)}`};
