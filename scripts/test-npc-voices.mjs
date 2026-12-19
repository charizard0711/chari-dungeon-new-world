import assert from 'node:assert/strict';import fs from 'node:fs/promises';import ts from 'typescript';import {EventEmitter}from 'node:events';
const code=ts.transpileModule(await fs.readFile('src/online/npcVoices.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText.replace(/^import .*;\r?$/gm,'').replaceAll('export ','');let volume=.1,played=0,destroyed=0,now=10000;const oldNow=Date.now;Date.now=()=>now;const v=new Function('actionSoundVolume',code+';return {preloadNpcVoices,playNpcVoice,installNpcVoice};')(()=>volume);const events=new EventEmitter(),sounds=[];const scene={events,cache:{audio:{exists:()=>true}},registry:{get:()=>({seVolume:.2})},sound:{add:()=>{const s=new EventEmitter();s.play=()=>played++;s.stop=()=>{};s.destroy=()=>destroyed++;sounds.push(s);return s;}}};v.installNpcVoice(scene);v.playNpcVoice(scene,'guide');assert.equal(played,1);v.playNpcVoice(scene,'merchant');assert.equal(played,1,'rapid clicks do not queue');now+=1000;v.playNpcVoice(scene,'merchant');assert.equal(played,2);assert(destroyed>=1,'previous voice released');volume=0;events.emit('update');const count=played;now+=1000;v.playNpcVoice(scene,'guide');assert.equal(played,count,'mute suppresses voice');events.emit('shutdown');assert.equal(events.listenerCount('update'),0);Date.now=oldNow;
const assets=new Map();
v.preloadNpcVoices({cache:{audio:{exists:()=>false}},load:{audio:(key,url)=>assets.set(key,url)}});
for(const id of ['guide','merchant','barber','lottery','housing','forge','surveyor']){
 const mp3=['forge','barber','lottery','surveyor'].includes(id);
 const url=assets.get('npc_voice_'+id);
 assert.equal(url,'assets/online/npc-voices-v1/'+(mp3?id+'-el-v4.mp3':id==='merchant'?'merchant-nao-v3.wav':id+'-v2.wav'));
 const bytes=await fs.readFile('public/'+url);
 if(mp3){assert.equal(bytes.toString('ascii',0,3),'ID3');continue;}
 assert.equal(bytes.toString('ascii',0,4),'RIFF');
 assert.equal(bytes.toString('ascii',8,12),'WAVE');
}
console.log('PASS NPC greeting routing, overlap cleanup, click cooldown, mute suppression, shutdown and packaged NPC audio (no playback).');
