import test from 'node:test';import assert from 'node:assert/strict';
test('the game still plays when the browser refuses to save anything',async()=>{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('blocked')}});
  const m=await import('../game/js/save.js?blocked');assert.equal(typeof m.total(),'number');m.save.stars[m.key('canyon','rookie')]=3;assert.doesNotThrow(()=>m.store());assert.equal(m.total(),3);
  assert.doesNotThrow(()=>m.ghostSave('canyon',Float32Array.from([1,2,3]),0,60));assert.doesNotThrow(()=>m.ghostLoad('canyon'))});
test('a damaged save starts fresh instead of breaking',async()=>{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>'{"stars":',setItem(){},removeItem(){}}});
  const m=await import('../game/js/save.js?broken');assert.equal(m.total(),0);assert.ok(m.save.set)});
test('a save from an odd or older version keeps what is good and fills in the rest',async()=>{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>'{"stars":{"canyon.rookie":2},"set":{"music":0.1},"plane":99,"place":null}',setItem(){},removeItem(){}}});
  const m=await import('../game/js/save.js?old');assert.equal(m.total(),2);assert.equal(m.save.set.music,.1);assert.ok(m.save.set.graphics)});
