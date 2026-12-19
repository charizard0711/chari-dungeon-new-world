import voices from './raceVoices.json';
import {races,raceOf} from './races';
type Speaker={race?:string;gender?:string}|null|undefined;
export const speakerIndex=(p:Speaker)=>races.indexOf(raceOf(p?.race))+(p?.gender==='female'?5:0);
export const emoteVoiceKey=(n:number)=>'race-voice-'+n;
export const emoteVoicePath=(n:number)=>'online/race-voices/'+n+'.mp3';
export function voiceMarker(p:Speaker,name:keyof typeof voices[number]['clips'],volume:number){
 const n=speakerIndex(p),[start,duration]=voices[n].clips[name];
 return {key:emoteVoiceKey(n),marker:{name,start,duration,config:{volume}}};
}
export const EMOTES=[
 {id:'morning',label:'おはよう！',icon:'☀'}, {id:'hello',label:'こんにちは！',icon:'✋'},
 {id:'evening',label:'こんばんは！',icon:'☾'}, {id:'thanks',label:'ありがとう！',icon:'♡'},
 {id:'please',label:'よろしくね！',icon:'✧'}, {id:'goodjob',label:'おつかれさま！',icon:'☕'},
 {id:'sorry',label:'ごめんね！',icon:'🙏'}, {id:'yes',label:'了解！',icon:'✓'},
 {id:'wait',label:'ちょっと待ってね！',icon:'⌛'}, {id:'go',label:'行こう！',icon:'➜'},
 {id:'nice',label:'やったー！',icon:'★'}, {id:'bye',label:'またね！',icon:'✋'},
] as const;
export function emoteFromMessage(message:string){return EMOTES.find(e=>message===`【エモート】${e.label}`);}
export function emoteText(message:string){return emoteFromMessage(message)?.label??message;}
export function emoteVoiceEnabled(){return localStorage.getItem('zero-emote-voice')!=='off';}
export function setEmoteVoice(enabled:boolean){localStorage.setItem('zero-emote-voice',enabled?'on':'off');if(!enabled)stopEmoteVoice();}
let lastSpoken=-Infinity;
let currentVoice:{scene:any;sound:any;gain:number}|undefined;
function stopEmoteVoice(scene?:any){if(currentVoice&&(!scene||currentVoice.scene===scene)){const voice=currentVoice;currentVoice=undefined;voice.sound.stop();voice.sound.destroy();}}
function canSpeak(scene:any){const audio=scene.registry.get('onlineAudio');return emoteVoiceEnabled()&&audio?.seOn&&audio.seVolume>0&&!scene.sound.mute&&!scene.game.config.audio.noAudio&&new URLSearchParams(location.search).get('mute')!=='1'&&!document.hidden;}
export function preloadEmoteVoices(scene:any){
 if(scene.game.config.audio.noAudio||new URLSearchParams(location.search).get('mute')==='1')return;
 voices.forEach((_,i)=>{if(!scene.cache.audio.exists(emoteVoiceKey(i)))scene.load.audio(emoteVoiceKey(i),emoteVoicePath(i))});
}
/** Stop a clip immediately on mute, voice-off, hidden tab, or leaving the scene. */
export function installEmoteVoice(scene:any){
 const sync=()=>{const voice=currentVoice;if(!voice||voice.scene!==scene)return;if(!canSpeak(scene))stopEmoteVoice(scene);else voice.sound.setVolume(Math.min(1,scene.registry.get('onlineAudio').seVolume*2)*voice.gain);};
 document.addEventListener('visibilitychange',sync);scene.events.on('update',sync);
 scene.events.once('shutdown',()=>{stopEmoteVoice(scene);scene.events.off('update',sync);document.removeEventListener('visibilitychange',sync);});
}
/** Play only fixed, locally hosted greeting clips. Never speak chat text or queue voices. */
export function speakEmote(scene:any,message:string,speaker:Speaker=scene.packet?.active,gain=1){
 const emote=emoteFromMessage(message);if(!gain||!emote||!canSpeak(scene)||currentVoice)return;
 const now=Date.now(),{key,marker}=voiceMarker(speaker,emote.id,Math.min(1,scene.registry.get('onlineAudio').seVolume*2)*gain);if(now-lastSpoken<1800||!scene.cache.audio.exists(key))return;
 const sound=scene.sound.add(key,{volume:Math.min(1,scene.registry.get('onlineAudio').seVolume*2)*gain}),voice={scene,sound,gain};currentVoice=voice;
 sound.once('complete',()=>{if(currentVoice===voice)currentVoice=undefined;sound.destroy();});
 if(sound.addMarker(marker)&&sound.play(marker.name))lastSpoken=now;else stopEmoteVoice(scene);
}

export const EMOTE_ART='online/race-emotes.webp';
export function emoteById(id:string){return EMOTES.find(e=>e.id===id);}
export function emoteFrame(id:string,p:Speaker){
 const expression=['thanks','goodjob','nice'].includes(id)?1:['sorry','wait'].includes(id)?2:['yes','go'].includes(id)?3:0;
 return expression*10+speakerIndex(p);
}
export function emoteArt(id:string,p:Speaker){
 const i=emoteFrame(id,p),art=document.createElement('span');
 art.className='zero-emote-art';art.setAttribute('aria-hidden','true');
 art.style.backgroundImage="url('"+new URL(EMOTE_ART,document.baseURI).href+"')";
 art.style.backgroundSize='500% 800%';
 art.style.backgroundPosition=(i%5)*25+'% '+Math.floor(i/5)*100/7+'%';
 return art;
}
export function prepareEmoteArt(scene:any){
 const texture=scene.textures.get('online_emotes_v1');
 if(!texture||texture.has('emote-0'))return;
 for(let i=0;i<40;i++)texture.add('emote-'+i,0,i%5*160,Math.floor(i/5)*192,160,192);
}
