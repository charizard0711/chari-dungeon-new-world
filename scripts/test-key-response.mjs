import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const src=fs.readFileSync('src/online/movementKeys.ts','utf8').replace(/^import .*$/m,'');
const js=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}}).outputText;
let now=0;
const doc=new EventTarget(),win=new EventTarget();
const install=new Function('window','performance','isTextEntry',js.replace('export ','')+';return installMovementKeys')(win,{now:()=>now},e=>e?.editing);
const scene={game:{canvas:{ownerDocument:doc}},hud:{overlayMode:'none'},scene:{isActive:()=>true}};
const keys=install(scene);
const key=(code,down=true,repeat=false)=>doc.dispatchEvent(Object.assign(new Event(down?'keydown':'keyup'),{code,repeat}));
const tap=code=>{key(code);now+=30;key(code,false)};
for(const [code,d] of Object.entries({KeyW:'up',KeyA:'left',KeyS:'down',KeyD:'right',ArrowRight:'right'})){
 tap(code);assert.ok(keys.pending());now+=120;assert.ok(!keys.pending());assert.equal(keys.direction(),null);
 assert.equal(keys.take(),d);assert.equal(keys.take(),null);
}
assert.deepEqual(keys.stats(),{keyWaitMaxMs:150,keySamples:5});
assert.equal(keys.stats().keySamples,0);
tap('KeyW');tap('KeyD');assert.equal(keys.take(true),null);assert.equal(keys.take(),'right');
tap('KeyA');now+=190;assert.equal(keys.take(),null);
key('KeyW');assert.equal(keys.take(),'up');key('KeyD');key('KeyW',true,true);
assert.equal(keys.take(),'right');key('KeyD',false);assert.equal(keys.take(),'up');
win.dispatchEvent(new Event('blur'));key('KeyW',true,true);assert.equal(keys.take(),null);
doc.editing=true;tap('KeyS');doc.editing=false;assert.equal(keys.take(),null);
scene.hud.overlayMode='bag';tap('KeyW');assert.equal(keys.take(),null);
scene.hud.overlayMode='none';tap('KeyA');doc.dispatchEvent(new Event('visibilitychange'));assert.equal(keys.take(),null);
keys.destroy();tap('KeyD');assert.equal(keys.take(),null);
console.log('PASS short taps, turns, held keys, backlog, stale inputs, blur, typing, modal and shutdown');
