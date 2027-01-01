import {preloadSovereign} from './sovereignPoses';
import type Phaser from 'phaser';
import type {AdventureSnapshot} from './types';

import {summit} from './arcThemes';
const early=['fire','thunder','dark','light','wind','light','water','fire','wind','fire','water','thunder','thunder','wind','fire','ice','dark','light'];
export function signatureCue(floor:number){
 const element=floor>=100?'final':floor>=21?summit[floor-21].element:early[floor-3];
 return {key:'arc100-'+element,path:'assets/online/arc100-sfx/'+element+'.wav'};
}
export function playSignature(scene:Phaser.Scene,floor:number,level:number){
 const {key}=signatureCue(floor);
 if(level<=0||!scene.cache.audio.exists(key))return false;
 if(!scene.sound.getAllPlaying().some(track=>track.key===key))scene.sound.play(key,{volume:level*.74});
 return true;
}
const key=(floor:number)=>'arc-burst-'+floor;
export function preloadArcBurst(scene:Phaser.Scene,floor:number){
 preloadSovereign(scene,floor);
 const cue=signatureCue(floor);
 if(!scene.game.config.audio.noAudio&&!scene.cache.audio.exists(cue.key))scene.load.audio(cue.key,cue.path);
 if(!scene.textures.exists(key(floor)))scene.load.image(key(floor),'assets/online/arc50/burst'+floor+'.webp');
}

// Pool just one active signature per room. The telegraph stays authoritative.
export function mountArcBurst(scene:Phaser.Scene,floor:number){
 type Warning=AdventureSnapshot['telegraphs'][number];
 const count=9;
 const motes=Array.from({length:count},()=>scene.add.image(0,0,key(floor)).setBlendMode('ADD')
   .setVisible(false).setDepth(40).setName('signature-'+floor));
 let cast:Warning|undefined,at=0;
 function play(w:Warning){
  if(!w.tiles.length||w.kind==='hit')return;
  at=scene.time.now;
  cast=w;
 }
 function update(visible:(x:number,y:number)=>boolean){
  if(!cast)return;
  const elapsed=scene.time.now-at;
  const major=cast.pattern===0||cast.pattern===3;
  const timeRing=floor===101&&cast.pattern===0;
  const span=timeRing?430:major?830:475;
  for(let i=0;i<count;i++){
   const m=motes[i];
   const cell=cast.tiles[Math.floor(i*cast.tiles.length/count)];
   const t=(elapsed-(i===0?0:19*i))/span;
   if(t<=0||t>=1||i>=cast.tiles.length||i>0&&!major||!visible(cell.x,cell.y)){m.setVisible(false);continue;}
   const wave=Math.sin(Math.PI*t),size=(timeRing?66:i===0?(major?196:106):73)*(.48+.75*Math.sqrt(t));
   const x=(cell.x+.5)*48,y=(cell.y+.5)*48;
   const drop=!timeRing&&floor%4===1?115*(1-t)**4:0;
   const fly=floor%4===2?34*t:0;
   m.setVisible(true).setPosition(x,y-8-drop-fly).setAlpha(wave*(i?.68:.86)).setDisplaySize(size,size)
    .setRotation((floor%2?1:-1)*(t-.4)*(floor%4===0?2.4:.28));
  }
  if(elapsed>span+count*19)cast=undefined;
 }
 return {play,update,destroy(){motes.forEach(m=>m.destroy());}};
}
