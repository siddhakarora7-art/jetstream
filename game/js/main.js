// The game itself: globe, ready room, race, results. Everything else is a part this file plugs together.
import * as THREE from 'three';import {Stage} from './stage.js';import {Globe} from './globe.js';import {warm,warmed} from './gpu.js';import {Course,COURSES} from './course.js';import {Race,TIERS,starTimes} from './race.js';import {PLANES} from './planes.js';import {PLACES} from './places.js';import {Input} from './input.js';import {Sound} from './audio.js';import {VIEWS} from './camera.js';import {WINDOW} from './boost.js';import {sights} from './sights.js';import {Guide} from './guide.js';import {FIELDS} from './fields.js';import {Fun,ramps,rampAt,freeStars,BALLOONS} from './fun.js';import {Toys} from './toys.js';import {save,store,total,key,ghostSave,ghostLoad} from './save.js';import {clamp,lerp,damp,smooth,fmtTime} from './util.js';
const $=s=>document.querySelector(s),el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e},star=on=>`<svg class="st${on?' on':''}" viewBox="0 0 24 24"><use href="#star"/></svg>`,wait=ms=>new Promise(r=>setTimeout(r,ms)),V=THREE.Vector3;
const FREE={id:'free',name:'Free Flight',free:true,txt:''},EVENTS=[...TIERS,FREE],IDS=Object.keys(PLACES),S=save.set,phone=matchMedia('(pointer:coarse)').matches||(location.hostname==='localhost'&&location.search.includes('phone')),calmSys=matchMedia('(prefers-reduced-motion:reduce)').matches;
const FILES={canyon:['data/canyon.png'],everest:['data/everest.png'],newyork:['data/newyork.json','data/newyork.png','data/shore.png'],borabora:['data/borabora.png','data/borabora-sea.png','data/borabora.json']};
const EDGE={canyon:[13600,4600],everest:[18800,10800],newyork:[8300,2100],borabora:[10900,2600]},ORD=['','1st','2nd','3rd','4th','5th','6th','7th'],WORD=['','First','Second','Third','Fourth','Fifth','Sixth','Seventh'];
let st,globe,sound=new Sound(),inp,state='boot',busy=true,race=null,course=null,event=0,plane=0,place=0,paused=false,ramp=1,intro=0,orbit=0,spots=[],resT=0,rivKey='',ghostS=null,lastRace=null,diveTo=0,seenT=9,riseT=0,guide=null,fun=null,toys=null,tripTo=0,smokeK=0;
const say=t=>{const m=$('#msg');m.textContent=t;m.classList.add('on')},go=s=>{state=s;document.body.dataset.s=s};
const cloud=on=>$('#cloud').classList.toggle('on',on),place_=()=>IDS[place],open_=i=>PLANES[i].stars<=total();

/* ---------- start ---------- */
async function boot(){
  const cv=$('#view');if(!document.createElement('canvas').getContext('webgl2'))return say('This browser can\u2019t draw the game. Try a recent Chrome, Safari, Edge or Firefox.');
  if(phone)document.body.classList.add('touch');place=clamp(save.place|0,0,IDS.length-1);plane=open_(save.plane|0)?save.plane|0:0;if(calmSys&&!save.seen.calm){S.calm=true;save.seen.calm=1}
  const bar=v=>$('#load i').style.transform=`scaleX(${v})`;
  try{st=new Stage(cv,{land:phone?2048:4096,phone});bar(.25);await st.init();bar(.4);document.fonts?.load('700 20px "B612 Mono"').catch(()=>{});globe=new Globe(st.r);await globe.load(phone);bar(1)}catch(e){console.error(e);return say('The game didn\u2019t load. Check your connection, then reload the page.')}
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();busy=true;say('Your device ran out of room for the graphics. Reload the page to carry on. Your stars are saved.')});
  inp=new Input(cv,press);inp.bindTouch($('#zone'),$('#knob'),document.querySelectorAll('#touch .tb'));for(const e of['pointerdown','keydown','touchend'])addEventListener(e,()=>sound.start(),{passive:true});Object.assign(sound.vol,{music:S.music,engine:S.engine,fx:S.fx});
  st.rig.set(VIEWS.includes(S.view)?S.view:'chase');globe.focus(place,true);ui();settings();apply();count();pickPlace(place,true);go('globe');busy=false;await wait(60);$('#load').classList.add('off');
  document.addEventListener('visibilitychange',()=>{sound.hush(document.hidden);if(document.hidden&&state==='race')pause(true)});requestAnimationFrame(tick);
}
const count=()=>{$('#stars span').textContent=`${total()} of ${IDS.length*(TIERS.length+1)*3} stars`};

/* ---------- menus ---------- */
function ui(){
  const P=$('#places');IDS.forEach((id,i)=>{const b=el('button','',`<b>${PLACES[id].name}</b><span>${PLACES[id].where}. ${PLACES[id].when}.</span>`);b.onclick=()=>{if(i===place)dive();else pickPlace(i)};P.append(b)});
  $('#go').onclick=dive;$('#back').onclick=rise;$('#opts').onclick=$('#popts').onclick=()=>{sound.fx('tap');$('#settings').showModal()};$('#sclose').onclick=()=>$('#settings').close();
  $('#prev').onclick=()=>pickPlane(plane-1);$('#next').onclick=()=>pickPlane(plane+1);$('#race').onclick=()=>start();$('#again').onclick=()=>start(true);$('#nextev').onclick=nextRace;$('#toroom').onclick=()=>toRoom();
  $('#resume').onclick=()=>pause(false);$('#restart').onclick=()=>{pause(false,1);start(true)};$('#leave').onclick=()=>{pause(false,1);toRoom()};$('#tomap').onclick=()=>{pause(false,1);openMap()};$('#mclose').onclick=closeMap;for(const d of[$('#pause'),$('#settings'),$('#map')])d.addEventListener('cancel',e=>e.preventDefault());
  const E=$('#events');EVENTS.forEach((e,i)=>{const b=el('div');b.setAttribute('role','radio');b.tabIndex=0;b.onclick=()=>pickEvent(i);b.ondblclick=()=>start();b.onkeydown=k=>{if(k.code==='Space'){k.preventDefault();pickEvent(i)}};E.append(b)});
  // turn the globe by hand, or tap a pin
  let d=null,mv=0;const cv=$('#view');cv.addEventListener('pointerdown',e=>{if(state!=='globe')return;d=[e.clientX,e.clientY];mv=0});addEventListener('pointermove',e=>{if(!d||state!=='globe')return;const x=e.clientX-d[0],y=e.clientY-d[1];mv+=Math.abs(x)+Math.abs(y);if(mv>5)globe.drag(x,y);d=[e.clientX,e.clientY]});addEventListener('pointerup',e=>{if(d&&mv<=5&&state==='globe'){const i=globe.pick(e.clientX,e.clientY,innerWidth,innerHeight);if(i>=0)i===place?dive():pickPlace(i)}d=null});
  $('#keys').innerHTML=[['Arrows or WASD','Steer. Up climbs.'],['Space','Boost. Press again in the gold band for a bigger one.'],['Q and E','Barrel roll'],['Shift','Brake for tight turns'],['G','Wheels or floats, in Free Flight'],['M','Fly to another place, in Free Flight'],['T','Coloured smoke, in Free Flight'],['C','Change view'],['R','Start over'],['Controller','Left stick steers, A boosts, bumpers roll, left trigger brakes. In Free Flight, X for wheels, View for the map, up for smoke']].map(([a,b])=>`<b>${a}</b><span>${b}</span>`).join('');
}
function pickPlace(i,quiet){place=(i+IDS.length)%IDS.length;save.place=place;[...$('#places').children].forEach((b,k)=>{b.classList.toggle('on',k===place);b.setAttribute('aria-current',k===place)});globe.focus(place,quiet);if(!quiet)sound.fx('pick');if(st.id!==place_())warm(FILES[place_()]);store()}
function pickEvent(i,quiet){event=(i+EVENTS.length)%EVENTS.length;if(!quiet)sound.fx('tap');room()}
function pickPlane(i,quiet){plane=(i+PLANES.length)%PLANES.length;if(open_(plane)){save.plane=plane;store()}st.setPlane(plane);if(race&&state==='room')race.plane=PLANES[plane];if(!quiet)sound.fx('tap');room()}
const home=()=>clamp(save.home[place_()]|0,0,FIELDS[place_()].length-1),cap_=s=>s[0].toUpperCase()+s.slice(1);
const found=()=>spots.filter(s=>save.seen[place_()+'.'+s.name]).length;
function room(){
  const id=place_(),D=PLANES[plane],ok=open_(plane);$('#rname').textContent=PLACES[id].name;
  [...$('#events').children].forEach((b,i)=>{const e=EVENTS[i],k=key(id,e.id),n=save.stars[k]|0,bt=save.best[k];b.setAttribute('aria-checked',i===event);const t=e.free?`Land on runways${st.place?.sea&&st.id===id?', beaches and water':' or in the wild'}. Balloons ${(save.pop[id]||[]).length} of ${BALLOONS}, jobs ${Math.min(3,save.jobs[id]|0)} of 3, landings ${FIELDS[id].filter(f=>save.land[id+'.'+f.name]).length} of ${FIELDS[id].length}.`:e.ghost&&course?`${e.txt} Three stars at ${fmtTime(starTimes(course.finish-120,D)[2])}.`:e.txt;b.innerHTML=`<span>${e.name}</span><span class="row" aria-label="${n} of 3 stars">${star(n>0)+star(n>1)+star(n>2)}</span><small>${t}${bt?` Your best is ${fmtTime(bt.t)}.`:''}</small>`;if(e.free&&i===event){const r=el('span','ports');FIELDS[id].forEach((f,k)=>{const n=save.land[id+'.'+f.name]|0,q=el('button',k===home()?'on':'',cap_(f.name)+(n?`<i>${n>2?'Perfect':n>1?'Smooth':'Landed'}</i>`:''));q.title=f.txt;q.setAttribute('aria-pressed',k===home());q.onclick=e=>{e.stopPropagation();save.home[id]=k;store();sound.fx('tap');room()};q.ondblclick=e=>e.stopPropagation();r.append(q)});b.append(r)}});
  $('#pname').textContent=D.name;$('#pkind').textContent=ok?D.blurb:`Earn ${D.stars} stars to fly this one. You have ${total()}.`;
  $('#pstats').innerHTML=[['Speed',(D.speed-175)/90],['Turning',(D.turn-.94)/.30],['Boost',(D.boost-1.24)/.27]].map(([a,v])=>`<dt>${a}</dt><dd><i style="transform:scaleX(${clamp(v,.1,1).toFixed(2)})"></i></dd>`).join('');
  const r=$('#race');r.disabled=!ok;r.textContent=!ok?`${D.stars} stars`:EVENTS[event].free?'Fly':'Race';count();
}
async function dive(){if(state!=='globe'||busy)return;go('dive');globe.focus(place);sound.start();sound.fx('dive');diveTo=1}
async function arrive(){
  busy=true;cloud(true);await wait(190);if(!await bring())return;globe.free_();st.setPlane(plane);toRoom(true);
  // draw each view once behind the cloud, so nothing hitches later
  const v=st.rig.view;for(const q of['cockpit','chase']){st.rig.set(q);race.step(1/60,{x:0,y:0});st.frame(1/60,race,{});await wait(0)}st.rig.set(v);last=0;busy=false;await wait(120);cloud(false);
}
/** Loads the chosen place if it isn't the one already here. */
async function bring(){
  const id=place_(),note=$('#cloud p');let say_=0;if(st.id!==id){const t0=performance.now();say_=setInterval(()=>{if(performance.now()-t0<900)return;const k=warmed(FILES[id]);note.textContent=`Loading ${PLACES[id].name}${k!==null&&k<1?` ${k*100|0}%`:''}`},150)}try{if(st.id!==id){clearToys();await st.load(id,()=>wait(0));course=null}}catch(e){clearInterval(say_);note.textContent='';cloud(false);console.error(e);say('The map didn\u2019t load. Check your connection, then reload the page.');return false}
  clearInterval(say_);note.textContent='';spots=sights(place_(),st.meta);return true;
}
function clearToys(){toys?.dispose();toys=null;fun=null;if(st.place)st.place.ramp=undefined}
/* ---------- flying from place to place ---------- */
const KM=(a,b)=>{const r=Math.PI/180,p=PLACES[a],q=PLACES[b];return 6371*Math.acos(clamp(Math.sin(p.lat*r)*Math.sin(q.lat*r)+Math.cos(p.lat*r)*Math.cos(q.lat*r)*Math.cos((p.lon-q.lon)*r),-1,1))},far_=k=>S.mph?Math.round(k/1.609/10)*10:Math.round(k/10)*10;
function openMap(){
  if(state!=='race'||paused||!race.free||race.respawn>0)return;paused=true;sound.fx('tap');const M=$('#mapl'),f=race.f;M.innerHTML='';const add=(b,s,i,go,c='')=>{const e=el('button',c,`<b></b><small></small><i></i>`);e.children[0].textContent=b;e.children[1].textContent=s;e.children[2].textContent=i;e.onclick=()=>{closeMap();go()};M.append(e)};
  IDS.forEach((id,i)=>{if(i!==place)add(PLACES[id].name,`${PLACES[id].where}. ${PLACES[id].when}.`,`${far_(KM(place_(),id)).toLocaleString('en')} ${S.mph?'mi':'km'}`,()=>{warm(FILES[id]);fun.ring(i)})});M.append(el('p','','Or find a place to land here'));
  race.fields.forEach(q=>add(cap_(q.name),q.txt,guide.km(Math.hypot(q.x-f.p[0],q.z-f.p[2])),()=>{guide.goal=q;fun.cancel()},'here'));$('#map').showModal();M.firstChild.focus({preventScroll:true});M.parentElement.scrollTop=0}
function closeMap(){if($('#map').open)$('#map').close();paused=false;ramp=.12;inp.e={}}
async function trip(to){
  if(busy||state!=='race')return;busy=true;tripTo=to;warm(FILES[IDS[to]]);sound.fx('trip');st.flash=1;document.body.dataset.trip=1;for(let i=0;i<16;i++){race.b.glow=1;st.frame(1/60,race,{});await wait(16)}cloud(true);await wait(200);guide?.drop();guide=null;tags([]);globe.travel(place,to);go('trip');sound.play('globe');last=0;busy=false;await wait(40);cloud(false)}
async function land_(){
  busy=true;cloud(true);await wait(180);place=tripTo;save.place=place;store();if(!await bring())return;globe.free_();globe.focus(place,true);[...$('#places').children].forEach((b,k)=>b.classList.toggle('on',k===place));st.setPlane(plane);event=EVENTS.length-1;go('race');busy=false;start(true,true);busy=true;for(let i=0;i<3;i++){st.frame(1/60,race,{});await wait(0)}last=0;busy=false;delete document.body.dataset.trip;await wait(120);cloud(false);
  const p=PLACES[place_()];$('#sight').innerHTML='';const t=el('b');t.textContent=p.name;$('#sight').append(t,`${p.where}. ${p.when}.`);$('#sight').classList.add('on');seenT=0;sound.fx('landed',{n:3})}
async function rise(){if(state!=='room'||busy)return;busy=true;cloud(true);sound.fx('tap');await wait(200);go('globe');sound.play('globe');globe.dive=.7;riseT=1;diveTo=0;busy=false;cloud(false)}
function getCourse(rev){if(course&&course.rev===rev&&course.id===place_())return course;const c=new Course(COURSES[place_()],st.meta,st.place,rev);c.rev=rev;c.id=place_();return course=c}
function toRoom(){
  clearToys();  course=getCourse(false);race=new Race({course,plane:PLANES[plane],tier:3,world:st.place,free:false});race.count=1e9;race.s=course.len*(.12+Math.random()*.6);st.setRivals([]);rivKey='';st.fx.rings(null);st.fx.route(null);st.rig.look=[0,0];st.rig.snap=true;st.post.cut=true;orbit=0;$('#pops').innerHTML='';tags([]);sound.play(place_());go('room');room();
}
function nextRace(){const e=lastRace.stars>0?event+1:event;if(e>=TIERS.length){toRoom();return}event=e;start()}

/* ---------- racing ---------- */
let seed=1;
function start(quick,air){
  if(busy||!open_(plane))return;const e=EVENTS[event],id=place_(),free=!!e.free;guide?.drop();guide=null;clearToys();const c=getCourse(!!e.rev),D=PLANES[plane],rl=free?ramps(id):[];if(rl.length)st.place.ramp=rampAt(rl);seed++;for(const g of c.gates)g.hit=0;const gh=e.ghost?ghostLoad(key(id,e.id)):null;
  race=new Race({course:c,plane:D,tier:free?3:event,world:st.place,seed,ghost:gh?.rec||null,assist:S.assist?1:0,free,fields:free?st.place.fields:[],home:home()});race.edge=EDGE[id];if(free&&air)race.arrive(EDGE[id][0]);const k=free?'free':e.id+(gh?gh.plane:'');if(k!==rivKey||e.ghost){st.setRivals(race.rivals);if(gh)st.setGhost(clamp(gh.plane|0,0,PLANES.length-1));rivKey=k}
  st.fx.rings(free?null:c);st.fx.route(free||!S.line?null:c);st.fx.cutTrails();st.rig.snap=true;st.rig.look=[0,0];st.post.cut=true;st.fade=0;
  ghostS=null;if(gh){ghostS=[];let h=120;for(let i=0;i<gh.rec.length;i+=6){h=c.nearest([gh.rec[i],gh.rec[i+1],gh.rec[i+2]],h).s;ghostS.push(h)}}
  intro=quick||S.calm?0:1;if(!air)race.count=free?(quick?.5:2.9):quick?1.4:3.2;inp.free=free;paused=false;ramp=1;sound.play(id);if(!quick)sound.fx('go!');document.body.toggleAttribute('data-free',free);document.body.toggleAttribute('data-solo',!!e.ghost);
  const L=$('#line');L.querySelectorAll('u').forEach(u=>u.remove());race.dots=race.rivals.map(r=>{const u=el('u');u.style.background=r.cols[0];L.append(u);return u});race.me=el('u','me');L.append(race.me);tags(race.rivals);if(free){fun=new Fun({race,id,course:c,world:race.world,fields:race.fields,save,line:st.meta[id]?.river});toys=new Toys(fun,st,rl,phone);toys.setSmoke(smokeK);st.scene.add(toys.g);guide=new Guide({race,stage:st,box:$('#tags'),set:S,save,fun})}hud0();go('race');document.activeElement?.blur?.();hints();
  if(phone)document.documentElement.requestFullscreen?.({navigationUI:'hide'}).catch(()=>{});
}
function pause(on,quiet){if(on&&(state!=='race'||paused))return;$('#pause').classList.toggle('free',!!race?.free);const d=$('#pause');if(on){paused=true;if(!d.open)d.showModal();if(!quiet)sound.fx('tap')}else{if($('#settings').open)$('#settings').close();if(d.open)d.close();paused=false;ramp=.12;inp.e={}}}
function press(k,e){
  const btn=e&&document.activeElement&&/^(BUTTON|SUMMARY)$/.test(document.activeElement.tagName);
  if($('#settings').open){if(k==='pause'||k==='back')$('#settings').close();return}
  if($('#map').open){if(k==='pause'||k==='back'||k==='map')closeMap();else if(k==='u'||k==='d'){const B=[...$('#mapl').querySelectorAll('button')],i=B.indexOf(document.activeElement);B[(i+(k==='d'?1:-1)+B.length)%B.length].focus()}else if(k==='ok'&&!e)document.activeElement?.click?.();return}
  if(paused){if(k==='pause'||k==='back'||(k==='ok'&&!btn))pause(false);else if(k==='restart'){pause(false,1);start(true)}return}
  if(state==='race'){if(k==='pause')pause(true);else if(k==='view'){const v=VIEWS[(VIEWS.indexOf(st.rig.view)+1)%VIEWS.length];intro=0;st.rig.set(v);S.view=v;store();sound.fx('tap')}else if(k==='restart')start(true);else if(k==='map')openMap();else if(k==='smoke'&&race.free){smokeK=(smokeK+1)%5;toys?.setSmoke(smokeK);sound.fx('tap');pop(['Smoke off','Pink smoke','Gold smoke','Blue smoke','White smoke'][smokeK]);if(race.f.gnd&&smokeK)pop('It starts when you fly')}return}
  if(busy)return;
  if(state==='globe'){if(k==='l'||k==='u')pickPlace(place-1);else if(k==='r'||k==='d')pickPlace(place+1);else if(k==='ok'&&!btn)dive()}
  else if(state==='room'){if(k==='u')pickEvent(event-1);else if(k==='d')pickEvent(event+1);else if(k==='l')pickPlane(plane-1);else if(k==='r')pickPlane(plane+1);else if(k==='ok'&&!btn)start();else if(k==='pause'||k==='back')rise()}
  else if(state==='result'){if((k==='ok'&&!btn)||k==='restart')start(true);else if(k==='pause'||k==='back')toRoom()}
}
/** One moment of the race, in small steps so nothing depends on how fast the screen is. */
function step(dt,i){const n=Math.max(1,Math.ceil(dt/.0170));for(let q=0;q<n;q++){race.step(dt/n,q?{...i,boost:false,roll:0,gear:false}:i);for(const e of race.ev){st.react(e,race);react(e)}if(fun)for(const e of[...fun.step(dt/n)]){react(e);if(state!=='race'||!fun)return}}}
function react(e){
  switch(e.t){
    case'count':big(e.n);sound.fx('count');break;case'go':big(EVENTS[event].free?'Fly':'Go');sound.fx('go');intro=0;break;
    case'boost':sound.fx(e.q,{lvl:e.lvl});if(e.q==='perfect')pop(e.lvl>2?'Full burn':'Perfect boost',0,1);else if(e.q==='early')pop('Too early');else if(e.q==='empty'){const b=$('#boost');b.classList.remove('empty');void b.offsetWidth;b.classList.add('empty')}break;
    case'earn':if(e.kind==='gate'){break}if(e.kind!=='perfect')sound.fx({near:'near',pass:'pass',roll:'roll'}[e.kind]||'tap');pop(e.label,e.combo,e.kind==='perfect'||e.label==='So close!');break;
    case'gate':sound.fx('gate',e);break;case'miss':sound.fx('miss');pop('Missed ring');break;case'scrape':break;case'bump':sound.fx('bump');break;case'crash':sound.fx('crash');if(navigator.vibrate&&phone)navigator.vibrate(60);break;case'back':sound.fx('back');break;
    case'ready':intro=0;break;
    case'gear':sound.fx('gear',{on:e.on});{const w=race.world.sea&&race.world.wet(race.f.p[0],race.f.p[2]);pop(w?(e.on?'Floats down':'Floats up'):e.on?'Wheels down':'Wheels up')}break;
    case'liftoff':sound.fx('lift');pop('Airborne',0,1);break;case'touch':if(e.water){sound.fx('splash',{k:clamp(.25+e.sink*.09)});if(e.first)pop('Splashdown',0,1)}else sound.fx('touch',{sink:e.sink});if(navigator.vibrate&&phone)navigator.vibrate(e.sink>4?45:18);break;case'wire':sound.fx('wire');pop('Hooked!',0,1);break;case'landed':landed(e);break;
    case'slap':if(e.hit>2.6)sound.fx('splash',{k:clamp((e.hit-2)/14)});break;case'skim':if((race.sk=(race.sk||0)+1)%9===1)sound.fx('splash',{k:.35});break;case'dip':sound.fx('splash',{k:.3});pop('Into the water');break;case'beach':sound.fx('splash',{k:.2});pop('On the beach');break;case'knock':sound.fx('bump');break;
    case'balloon':sound.fx('balloon',{n:e.chain});fillUp(.22);pop(`Balloon ${e.n} of ${e.of}`,e.chain,1);burst(e.p);store();break;case'allballoons':big('All balloons','txt');sound.fx('win');freeUp();break;
    case'pickup':sound.fx('pickup');note_(e.who,`On board. Take them to ${e.to}.`);pop('All aboard',0,1);break;case'deliver':sound.fx('deliver');st.flash=.12;fillUp(1);big('Delivered','txt');note_(e.who,`\u201c${e.txt}\u201d ${e.n<3?`${e.n} of 3 jobs done here.`:`${e.n} jobs done here.`}`);store();freeUp();break;
    case'ring':sound.fx('ring');st.fx.rings(fun?.gate?{gates:[fun.gate]}:null);race.gate=0;break;case'trip':trip(e.to);break;
    case'lost':big('Back to the pink line','txt');break;case'edge':big('Edge of the map','txt');note_('Want to go further?',inp.kind==='touch'?'Tap Map to fly to another place.':'Open the map to fly to another place.');break;case'reset':sound.fx('back');break;case'finish':finish();break;
  }
}
const fillUp=v=>{race.b.tank=Math.min(1,race.b.tank+v)};
function note_(h,t){$('#sight').innerHTML='';const b=el('b');b.textContent=h;$('#sight').append(b,t);$('#sight').classList.add('on');seenT=-1}
/** Gold scraps flying out of a popped balloon. */
function burst(p){const L=st.def.look.lum;for(const c of[[1,.62,.10],[1,.85,.45],[1,.30,.12]])st.fx.spark(p,race.f.v.map(v=>v*.35),st.q.phone?7:16,30,c);for(let i=0;i<7;i++)st.fx.puff([p[0]+(Math.random()-.5)*5,p[1]+(Math.random()-.5)*5,p[2]+(Math.random()-.5)*5],[(Math.random()-.5)*12,Math.random()*6,(Math.random()-.5)*12],[L*.55,L*.36,L*.10,.5],2+Math.random()*2,.5+Math.random()*.4,8)}
/** Free flight earns stars too, and stars open planes. */
function freeUp(){const id=place_(),k=key(id,'free'),n=freeStars(id,save,race.fields),old=save.stars[k]|0;if(n<=old)return;const was=total();save.stars[k]=n;store();setTimeout(()=>{sound.fx('star',{i:n-1});pop(`Star ${n} of 3 for flying free`,0,1);for(const p of PLANES)if(p.stars>was&&p.stars<=total()){big(`${p.name} unlocked`,'txt');sound.fx('unlock')}},900)}
/** Stopped after a landing: say how it went and remember the best one here. */
function landed(e){
  const k=e.field&&place_()+'.'+e.field.name,new_=k&&!save.land[k];if(k&&e.score>(save.land[k]|0)){save.land[k]=e.score}store();big(e.text,'txt');sound.fx('landed',{n:e.score});if(e.score===3)st.flash=.12;
  $('#sight').innerHTML='';const t=el('b');t.textContent=e.field?cap_(e.field.name):e.water?'On the water':'Off the runway';if(e.water){save.seen.sea=(save.seen.sea|0)+1;store()}freeUp();$('#sight').append(t,e.water?(new_?e.field.txt+'. ':'')+(e.sink<1.9?'Soft as a feather. ':'')+'Now drive it like a speedboat.':e.field?(new_?e.field.txt+'. ':'')+(e.field.kind===3?(new_?'':`Stopped by the wires. `):e.off<3?'Right on the centre line. ':`${e.off.toFixed(0)} metres off the centre line. `)+(e.sink<1.75?'Soft as a feather.':e.sink<3.3?'A gentle touch.':'A bit of a thump.'):'No runway needed. Turn around and take off again.');$('#sight').classList.add('on');seenT=-1;
}
function finish(){
  const e=EVENTS[event],k=key(place_(),e.id),n=race.stars(),was=total(),old=save.best[k],best=!old||race.finishTime<old.t;if(best){save.best[k]={t:race.finishTime,p:plane};if(e.ghost)ghostSave(k,plane,race.rec)}save.stars[k]=Math.max(save.stars[k]|0,n);store();
  lastRace={stars:n,best,old,unlocked:PLANES.filter(p=>p.stars>was&&p.stars<=total())};resT=1.7;sound.fx(n?'win':'end');big(e.ghost?fmtTime(race.finishTime):ORD[race.place],e.ghost?'txt':'');st.flash=.25;
}
function results(){
  const e=EVENTS[event],L=lastRace,r=race,s=r.stat;go('result');$('#rtitle').textContent=e.ghost?fmtTime(r.finishTime):WORD[r.place];
  $('#rsub').textContent=L.best?(L.old?`Your fastest yet, by ${(L.old.t-r.finishTime).toFixed(2)} seconds.`:'Your first time on the board.'):`${(r.finishTime-L.old.t).toFixed(2)} seconds off your best.`;
  const R=$('#rstars');R.innerHTML=star(0)+star(0)+star(0);[...R.children].forEach((q,i)=>{if(i<L.stars)setTimeout(()=>{if(state!=='result')return;q.classList.add('on','pop');sound.fx('star',{i})},420+i*330)});
  const rings=r.course.gates.length-1,t=starTimes(r.course.finish-120,r.plane);const rows=[];if(!e.ghost)rows.push(['Time',fmtTime(r.finishTime)]);rows.push(['Top speed',spd(r.top)+' '+unit()],['Rings',`${s.gate+s.perfect} of ${rings}`],['Best chain',r.best]);
  const nx=L.stars<3?(e.ghost?['Next star',fmtTime(t[L.stars])]:['Next star',L.stars===0?'Finish in the top three':L.stars===1?'Win the race':'Win without crashing']):null;if(nx)rows.push(nx);$('#rstats').innerHTML=rows.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('');
  $('#unlock').textContent=L.unlocked.length?`You unlocked the ${L.unlocked.map(p=>p.name).join(' and the ')}.`:'';if(L.unlocked.length)setTimeout(()=>sound.fx('unlock'),1500);$('#nextev').hidden=!(L.stars>0&&event+1<TIERS.length);count();
}

/* ---------- on screen while you fly ---------- */
const H={};const set=(id,v)=>{if(H[id]===v)return;H[id]=v;$(id).textContent=v},spd=v=>Math.round(v*(S.mph?2.23694:3.6)).toLocaleString('en'),unit=()=>S.mph?'mph':'km/h';
function hud0(){for(const k in H)delete H[k];$('#pops').innerHTML='';$('#big').className='';$('#big').textContent='';$('#sight').classList.remove('on');seenT=9;set('#speed span',unit());$('#clock span').className=''}
function big(t,c=''){const b=$('#big');b.className=c;b.textContent=t;void b.offsetWidth;b.classList.add('go')}
function pop(t,n,hot){const P=$('#pops'),p=el('p',hot?'hot':'');p.textContent=t;if(n>1){const b=el('b');b.textContent='\u00d7'+n;p.append(b)}P.append(p);while(P.children.length>3)P.firstChild.remove();setTimeout(()=>p.remove(),1350)}
let tagE=[];function tags(list){$('#tags').innerHTML='';tagE=list.map(r=>{const p=el('p');p.textContent=r.name.split(' ')[1];p.style.color='#fff';$('#tags').append(p);return p})}
const tv=new V();
function hud(dt){
  const f=race.f,b=race.b,c=st.cam;set('#speed b',spd(f.speed));const B=$('#boost');const bs=`${b.tank.toFixed(3)}|${b.lvl}|${b.lvl?(b.t/b.dur).toFixed(2):0}|${b.tried}`;if(H.b!==bs){H.b=bs;B.querySelector('.tank i').style.transform=`scaleX(${b.tank.toFixed(3)})`;B.classList.toggle('ready',b.tank>=.18);B.classList.toggle('on',!!b.lvl);B.classList.toggle('used',b.tried);B.querySelector('.mk').style.left=(b.lvl?b.t/b.dur*100:0)+'%';B.querySelectorAll('.lv i').forEach((i,k)=>i.classList.toggle('on',k<b.lvl))}
  if(race.free){const lo=f.gear&&!f.gnd&&f.air<900;set('#clock b',Math.round(lo?Math.max(0,f.air-1):f.p[1]).toLocaleString('en')+' m');set('#clock span',f.sea?'on the water':f.gnd?'on the ground':lo?(f.fl>.5?'above the water':'above the ground'):fun?`${fun.popped()} of ${BALLOONS} balloons`:'');const W=(f.gk>.98?2:f.gk>.02?1:0);if(H.gk!==W){H.gk=W;document.body.dataset.gear=W}{const q=f.fl>.5?'Floats':'Wheels';if(H.gn!==q){H.gn=q;$('.b7').textContent=q}}toys?.update(dt,f,c.position,race.respawn>0);if(toys?.big){toys.big=0;sound.fx('splash',{k:1});pop('A whale!',0,1)}guide?.update(dt,c,innerWidth,innerHeight)}
  else{if(race.rivals.length&&H.pl!==race.place){const R=$('#rank');if(H.pl>race.place){R.classList.remove('up');void R.offsetWidth;R.classList.add('up')}H.pl=race.place;set('#rank b',String(race.place));set('#rank i',ORD[race.place].slice(-2));set('#rank span','of 7')}
    set('#clock b',fmtTime(race.time).slice(0,-1));if((race.ht=(race.ht||0)-dt)<=0){race.ht=.16;const F=race.course.finish;$('#line .done').style.transform=`scaleX(${clamp(race.s/F)})`;race.me.style.left=clamp(race.s/F)*100+'%';race.rivals.forEach((r,i)=>race.dots[i].style.left=clamp(r.s/F)*100+'%');
      const g=$('#clock span');if(ghostS){let i=0;while(i<ghostS.length&&ghostS[i]<race.s)i++;const d=race.time-i*.125,ok=d<=0;g.textContent=race.time>2&&race.state==='run'?`${Math.abs(d).toFixed(1)} ${ok?'ahead':'behind'}`:'Racing your best';g.className=race.time>2?(ok?'good':'bad'):''}else if(race.rivals.length){let q=null;for(const r of race.rivals){const d=r.s-race.s;if(race.place>1?d>0&&(!q||d<q.s-race.s):!q||r.s>q.s)q=r}if(q&&race.state==='run')g.textContent=`${(Math.abs(q.s-race.s)/Math.max(f.speed,60)).toFixed(1)} s ${race.place>1?'behind':'ahead of'} ${q.name.split(' ')[1]}`}else g.textContent=''}}
  const nearest=race.rivals.map((r,i)=>[r.s-race.s,i]).filter(q=>q[0]>0).sort((a,b)=>a[0]-b[0]).slice(0,2).map(q=>q[1]);race.rivals.forEach((r,i)=>{const e=tagE[i];if(!e)return;if(!nearest.includes(i)){e.style.opacity=0;return}tv.set(r.p[0],r.p[1]+4.5,r.p[2]);const D=tv.distanceTo(c.position);tv.project(c);const on=tv.z<1&&Math.abs(tv.x)<1.05&&Math.abs(tv.y)<1.05&&D<1500&&D>14;e.style.opacity=on?smooth(1500,900,D).toFixed(2):0;if(on)e.style.transform=`translate(${((tv.x*.5+.5)*innerWidth).toFixed(1)}px,${((-tv.y*.5+.5)*innerHeight-24).toFixed(1)}px) translate(-50%,-100%)`});
  // sights
  if((seenT+=dt)>6){$('#sight').classList.remove('on');if(seenT>7&&race.state==='run'){const R=place_()==='newyork'?430:1250;for(const s of spots){if(s.on===race)continue;if(Math.hypot(s.x-f.p[0],s.z-f.p[2])<R){s.on=race;const k=place_()+'.'+s.name,nw=!save.seen[k];save.seen[k]=1;if(nw)store();$('#sight').innerHTML='';const t=el('b');t.textContent=s.name;$('#sight').append(t,s.txt);$('#sight').classList.add('on');if(nw)sound.fx('pick');seenT=0;break}}}}
}
// first-flight tips, each shown until you do it
let tips=[];
function hints(){const h=$('#hint');h.classList.remove('on');tips=save.seen.tips?[]:[['steer','<kbd>Arrows</kbd> steer. Fly through the rings.','Left thumb steers. Fly through the rings.','Left stick steers. Fly through the rings.'],['boost','<kbd>Space</kbd> to boost','Tap Boost','A to boost'],['perfect','Press <kbd>Space</kbd> again in the gold band','Tap Boost again in the gold band','A again in the gold band'],['roll','<kbd>Q</kbd> or <kbd>E</kbd> rolls and fills your boost','The round arrows roll and fill your boost','Bumpers roll and fill your boost'],['view','<kbd>C</kbd> changes the view. Try the cockpit.','View changes what you see. Try the cockpit.','Y changes the view. Try the cockpit.']];tips.t=0;tips.v=st.rig.view}
function tip(dt,i){const h=$('#hint');if(race.free){const t=guide?guide.tip(inp.kind):'';if(H.ft!==t){if(t){h.innerHTML=t;h.classList.add('on')}else h.classList.remove('on');H.ft=t}return}const t=tips[0];if(!t){if(H.tip){H.tip=0;h.classList.remove('on')}return}if(race.state!=='run')return;tips.t+=dt;const k=t[0],e=race.ev,b=race.b,did=k==='steer'?tips.t>4.5:k==='boost'?b.lvl>0:k==='perfect'?tips.t>9||e.some(q=>q.q==='perfect'):k==='roll'?race.f.brD!==0||tips.t>12:tips.t>8||st.rig.view!==tips.v;
  if(did&&tips.t>.6){tips.shift();tips.t=-1.6;h.classList.remove('on');H.tip=0;if(!tips.length){save.seen.tips=1;store()}return}if(tips.t<0)return;const w=k==='perfect'?!!b.lvl:k==='boost'?b.tank>.2:true;h.classList.toggle('on',w);if(H.tip!==k+inp.kind){H.tip=k+inp.kind;h.innerHTML=t[inp.kind==='touch'?2:inp.kind==='pad'?3:1]}}

/* ---------- cameras for the ready room, the start and the finish ---------- */
function showCam(ang,dist,up,shift,fov){return(rig,dt)=>{const f=race.f,P=new V(...f.p),D=PLANES[plane],L=D.len,tall=st.aspect<1;const a=-f.yaw+ang,o=new V(Math.sin(a)*Math.cos(up),Math.sin(up),Math.cos(a)*Math.cos(up)).multiplyScalar(L*dist*(tall?1.5:1));rig.pos.copy(P).add(o);const g=st.place.ground(rig.pos.x,rig.pos.z)+2.5;if(rig.pos.y<g)rig.pos.y=g;const m=new THREE.Matrix4().lookAt(rig.pos,P,new V(0,1,0));rig.q.setFromRotationMatrix(m);const h=fov*Math.PI/360;rig.q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tall?-h*.10:-h*.10,tall?0:shift*h*st.aspect,0,'YXZ')));rig.fov=fov;rig.dir.set(...f.v).normalize()}}
let last=0,ft=[],slowT=0,cap=1;
function tick(t){
  requestAnimationFrame(tick);const raw=last?(t-last)/1000:.016;last=t;if(busy)return;const dt=clamp(raw,.001,.05);
  if(document.hidden)return;
  try{frame(dt)}catch(e){console.error(e);window.__err=(window.__err||'')+(e.stack||e)}
  // keep it smooth: drop the picture size a little when the screen can't keep up
  if(S.graphics==='auto'&&!paused&&state!=='globe'&&state!=='dive'&&raw<.25){ft.push(raw);if(ft.length>=70){const a=ft.sort((x,y)=>x-y)[35];ft=[];if(a>.0185&&st.scale>.5){cap=st.scale-.04;st.scale=Math.max(.5,st.scale-(a>.026?.16:.09));slowT=0}else if(a<.0172&&++slowT>14&&st.scale<Math.min(cap,TOP())){st.scale=Math.min(cap,st.scale+.06);slowT=0}}}
}
const TOP=()=>phone?.8:1;
function frame(dt){
  const i=inp.read(dt,S.invert);
  if(state==='globe'||state==='dive'){st.size();if(state==='dive'){globe.dive=Math.min(1,globe.dive+dt/2.3);if(globe.dive>=.74){globe.frame(dt,st.W,st.H,st.aspect);arrive();return}}else if(globe.dive>0)globe.dive=Math.max(0,globe.dive-dt/1.5);globe.frame(dt,st.W,st.H,st.aspect);sound.update(dt,{speed:0,load:0,boost:0,near:0,low:0,slip:0,scrape:0,live:false,level:0,paused:false});return}
  if(state==='trip'){st.size();if(globe.tripFrame(dt,st.W,st.H,st.aspect))land_();sound.update(dt,{speed:260,load:0,boost:.35,near:0,low:0,slip:0,scrape:0,live:true,kind:PLANES[plane].sound,level:0,paused:false});return}
  inp.live=state==='race'&&!paused;if(paused){sound.update(dt,{speed:0,load:0,boost:0,near:0,low:0,slip:0,scrape:0,live:false,level:1,paused:true});return}
  ramp=Math.min(1,ramp+dt*1.1);const d=dt*ramp,cam={};
  if(state==='room'){step(d,{x:0,y:0});if(race.s>course.finish-200)race.s=400;orbit+=dt;cam.still=true;cam.camera=showCam(2.55+Math.sin(orbit*.16)*.75,1.62,.19+Math.sin(orbit*.11)*.08,.36,42)}
  else if(state==='result'){step(d,{x:0,y:0});orbit+=dt;if(race.s>race.course.len+400){race.s=500;st.post.cut=true;st.fx.cutTrails()}cam.camera=showCam(2.3+orbit*.09,1.5,.16,.34,44)}
  else{
    const x=race.state==='run'?i:{x:i.x,y:i.y,roll:0,brake:0,boost:false};bounds(x);step(d,x);st.rig.look=inp.look;cam.brake=x.brake;
    if(race.state==='done'){resT-=dt;if(resT<=0){orbit=0;results()}}
    if(intro&&race.state==='count'){const u=clamp((3.2-race.count)/2.35);if(u>=1){intro=0;st.rig.snap=true;st.post.cut=true}else{const k=u*u*(3-2*u);cam.camera=showCam(lerp(2.5,.12,k),lerp(1.15,1.75,k),lerp(.06,.24,k),0,lerp(40,60,k))}}
    hud(dt);tip(dt,i);
  }
  st.frame(d,race,cam);const f=race.f,live=race.respawn<=0;sound.update(dt,{speed:f.speed,load:clamp(f.g),boost:race.b.glow,near:f.near,low:f.low,slip:race.slipK||0,scrape:f.scrape,inside:st.rig.view==='cockpit'&&state==='race'&&!cam.camera,kind:PLANES[plane].sound,live,thr:race.free&&(f.gnd||f.gear)?f.thr:null,water:f.sea&&f.hop<.1?f.speed:0,rolling:f.gnd&&!f.sea?f.speed*(f.shake>.05?1.7:1):0,level:state!=='race'||race.state==='count'?1:race.free?2:race.time>14||race.place===1?3:2,paused:false});
}
/** Near the edge of the map or the sky, the plane is eased back round. */
function bounds(x){const f=race.f,E=race.edge;if(!race.free||!E||f.gnd&&!f.sea)return;const m=Math.max(Math.abs(f.p[0]),Math.abs(f.p[2])),k=smooth(E[0]-900,E[0],m);if(k>0){let e=Math.atan2(-f.p[0],f.p[2])-f.yaw;e=Math.atan2(Math.sin(e),Math.cos(e));x.x=lerp(x.x,clamp(e*2,-1,1),k);if(k>.3&&!race.edgeOn&&Math.abs(e)>1.2){race.edgeOn=1;react({t:'edge'})}}else race.edgeOn=0;const h=smooth(E[1]-500,E[1],f.p[1]);if(h>0)x.y=lerp(x.y,clamp((-.1-f.pitch)*3,-1,1),h)}

/* ---------- settings ---------- */
function settings(){
  const F=$('#sform'),row=(k,name,note,ctl)=>{const l=el('label'),s=el('span');s.textContent=name;if(note){const n=el('small');n.textContent=note;s.append(n)}l.append(s,ctl);F.append(l);ctl.onchange=ctl.oninput=()=>{S[k]=ctl.type==='checkbox'?ctl.checked:ctl.type==='range'?+ctl.value:ctl.value;apply();store()}};
  const range=k=>{const i=el('input');i.type='range';i.min=0;i.max=1;i.step=.05;i.value=S[k];return i},check=k=>{const i=el('input');i.type='checkbox';i.checked=!!S[k];return i};
  row('music','Music','',range('music'));row('engine','Engine','',range('engine'));row('fx','Effects','',range('fx'));const g=el('select');for(const[v,t]of[['auto','Balance for me'],['high','Sharpest picture'],['fast','Smoothest flying']])g.append(new Option(t,v,false,S.graphics===v));row('graphics','Graphics','',g);
  row('assist','Steering help','Nudges you along the course and off the ground',check('assist'));row('line','Pink line','Shows the way through',check('line'));row('invert','Flip up and down','Pull back to climb',check('invert'));row('calm','Calmer camera','Less shake and blur',check('calm'));row('mph','Miles per hour','',check('mph'));
}
function apply(){for(const k of['music','engine','fx'])sound.set(k,S[k]);st.o.motion=S.calm?.15:1;st.o.blur=S.calm?.25:1;st.scale=S.graphics==='high'?1:S.graphics==='fast'?.6:Math.min(st.scale,TOP());cap=1;if(race&&state==='race'){race.assist=S.assist?1:0;if(guide)guide.key='-';else st.fx.route(S.line?race.course:null)}H['#speed span']=null;set('#speed span',unit())}
if(location.hostname==='localhost')window.J={bounds,get s(){return{state,busy,paused,event,plane,place,race,course,st,globe,sound,inp,save,spots,fun,toys,guide,scale:st?.scale}},step,start,pickEvent,pickPlane,pickPlace,dive,rise,toRoom,pause,press,frame,results,openMap,closeMap,trip,set cfg(o){Object.assign(S,o);apply()}};
boot();
