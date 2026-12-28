import type Phaser from 'phaser';
import {actionSoundVolume} from '../actionAudio';
import {effectCues,effects,type Cue} from './ramilCues';

export function preloadRamilEffects(scene:Phaser.Scene){
 if(scene.game.config.audio.noAudio)return;
 for(let i=0;i<4;i++){
  const key='ramil_stride_'+i;
  if(!scene.cache.audio.exists(key))scene.load.audio(key,'assets/online/footsteps-v1/ramil-'+i+'.wav');
 }
 for(const fx of effects)if(fx!=='stride'&&!scene.cache.audio.exists('ramil_'+fx))
  scene.load.audio('ramil_'+fx,'assets/online/se-v1/ramil/'+fx+'.wav');
}

const tracks=[1,2,3,4].map(effectCues);
export function mountRamilEffects(scene:Phaser.Scene){
 let epoch=-1,next=0,lastHeal=-1,stride=0;
 const active=new Map<Phaser.Sound.BaseSound,number>();
 function play({fx,level,pan,rate}:Cue){
  const volume=actionSoundVolume(scene)*level;
  if(!volume)return;
  const key=fx==='stride'?'ramil_stride_'+stride:'ramil_'+fx;
  if(!scene.cache.audio.exists(key))return;
  if(fx==='stride')stride=(stride+1)%4;
  const sound=scene.sound.add(key,{volume,pan,rate});
  active.set(sound,level);
  const done=()=>{if(active.delete(sound))sound.destroy()};
  sound.once('complete',done);
  if(!sound.play())done();
 }
 function stop(){
  active.forEach((_,sound)=>sound.destroy());
  active.clear();
 }
 return {stop,cue:(fx:Cue['fx'])=>play({fx,at:0,level:.48,pan:0,rate:1}),recall:()=>play({fx:'recall',at:0,level:.58,pan:0,rate:1}),
  step:(alternate:boolean)=>play({fx:'stride',at:0,level:.16,pan:0,rate:alternate?1.01:.99}),
  update(now:number,healAt?:number,start?:number,count=0,sceneTime?:number){
  if(active.size){
   const gain=actionSoundVolume(scene);
   if(!gain)stop();
   else active.forEach((level,sound)=>{(sound as Phaser.Sound.WebAudioSound).setVolume(gain*level)});
  }
  if(healAt&&healAt!==lastHeal&&now>=healAt){
   lastHeal=healAt;
   if(now-healAt<700)play({fx:'blessing',at:0,level:.35,pan:0,rate:1});
  }
  if(start===undefined||count<1)return;
  if(epoch!==start){epoch=start;next=0}
  const timeline=tracks[Math.min(4,count)-1],t=sceneTime??17+(now-start)/1000;
  while(next<timeline.length&&timeline[next].at<=t){
   const cue=timeline[next++];
   if(t-cue.at<.32)play(cue);
  }
 }};
}
