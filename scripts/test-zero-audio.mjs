import assert from 'node:assert/strict';
import fs from 'node:fs';
import {EventEmitter} from 'node:events';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
const source=fs.readFileSync('src/online/zeroAudio.ts','utf8')
 .replace("import {actionSoundVolume} from './actionAudio';","const actionSoundVolume=(s:any)=>s.sound.mute||document.hidden?0:.5;");
const js=(await build({stdin:{contents:source,resolveDir:'src/online',loader:'ts'},bundle:true,write:false,format:'esm',platform:'node'})).outputFiles[0].text;
const audio=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
globalThis.document=new EventTarget();
globalThis.location={search:'?mute=1'};
const sources=JSON.parse(fs.readFileSync('docs/se-v1-sources.json','utf8'));
const markers=JSON.parse(fs.readFileSync('src/online/seMarkers.json','utf8'));
const cache=new Set(), sounds=[];
const scene={game:{config:{audio:{}}},events:new EventEmitter(),time:{now:0},
 cache:{audio:{exists:k=>cache.has(k)}},load:{audio(k,path){assert.ok(fs.statSync('public/'+path.split('?')[0]).size);cache.add(k)}},
 sound:{add(key){
  const clip=Object.assign(new EventEmitter(),{key,addMarker(m){assert.ok(m.start>=0&&m.duration>0);this.marker=m;return true},
    play(name){this.name=name;return true},destroy(){this.dead=true},setVolume(){}});
  sounds.push(clip);return clip;
 }}};
let floor=3;
audio.preloadZeroAudio(scene,true,'male');
assert.equal(cache.size,0);
location.search='';
audio.preloadZeroAudio(scene,true);
assert.equal(cache.size,13);
const wav=fs.readFileSync('public/assets/online/se-v1/combat-v2.wav');
for(const [name,[start,duration]] of Object.entries(markers)){
 const offset=44+Math.round(start*96000);
 const pcm=wav.subarray(offset,offset+Math.round(duration*96000));
 assert.equal(createHash('sha256').update(pcm).digest('hex'),sources['combat.wav#'+name].pcm,name);
}
cache.add('race-voice-0');cache.add('race-voice-5');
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
assert.match(sounds[2].name,/^hit[123]$/);
sounds[2].emit('complete');
assert.ok(sounds[2].dead);
tick(500);
audio.attackVoice(scene,'male',true);
assert.equal(sounds.length,3);
tick(400);
audio.attackVoice(scene,'female',true);
assert.equal(sounds.at(-1).name,'skill');
for(let i=0;i<4;i++){tick(200);audio.swingCue(scene,'katana',false)}
assert.equal(sounds.length,6);
assert.notEqual(sounds[4].name,sounds[5].name);
scene.sound.mute=true;tick(200);
assert.ok(sounds.every(s=>s.dead));
scene.sound.mute=false;tick(200);
for(const name of ['heal','burst','line','pierce','nova','surge','great_heal']){
 assert.equal(audio.commonCue(scene,name,.8),true);
 assert.equal(sounds.at(-1).key,'book-se-'+name);
 assert.equal(sounds.at(-1).name.volume,.4);
 sounds.at(-1).emit('complete');
 assert.ok(sounds.at(-1).dead);
}
for(const name of ['lance2','bow1','bow2','bow3','level']){
 const expected='zero-combat-se-v2';
 audio.zeroCue(scene,name);
 assert.equal(sounds.at(-1).key,expected);
 assert.equal(sounds.at(-1).name,name);
 sounds.at(-1).emit('complete');
}
for(const [mode,key] of [['town','online_weapon_bow'],['skill','se_weapon_bow'],['normal','zero-combat-se-v2']]){
 cache.add(key);tick(200);
 assert.equal(audio.swingCue(scene,'bow',true,1,mode),true);
 assert.equal(sounds.at(-1).key,key);
 sounds.at(-1).emit('complete');
}
cache.delete('zero-combat-se-v2');
audio.zeroCue(scene,'lance2');
assert.equal(sounds.at(-1).key,'zero-combat-v3');
// Use only the sound stub above. No device, browser or external services.
const catalog=(await build({stdin:{contents:"export {weaponSix} from './weaponSix';export {skillNames} from './skillNames';",resolveDir:'src/online',loader:'ts'},bundle:true,write:false,format:'esm',platform:'node'})).outputFiles[0].text;
const {weaponSix,skillNames}=await import('data:text/javascript;base64,'+Buffer.from(catalog).toString('base64'));
const calls=JSON.parse(fs.readFileSync('src/online/skillCallMarkers.json','utf8'));
// The old Flash Ray call must not be played for Sonic Rush.
const common=['heal','nova','surge'];
const keys=Object.entries(weaponSix).flatMap(([family,rows])=>rows.map(({key})=>family+'/'+key)).concat(common);
assert.equal(keys.length,63);
assert.equal(skillNames.line,'ソニックラッシュ');
let seq=0;
for(const gender of ['male','female']){
 audio.preloadZeroAudio(scene,false,gender);
 if(gender==='male')assert.ok(!cache.has('zero-skill-calls-female'));
 const pack='zero-skill-calls-'+gender;
 assert.ok(cache.has(pack));
 assert.deepEqual(Object.keys(calls[gender]).sort(),[...keys].sort());
 let end=0;
 for(const [name,[start,duration]] of Object.entries(calls[gender])){
  assert.match(skillNames[name],/^[ァ-ヺー]+$/);
  assert.ok(start>=end+.12&&duration>.45&&duration<2.5,name);
  end=start+duration;
  const [family,code]=name.includes('/')?name.split('/'):['katana',name];
  const event={id:++seq,family,code};
  const before=sounds.length;
  audio.attackVoice(scene,gender,true,event);
  audio.attackVoice(scene,gender,true,event);
  audio.attackVoice(scene,gender,false);
  const sound=sounds.at(-1);
  assert.equal(sounds.length,before+1);
  assert.equal(sound.key,pack);
  assert.equal(sound.name,name);
  assert.deepEqual([sound.marker.start,sound.marker.duration],[start,duration]);
  if(seq>1)assert.ok(sounds.at(-2).dead);
  tick(150);
 }
}
const before=sounds.length;
for(const code of ['panel_heal','panel_attack','panel_defense','force','guard','grace','prism','dagger_finish']){
 audio.attackVoice(scene,'female',true,{id:++seq,family:'dagger',code});
}
assert.equal(sounds.length,before);
scene.sound.mute=true;tick(200);
assert.ok(sounds.at(-1).dead);
audio.attackVoice(scene,'male',true,{id:++seq,family:'bow',code:'ultimate'});
assert.equal(sounds.length,before);
scene.sound.mute=false;
audio.attackVoice(scene,'female',true,{id:++seq,family:'hammer',code:'base'});
assert.equal(sounds.at(-1).name,'hammer/base');
document.hidden=true;
document.dispatchEvent(new Event('visibilitychange'));
assert.ok(sounds.at(-1).dead);
scene.events.emit('shutdown');
assert.ok(sounds.every(s=>s.dead));
assert.equal(scene.events.listenerCount('update'),0);
console.log('Zero audio tests passed');
