import type Phaser from 'phaser';
import type { BossMotionCue } from './deepBossMotion';
import type { AdventureSnapshot } from './types';

type Body = Phaser.GameObjects.Image;
type Point = {x:number;y:number};
type RoseUnit = {
 body:Body; size:number; dir:string; swingDir?:string; moving:boolean;
 strideAt:number; stepDuration:number; swingAt:number; hitUntil:number;
};

const CELL = 220;
const FOOT = 203;
const ROOT = 'assets/online/dark-lord-v2/';
const RISE = 'dark-lord-throne-poses';
const ROSE = 'dark-lord-rose-armor';
const ROSE_STRIKE = 'dark-lord-rose-strike';
const STRIKE_WIDTH = 300;
const STRIKE_HEIGHT = 240;
const STRIKE_FOOT = 193;
const AURA = 'dark-lord-awakened-flame';
const AURA_WIDTH = 128;
const AURA_HEIGHT = 160;
const AURA_FRAMES = 16;
const AURA_FRAME_MS = 60;
const AURA_DISPLAY_HEIGHT = 270;
const AURA_FOOT = .9;
export const DARK_ROSE_AURA_RISE = AURA_DISPLAY_HEIGHT * AURA_FOOT;
const FACING = {down:0,left:1,right:2,up:3};
const clamp = (value:number) => Math.min(1, Math.max(0, value));

export function preloadDarkLordArt(scene:Phaser.Scene) {
 if (!scene.textures.exists(AURA)) {
  scene.load.spritesheet(AURA, ROOT + 'awakened-flame.webp', {frameWidth:AURA_WIDTH, frameHeight:AURA_HEIGHT});
 }
 for (const [key, path] of [[RISE, 'rise'], [ROSE, 'rose'], [ROSE_STRIKE, 'rose-strike']]) {
  if (!scene.textures.exists(key)) {
   const strike = key === ROSE_STRIKE;
   scene.load.spritesheet(key, ROOT + path + '.webp', {
    frameWidth:strike ? STRIKE_WIDTH : CELL, frameHeight:strike ? STRIKE_HEIGHT : CELL
   });
  }
 }
}

export function releaseDarkLordArt(scene:Phaser.Scene) {
 for (const key of [RISE, ROSE, ROSE_STRIKE, AURA]) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
 }
}

export function darkLordVeiled(snapshot:AdventureSnapshot, now:number) {
 const veil = snapshot.darkKingVeil;
 return !!veil && snapshot.bossEncounter?.phase === 'battle' && now >= veil.at &&
  (now < veil.until || veil.revealedAt === undefined);
}

export function hasDarkLordRose(snapshot:AdventureSnapshot, hp:number, maxHp:number) {
 return !!snapshot.darkKingSplit || hp <= maxHp / 2;
}

function frame(body:Body, key:string, pose:number, size:number) {
 if (!body.scene.textures.exists(key)) return false;
 const strike = key === ROSE_STRIKE;
 const width = strike ? STRIKE_WIDTH : CELL, height = strike ? STRIKE_HEIGHT : CELL;
 if (body.texture.key !== key || Number(body.frame.name) !== pose) {
  body.setTexture(key, pose);
  body.input?.hitArea?.setTo?.(0, 0, width, height);
 }
 body.setOrigin(.5, (strike ? STRIKE_FOOT : FOOT) / height)
  .setFlipX(false).setDisplaySize(size * width / height, size);
 return true;
}

export function drawDarkThronePose(body:Body, pose:number, size:number) {
 return frame(body, RISE, pose, size);
}

export function drawDarkRosePose(unit:RoseUnit, cue:BossMotionCue | undefined, time:number, now:number) {
 const windingUp = !!cue && !cue.resolved && now < (cue.resolvesAt ?? 0);
 const age = time - (cue?.poseImpactAt ?? unit.swingAt);
 const attacking = age >= 0 && age < 400;
 const direction = (windingUp || attacking ? cue?.dir ?? unit.swingDir : undefined) ?? unit.dir;
 const index = FACING[direction as keyof typeof FACING] ?? FACING.down;
 const stride = unit.moving ? clamp((time - unit.strideAt) / unit.stepDuration) : 0;
 const momentum = attacking ? Math.sin(Math.PI * clamp((age + 25) / 400)) : 0;
 const contact = Math.sin(Math.PI * stride);
 const strike = attacking && !windingUp && age < 290;
 if (!(strike && frame(unit.body, ROSE_STRIKE, index, unit.size * 1.29)) &&
     !frame(unit.body, ROSE, index, unit.size * 1.18)) return false;
 if (time < unit.hitUntil) return true;
 const horizontal = index === FACING.left ? -1 : index === FACING.right ? 1 : 0;
 const vertical = index === FACING.up ? -1 : index === FACING.down ? 1 : 0;
 const charge = windingUp ? clamp((now - (cue.castAt ?? now)) / Math.max(1, (cue.resolvesAt ?? now) - (cue.castAt ?? now))) : 0;
 unit.body.setPosition(horizontal * momentum * 10, vertical * momentum * 4 - contact * 3)
  .setAngle(strike ? horizontal * momentum * 4 : -horizontal * charge * 3)
  .setTint(charge > .69 ? 0xffbcdd : 0xffffff);
 return true;
}

export function mountDarkRoseAura(scene:Phaser.Scene) {
 const ready = scene.textures.exists(AURA);
 const rear = scene.add.image(0, 0, AURA, 0).setName('dark-lord-rose-aura-back')
  .setOrigin(.5, AURA_FOOT).setDisplaySize(242, AURA_DISPLAY_HEIGHT).setVisible(false);
 const front = scene.add.image(0, 0, AURA, AURA_FRAMES).setName('dark-lord-rose-aura-front')
  .setOrigin(.5, AURA_FOOT).setDisplaySize(242, AURA_DISPLAY_HEIGHT).setVisible(false);
 const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
 let currentFrame = 0;

 function update(point:Point | undefined, depth:number, time:number) {
  rear.setVisible(ready && !!point);
  front.setVisible(ready && !!point);
  if (!ready || !point) return;
  rear.setPosition(point.x, point.y);
  front.setPosition(point.x, point.y);
  if (rear.depth !== depth - .03) rear.setDepth(depth - .03);
  if (front.depth !== depth + .03) front.setDepth(depth + .03);
  const frame = reduced.matches ? 4 : Math.floor(time / AURA_FRAME_MS) % AURA_FRAMES;
  if (frame === currentFrame) return;
  currentFrame = frame;
  rear.setFrame(frame);
  front.setFrame(frame + AURA_FRAMES);
 }

 return {update, destroy() {rear.destroy();front.destroy();}};
}
