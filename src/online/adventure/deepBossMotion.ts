import {showSovereign, sovereignPose, showFinale, showStride, strideSample} from './sovereignPoses';
import {IGNION_CELL, IGNION_ORIGIN, IGNION_ROOT, ignionCeremony, ignionPose} from './ignion';
import type Phaser from 'phaser';

type Boss = 'magma-dragon' | 'dark-lord';
type Body = Phaser.GameObjects.Image;
type Unit = {
  body: Body;
  size: number;
  dir: string;
  swingDir?: string;
  moving: boolean;
  strideAt: number;
  stepTarget?: {x: number; y: number};
  stepDuration: number;
  swingAt: number;
  hitUntil: number;
};
export type BossMotionCue = {
  dir?: string;
  castAt?: number;
  resolvesAt?: number;
  durationMs?: number;
  resolved?: true;
  poseImpactAt?: number;
  pattern?: number;
};

const CELL_SIZE = 160;
const SIGNATURE_CELL_SIZE = 128;
const ART_ROOT = 'assets/online/deep-boss-motion-v1/';
const SHEETS = ['action', 'ceremony', 'signature'] as const;
const ROW = {down: 0, left: 1, right: 2, up: 3} as const;
const SIGNATURES: Record<Boss, number> = {'magma-dragon': 3, 'dark-lord': 4};
const clamp = (p: number) => Math.min(1, Math.max(0, p));
const atlasKey = (boss: Boss, sheet: typeof SHEETS[number]) => 'deep-boss-motion-' + boss + '-' + sheet;

export function preloadDeepBossMotion(scene: Phaser.Scene, boss: Boss) {
  for (const sheet of SHEETS) {
    const key = atlasKey(boss, sheet);
    if (scene.textures.exists(key)) continue;
    const size = boss === 'magma-dragon' ? IGNION_CELL : sheet === 'signature' ? SIGNATURE_CELL_SIZE : CELL_SIZE;
    const prefix = boss === 'magma-dragon' ? IGNION_ROOT : ART_ROOT + boss + '-';
    scene.load.spritesheet(key, prefix + sheet + '.webp', {
      frameWidth: size, frameHeight: size,
    });
  }
}

export function releaseDeepBossMotion(scene: Phaser.Scene, boss: Boss) {
  for (const sheet of SHEETS) {
    const key = atlasKey(boss, sheet);
    if (scene.textures.exists(key)) scene.textures.remove(key);
  }
}

function showFrame(body: Body, key: string, frame: number, height: number, originY: number, flip = false) {
  if (!body.scene.textures.exists(key)) return false;
  if (body.texture.key !== key || Number(body.frame.name) !== frame) {
    body.setTexture(key, frame);
    body.input?.hitArea?.setTo?.(0, 0, body.width, body.height);
  }
  if (body.originY !== originY) body.setOrigin(.5, originY);
  if (body.flipX !== flip) body.setFlipX(flip);
  if (Math.abs(body.displayHeight - height) > .01) body.setDisplaySize(height, height);
  return true;
}

export function drawDeepBossCeremony(body: Body, boss: Boss, defeat: boolean, progress: number, height: number) {
  const floor = boss === 'magma-dragon' ? 3 : 5;
  const size = height * (floor === 3 ? 1.18 : 1.12);
  if (defeat && (progress < .16 || progress >= .68) &&
    showFinale(body,floor,progress < .16 ? 'hurt' : 'defeat',size)) return true;
  if (!defeat && floor === 3 && progress >= .4 && progress < .55 &&
    showFinale(body,3,'landing',size)) return true;
  if (boss === 'magma-dragon') {
    return showFrame(body, atlasKey(boss, 'ceremony'), ignionCeremony(defeat, progress).frame, height * 1.18, IGNION_ORIGIN);
  }
  const frame = Math.min(7, Math.floor(clamp(progress) * 8)) + (defeat ? 8 : 0);
  return showFrame(body, atlasKey(boss, 'ceremony'), frame, height * 1.12, .9125);
}

export function drawDeepBossSignature(body: Body, boss: 'dark-lord', direction: string, pattern: number | undefined,
  pose: number, height: number) {
  if (pattern === undefined || !Number.isInteger(pattern) || pattern < 0 || pattern >= SIGNATURES[boss]) return false;
  const row = ROW[direction as keyof typeof ROW] ?? ROW.down;
  // Each server pattern has a separate 16-pose block ordered by direction.
  const frame = pattern * 16 + row * 4 + pose;
  return showFrame(body, atlasKey(boss, 'signature'), frame, height, .9125);
}

export function drawDeepBossMotion(unit: Unit, boss: Boss, localTime: number, serverTime: number | undefined,
  cue: BossMotionCue | undefined) {
  const {body} = unit;
  const deadline = cue?.resolvesAt;
  const synchronized = deadline !== undefined && serverTime !== undefined;
  const windingUp = !!cue && !cue.resolved && (synchronized ? serverTime! < deadline! : true);
  const chargeStart = cue?.castAt ?? (deadline ?? 0) - (cue?.durationMs ?? 1100);
  const charge = windingUp && synchronized ? clamp((serverTime! - chargeStart) / Math.max(1, deadline! - chargeStart)) : 0;
  const visualImpact = cue?.poseImpactAt;
  const released = visualImpact !== undefined || (!!cue && synchronized && !windingUp);
  const attackAge = visualImpact !== undefined ? localTime - visualImpact
    : released ? serverTime! - deadline! : localTime - unit.swingAt;
  const breath = boss === 'magma-dragon' && cue?.pattern === 0;
  const attackLength = breath ? 585 : 420;
  const attacking = !windingUp && attackAge >= 0 && attackAge < attackLength;
  const facing = (windingUp || attacking ? cue?.dir ?? unit.swingDir : undefined) ?? unit.dir;
  const row = ROW[facing as keyof typeof ROW] ?? ROW.down;
  const stride = unit.moving ? clamp((localTime - unit.strideAt) / Math.max(1, unit.stepDuration)) : 0;

  if (boss === 'magma-dragon') {
    const step = unit.stepTarget;
    const pose = ignionPose(facing, unit.moving ? stride : undefined, windingUp ? charge : undefined,
      attacking ? attackAge / attackLength : undefined, cue?.pattern, !!step && (step.x + step.y) % 2 === 1);
    const keyPose=sovereignPose(unit.moving, windingUp ? charge : undefined,
      attacking ? attackAge / attackLength : undefined, !released);
    // Keep the special meteor and earthquake poses on their own timing.
    const accent=unit.moving && !attacking && !windingUp
      ? showStride(body,3,facing,strideSample(stride),unit.size*1.18)
      : (cue?.pattern===undefined || breath) && showSovereign(body,3,facing,keyPose,unit.size*1.18);
    if (!accent && !showFrame(body, atlasKey(boss, pose.sheet), pose.frame, unit.size * 1.18, IGNION_ORIGIN, pose.flip)) return false;
    if (localTime >= unit.hitUntil) {
      body.setAngle(0).setPosition(pose.x, pose.y);
      const tint = windingUp ? 0xffe0ad : 0xffffff;
      if (body.tintTopLeft !== tint) body.setTint(tint);
    }
    return true;
  }

  let attackFrame: number | undefined;
  if (windingUp) attackFrame = charge < .46 ? 0 : 1;
  else if (attacking) {
    const progress = attackAge / attackLength;
    attackFrame = released ? (progress < (breath ? .77 : .53) ? 2 : 3)
      : Math.min(3, Math.floor(progress * 4));
  }
  const frame = row * 4 + (attackFrame === undefined ? Math.min(3, Math.floor(stride * 4)) : 16 + attackFrame);
  const size = unit.size * 1.13;
  const pattern = cue?.pattern;
  const accent = pattern !== 3 && showSovereign(body,5,facing,
    sovereignPose(unit.moving, windingUp ? charge : undefined, attacking ? attackAge / attackLength : undefined, !released),size);
  const signature = !accent && attackFrame !== undefined && drawDeepBossSignature(body, boss, facing, pattern, attackFrame, size);
  if (!accent && !signature && !showFrame(body, atlasKey(boss, 'action'), frame, size, .9125)) return false;
  if (localTime < unit.hitUntil) return true;

  const spell = signature && pattern === 3;
  const momentum = attacking && !spell ? Math.sin(Math.PI * clamp((attackAge + 25) / attackLength)) : 0;
  const contact = unit.moving && !attacking && !windingUp ? Math.sin(Math.PI * stride) * 2 : 0;
  const x = (row === ROW.left ? -1 : row === ROW.right ? 1 : 0) * momentum * 6;
  const y = (row === ROW.up ? -1 : row === ROW.down ? 1 : 0) * momentum * 3 - contact;
  body.setAngle(0).setPosition(x, y);
  const tint = windingUp ? 0xebd0ff : 0xffffff;
  if (body.tintTopLeft !== tint) body.setTint(tint);
  return true;
}
