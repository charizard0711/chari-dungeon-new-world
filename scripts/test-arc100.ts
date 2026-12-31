import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type Phaser from 'phaser';
import {onlineLabel} from '../src/localeOnline';
import {playSignature,preloadArcBurst,signatureCue} from '../src/online/adventure/arcBurst';
import {MAX_DUNGEON_FLOOR} from '../src/online/adventure/deepThemes';
import {elementalFloor,isElementalFloor} from '../src/online/adventure/elementalLayout';
import {FLOOR_BGM,BGM_DEFS} from '../src/audio/config';
import specs from '../src/online/adventure/arcSpecs.json';

assert.equal(MAX_DUNGEON_FLOOR,101);
assert.ok(isElementalFloor(101)&&!isElementalFloor(102));
const layouts=new Set<string>(),sounds=new Set<string>();
const audio={noAudio:true};
let playing:string[]=[];
const scene={
 game:{config:{audio}},textures:{exists:()=>true},
 load:{audio:(key:string,path:string)=>{
  const raw=readFileSync('public/'+path);
  assert.equal(raw.toString('ascii',8,12),'WAVE');
  assert.ok(raw.length>50000);sounds.add(key);
 }},
 cache:{audio:{exists:(key:string)=>sounds.has(key)}},
 sound:{getAllPlaying:()=>playing.map(key=>({key})),play:(key:string)=>playing.push(key)},
} as unknown as Phaser.Scene;
for(let f=3;f<=101;f++){
 const cue=signatureCue(f);
 audio.noAudio=true;
 const count=sounds.size;
 preloadArcBurst(scene,f);
 assert.equal(sounds.size,count);
 audio.noAudio=false;
 preloadArcBurst(scene,f);
 playing=[];
 assert.equal(playSignature(scene,f,0),false);
 for(let n=0;n<2;n++)assert.ok(playSignature(scene,f,.2));
 assert.deepEqual(playing,[cue.key]);
 for(const name of Object.values(FLOOR_BGM[f])){
  const path=BGM_DEFS[name].path;
  assert.ok(path.includes('suno')&&readFileSync('public/'+path).length>500000);
 }
 if(f<51)continue;
 const plan=elementalFloor(f),spec=specs[f-31];
 assert.equal(plan.floor,f);
 layouts.add(plan.rows.join(''));
 for(const type of ['arena','sky','tiles','prop','event','burst','journey']){
  const raw=readFileSync('public/assets/online/arc50/'+type+f+'.webp');
  assert.equal(raw.toString('ascii',8,12),'WEBP');
 }
 for(const language of ['en','ko','zh-CN'] as const){
  for(const label of [spec.name,spec.bossName,spec.scoutName,spec.guardName,spec.door,spec.device,spec.quest,spec.skill,...plan.areas.map(p=>p.name)]){
   assert.ok(onlineLabel(label,language),language+' '+label);
  }
 }
}
assert.equal(layouts.size,51);
assert.equal(sounds.size,8);
console.log('PASS 51 unique layouts, labels, backgrounds, music files and eight muted signature cue tests');
