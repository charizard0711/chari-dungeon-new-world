import type Phaser from 'phaser';

const MOTION='snow_behemoth_motion_v3',CELL=128;
export const SNOW_BOSS_SWING_MS=430,SNOW_BOSS_STRIKE_MS=105;

export function preloadSnowBossMotion(scene:Phaser.Scene){
 if(!scene.textures.exists(MOTION))scene.load.spritesheet(MOTION,'assets/online/snow-encounter-v3/behemoth-motion.webp',{frameWidth:CELL,frameHeight:CELL});
}

/** Walk and strike columns each contain all four facings. Frames share a planted-foot origin. */
export function applySnowBossMotion(body:Phaser.GameObjects.Image,direction:number,stride:number|undefined,age:number,height:number){
 const attacking=age>=0&&age<SNOW_BOSS_SWING_MS;
 if((attacking||stride!==undefined)&&body.scene.textures.exists(MOTION)){
  const phase=attacking?(age<39?0:age<SNOW_BOSS_STRIKE_MS?1:age<159?2:age<254?3:age<346?4:5)
   :Math.min(5,Math.floor((stride??0)*6));
  const frame=phase*8+direction+(attacking?4:0);
  if(body.texture.key!==MOTION||Number(body.frame.name)!==frame)body.setTexture(MOTION,frame).setOrigin(.5,116/CELL);
 }else{
  if(body.texture.key!=='snow_behemoth'||Number(body.frame.name)!==direction)body.setTexture('snow_behemoth',direction);
  if(body.originY!==.93)body.setOrigin(.5,.93);
 }
 if(body.displayHeight!==height)body.setDisplaySize(height,height);
}
