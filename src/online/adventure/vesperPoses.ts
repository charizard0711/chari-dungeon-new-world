import type Phaser from 'phaser';

// Each frame contains the complete painting, including the hands and blade.
// Rows 0–5 face forward, rows 6–7 face left, row 8 faces away.
export const VESPER_POSES='vesper_united_v1';
const FRAME_WIDTH=664, FRAME_HEIGHT=432, SOLE=368;
export function preloadVesperPoses(scene:Phaser.Scene){
 if(!scene.textures.exists(VESPER_POSES)){
  scene.load.spritesheet(VESPER_POSES,'assets/online/vesper-united-v1/poses.webp',{
   frameWidth:FRAME_WIDTH,frameHeight:FRAME_HEIGHT
  });
 }
}

export const VESPER_LAND_MS=2750;
const opening:readonly [number,number][] = [
 [0,14],[2550,12],[VESPER_LAND_MS,16],[2850,17],[3350,22],[3650,15],[3900,9],[4070,7],[4230,0],
 [6500,6],[6610,27],[6700,24],[6810,25],[6970,30],[7170,26],[7470,30],[7510,31],[7545,32],[7575,27],[7605,33],[7630,28],[7660,34],[7700,29],
 [7940,34],[8010,28],[8080,35],[8160,33],[8240,9],[8300,7],[8360,6],
 [8460,7],[8530,8],[8600,9],[8690,12],[8790,13],[8890,11],[9050,14],
 [9490,11],[9540,13],[9580,12],[9620,18],[9650,15],[9670,16],[9725,22],[9770,17],[9810,23],
 [10290,17],[10550,22],[11200,16],[12500,15],[12600,9],[12680,8],[12770,7],[12850,6],[13000,0]
]
const strideFrames=[[0,1,2,1,3,4,5,4],[36,37,38,39,40,41],[36,37,38,39,40,41],[48,49,48,50]];
export function walkPose(direction:number,phase=0){
 const frames=strideFrames[direction];
 return frames[Math.floor(phase*frames.length)%frames.length];
}
export function openingPose(ms:number){
 for(let i=opening.length-1;i>=0;i--)if(ms>=opening[i][0])return opening[i][1];
 return 0;
}

// Map the cinematic's long wind-up onto the combat strike and recovery windows.
export function attackPose(direction:number,age:number,strike:number,duration:number){
 const windup=age/strike,follow=(age-strike)/(duration-strike);
 if(direction===0)return openingPose(age<strike?6500+windup*1075:7575+follow*795);
 if(direction===3)return age<strike?51:follow<.18?52:follow<.7?53:48;
 return age<strike?(windup<.16?42:windup<.45?43:44):follow<.14?45:follow<.58?46:47;
}

export function showVesperPose(body:Phaser.GameObjects.Image,frame:number,flip=false,scale=.304){
 if(body.texture.key!==VESPER_POSES||Number(body.frame.name)!==frame){
  body.setTexture(VESPER_POSES,frame);
 }
 body.setOrigin(.5,SOLE/FRAME_HEIGHT).setFlipX(flip).setScale(scale/.855);
 // Keep the original 138 × 151 world-space target despite the transparent sword margins.
 if(body.input&&!body.input.customHitArea){
  const w=138/body.scaleX,h=151/body.scaleY;
  body.input.hitArea.setTo((FRAME_WIDTH-w)/2,SOLE-.91*h,w,h);
  body.input.customHitArea=true;
 }
}
