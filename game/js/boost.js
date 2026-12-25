// Boost: press to burn. Press again inside the gold window to climb a level, up to three.
import {clamp} from './util.js';
export const WINDOW=[.66,.86],COST=.30,PERFECT_COST=.18,MUL=[1,1,1.13,1.27];
export const newBoost=()=>({tank:.35,lvl:0,t:0,dur:1.75,tried:false,glow:0});
export const fill=(b,v)=>{const a=b.tank;b.tank=clamp(b.tank+v);return b.tank-a};
export function pressBoost(b){
  if(b.lvl){const q=b.t/b.dur;if(!b.tried&&q>=WINDOW[0]&&q<=WINDOW[1]&&b.tank>=PERFECT_COST*.5){b.lvl=Math.min(3,b.lvl+1);b.tank=clamp(b.tank-PERFECT_COST);b.t=0;b.tried=false;return'perfect'}if(q<WINDOW[0]){if(b.tried)return'none';b.tried=true;return'early'}if(b.tank<COST*.6)return'empty'}
  else if(b.tank<COST*.6)return'empty';
  b.lvl=1;b.t=0;b.tried=false;b.tank=clamp(b.tank-COST);return'start';
}
export function stepBoost(b,dt){if(b.lvl){b.t+=dt;if(b.t>=b.dur){b.lvl=0;b.t=0;b.tried=false}}b.glow+=((b.lvl?b.lvl/3*.55+.45:0)-b.glow)*(1-Math.exp(-dt*(b.lvl?9:3)))}
/** How much faster than normal the plane may go right now. */
export const boostMul=(b,plane)=>b.lvl?1+(plane.boost-1)*MUL[b.lvl]+(b.lvl-1)*.05:1;
