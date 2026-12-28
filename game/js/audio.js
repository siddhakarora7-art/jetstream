// Every sound is made here from scratch: engines, wind, music that follows the race, and chimes that stay in tune with it.
import {clamp,lerp,rng,smooth} from './util.js';
const mtof=m=>440*Math.pow(2,(m-69)/12),R=Math.random,PENTA=[0,3,5,7,10],MAJ=[0,2,4,7,9];
const SONG={
  globe:{bpm:84,root:50,sc:MAJ,ch:[[0,4,7,11],[-3,0,4,7],[-5,-1,2,7],[-7,-3,0,4]],seed:3,soft:true},
  canyon:{bpm:122,root:50,sc:PENTA,ch:[[0,3,7,10],[-4,0,3,7],[3,7,10,14],[-2,2,5,10]],seed:11,bass:[1,0,0,1,0,0,1,0,1,0,0,1,0,1,0,0],pl:'pluck'},
  everest:{bpm:126,root:54,sc:PENTA,ch:[[0,3,7,10],[-4,0,3,8],[3,7,10,15],[-2,2,5,10]],seed:23,bass:[1,0,1,0,0,0,1,0,1,0,1,0,0,1,0,0],pl:'bell'},
  borabora:{bpm:112,root:55,sc:MAJ,ch:[[0,4,7,11],[-3,0,4,7],[5,9,12,16],[-5,-1,2,7]],seed:61,bass:[1,0,0,1,0,0,1,0,1,0,0,1,0,1,0,0],pl:'bell'},
  newyork:{bpm:128,root:48,sc:PENTA,ch:[[0,3,7,10],[-4,0,3,7],[-9,-5,-2,3],[-2,2,5,8]],seed:41,bass:[0,0,1,1,0,0,1,1,0,0,1,1,0,1,1,0],pl:'saw'}};
export class Sound{
  constructor(){this.ok=false;this.vol={music:.6,engine:.7,fx:.85};this.lv=0;this.song='globe'}
  start(){
    if(this.ok){if(this.c.state!=='running')this.c.resume?.().catch(()=>{});return}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;let c;try{c=this.c=new C({latencyHint:'interactive'})}catch{return}this.ok=true;c.resume?.().catch(()=>{});
    const g=(v,to)=>{const q=c.createGain();q.gain.value=v;q.connect(to);return q};this.gn=g;const lim=c.createDynamicsCompressor();lim.threshold.value=-10;lim.ratio.value=7;lim.attack.value=.003;lim.release.value=.16;lim.connect(c.destination);this.out=g(0,lim);this.out.gain.linearRampToValueAtTime(.9,c.currentTime+.8);
    this.wf=c.createBiquadFilter();this.wf.type='lowpass';this.wf.frequency.value=16000;this.wf.connect(this.out);this.bE=g(0,this.wf);this.bF=g(this.vol.fx,this.out);this.mf=c.createBiquadFilter();this.mf.type='lowpass';this.mf.frequency.value=14000;this.mf.connect(this.out);this.bM=g(this.vol.music,this.mf);
    const n=c.sampleRate*3,b=this.nb=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=R()*2-1;
    const L=c.sampleRate*2.8|0,ib=c.createBuffer(2,L,c.sampleRate);for(let ch=0;ch<2;ch++){const q=ib.getChannelData(ch);let s=0;for(let i=0;i<L;i++){s+=((R()*2-1)-s)*.45;q[i]=s*Math.pow(1-i/L,2.8)}}this.vb=c.createConvolver();this.vb.buffer=ib;this.vb.connect(g(.5,this.bM));this.vf=c.createConvolver();this.vf.buffer=ib;this.vf.connect(g(.42,this.bF));
    this.dl=c.createDelay(1);const fb=g(.38,this.dl),dp=c.createBiquadFilter();dp.type='lowpass';dp.frequency.value=3000;this.dl.connect(dp);dp.connect(fb);dp.connect(g(.45,this.bM));dp.connect(this.vb);this.sc=g(1,this.bM);
    const bed=(t,f,q,to=this.bE)=>{const s=c.createBufferSource();s.buffer=b;s.loop=true;const fl=c.createBiquadFilter();fl.type=t;fl.frequency.value=f;fl.Q.value=q;const v=g(0,to);s.connect(fl);fl.connect(v);s.start(0,R()*2);return{f:fl.frequency,g:v.gain}},osc=(t,f,to)=>{const o=c.createOscillator();o.type=t;o.frequency.value=f;const v=g(0,to||this.bE);o.connect(v);o.start();return{f:o.frequency,g:v.gain}};
    this.rum=bed('lowpass',170,.8);this.roar=bed('bandpass',560,.5);this.his=bed('highpass',3400,.3);this.crk=bed('bandpass',1150,.8);this.sub=osc('triangle',46);this.w1=osc('sine',1200);this.w2=osc('triangle',1807);this.w3=osc('sine',2420);
    const sh=c.createWaveShaper(),cv=new Float32Array(257);for(let i=0;i<257;i++){const x=i/128-1;cv[i]=Math.tanh(x*3.2)}sh.curve=cv;const pl=c.createBiquadFilter();pl.type='lowpass';pl.frequency.value=950;sh.connect(pl);const pg=this.pg=g(0,this.bE);pl.connect(pg);this.p1=osc('sawtooth',98,sh);this.p2=osc('sawtooth',49.6,sh);this.p3=osc('square',147,sh);this.pf=pl.frequency;
    this.wind=bed('bandpass',700,.45);this.air=bed('highpass',1700,.3);this.wall=bed('bandpass',420,.8);this.slip=bed('bandpass',260,2.5);this.tyr=bed('lowpass',210,1.1);this.wat=bed('bandpass',800,.55);this.scr=bed('bandpass',2100,1.6,this.bF);this.nt=c.currentTime+.1;this.step=0;this.motif=null;
  }
  set(k,v){this.vol[k]=v;if(!this.ok)return;const t=this.c.currentTime;if(k==='music')this.bM.gain.setTargetAtTime(v,t,.1);if(k==='fx')this.bF.gain.setTargetAtTime(v,t,.1)}
  play(song){if(this.song!==song){this.song=song;this.motif=null;this.step=0;if(this.ok)this.nt=this.c.currentTime+.12}}
  hush(on){if(this.ok)on?this.c.suspend?.().catch(()=>{}):this.c.resume?.().catch(()=>{})}
  /** s: speed, load, boost, near, low, slip, scrape, inside, kind, live, level (how busy the music is). */
  update(dt,s){
    if(!this.ok||this.c.state!=='running')return;const t=this.c.currentTime,S=(p,v,k=.07)=>p.setTargetAtTime(v,t,k),L=s.live?1:0,v=clamp(s.speed/420),b=s.boost,pr=s.kind==='prop',sc=s.kind==='scram',th=s.thr??1,ev=s.thr==null?v:clamp(.03+th*.34+v*.38),ek=s.thr==null?1:.30+.70*th;
    S(this.bE.gain,this.vol.engine*L,.12);S(this.wf.frequency,s.inside?2600+b*1800:15000,.15);const E=(s.inside?.8:1)*ek;S(this.tyr.g,clamp((s.rolling||0)/70)*.85,.05);S(this.tyr.f,110+(s.rolling||0)*4.5,.05);{const q=clamp((s.water||0)/80);S(this.wat.g,q*(1.05+.5*Math.sin(t*9.3)*Math.sin(t*6.1)),.06);S(this.wat.f,420+q*1500,.08)}
    S(this.rum.g,(pr?.35:.95)*(.35+.55*ev+.5*b)*E);S(this.rum.f,120+ev*130+b*130);S(this.roar.g,(pr?.10:.42)*(.3*ek+.7*ev+.9*b));S(this.roar.f,380+ev*520+b*700+(sc?-120:0));S(this.his.g,(pr?.02:.05)*(ev+b));S(this.crk.g,b*(sc?.75:.5)*(.7+.3*Math.sin(t*37)*Math.sin(t*23)));S(this.sub.g,(pr?.05:.22)*(.5+b)+(sc?.12:0));S(this.sub.f,(sc?36:46)+v*22+b*9);
    const w=pr?0:sc?.010:.020,wf=(sc?620:980)*(s.thr==null?1:.55+.45*th)+ev*1500+b*260+s.load*60;S(this.w1.f,wf,.1);S(this.w2.f,wf*1.506,.1);S(this.w3.f,wf*2.013,.1);S(this.w1.g,w*(1.2-b*.5));S(this.w2.g,w*.5);S(this.w3.g,w*.35);
    const pf=66*(s.thr==null?1:.45+.55*th)+ev*82+b*13+s.load*4;S(this.pg.gain,pr?.30*(.55+.45*ek):0);S(this.p1.f,pf*1.5);S(this.p2.f,pf*.752);S(this.p3.f,pf*2.26);S(this.p1.g,.42);S(this.p2.g,.40);S(this.p3.g,.10);S(this.pf,620*ek+ev*900+b*1300);
    S(this.wind.g,.34*v*v*(1+s.load*.5));S(this.wind.f,420+v*1200);S(this.air.g,.10*v*v);S(this.wall.g,clamp(Math.max(s.near,s.low*.8))*1.25*v,.04);S(this.wall.f,300+700*s.near+400*v,.05);S(this.slip.g,s.slip*.7,.1);S(this.slip.f,230+s.slip*160);S(this.scr.g,s.scrape>0?.9:0,s.scrape>0?.01:.06);
    S(this.mf.frequency,s.paused?700:s.level>=2?9000+b*8000:12000,.15);this.music(s.level,b)}
  n(t,d,type,f,q,g,to=this.bF,f1=0,at=.002){const c=this.c,s=c.createBufferSource(),b=c.createBiquadFilter(),v=c.createGain();s.buffer=this.nb;s.loop=true;b.type=type;b.frequency.setValueAtTime(f,t);if(f1)b.frequency.exponentialRampToValueAtTime(f1,t+d);b.Q.value=q;v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(g,t+at);v.gain.exponentialRampToValueAtTime(.0005,t+d);s.connect(b);b.connect(v);v.connect(to);s.start(t,R()*2);s.stop(t+d+.03);return v}
  o(t,d,type,f,g,to=this.bF,at=.004,f1=0,lp=0){const c=this.c,o=c.createOscillator(),v=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f1)o.frequency.exponentialRampToValueAtTime(f1,t+d);v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(g,t+at);v.gain.exponentialRampToValueAtTime(.0005,t+d);if(lp){const q=c.createBiquadFilter();q.type='lowpass';q.frequency.setValueAtTime(lp,t);q.frequency.exponentialRampToValueAtTime(Math.max(160,lp*.22),t+d);q.Q.value=3;o.connect(q);q.connect(v)}else o.connect(v);v.connect(to);o.start(t);o.stop(t+d+.04);return v}
  key(i){const q=SONG[this.song],s=q.sc;return q.root+24+s[((i%5)+5)%5]+12*Math.floor(i/5)}
  chime(m,t,g=.16,d=.9){const f=mtof(m);for(const[k,a,e]of[[1,1,1],[2.01,.35,.6],[3.98,.16,.3],[5.4,.06,.18]]){const v=this.o(t,d*e,'sine',f*k,g*a);v.connect(this.vf)}}
  fx(k,a={}){
    if(!this.ok||this.c.state!=='running')return;const t=this.c.currentTime+.005,N=(...q)=>this.n(...q);switch(k){
      case'tap':this.o(t,.09,'sine',760,.10,this.bF,.002,980);break;case'pick':this.chime(this.key(2),t,.09,.5);break;case'go!':this.chime(this.key(5),t,.12,.8);this.chime(this.key(7),t+.06,.12,.9);break;case'no':this.o(t,.16,'triangle',210,.16,this.bF,.004,150);break;
      case'count':this.chime(this.key(0),t,.20,.5);N(t,.08,'bandpass',1800,1,.10);break;case'go':for(const i of[0,2,3,5])this.chime(this.key(i),t,.15,1.3);N(t,1.1,'bandpass',300,.6,.6,this.bF,2600,.1);break;
      case'gate':this.chime(this.key(Math.min(9,a.streak||0)),t,.17,.9);if(a.perfect){this.chime(this.key(Math.min(9,a.streak||0)+2),t+.055,.13,1);this.chime(this.key(Math.min(9,a.streak||0)+5),t+.11,.08,1)}N(t,.30,'bandpass',900,.7,.22,this.bF,2600,.05);break;
      case'miss':this.o(t,.3,'triangle',196,.12,this.bF,.01,140);break;case'start':N(t,.9,'bandpass',260,.6,.95,this.bF,1700,.04);this.o(t,.55,'sine',92,.75,this.bF,.006,34);break;
      case'perfect':N(t,1.2,'bandpass',420,.5,1.15,this.bF,3800,.03);this.o(t,.75,'sine',120,.95,this.bF,.004,30);for(const[i,q]of[[0,0],[2,.03],[3,.06],[5,.09],[7,.13]])this.chime(this.key(i+(a.lvl>2?2:0)),t+q,.13,1.4);break;case'early':case'empty':this.o(t,.14,'square',150,.07,this.bF,.004,110);N(t,.12,'lowpass',500,.7,.25);break;
      case'near':N(t,.34,'bandpass',2100,.8,.42,this.bF,420,.05);break;case'pass':N(t,.55,'bandpass',1500,.7,.40,this.bF,330,.10);this.chime(this.key(4),t+.05,.10,.7);break;case'roll':N(t,.6,'bandpass',500,.8,.34,this.bF,1500,.22);break;case'bump':this.o(t,.22,'sine',130,.7,this.bF,.002,48);N(t,.16,'bandpass',900,1.2,.6);break;
      case'crash':N(t,1.5,'lowpass',2600,.6,1.5,this.bF,120,.003);this.o(t,.9,'sine',88,1.2,this.bF,.002,24);for(let i=0;i<7;i++)N(t+.05+R()*.4,.12,'bandpass',600+R()*2400,3,.3*R());break;case'back':N(t,.8,'bandpass',240,.6,.6,this.bF,1300,.3);break;
      case'gear':this.o(t,.95,'sawtooth',a.on?210:260,.045,this.bF,.08,a.on?265:200,900);N(t,.95,'bandpass',780,3,.10,this.bF,a.on?980:640,.1);N(t+(a.on?1.35:1.3),.12,'lowpass',700,.8,.7);this.o(t+(a.on?1.35:1.3),.14,'sine',105,.5,this.bF,.002,46);break;
      case'lift':N(t,.9,'bandpass',340,.6,.42,this.bF,1900,.22);for(const[i,q]of[[0,0],[3,.07],[5,.14]])this.chime(this.key(i),t+q,.11,1.2);break;
      case'touch':{const k=clamp((a.sink||0)/8);for(const q of[0,.05]){N(t+q,.16+k*.1,'bandpass',2300-q*5000,5,.42+k*.4,this.bF,900,.004);this.o(t+q,.11,'sawtooth',1450,.035,this.bF,.004,620,3000)}this.o(t,.26,'sine',96,.5+k*.7,this.bF,.002,34);N(t,.2,'lowpass',420+k*500,.8,.4+k*.9);break}
      case'splash':{const k=clamp(a.k??.5);N(t,.45+k*.9,'bandpass',900+k*500,.6,.35+k*1.0,this.bF,260,.012);N(t+.04,.7+k*1.1,'highpass',2400,.5,.10+k*.26,this.bF,5200,.05);this.o(t,.22+k*.25,'sine',84-k*18,.30+k*.8,this.bF,.004,32);break}
      case'balloon':this.o(t,.07,'square',900,.09,this.bF,.001,190);N(t,.06,'highpass',1500,.8,.6);{const q=Math.min(9,(a.n||1)-1);this.chime(this.key(q),t+.02,.19,1.1);this.chime(this.key(q+2),t+.10,.13,1.2)}break;
      case'pickup':[0,2,4].forEach((i,q)=>this.chime(this.key(i),t+q*.10,.16,1));break;case'deliver':[0,2,4,5,7,9].forEach((i,q)=>this.chime(this.key(i),t+q*.075,.17,1.5));N(t,.9,'bandpass',500,.6,.3,this.bF,2600,.2);break;
      case'ring':for(const[i,q]of[[4,0],[7,.09],[9,.18]])this.chime(this.key(i),t+q,.11,1.6);break;case'trip':N(t,2.6,'bandpass',260,.5,1.5,this.bF,5200,.5);this.o(t,1.9,'sine',52,.9,this.bF,.3,190);break;
      case'wire':N(t,.9,'bandpass',1700,4,.5,this.bF,300,.01);this.o(t,.8,'sawtooth',420,.09,this.bF,.005,70,2200);this.o(t,.3,'sine',84,.9,this.bF,.002,30);break;
      case'landed':[0,2,4,5,7,9].slice(0,2+(a.n||0)*1.4|0).forEach((i,q)=>this.chime(this.key(i),t+q*.09,.16,1.6));break;
      case'star':this.chime(this.key(3+(a.i||0)*2),t,.22,1.3);this.chime(this.key(5+(a.i||0)*2),t+.05,.12,1.3);break;case'win':[0,2,3,5,7,8,10].forEach((i,q)=>this.chime(this.key(i),t+q*.085,.17,1.7));break;case'end':[0,2,3].forEach((i,q)=>this.chime(this.key(i),t+q*.1,.15,1.3));break;
      case'dive':N(t,2.6,'bandpass',160,.6,.9,this.bF,2400,1.5);this.o(t,2.4,'sine',46,.5,this.bF,1.2,92);break;case'unlock':[0,3,5,7,10,12].forEach((i,q)=>this.chime(this.key(i),t+q*.07,.15,2));break}
  }
  music(lv,boost){
    const c=this.c,q=SONG[this.song],sp=60/q.bpm/4;if(this.nt<c.currentTime-.4)this.nt=c.currentTime+.05;this.dl.delayTime.value=sp*3;if(!this.motif){const r=rng(q.seed),m=[];for(let b=0;b<2;b++)for(let i=0;i<16;i++)m.push(r()<(i%4===0?.55:i%2?.12:.36)?(r()*7|0):-1);this.motif=m;this.arp=Array.from({length:16},()=>r()*4|0)}
    while(this.nt<c.currentTime+.18){const t=this.nt,i=this.step%16,bar=this.step/16|0,ch=q.ch[bar%4],rt=q.root,fill=bar%8===7;
      if(q.soft||lv<1){if(i===0)for(const n of ch)this.pad(t,sp*17,rt+12+n,q.soft?.075:.034);if(i%4===0||(i%4===2&&bar%2)){const n=ch[this.arp[i]%ch.length]+rt+24+(i%8===4?12:0),v=this.o(t,1.1,'sine',mtof(n),q.soft?.12:.05,this.bM,.01);v.connect(this.dl);v.connect(this.vb)}}
      else{
        if(i===0)for(const n of ch)this.pad(t,sp*15.5,rt+12+n,lv>=2?.026:.030);
        const four=i%4===0,k=lv>=2?four||(i===14&&bar%2===1):four&&i%8===0;if(k){this.o(t,.30,'sine',150,lv>=2?.62:.40,this.bM,.002,42);this.n(t,.02,'highpass',2500,.5,.10,this.bM);this.sc.gain.cancelScheduledValues(t);this.sc.gain.setValueAtTime(.42,t);this.sc.gain.linearRampToValueAtTime(1,t+sp*3)}
        if(lv>=2&&i%8===4){this.n(t,.17,'bandpass',1850,.7,.30,this.bM);this.n(t,.09,'highpass',4200,.5,.12,this.vb);this.o(t,.1,'triangle',196,.13,this.bM,.002,140)}if(fill&&lv>=2&&i>11)this.n(t,.08,'bandpass',1500+i*90,.9,.16+.02*i-.2,this.bM);
        if(lv>=1&&i%4===2)this.n(t,lv>=3?.12:.05,'highpass',7200,.6,.10,this.bM);if(lv>=2&&i%2)this.n(t,.03,'highpass',8600,.6,.045,this.bM);
        if(q.bass[i])this.o(t,sp*1.7,'sawtooth',mtof(rt-12+ch[0]+(i===13?12:0)),lv>=2?.21:.13,this.sc,.004,0,(lv>=2?760:420)+boost*1500);
        if(lv>=2||i%2===0){const n=ch[this.arp[(i+bar*3)%16]%ch.length]+rt+24+(i%8>5?12:0),ty=q.pl==='bell'?'sine':q.pl==='saw'?'sawtooth':'triangle',v=this.o(t,q.pl==='bell'?.5:.2,ty,mtof(n),(q.pl==='saw'?.030:.062)*(i%4?.8:1),this.sc,.003,0,q.pl==='bell'?0:1500+boost*3000);v.connect(this.dl)}
        const m=this.motif[this.step%32];if(lv>=3&&m>=0){const n=rt+24+q.sc[m%5]+(m>4?12:0);for(const de of[1,1.006]){const v=this.o(t,sp*3.4,'sawtooth',mtof(n)*de,.040,this.bM,.012,0,3600);v.connect(this.dl);v.connect(this.vb)}}}
      this.step++;this.nt+=sp}
  }
  pad(t,d,m,g){const c=this.c,f=c.createBiquadFilter(),v=c.createGain();f.type='lowpass';f.frequency.setValueAtTime(420,t);f.frequency.linearRampToValueAtTime(1150,t+d*.5);f.frequency.linearRampToValueAtTime(480,t+d);v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+d*.28);v.gain.linearRampToValueAtTime(g*.8,t+d*.7);v.gain.linearRampToValueAtTime(0,t+d*1.15);for(const e of[-.006,.005]){const o=c.createOscillator();o.type='sawtooth';o.frequency.value=mtof(m)*(1+e);o.connect(f);o.start(t);o.stop(t+d*1.2)}f.connect(v);v.connect(this.sc);v.connect(this.vb)}
}
