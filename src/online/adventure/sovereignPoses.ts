import type Phaser from 'phaser';

// The additional full-body drawings share one foot anchor and show the
// complete actor including weapons. The east-facing pose mirrors west.
export const SOVEREIGN_CELL = 416;
export const SOVEREIGN_ROOT = 'assets/online/sovereigns-v1/';
// A number of late-game atlases carried a white matte into the old
// sprite pack. Cache-bust their corrected exports, including in the gallery.
export function bossMotionUrl(floor: number) {
  const suffix = floor >= 51 && floor <= 100 ? '?v=2' : '';
  return 'assets/online/acting-v1/boss' + floor + '.webp' + suffix;
}

export function sovereignKey(floor: number) {
  return 'sovereign-boss-' + floor;
}

export function finaleKey(floor: number) {
  return 'sovereign-finale-' + floor;
}

export function hasSovereignStride(floor: number) {
  return floor === 3 || floor === 20 || floor === 100 || floor === 101;
}

export function strideKey(floor: number) {
  return 'sovereign-stride-' + floor;
}

export function preloadSovereign(scene: Phaser.Scene, floor: number) {
  if (hasSovereignStride(floor) && !scene.textures.exists(strideKey(floor))) {
    scene.load.spritesheet(strideKey(floor), SOVEREIGN_ROOT + 'stride' + floor + '.webp', {
      frameWidth: SOVEREIGN_CELL, frameHeight: SOVEREIGN_CELL,
    });
  }
  for (const role of ['boss', 'finale']) {
    const key = role === 'boss' ? sovereignKey(floor) : finaleKey(floor);
    if (scene.textures.exists(key)) continue;
    scene.load.spritesheet(key, SOVEREIGN_ROOT + role + floor + '.webp', {
      frameWidth: SOVEREIGN_CELL, frameHeight: SOVEREIGN_CELL,
    });
  }
}

type KeyPose = 0 | 1 | 2;
export function sovereignFrame(facing: string, pose: KeyPose) {
  const row = facing === 'up' ? 2 : facing === 'left' || facing === 'right' ? 1 : 0;
  return row * 3 + pose;
}

// The full-size drawing holds the focal moments. In-betweens stay in the
// original atlases so strides, recoveries and special effects are preserved.
// Fractions are relative to the server's telegraph, then to impact.
export function sovereignPose(moving: boolean, windup?: number, impact?: number, simple=false): KeyPose | undefined {
  if (windup !== undefined) {
    if (windup < .10) return 0;
    if (windup >= .56) return 1;
    return undefined;
  }
  if (impact !== undefined) {
    if (simple && impact < .14) return undefined;
    if (simple && impact < .33) return 1;
    if (impact < (simple ? .69 : .35)) return 2;
    return impact > .925 ? 0 : undefined;
  }
  return moving ? undefined : 0;
}

export function showSovereign(body: Phaser.GameObjects.Image, floor: number,
  facing: string, pose: KeyPose | undefined, height: number, anchor=.94) {
  if (pose === undefined) return false;
  return showDrawing(body,sovereignKey(floor),sovereignFrame(facing,pose),facing==='right',height,anchor);
}

// Blend the new contact, passing and opposite-contact drawings with
// the original six poses instead of replaying a three-pose cycle.
export function strideSample(stride: number) {
  return Math.min(8, Math.max(0, Math.floor(stride * 9)));
}

export function showStride(body: Phaser.GameObjects.Image, floor: number,
  facing: string, step: number, height: number) {
  if (step % 3 !== 1) return false;
  const pose = Math.floor(step/3) as KeyPose;
  return showDrawing(body,strideKey(floor),sovereignFrame(facing,pose),facing==='right',height,.94);
}

export function showFinale(body: Phaser.GameObjects.Image, floor: number,
  pose: 'landing' | 'hurt' | 'defeat', height: number, anchor=.94) {
  const frame=pose==='landing'?0:pose==='hurt'?1:2;
  return showDrawing(body,finaleKey(floor),frame,false,height,anchor);
}

function showDrawing(body: Phaser.GameObjects.Image, texture: string, frame: number,
  mirror: boolean, height: number, anchor: number) {
  if (!body.scene.textures.exists(texture)) return false;
  if (body.texture.key !== texture) {
    body.setTexture(texture,frame);
    body.input?.hitArea?.setTo?.(0,0,body.width,body.height);
  } else if (Number(body.frame.name)!==frame) body.setFrame(frame);
  if (body.originY!==anchor) body.setOrigin(.5,anchor);
  if (body.flipX!==mirror) body.setFlipX(mirror);
  if (Math.abs(body.displayHeight-height)>.01 || Math.abs(body.displayWidth-height)>.01) {
    body.setDisplaySize(height,height);
  }
  return true;
}

// Preserve all three original frames on either side of a large attack.
// A held telegraph uses its final 44% for anticipation. Contact is immediate.
export const chargeTween = (time: number) => (time-.10)/.46;
export const recoveryTween = (time: number) => (time-.35)/.575;
