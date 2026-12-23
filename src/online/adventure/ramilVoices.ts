import {mapMessages} from '../mapMessages';
import type Phaser from 'phaser';
import {actionSoundVolume} from '../actionAudio';
const voices={
 "intro": [
  "ラミルです。後ろは私に任せてください！",
  3.171
 ],
 "sweep": [
  "剣を引いたら横なぎです。離れて！",
  2.991
 ],
 "heal": [
  "私が回復します！",
  1.651
 ],
 "stab": [
  "剣を振り上げたら、床が崩れます！",
  2.827
 ],
 "second": [
  "大丈夫、まだ支えられます！",
  2.498
 ],
 "win": [
  "やりましたね！　……えっ？",
  2.026
 ],
 "who": [
  "みんな、右から来ます！",
  1.857
 ],
 "warn": [
  "動けないんですか？　今、助けに……！",
  3.211
 ],
 "praise": [
  "よくやった。",
  1.57
 ]
} as const;
export function preloadRamilVoices(scene:Phaser.Scene){
 if(scene.game.config.audio.noAudio)return;
 for(const key of Object.keys(voices)){
  if(!scene.cache.audio.exists('ramil_line_'+key))scene.load.audio('ramil_line_'+key,'assets/online/ramil-v2/'+(key==='praise'?'praise-a2-single.wav':key+'.wav'));
 }
}
export function mountVoices(scene:any){
 const messages=mapMessages(scene);
 let track:Phaser.Sound.WebAudioSound|Phaser.Sound.HTML5AudioSound|undefined,until=0;
 const seen=new Set<string>();
 function stop(){track?.destroy();track=undefined;messages.clear('speech');until=0}
 function say(key:keyof typeof voices,stamp:number,now:number){
  if(scene.preview||now<stamp||now-stamp>800||seen.has(key+stamp))return;
  seen.add(key+stamp);stop();
  const [text,duration]=voices[key];
  messages.show('speech',text,key==='praise'?'#ff7c84':'#b4ffed',0);
  until=now+duration*1000+230;
  const volume=actionSoundVolume(scene);
  const id='ramil_line_'+key;
  if(volume>0&&scene.cache.audio.exists(id)){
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
