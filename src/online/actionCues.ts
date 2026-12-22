import {SE_DEFS} from '../audio/config';
import type Phaser from 'phaser';
import {actionSoundVolume} from './actionAudio';
const cues=['weapon','shield','cloth','slot','blocked','panel','coins','arrival'] as const;
export function loadCues(scene:Phaser.Scene){
 for(const id of cues)if(!scene.cache.audio.exists('action-'+id))scene.load.audio('action-'+id,id==='panel'?SE_DEFS.click.path:'assets/online/se-v1/actions/'+id+'.wav');
}
export function cue(scene:Phaser.Scene,id:typeof cues[number]){
 const volume=actionSoundVolume(scene);
 if(volume>0&&!scene.sound.locked&&scene.cache.audio.exists('action-'+id))scene.sound.play('action-'+id,{volume});
}
export function proximity(scene:any,id?:string){
 if(!id||id===scene.packet.active?.id)return 1;
 const p=scene.packet.players.find((v:any)=>v.character_id===id);
 if(!p)return 0;
 const d=Math.hypot(p.x-scene.player.x,p.y-scene.player.y);
 return Math.max(0,Math.min(1,(14-d)/12))**2;
}
