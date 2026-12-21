import {actionSoundVolume} from '../actionAudio';
const voices={
 "intro": [
  "ラミルです。後ろは私に任せてください！",
  2.965333333333333,
  "VOICEVOX:雨晴はう"
 ],
 "sweep": [
  "剣を引いたら横なぎです。離れて！",
  2.474666666666667,
  "VOICEVOX:雨晴はう"
 ],
 "heal": [
  "私が回復します！",
  1.4186666666666667,
  "VOICEVOX:雨晴はう"
 ],
 "stab": [
  "剣を振り上げたら、床が崩れます！",
  2.570666666666667,
  "VOICEVOX:雨晴はう"
 ],
 "second": [
  "大丈夫、まだ支えられます！",
  2.144,
  "VOICEVOX:雨晴はう"
 ],
 "win": [
  "やりましたね！　……えっ？",
  1.44,
  "VOICEVOX:雨晴はう"
 ],
 "who": [
  "みんな、右から来ます！",
  1.8666666666666667,
  "VOICEVOX:雨晴はう"
 ],
 "warn": [
  "動けないんですか？　今、助けに……！",
  2.9226666666666667,
  "VOICEVOX:雨晴はう"
 ],
 "praise": [
  "よくやった。",
  1.0133333333333334,
  "VOICEVOX:麒ヶ島宗麟"
 ]
} as const;
export function mountVoices(scene:any){
 const cam=scene.cameras.main;
 const caption=scene.add.text(0,0,'',{fontFamily:'Meiryo,sans-serif',fontSize:'18px',fontStyle:'bold',stroke:'#070c15',strokeThickness:4,backgroundColor:'#091526ee',padding:{x:12,y:5},resolution:2})
  .setScrollFactor(0).setOrigin(.5,1).setDepth(2210).setVisible(false);
 const credit=scene.add.text(0,0,'',{fontFamily:'Meiryo,sans-serif',fontSize:'11px',stroke:'#060617',strokeThickness:3,resolution:2})
  .setScrollFactor(0).setOrigin(.5,1).setDepth(2210).setVisible(false);
 let track:HTMLAudioElement|undefined,until=0;
 const seen=new Set<string>();
 function stop(){track?.pause();track=undefined;caption.setVisible(false);credit.setVisible(false);until=0}
 function say(key:keyof typeof voices,stamp:number,now:number){
  if(scene.preview||now<stamp||now-stamp>800||seen.has(key+stamp))return;
  seen.add(key+stamp);stop();
  const [text,duration,by]=voices[key];
  caption.setText(text).setColor(key==='praise'?'#ff7c84':'#b4ffed').setVisible(true);
  credit.setText(by).setVisible(true);
  until=now+duration*1000+230;
  const volume=actionSoundVolume(scene);
  if(volume>0){
   track=new Audio('assets/online/ramil-v1/'+key+'.wav');
   track.volume=Math.min(1,volume);
   void track.play().catch(()=>{});
  }
 }
 function update(now:number){
  if(!until)return;
  if(now>=until){stop();return}
  if(track)track.volume=Math.min(1,actionSoundVolume(scene));
  const scale=Math.min(1,(cam.width-24)/caption.width)/cam.zoom;
  caption.setPosition(cam.width/2,cam.height/2+(cam.height/2-32)/cam.zoom).setScale(scale);
  credit.setPosition(cam.width/2,cam.height/2+(cam.height/2-15)/cam.zoom).setScale(1/cam.zoom);
 }
 return {say,update,stop,destroy(){stop();caption.destroy();credit.destroy()}};
}
