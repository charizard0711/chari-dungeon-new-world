import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {EMOTES,emoteFrame,voiceMarker,emoteText,speakEmote,setEmoteVoice,preloadEmoteVoices,installEmoteVoice,emoteVoiceKey,emoteVoicePath} from '../src/online/emotes';
for(const [i,race] of ['human','drake','lunar','prism','shade'].entries()){
 for(const gender of ['male','female']){
  const who={race,gender},n=i+(gender==='female'?5:0);
  for(const e of EMOTES){
   assert.equal(emoteFrame(e.id,who)%10,n);
   assert.equal(voiceMarker(who,e.id,1).key,emoteVoiceKey(n));
  }
  for(const hit of ['hit1','hit2','hit3','skill'] as const)assert.equal(voiceMarker(who,hit,1).key,emoteVoiceKey(n));
 }
}
const saved=new Map<string,string>(),played:any[]=[],loaded:any[]=[],visibility=new EventEmitter();let now=10000;
const originalNow=Date.now;Date.now=()=>now;
Object.assign(globalThis,{localStorage:{getItem:(k:string)=>saved.get(k),setItem:(k:string,v:string)=>saved.set(k,v)},location:{search:'?mute=1'},document:{hidden:false,addEventListener:(e:string,f:any)=>visibility.on(e,f),removeEventListener:(e:string,f:any)=>visibility.off(e,f)}});
const settings={seOn:true,seVolume:.2};const cache=new Set<string>();
class Clip extends EventEmitter {stopped=false;destroyed=false;volume:number;constructor(public key:string,config:any){super();this.volume=config.volume;}addMarker(){return true;}play(){played.push(this);return true;}stop(){this.stopped=true;}destroy(){this.destroyed=true;}setVolume(v:number){this.volume=v;}}
const scene:any={registry:{get:()=>settings},cache:{audio:{exists:(key:string)=>cache.has(key)}},load:{audio:(key:string,path:string)=>loaded.push({key,path})},events:new EventEmitter(),sound:{mute:false,add:(key:string,config:any)=>new Clip(key,config)},game:{config:{audio:{noAudio:false}}}};
const hello='【エモート】こんにちは！';
assert.equal(new Set(EMOTES.map(e=>e.id)).size,12);assert.equal(emoteText(hello),'こんにちは！');assert.equal(emoteText('普通のチャット'),'普通のチャット');
preloadEmoteVoices(scene);assert.equal(loaded.length,0);location.search='';
preloadEmoteVoices(scene);assert.equal(loaded.length,10);for(let i=0;i<10;i++){assert.ok(loaded.some(v=>v.key===emoteVoiceKey(i)&&v.path===emoteVoicePath(i)));cache.add(emoteVoiceKey(i));}location.search='?mute=1';
preloadEmoteVoices(scene);assert.equal(loaded.length,10,'reuse cached assets on re-entry');installEmoteVoice(scene);
speakEmote(scene,hello);assert.equal(played.length,0,'mute URL');location.search='';
scene.game.config.audio.noAudio=true;speakEmote(scene,hello);assert.equal(played.length,0);scene.game.config.audio.noAudio=false;
scene.sound.mute=true;speakEmote(scene,hello);assert.equal(played.length,0);scene.sound.mute=false;
settings.seOn=false;speakEmote(scene,hello);assert.equal(played.length,0);settings.seOn=true;
settings.seVolume=0;speakEmote(scene,hello);assert.equal(played.length,0);settings.seVolume=.2;
setEmoteVoice(false);speakEmote(scene,hello);assert.equal(played.length,0);setEmoteVoice(true);
speakEmote(scene,'普通のチャット');assert.equal(played.length,0);
cache.delete(emoteVoiceKey(0));speakEmote(scene,hello);assert.equal(played.length,0,'missing clip fails silently');cache.add(emoteVoiceKey(0));
speakEmote(scene,hello);assert.equal(played.length,1);assert.equal(played[0].key,emoteVoiceKey(0));assert.equal(played[0].volume,.4);
now+=2000;speakEmote(scene,hello);assert.equal(played.length,1,'do not overlap or queue');
settings.seVolume=.1;scene.events.emit('update');assert.equal(played[0].volume,.2);
setEmoteVoice(false);assert.ok(played[0].stopped&&played[0].destroyed);setEmoteVoice(true);
speakEmote(scene,hello);assert.equal(played.length,2);played[1].emit('complete');assert.ok(played[1].destroyed);
speakEmote(scene,hello);assert.equal(played.length,2,'cooldown');now+=2000;
speakEmote(scene,hello);document.hidden=true;visibility.emit('visibilitychange');assert.ok(played[2].stopped&&played[2].destroyed);document.hidden=false;now+=2000;
speakEmote(scene,hello);scene.sound.mute=true;scene.events.emit('update');assert.ok(played[3].stopped);scene.sound.mute=false;now+=2000;
speakEmote(scene,hello);scene.events.emit('shutdown');assert.ok(played[4].stopped&&played[4].destroyed);assert.equal(scene.events.listenerCount('update'),0);assert.equal(visibility.listenerCount('visibilitychange'),0);
Date.now=originalNow;console.log('PASS 12 fixed clips, cache reuse, mute/settings, overlap/cooldown, completion and scene cleanup (mock audio only)');
