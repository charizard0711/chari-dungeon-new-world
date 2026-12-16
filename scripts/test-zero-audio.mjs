import assert from 'node:assert/strict';
import fs from 'node:fs';
import {EventEmitter} from 'node:events';
import ts from 'typescript';
const source=fs.readFileSync('src/online/zeroAudio.ts','utf8').replace(/^import .*$/gm,'');
const markers=JSON.parse(fs.readFileSync('src/online/sfxMarkers.json','utf8'));
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}}).outputText;
const audio=await import('data:text/javascript;base64,'+Buffer.from('const markers='+JSON.stringify(markers)+';const actionSoundVolume=s=>s.sound.mute||document.hidden?0:.5;'+js).toString('base64'));
globalThis.document=new EventTarget();
globalThis.location={search:'?mute=1'};
const cache=new Set(), sounds=[];
const scene={game:{config:{audio:{}}},events:new EventEmitter(),time:{now:0},
 cache:{audio:{exists:k=>cache.has(k)}},load:{audio(k,path){assert.ok(fs.statSync('public/'+path).size);cache.add(k)}},
 sound:{add(key){
  const clip=Object.assign(new EventEmitter(),{key,addMarker(m){assert.ok(m.start>=0&&m.duration>0);this.marker=m;return true},
    play(name){this.name=name;return true},destroy(){this.dead=true},setVolume(){}});
  sounds.push(clip);return clip;
 }}};
let floor=3;
audio.preloadZeroAudio(scene,true);
assert.equal(cache.size,0);
location.search='';
audio.preloadZeroAudio(scene,true);
assert.equal(cache.size,5);
audio.mountZeroAudio(scene,()=>floor);
function tick(ms){scene.time.now+=ms;scene.events.emit('update')}
tick(200);
assert.match(sounds[0].key,/lava$/);
floor=2;tick(200);
assert.ok(sounds[0].dead);
assert.match(sounds[1].key,/wind$/);
audio.attackVoice(scene,'male',false);
audio.attackVoice(scene,'male',false);
assert.equal(sounds.length,3);
assert.match(sounds[2].name,/^male[123]$/);
sounds[2].emit('complete');
assert.ok(sounds[2].dead);
tick(500);
audio.attackVoice(scene,'male',true);
assert.equal(sounds.length,3);
tick(400);
audio.attackVoice(scene,'female',true);
assert.equal(sounds.at(-1).name,'female4');
for(let i=0;i<4;i++){tick(200);audio.swingCue(scene,'katana',false)}
assert.equal(sounds.length,6);
assert.notEqual(sounds[4].name,sounds[5].name);
scene.sound.mute=true;tick(200);
assert.ok(sounds.every(s=>s.dead));
scene.sound.mute=false;tick(200);
audio.zeroCue(scene,'level');
scene.events.emit('shutdown');
assert.ok(sounds.every(s=>s.dead));
assert.equal(scene.events.listenerCount('update'),0);
console.log('Zero audio tests passed');
