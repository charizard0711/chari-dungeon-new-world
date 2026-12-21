import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {build} from 'esbuild';

const source=readFileSync('src/online/adventure/mobAttackAudio.ts','utf8');
const wired=source.replace("import {actionSoundVolume} from '../actionAudio';",
 'const actionSoundVolume=(scene)=>scene.game.config.audio.noAudio||scene.sound.mute?0:scene.volume;');
assert.notEqual(wired,source);
const module=(await build({
 stdin:{contents:wired,loader:'ts',resolveDir:'src/online/adventure'},
 bundle:true,platform:'node',format:'esm',write:false,
})).outputFiles[0].text;
const {mountMobAttackAudio,preloadMobAttackAudio,mobAttackProfile,playDarkKingSplitAudio}=
 await import('data:text/javascript;base64,'+Buffer.from(module).toString('base64'));

const hashes=new Set(),directory='public/assets/online/se-v1/mob-attack-audio';
for(const file of readdirSync(directory)){
 const wav=readFileSync(directory+'/'+file);
 assert.equal(wav.toString('ascii',8,12),'WAVE');
 assert.equal(wav.readUInt16LE(20),1,'PCM payload');
 assert.equal(wav.readUInt16LE(22),1,'mono');
 assert.equal(wav.readUInt32LE(24),48000);
 assert(wav.length>=.3*48000*2&&wav.length<48000*2);
 hashes.add(createHash('sha256').update(wav).digest('hex'));
}
assert.equal(hashes.size,16,'each cue contains its own authored recording');

const requested=new Set(),playing=new Set(),played=[];
const scene={
 volume:.4, time:{now:0},game:{config:{audio:{noAudio:false}}},
 cache:{audio:{exists:id=>requested.has(id)}},
 load:{audio:(id,path)=>{
  if(id==='elemental_rage')assert.equal(path,'assets/online/se-v1/elemental-rage.wav');
  assert(readFileSync('public/'+path).byteLength>0);
  requested.add(id);
 }},
 sound:{mute:false,play(id,config){played.push({id,config});},add(id,config){
  const sound={play(){playing.add(sound);played.push({id,config});return true;},
   once(_event,done){this.complete=done;},destroy(){playing.delete(sound);}};
  return sound;
 }},
};
for(const [i,name] of ['maze','snow','magma','storm','dark'].entries()){
 requested.clear();
 preloadMobAttackAudio(scene,i+1);
 const cfg=JSON.parse(readFileSync('src/online/adventure/floor'+String(i+1)+'-'+name+'.json','utf8'));
 const mobs=[...cfg.enemies,...(cfg.bossSquad??[]),cfg.boss].filter(e=>e?.key);
 for(const enemy of mobs){
  const [cue]=mobAttackProfile(enemy.key);
  assert(requested.has('online-mob-attack-'+cue),enemy.key+' loads its cue only in the relevant floor');
 }
 assert(requested.size<15);
 assert.equal(requested.has('online-mob-attack-split'),i===4);
}
requested.clear();
preloadMobAttackAudio(scene,7);
assert(requested.has('elemental_rage'));
requested.clear();
scene.game.config.audio.noAudio=true;
preloadMobAttackAudio(scene,1);
assert.equal(requested.size,0);
scene.game.config.audio.noAudio=false;
preloadMobAttackAudio(scene,1);
preloadMobAttackAudio(scene,2);
const audio=mountMobAttackAudio(scene),listener={x:0,y:0};
const attack=(key,x=0,y=0)=>audio.attack({key,x,y},listener);
attack('snow_wolf',2);
assert.equal(played.at(-1).id,'online-mob-attack-fang');
assert(played.at(-1).config.pan>0);
attack('m_bat',2);
assert.equal(played.length,1,'synchronized enemies cannot start a stack of simultaneous sound objects');
scene.time.now+=90;
attack('snow_wolf',2);
assert.equal(played.length,1,'the same pack cue is rate-limited');
attack('m_bat',-2);
assert.equal(played.at(-1).id,'online-mob-attack-bat');
assert(played.at(-1).config.pan<0);
scene.time.now+=400;
attack('snow_golem',11);
assert.equal(played.length,2,'a far attack is inaudible');
scene.sound.mute=true;
attack('snow_golem',0);
audio.playerHit(false);
assert.equal(played.length,2);
scene.sound.mute=false;
for(const key of ['snow_golem','m_wisp','m_ghost','snow_bear','m_mush']){
 scene.time.now+=180;
 attack(key,2);
}
assert.equal(playing.size,5,'the pool is bounded');
playing.values().next().value.complete();
audio.playerHit(true);
assert.equal(played.at(-1).id,'online-mob-attack-hit');
audio.destroy();
assert.equal(playing.size,0);
preloadMobAttackAudio(scene,5);
playDarkKingSplitAudio(scene);
assert.equal(played.at(-1).id,'online-mob-attack-split');
const count=played.length;
scene.sound.mute=true;
playDarkKingSplitAudio(scene);
assert.equal(played.length,count);
console.log('PASS distinct floor-specific attack cues, directional gain, muted mode, and bounded voices');
