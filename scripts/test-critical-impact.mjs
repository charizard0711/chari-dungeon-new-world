// Use ES module doubles for Phaser and audio. No audio device or network required.
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const compile=name=>ts.transpileModule(readFileSync('src/online/'+name+'.ts','utf8'),{
  compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020},
}).outputText.replace(/^import .*;\r?$/gm,'');
const source=['presentation','actionAudio','combatFeedback','criticalImpact'].map(compile).join('\n');
const {preloadCriticalImpact,mountCriticalImpact}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));

globalThis.document={hidden:false};
globalThis.location={search:''};
const sounds=[],assets=[],frames=new Set(),objects=new Set();
const settings={seOn:true,seVolume:.4};
class Visual {
  constructor(children=[]){this.children=children;this.visible=true;objects.add(this)}
  add(child){this.children.push(child)}
  setScale(){return this}
  setAngle(){return this}
  setAlpha(){return this}
  setDepth(){return this}
  setX(){return this}
  setPosition(){return this}
  setFrame(id){assert.ok(frames.has(id));return this}
  setVisible(on){this.visible=on;return this}
  setName(name){this.name=name;return this}
  destroy(){this.children.forEach(o=>o.destroy());objects.delete(this)}
}
const scene={
  time:{now:0},events:new EventEmitter(),game:{config:{audio:{noAudio:false}}},
  cameras:{main:{worldView:{width:480,height:250,left:0,right:480,top:0,bottom:250}}},
  registry:{get:()=>settings},sound:{mute:false,play:(key,cfg)=>sounds.push({key,...cfg})},
  add:{image:()=>new Visual(),container:(_x,_y,children)=>new Visual(children)},
  load:{image:(_key,path)=>assets.push(path),audio:(_key,path)=>assets.push(path)},
  textures:{exists:()=>false,get:()=>({has:name=>frames.has(name),add:name=>frames.add(name)})},
  cache:{audio:{exists:()=>false}},
};
preloadCriticalImpact(scene);
assert.equal(assets.length,2);
const [art,wav]=assets.map(file=>readFileSync('public/'+file));
assert.equal(art.toString('ascii',8,12),'WEBP');
assert.equal(wav.toString('ascii',8,12),'WAVE');
assert.equal(wav.readUInt32LE(40),wav.length-44);
assert.equal(wav.readUInt32LE(24),44100);
const samples=new Int16Array(wav.buffer,wav.byteOffset+44,(wav.length-44)/2);
assert.ok(samples.length/44100<.6);
const peak=samples.reduce((a,b)=>Math.max(a,Math.abs(b)),0);
assert.ok(peak>16000&&peak<29000);
assert.equal(samples[0],0);
assert.equal(samples.at(-1),0);
const missingArt=mountCriticalImpact(scene);
assert.equal(missingArt.hit(12,120,120),false,'request normal damage number if the atlas failed to load');
missingArt.destroy();
scene.textures.exists=scene.cache.audio.exists=()=>true;
const fx=mountCriticalImpact(scene);
fx.hit(0,100,100);fx.hit(24,955,100);
assert.equal(objects.size,0);
assert.equal(fx.hit(105,120,120),true);
assert.equal(sounds.length,1);
assert.ok(sounds[0].volume>0&&sounds[0].volume<=settings.seVolume*.5);
for(let i=0;i<150;i++)fx.hit(151,120,120);
assert.equal(sounds.length,1,'overlapping cues are debounced');
assert.equal(scene.events.listenerCount('update'),1);
assert.equal([...objects].filter(o=>o.name==='critical-number').length,8);
assert.equal([...objects].filter(o=>o.name==='critical-flare').length,8);
for(let t=0;t<1000;t+=23)scene.events.emit('update',t);
assert.equal(scene.events.listenerCount('update'),0);
assert.equal([...objects].filter(o=>o.name&&o.visible).length,0);
scene.time.now=1100;
for(const mode of ['mute','disabled','url','hidden','noAudio','remote','on']){
  scene.sound.mute=mode==='mute';
  settings.seOn=mode!=='disabled';
  globalThis.location.search=mode==='url'?'?mute=1':'';
  globalThis.document.hidden=mode==='hidden';
  scene.game.config.audio.noAudio=mode==='noAudio';
  fx.hit(8,100,112,mode!=='remote');
  assert.equal(sounds.length,mode==='on'?2:1,mode);
}
fx.destroy();fx.destroy();fx.hit(72,122,152);
assert.equal(scene.events.listenerCount('update'),0);
assert.equal(objects.size,0);
console.log('PASS critical impact assets, 150 hit burst, cleanup, mute, volume, remote and visibility guards. No audio played.');
