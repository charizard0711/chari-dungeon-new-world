import {actionSoundVolume} from './actionAudio';
const NPC_VOICES:Record<string,string>={
 guide:'guide-v2.wav',merchant:'merchant-nao-v3.wav',housing:'housing-v2.wav',
 forge:'forge-el-v4.mp3',lottery:'lottery-el-v4.mp3',barber:'barber-el-v4.mp3',surveyor:'surveyor-el-v4.mp3',
};
export function preloadNpcVoices(scene:any){
 for(const [id,file] of Object.entries(NPC_VOICES)){
  if(!scene.cache.audio.exists('npc_voice_'+id))scene.load.audio('npc_voice_'+id,`assets/online/npc-voices-v1/${file}`);
 }
}
let current:any,last=0;
export function stopNpcVoice(){current?.stop();current?.destroy();current=undefined;}
export function playNpcVoice(scene:any,id:string){if(!Object.prototype.hasOwnProperty.call(NPC_VOICES,id)||actionSoundVolume(scene)<=0||Date.now()-last<900||!scene.cache.audio.exists('npc_voice_'+id))return;last=Date.now();stopNpcVoice();const sound=scene.sound.add('npc_voice_'+id,{volume:Math.min(.65,(scene.registry.get('onlineAudio')?.seVolume??.2)*2)});current=sound;sound.once('complete',()=>{sound.destroy();if(current===sound)current=undefined;});sound.play();}
export function installNpcVoice(scene:any){const check=()=>{if(actionSoundVolume(scene)<=0)stopNpcVoice();};scene.events.on('update',check);scene.events.once('shutdown',()=>{stopNpcVoice();scene.events.off('update',check);});}
