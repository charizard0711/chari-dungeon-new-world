import {voiceMarker} from './emotes';
import type Phaser from 'phaser';
import {actionSoundVolume} from './actionAudio';
import markers from './sfxMarkers.json';
import renewed from './seMarkers.json';

const selected:Partial<Record<keyof typeof markers,number[]>>=renewed;
const renewedPack='zero-combat-se-v2';
const root='assets/online/zero-sfx-v3/';
const pack='zero-combat-v3';
const weather=['','water','wind','lava','rain','wind','water','wind','wind','water','lava',
 'water','wind','water','wind','rain','water','wind','wind','wind','wind',
 'lava','wind','rain','lava','wind','water','lava','wind','rain','wind'];
const states=new WeakMap<Phaser.Scene,ReturnType<typeof createState>>();
function createState(){
 return {sounds:new Set<Phaser.Sound.BaseSound>(),previous:new Map<string,number>(),
   voiceAt:-Infinity,skillAt:-Infinity,remoteAt:-Infinity,elementAt:-Infinity,weaponAt:-Infinity,levelAt:-Infinity};
}
export function preloadZeroAudio(scene:Phaser.Scene,dungeon:boolean){
 if(scene.game.config.audio.noAudio||new URLSearchParams(location.search).get('mute')==='1')return;
 if(!scene.cache.audio.exists(pack))scene.load.audio(pack,root+'combat.mp3');
 if(!scene.cache.audio.exists(renewedPack))scene.load.audio(renewedPack,'assets/online/se-v1/combat-v2.wav');
 if(dungeon)for(const kind of ['rain','lava','water','wind']){
  if(!scene.cache.audio.exists(pack+kind))scene.load.audio(pack+kind,'assets/online/se-v1/weather/'+kind+'.wav');
 }
}

export function mountZeroAudio(scene:Phaser.Scene,currentFloor:()=>number){
 if(scene.game.config.audio.noAudio||new URLSearchParams(location.search).get('mute')==='1')return;
 const state=createState();
 states.set(scene,state);
 let loop:Phaser.Sound.BaseSound|undefined,previous='',last=-Infinity,previousLevel=-1;
 const stop=()=>{loop?.destroy();loop=undefined;previous=''};
 function update(){
  const now=scene.time.now;
  if(now-last<120)return;
  last=now;
  const level=actionSoundVolume(scene);
  if(!level&&previousLevel!==0){
   for(const sound of state.sounds)sound.destroy();
   state.sounds.clear();
  }
  const changed=previousLevel!==level;
  previousLevel=level;
  const kind=level?weather[currentFloor()]:'';
  if(kind===previous&&loop){
   if(changed)(loop as Phaser.Sound.WebAudioSound).setVolume(level*.21);
   return;
  }
  if(loop)stop();
  if(!kind||!scene.cache.audio.exists(pack+kind)||scene.sound.locked)return;
  loop=scene.sound.add(pack+kind,{loop:true,volume:level*.21});
  if(loop.play())previous=kind;else stop();
 }
 function hide(){if(document.hidden){stop();for(const s of state.sounds)s.destroy();state.sounds.clear()}}
 document.addEventListener('visibilitychange',hide);
 scene.events.on('update',update);
 scene.events.once('shutdown',()=>{
  stop();scene.events.off('update',update);document.removeEventListener('visibilitychange',hide);
  for(const s of state.sounds)s.destroy();
  state.sounds.clear();states.delete(scene);
 });
}

// The original sprite also serves as a fallback if the new pack is unavailable.
export function zeroCue(scene:Phaser.Scene,name:keyof typeof markers,gain=1,attack=false){
 const state=states.get(scene);
 if(!state)return false;
 const clip=scene.cache.audio.exists(renewedPack)?selected[name]:undefined;
 if(!clip&&!scene.cache.audio.exists(pack))return false;
 const volume=actionSoundVolume(scene)*gain;
 if(!volume||scene.sound.locked||state.sounds.size>=(attack?5:8))return true;
 if(name==='level'){
  if(scene.time.now-state.levelAt<700)return true;
  state.levelAt=scene.time.now;
 }
 const [start,duration]=clip??markers[name];
 const s=scene.sound.add(clip?renewedPack:pack);
 const dispose=()=>{state.sounds.delete(s);s.destroy()};
 state.sounds.add(s);
 s.once('complete',dispose);
 if(!s.addMarker({name,start,duration,config:{volume}})||!s.play(name))dispose();
 return true;
}
function variant(state:ReturnType<typeof createState>,kind:string,count:number){
 const previous=state.previous.get(kind);
 let n=1+Math.floor(Math.random()*(previous?count-1:count));
 if(previous&&n>=previous)n++;
 state.previous.set(kind,n);
 return (kind+n) as keyof typeof markers;
}
export function attackVoice(scene:Phaser.Scene,gender:string|undefined,skill:boolean){
 const state=states.get(scene);
 if(!state||!gender||!actionSoundVolume(scene))return;
 const now=scene.time.now;
 if(now<(skill?state.skillAt:state.voiceAt)||scene.sound.locked||state.sounds.size>=5)return;
 // A skill can follow a normal cry as soon as the longest sample finishes.
 state.skillAt=now+(skill?1100:800);
 state.voiceAt=now+1450+Math.random()*850;
 const id=skill?'skill':variant(state,'hit',3) as 'hit1'|'hit2'|'hit3';
 const {key,marker}=voiceMarker((scene as any).packet?.active??{gender},id,actionSoundVolume(scene)*.85);
 if(!scene.cache.audio.exists(key))return;
 const cry=scene.sound.add(key);
 const dispose=()=>{state.sounds.delete(cry);cry.destroy()};
 state.sounds.add(cry);cry.once('complete',dispose);
 if(!cry.addMarker(marker)||!cry.play(marker.name))dispose();
}
export function swingCue(scene:Phaser.Scene,type:string|undefined,local:boolean,gain=1,bowMode:'normal'|'town'|'skill'='normal'){
 const state=states.get(scene);
 if(!state||!type)return false;
 const kind=type==='dual_sword'||type==='twin_daggers'?'dual':type==='crossbow'?'bow':type;
 if(!Object.prototype.hasOwnProperty.call(markers,kind+'1'))return false;
 const now=scene.time.now;
 if(local){
  if(now-state.weaponAt<65)return true;
  state.weaponAt=now;
 }else{
  if(now-state.remoteAt<140||state.sounds.size>=3)return true;
  state.remoteAt=now;
 }
 const level=local ? .74 : .55*gain;
 if(type==='bow'&&bowMode!=='normal'){
  const key=bowMode==='town'?'online_weapon_bow':'se_weapon_bow';
  if(scene.cache.audio.exists(key)){
   const volume=actionSoundVolume(scene)*level;
   if(!volume||scene.sound.locked||state.sounds.size>=5)return true;
   const s=scene.sound.add(key,{volume});
   const dispose=()=>{state.sounds.delete(s);s.destroy()};
   state.sounds.add(s);
   s.once('complete',dispose);
   if(!s.play())dispose();
   return true;
  }
 }
 return zeroCue(scene,variant(state,kind,3),level,true);
}
export function spellCue(scene:Phaser.Scene,element:string){
 const state=states.get(scene);
 if(!state||(!scene.cache.audio.exists(renewedPack)&&!scene.cache.audio.exists(pack))||!(element==='fire'||element==='ice'||element==='thunder'))return false;
 if(scene.time.now-state.elementAt<320)return true;
 state.elementAt=scene.time.now;
 return zeroCue(scene,element,.65,true);
}
