import type Phaser from 'phaser';

export const VESPER_POSES='vesper_united_v2';
const FRAME_WIDTH=664, FRAME_HEIGHT=464, SOLE=416;
export function preloadVesperPoses(scene:Phaser.Scene){
 if(!scene.textures.exists(VESPER_POSES)){
  scene.load.spritesheet(VESPER_POSES,'assets/online/vesper-united-v2/poses.webp',{
   frameWidth:FRAME_WIDTH,frameHeight:FRAME_HEIGHT
  });
 }
}

export const VESPER_LAND_MS=2750;
export const INTRO_SLASH_MS=7575, INTRO_STAB_MS=9670;
type Timeline=readonly (readonly [number,number])[];
function sample(t:number,keys:Timeline){
 for(let i=keys.length-1;i>0;i--)if(t>=keys[i][0])return keys[i][1];
 return keys[0][1];
}

// 0 guard, 1–3 descent, 4–12 point-down thrust, 13–22 sweep,
// 23–34 marching, 35–42 profile, 43–46 rear. Mirror the profile for right.
const landing:Timeline=[
 [0,1],[2605,2],[2693,3],[2750,11],[2814,12],[3470,11],[3655,10],
 [3780,7],[3850,6],[3935,5],[4030,4],[4220,0]
];
// Times relative to contact so the opening and both HP checkpoints share the same stab.
const plunge:Timeline=[
 [-1550,0],[-1270,4],[-1170,5],[-1060,6],[-945,7],[-820,8],[-620,9],
 [-116,8],[-62,7],[-35,10],[0,11],[65,12],[1250,11],[1460,10],
 [1610,7],[1680,6],[1750,5],[1840,4],[1960,0]
];
export function stabPose(sinceImpact:number){return sample(sinceImpact,plunge)}

// The blade faces the viewer at phase 1, in both the cinematic and the fast combat cut.
const sweep:Timeline=[
 [0,0],[.09,4],[.21,13],[.36,14],[.69,16],[.865,15],[.936,17],[.982,18],
 [1.084,19],[1.17,20],[1.47,19],[1.60,21],[1.73,22],[1.88,7],[1.96,6],
 [2.06,5],[2.17,4],[2.27,0]
];
const profile:Timeline=[[0,35],[35,36],[86,37],[158,36],[181,39],[216,40],[291,38],[341,41],[435,42],[526,35]];
const rear:Timeline=[[0,43],[34,44],[96,45],[180,46],[375,43]];

export function openingPose(ms:number){
 if(ms<6500)return sample(ms,landing);
 if(ms>=8370)return stabPose(ms-INTRO_STAB_MS);
 const t=ms-INTRO_SLASH_MS;
 return sample(1+t/(t<0?1075:795),sweep);
}

export function walkPose(direction:number,phase?:number){
 if(phase===undefined)return direction===0?0:direction===3?43:35;
 const start=direction===0?23:direction===3?31:27;
 return start+Math.floor(phase*4)%4;
}

export function attackPose(direction:number,age:number,strike:number,duration:number){
 if(direction===0)return sample(age<strike?age/strike:1+1.32*(age-strike)/(duration-strike),sweep);
 return sample(age,direction===3?rear:profile);
}

export function showVesperPose(body:Phaser.GameObjects.Image,frame:number,flip=false,scale=.304,dx=0,dy=0){
 if(body.texture.key!==VESPER_POSES||Number(body.frame.name)!==frame){
  body.setTexture(VESPER_POSES,frame);
 }
 const factor=scale/.855;
 // Move the painting within the cell, leaving the click target and server position fixed.
 const cx=FRAME_WIDTH/2-dx/factor,cy=SOLE-dy/factor;
 body.setOrigin(cx/FRAME_WIDTH,cy/FRAME_HEIGHT).setFlipX(flip).setScale(factor);
 if(body.input){
  const w=138/factor,h=151/factor;
  body.input.hitArea.setTo(cx-w/2,cy-.91*h,w,h);
  body.input.customHitArea=true;
 }
}
