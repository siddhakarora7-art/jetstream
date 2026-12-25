// Starts the game. Online, the big files come from a fast mirror of this same repository (js/start.js data-far, filled in
// by .github/workflows/play.yml). If the mirror can't be reached, everything comes from here instead.
(async()=>{
  const far=document.currentScript.dataset.far,get=f=>fetch(far+f).then(r=>{if(!r.ok)throw Error(f);return r.arrayBuffer()});let base='./';
  if(far)try{const s=matchMedia('(pointer:coarse)').matches?'-s':'',lib=Promise.all(['lib/three.module.js','lib/three.core.js','js/main.js'].map(get));for(const k of['day','night','extra'])get(`data/earth-${k}${s}.jpg`).catch(()=>{});
    await Promise.race([lib,new Promise((_,no)=>setTimeout(()=>no(Error('slow')),15000))]);base=far}catch{}
  window.FAR=base===far?far:'';
  const add=(type,o)=>document.head.append(Object.assign(document.createElement('script'),{type},o));
  add('importmap',{textContent:JSON.stringify({imports:{three:base==='./'?new URL('lib/three.module.js',document.baseURI).href:base+'lib/three.module.js'}})});
  add('module',{src:base+'js/main.js',crossOrigin:'anonymous',onerror(){const m=document.querySelector('#msg');m.textContent='The game didn\u2019t load. Check your connection, then reload the page.';m.classList.add('on')}});
})();
