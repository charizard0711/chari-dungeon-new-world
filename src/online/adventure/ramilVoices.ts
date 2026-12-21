import type Phaser from 'phaser';
import {actionSoundVolume} from '../actionAudio';
const voices={
 "intro": [
  "ラミルです。後ろは私に任せてください！",
  3.171,
  "ElevenLabs · Suzu"
 ],
 "sweep": [
  "剣を引いたら横なぎです。離れて！",
  2.991,
  "ElevenLabs · Suzu"
 ],
 "heal": [
  "私が回復します！",
  1.651,
  "ElevenLabs · Suzu"
 ],
 "stab": [
  "剣を振り上げたら、床が崩れます！",
  2.827,
  "ElevenLabs · Suzu"
 ],
 "second": [
  "大丈夫、まだ支えられます！",
  2.498,
  "ElevenLabs · Suzu"
 ],
 "win": [
  "やりましたね！　……えっ？",
  2.026,
  "ElevenLabs · Suzu"
 ],
 "who": [
  "みんな、右から来ます！",
  1.857,
  "ElevenLabs · Suzu"
 ],
 "warn": [
  "動けないんですか？　今、助けに……！",
  3.211,
  "ElevenLabs · Suzu"
 ],
 "praise": [
  "よくやった。",
  0.94,
  "ElevenLabs · Akio shima"
 ]
} as const;
export function preloadRamilVoices(scene:Phaser.Scene){
 if(scene.game.config.audio.noAudio)return;
 for(const key of Object.keys(voices)){
  if(!scene.cache.audio.exists('ramil_line_'+key))scene.load.audio('ramil_line_'+key,'assets/online/ramil-v2/'+key+'.wav');
 }
}
export function mountVoices(scene:any){
 const cam=scene.cameras.main;
 const caption=scene.add.text(0,0,'',{fontFamily:'Meiryo,sans-serif',fontSize:'18px',fontStyle:'bold',stroke:'#070c15',strokeThickness:4,backgroundColor:'#091526ee',padding:{x:12,y:5},resolution:2})
  .setScrollFactor(0).setOrigin(.5,1).setDepth(2210).setVisible(false);
 const credit=scene.add.text(0,0,'',{fontFamily:'Meiryo,sans-serif',fontSize:'11px',stroke:'#060617',strokeThickness:3,resolution:2})
  .setScrollFactor(0).setOrigin(.5,1).setDepth(2210).setVisible(false);
 let track:Phaser.Sound.WebAudioSound|Phaser.Sound.HTML5AudioSound|undefined,until=0;
 const seen=new Set<string>();
 function stop(){track?.destroy();track=undefined;caption.setVisible(false);credit.setVisible(false);until=0}
 function say(key:keyof typeof voices,stamp:number,now:number){
  if(scene.preview||now<stamp||now-stamp>800||seen.has(key+stamp))return;
  seen.add(key+stamp);stop();
  const [text,duration,by]=voices[key];
  caption.setText(text).setColor(key==='praise'?'#ff7c84':'#b4ffed').setVisible(true);
  credit.setText(by).setVisible(true);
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
  const scale=Math.min(1,(cam.width-24)/caption.width)/cam.zoom;
  caption.setPosition(cam.width/2,cam.height/2+(cam.height/2-32)/cam.zoom).setScale(scale);
  credit.setPosition(cam.width/2,cam.height/2+(cam.height/2-15)/cam.zoom).setScale(1/cam.zoom);
 }
 return {say,update,stop,destroy(){stop();caption.destroy();credit.destroy()}};
}
