import {mapMessages} from '../mapMessages';
import type Phaser from 'phaser';
import {actionSoundVolume} from '../actionAudio';
import {voices} from './noxScript';
export function preloadRamilVoices(scene:Phaser.Scene){
 if(scene.game.config.audio.noAudio)return;
 for(const key of Object.keys(voices)){
  const id='ramil_line_'+key;
  if(!scene.cache.audio.exists(id))scene.load.audio(id,'assets/online/nox/'+key+'.mp3');
 }
}
export function mountVoices(scene:any){
 const messages=mapMessages(scene);
 let track:Phaser.Sound.WebAudioSound|Phaser.Sound.HTML5AudioSound|undefined,until=0;
 const seen=new Set<string>();
 function stop(){track?.destroy();track=undefined;messages.clear('speech');until=0}
 function say(key:keyof typeof voices,stamp:number,now:number){
  if(now<stamp||now-stamp>800||seen.has(key+stamp))return;
  seen.add(key+stamp);stop();
  const [text,duration]=voices[key];
  messages.show('speech',text,key==='black'||key==='red'?'#ff7c84':'#b4ffed',0);
  until=now+duration*1000+230;
  const volume=actionSoundVolume(scene);
  const id='ramil_line_'+key;
  if(!scene.preview&&volume>0&&scene.cache.audio.exists(id)){
   track=scene.sound.add(id,{volume});
   track?.play();
  }
 }
 function update(now:number){
  if(!until)return;
  if(now>=until){stop();return}
  track?.setVolume(actionSoundVolume(scene));
 }
 return {say,update,stop,destroy(){stop()}};
}
