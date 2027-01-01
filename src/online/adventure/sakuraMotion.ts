import {showSovereign, sovereignPose, showFinale, sovereignKey, chargeTween, recoveryTween} from './sovereignPoses';
import {actionFrame, readyFrame, ceremonyFrame} from './actorFrames';
import type Phaser from 'phaser';
import {CARDINAL_ROW} from './mobCardinalArt';
import type {AdventureEnemy} from './types';

const ASSETS = 'assets/online/sakura-floor-v1/';
const MOB_CELL = 112;
const BOSS_CELL = 192;
const SPRITE_ORIGIN_Y = .94;

export const SAKURA_FRONT_TEXTURE = 'sakura-oboro-front';
export const SAKURA_DEFEAT_TEXTURE = 'sakura-oboro-special';
const CHARGE_TEXTURE = 'sakura-oboro-charge';

type Direction = NonNullable<AdventureEnemy['dir']>;
type Art = {texture:string;file:string;size:number;cell:number;boss?:true;floating?:true};
type Unit = {
  body:Phaser.GameObjects.Image;
  size:number;
  dir:Direction;
  swingDir?:Direction;
  moving:boolean;
  strideAt:number;
  stepDuration:number;
  swingAt:number;
  hitUntil:number;
};

export interface SakuraMotionCue {
  dir?:Direction;
  kind?:string;
  name?:string;
  pattern?:number;
  castAt?:number;
  resolvesAt?:number;
  durationMs?:number;
  resolved?:boolean;
  poseImpactAt?:number;
}

const sakuraArt: Record<string,Art> = {
  sakura_fox: {texture:'sakura-fox',file:'fox.webp',size:62,cell:MOB_CELL},
  sakura_lantern: {texture:'sakura-lantern-yokai',file:'lantern.webp',size:59,cell:MOB_CELL,floating:true},
  sakura_samurai: {texture:'sakura-samurai',file:'samurai.webp',size:71,cell:MOB_CELL},
  sakura_oboro: {texture:'sakura-oboro-motion',file:'boss6.webp',size:175,cell:224,boss:true},
};

const standalone = {
  [SAKURA_FRONT_TEXTURE]:'oboro-front.webp',
  [CHARGE_TEXTURE]:'oboro-charge.webp',
};
const art = Object.values(sakuraArt);
const clamp = (value:number)=>Math.min(1,Math.max(0,value));

export function sakuraEnemyArt(key:string):Art|undefined {
  return sakuraArt[key];
}

export function preloadSakuraMotion(scene:Phaser.Scene) {
  for (const {texture,file,cell} of art) {
    if (!scene.textures.exists(texture)) {
      scene.load.spritesheet(texture,(cell===224?'assets/online/acting-v1/':ASSETS)+file,{frameWidth:cell,frameHeight:cell});
    }
  }
  for (const [key,file] of Object.entries(standalone)) {
    if (!scene.textures.exists(key)) scene.load.image(key,ASSETS+file);
  }
  if (!scene.textures.exists(SAKURA_DEFEAT_TEXTURE)) {
    scene.load.spritesheet(SAKURA_DEFEAT_TEXTURE,ASSETS+'oboro-special.webp',{frameWidth:BOSS_CELL,frameHeight:BOSS_CELL});
  }
}

function showFrame(body:Phaser.GameObjects.Image,key:string,frame:number|undefined,size:number,originY=SPRITE_ORIGIN_Y) {
  if (!body.scene.textures.exists(key)) return false;
  const changedTexture = body.texture.key!==key;
  if (changedTexture || frame!==undefined&&Number(body.frame.name)!==frame) {
    body.setTexture(key,frame);
    if (changedTexture) body.input?.hitArea?.setTo?.(0,0,body.width,body.height);
  }
  if (body.originY!==originY) body.setOrigin(.5,originY);
  if (Math.abs(body.displayHeight-size)>.01||Math.abs(body.displayWidth-size)>.01) body.setDisplaySize(size,size);
  return true;
}

export function drawSakuraIntroduction(body:Phaser.GameObjects.Image,size:number,progress=1) {
  if (body.flipX) body.setFlipX(false);
  if (progress>=.82 && progress<.93 && showFinale(body,6,'landing',size)) return true;
  if (progress<.93) return showFrame(body,sakuraArt.sakura_oboro.texture,ceremonyFrame((progress-.58)*5200,false),size);
  return showFrame(body,SAKURA_FRONT_TEXTURE,undefined,size,378/384);
}

export function drawSakuraDefeat(body:Phaser.GameObjects.Image,size:number,age=0) {
  if (body.flipX) body.setFlipX(false);
  if ((age<175||age>=720) && showFinale(body,6,age<175?'hurt':'defeat',size)) return true;
  if (age<1050) return showFrame(body,sakuraArt.sakura_oboro.texture,ceremonyFrame(age,true),size);
  return showFrame(body,SAKURA_DEFEAT_TEXTURE,1,size);
}

function oboroTechnique(cue:SakuraMotionCue|undefined) {
  if (cue?.kind?.includes('stomp')||cue?.name?.includes('踏')) return 'stomp';
  if (cue?.kind?.includes('charge')||cue?.name?.includes('突進')) return 'charge';
  if (cue?.kind?.includes('sweep')||cue?.name?.includes('薙')) return 'sweep';
  if (cue?.pattern===1) return 'charge';
  if (cue?.pattern===2) return 'stomp';
  return 'sweep';
}

/** The atlas order is front, left, right, back; each row has idle, step, wind-up and strike. */
export function drawSakuraEnemy(unit:Unit,key:string,time:number,serverTime:number,cue?:SakuraMotionCue) {
  const motion = sakuraEnemyArt(key);
  if (!motion) return false;
  const {body} = unit;
  const finish = cue?.resolvesAt;
  const preparing = finish!==undefined&&serverTime<finish&&!cue?.resolved;
  const started = cue?.castAt??(finish??serverTime)-(cue?.durationMs??950);
  const windup = preparing?clamp((serverTime-started)/Math.max(1,finish-started)):0;
  const attackLength = motion.boss?495:350;
  const sinceAttack = cue?.resolved && finish!==undefined ? Math.max(0,serverTime-finish) : cue?.poseImpactAt!==undefined?time-cue.poseImpactAt:
    finish!==undefined&&!preparing?serverTime-finish:time-unit.swingAt;
  const attacking = !preparing&&sinceAttack>=0&&sinceAttack<attackLength;
  const attack = attacking?sinceAttack/attackLength:0;
  const facing = (preparing||attacking?cue?.dir??unit.swingDir:undefined)??unit.dir;
  const row = CARDINAL_ROW[facing]??0;
  const stride = unit.moving?clamp((time-unit.strideAt)/Math.max(1,unit.stepDuration)):0;
  const moving = unit.moving&&!preparing&&!attacking;
  const technique = motion.boss?oboroTechnique(cue):undefined;
  let pose = 0;
  if (preparing) pose = windup>.25?2:0;
  else if (attacking) pose = attack<.16?2:attack<.69?3:attack<.84?2:0;
  else if (moving) pose = stride>=.16&&stride<.72?1:0;
  else if (motion.floating) pose = Math.floor(time/170)%2;

  let shown = false;
  if (motion.boss&&facing==='down') {
    if (technique==='stomp'&&preparing&&windup>.24) shown = showFrame(body,SAKURA_DEFEAT_TEXTURE,0,unit.size);
    if (!shown&&technique==='charge'&&(preparing&&windup>.33||attacking&&attack<.18)) {
      shown = showFrame(body,CHARGE_TEXTURE,undefined,unit.size*.94,378/384);
    }
  }
  const detailed=motion.boss && (preparing||attacking) && body.scene.textures.exists(sovereignKey(6));
  const frame = !motion.boss ? row*4+pose
    : moving ? actionFrame(facing,stride)
    : preparing ? actionFrame(facing,undefined,detailed?chargeTween(windup):windup)
    : attacking && cue ? actionFrame(facing,undefined,undefined,detailed?recoveryTween(attack):attack)
    : readyFrame(facing,pose);
  if (!shown && motion.boss) shown = showSovereign(body,6,facing,
    sovereignPose(moving, preparing ? windup : undefined, attacking ? attack : undefined, !cue),unit.size);
  if (!shown&&!showFrame(body,motion.texture,frame,unit.size)) return false;
  const mirror = !!motion.boss && facing==='right';
  if (body.flipX!==mirror) body.setFlipX(mirror);
  // The shared hit reaction already owns the body's offsets until it finishes.
  if (time<unit.hitUntil) return true;

  const lunge = attacking?Math.sin(attack*Math.PI)*(technique==='charge'?12:motion.boss?7:4.5):0;
  const brace = preparing&&technique==='charge'?-windup*3:0;
  const push = lunge+brace;
  const dx = facing==='left'?-push:facing==='right'?push:0;
  const dy = facing==='up'?-push:facing==='down'?push:0;
  const hover = motion.floating?4+Math.sin(time*.009)*2:0;
  const steps = moving&&!motion.floating?Math.sin(stride*Math.PI)*1.8:0;
  const lift = technique==='stomp'?(preparing?Math.sin(windup*Math.PI)*7:attacking?-Math.sin(attack*Math.PI)*2:0):0;
  body.setPosition(dx,dy-hover-steps-lift).setAngle(0);
  if (body.isTinted) body.clearTint();
  return true;
}
