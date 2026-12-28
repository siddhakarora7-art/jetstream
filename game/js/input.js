// Keyboard, controller and touch, all turned into the same few numbers.
import {clamp} from './util.js';
const MAP={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',Space:'boost',ShiftLeft:'brake',ShiftRight:'brake',KeyQ:'rl',KeyE:'rr',KeyG:'gear',KeyM:'map',KeyT:'smoke',KeyC:'view',KeyR:'restart',Escape:'pause',KeyP:'pause',Enter:'ok',NumpadEnter:'ok'};
export class Input{
  constructor(el,on){
    this.h={};this.e={};this.on=on;this.touch=false;this.pad=false;this.look=[0,0];this.st={x:0,y:0};this.tb={};this.lt={};this.pb=[];this.kind='keys';
    addEventListener('keydown',e=>{const k=MAP[e.code];if(!k||e.metaKey||e.ctrlKey||e.altKey)return;const t=e.target.tagName;if(t==='INPUT'||t==='SELECT')return;this.kind='keys';if(e.repeat){if(this.live)e.preventDefault();return}if(this.live&&k!=='pause')e.preventDefault();this.h[k]=1;this.e[k]=1;if((k==='l'||k==='r')&&this.live){const n=performance.now();if(n-(this.lt[k]||0)<240)this.e[k==='l'?'rl':'rr']=1;this.lt[k]=n}on(k,e)});
    addEventListener('keyup',e=>{const k=MAP[e.code];if(k)this.h[k]=0});addEventListener('blur',()=>{this.h={};this.st={x:0,y:0};this.tb={}});
    let md=null;el.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){this.touch=true;this.kind='touch';return}md=[e.clientX,e.clientY,...this.look]});addEventListener('pointermove',e=>{if(md&&this.live&&e.pointerType!=='touch')this.look=[clamp(md[2]+(e.clientX-md[0])*.0045,-2.4,2.4),clamp(md[3]-(e.clientY-md[1])*.003,-.5,.7)]});addEventListener('pointerup',()=>{md=null;this.lk=1});this.md=()=>md;
  }
  /** Left thumb steers from wherever it lands. */
  bindTouch(zone,knob,btns){
    let id=null,ox=0,oy=0;const R=58,up=e=>{if(e.pointerId!==id)return;id=null;this.st={x:0,y:0};knob.style.opacity=.0};
    zone.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||id!==null)return;e.preventDefault();id=e.pointerId;ox=e.clientX;oy=e.clientY;zone.setPointerCapture?.(id);knob.style.opacity=1;knob.style.left=ox+'px';knob.style.top=oy+'px';knob.firstElementChild.style.transform='';this.kind='touch';this.touch=true});
    zone.addEventListener('pointermove',e=>{if(e.pointerId!==id)return;let x=e.clientX-ox,y=e.clientY-oy;const l=Math.hypot(x,y);if(l>R){ox+=x*(1-R/l);oy+=y*(1-R/l);knob.style.left=ox+'px';knob.style.top=oy+'px';x*=R/l;y*=R/l}knob.firstElementChild.style.transform=`translate(${x}px,${y}px)`;const c=v=>Math.sign(v)*Math.pow(Math.abs(v),1.25);this.st={x:c(x/R),y:c(-y/R)}});zone.addEventListener('pointerup',up);zone.addEventListener('pointercancel',up);
    for(const b of btns){const k=b.dataset.k,off=()=>{this.tb[k]=0;b.classList.remove('down')};b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();this.kind='touch';this.tb[k]=1;this.e[k]=1;b.classList.add('down');if(['pause','view','map','smoke'].includes(k))this.on(k,e)});for(const q of['pointerup','pointercancel','pointerleave'])b.addEventListener(q,off);b.addEventListener('contextmenu',e=>e.preventDefault())}
  }
  padRead(){const p=[...(navigator.getGamepads?.()||[])].find(g=>g&&g.connected&&g.axes.length>=2);if(!p)return null;const dz=v=>Math.abs(v)<.13?0:Math.sign(v)*(Math.abs(v)-.13)/.87,b=i=>p.buttons[i]?.pressed?1:0,now=[b(0),b(1),b(2),b(3),b(4),b(5),0,0,b(8),b(9),0,0,b(12),b(13),b(14),b(15)],hit=i=>now[i]&&!this.pb[i];const o={x:dz(p.axes[0])||(b(15)-b(14)),y:-dz(p.axes[1]),lx:dz(p.axes[2]||0),ly:dz(p.axes[3]||0),brake:p.buttons[6]?.value>.25||b(1),boost:hit(0)||hit(5)&&0};
    if(now.some(Boolean)||Math.abs(o.x)+Math.abs(o.y)>.3)this.kind='pad';if(hit(0))this.on('ok');if(hit(1))this.on('back');if(hit(3))this.on('view');if(hit(9))this.on('pause');if(hit(8))this.on(this.free?'map':'restart');if(this.free&&this.live&&hit(12))this.on('smoke');if(hit(12))this.on('u');if(hit(13))this.on('d');if(hit(14))this.on('l');if(hit(15))this.on('r');if((p.buttons[7]?.value>.4)&&!this.rt)o.boost=1;this.rt=p.buttons[7]?.value>.4;o.gear=hit(2)&&this.live;o.power=b(0)||p.buttons[7]?.value>.4;o.rl=hit(4);o.rr=hit(5);this.pb=now;const s=o.x;if(!this.live&&Math.abs(s)>.6&&!this.ax)this.on(s<0?'l':'r');this.ax=Math.abs(s)>.6;return o}
  read(dt,invert){
    const h=this.h,e=this.e,p=this.padRead();let x=(h.r?1:0)-(h.l?1:0)+this.st.x,y=(h.u?1:0)-(h.d?1:0);let ty=this.st.y;if(p){x+=p.x;ty+=p.y}y+=ty;if(invert)y=-y;const roll=(e.rr||p?.rr?1:0)-(e.rl||p?.rl?1:0);
    if(p&&(p.lx||p.ly)){this.look=[p.lx*1.9,p.ly*-.5];this.lk=1}else if(this.lk&&!this.md())this.look=this.look.map(v=>Math.abs(v)<.004?0:v*Math.exp(-dt*5));
    const o={x:clamp(x,-1,1),y:clamp(y,-1,1),brake:h.brake||this.tb.brake||p?.brake?1:0,roll,boost:!!(e.boost||p?.boost),power:h.boost||this.tb.boost||p?.power?1:0,gear:!!(e.gear||p?.gear)};this.e={};return o}
}
