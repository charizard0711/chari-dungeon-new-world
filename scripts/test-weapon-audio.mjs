import fs from 'node:fs/promises';import ts from 'typescript';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const transpile=async path=>ts.transpileModule(await fs.readFile(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText.replace(/^import .*;\r?$/gm,'');
const base=await transpile('src/online/presentation.ts'),weapon=await transpile('src/online/weaponAudio.ts');const {weaponSound,playTownWeaponSound,WEAPON_AUDIO}=await import(`data:text/javascript;base64,${Buffer.from(base+'\n'+weapon).toString('base64')}`);
const calls=[],settings={seOn:true,seVolume:.5},scene={registry:{get:()=>settings},sound:{mute:false,play:(key,options)=>calls.push({key,...options})},game:{config:{audio:{noAudio:false}}},cache:{audio:{exists:()=>true}}};globalThis.location={search:''};
for(const type of ['dagger','longsword','lance','katana','dual_sword','twin_daggers','greatsword','bow','handgun']){playTownWeaponSound(scene,type);assert.equal(calls.at(-1).key,'online_weapon_'+weaponSound(type));assert.ok(Math.abs(calls.at(-1).volume-(type==='handgun'?.21:.09))<.00001);}const n=calls.length;playTownWeaponSound(scene);assert.equal(calls.length,n);
for(const guard of ['url','noAudio','mute','seOff']){location.search=guard==='url'?'?mute=1':'';scene.game.config.audio.noAudio=guard==='noAudio';scene.sound.mute=guard==='mute';settings.seOn=guard!=='seOff';for(const type of ['greatsword','bow','handgun','longsword'])playTownWeaponSound(scene,type);assert.equal(calls.length,n);}
const sources=JSON.parse(await fs.readFile('docs/se-v1-sources.json','utf8'));
for(const path of Object.values(WEAPON_AUDIO)){
 const a=await fs.readFile('public/'+path);
 assert.equal(createHash('sha256').update(a).digest('hex'),sources[path.split('/se-v1/')[1]].sha256);
}
console.log('PASS: weapon type routing, current volume and all mute guards (mock playback only); all renewed samples verified.');
