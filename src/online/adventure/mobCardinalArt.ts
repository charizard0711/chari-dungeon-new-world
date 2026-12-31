import {actionFrame} from './actorFrames';
import type Phaser from 'phaser';
import type { AdventureEnemy } from './types';

const CELL = 128;
const SWING_MS = 360;
export const CARDINAL_ROW = { down: 0, left: 1, right: 2, up: 3 } as const;
type Direction = NonNullable<AdventureEnemy['dir']>;
type Floor = 1 | 2 | 3 | 4 | 5;
type Motion = { texture: string; asset: string; columns: number; floating: boolean };
type Cue = { dir?: Direction; castAt?: number; resolvesAt?: number; durationMs?: number };
type Unit = {
  body: Phaser.GameObjects.Image;
  size: number;
  dir: Direction;
  swingDir: Direction;
  moving: boolean;
  strideAt: number;
  stepDuration: number;
  swingAt: number;
  hitUntil: number;
};

const floors = {
  1: ['guardian', 'weaver', 'm_jelly', 'm_bat', 'm_ghost', 'm_spider', 'm_wisp', 'm_mush'],
  2: ['snow_wolf', 'snow_raven', 'snow_hare', 'snow_golem', 'snow_bear', 'snow_retainer', 'snow_healer'],
  3: ['magma_bat', 'magma_salamander', 'magma_golem', 'magma_sentinel'],
  4: ['storm_wisp', 'storm_hound', 'storm_golem', 'storm_conductor'],
  5: ['dark_wraith', 'dark_hound', 'dark_knight', 'dark_warden'],
} as const;
const mids = new Set(['guardian','weaver','snow_bear','magma_sentinel','storm_conductor','dark_warden']);
const airborne = new Set(['m_bat','m_ghost','m_wisp','snow_raven', 'snow_healer', 'magma_bat', 'storm_wisp', 'dark_wraith']);
const motions = new Map<string, Motion>();
for (const [floor, species] of Object.entries(floors)) {
  for (const name of species) {
    const healer = name === 'snow_healer';
    const mid = mids.has(name);
    const folder = mid || Number(floor) < 4 ? 'acting-v1' : 'mob-cardinals-v1';
    motions.set(name, {
      texture: 'mob-cardinal-' + name,
      asset: healer ? 'assets/online/snow-encounter-v5/frost-healer.webp' : 'assets/online/' + folder + '/' + name + '.webp',
      columns: mid ? 6 : 4,
      floating: airborne.has(name),
    });
  }
}

export const cardinalMob = (key: string) => motions.get(key);

export function preloadCardinalMobs(scene: Phaser.Scene, floor: Floor) {
  for (const species of floors[floor]) {
    const motion = motions.get(species)!;
    if (!scene.textures.exists(motion.texture)) {
      const cell = motion.columns === 6 ? 192 : CELL;
      scene.load.spritesheet(motion.texture, motion.asset, { frameWidth: cell, frameHeight: cell });
    }
  }
}

export function releaseCardinalMobs(scene: Phaser.Scene, floor: number) {
  for (const species of floors[floor as Floor] ?? []) {
    const { texture } = motions.get(species)!;
    if (scene.textures.exists(texture)) scene.textures.remove(texture);
  }
}

const bound = (n: number) => Math.max(0, Math.min(1, n));
export function cardinalMobFrame(motion: Motion, dir: Direction, cycle: number, stride: number | undefined,
  swingAge: number, charge?: number) {
  if (motion.columns === 6) {
    if (charge !== undefined) return actionFrame(dir, undefined, charge);
    if (swingAge >= 0 && swingAge < SWING_MS) {
      return swingAge < 120 ? actionFrame(dir, undefined, swingAge / 120)
        : actionFrame(dir, undefined, undefined, (swingAge - 120) / 240);
    }
    return actionFrame(dir, stride);
  }
  const strike = motion.columns - 1;
  let column = 0;
  if (charge !== undefined) {
    column = charge < .52 ? strike - 1 : strike;
  } else if (swingAge >= 0 && swingAge < SWING_MS) {
    column = swingAge < 75 || swingAge >= 265 ? strike - 1 : strike;
  } else if (stride !== undefined) {
    column = Math.floor(bound(stride) * 4) % 2;
  } else if (motion.floating) {
    column = Math.floor(cycle / 155) % 2;
  }
  return (CARDINAL_ROW[dir] ?? 0) * motion.columns + column;
}

export function drawCardinalMob(unit: Unit, motion: Motion, time: number, serverTime: number, cue?: Cue) {
  const { body } = unit;
  if (!body.scene.textures.exists(motion.texture)) return false;

  const stride = unit.moving ? (time - unit.strideAt) / Math.max(1, unit.stepDuration) : undefined;
  const swingAge = time - unit.swingAt;
  const activeSwing = swingAge >= 0 && swingAge < SWING_MS;
  const end = cue?.resolvesAt;
  const start = cue?.castAt ?? (end ?? serverTime) - (cue?.durationMs ?? 1000);
  const charge = end !== undefined && serverTime < end ? bound((serverTime - start) / Math.max(1, end - start)) : undefined;
  const facing = charge !== undefined ? cue?.dir ?? unit.dir : activeSwing ? unit.swingDir : unit.dir;
  const frame = cardinalMobFrame(motion, facing, time, stride, swingAge, charge);
  const changedSheet = body.texture.key !== motion.texture;
  if (changedSheet || Number(body.frame.name) !== frame) {
    body.setTexture(motion.texture, frame);
    if (changedSheet) body.input?.hitArea?.setTo?.(0, 0, body.width, body.height);
  }
  if (body.originY !== .92) body.setOrigin(.5, .92);
  const mirror = motion.columns === 6 && facing === 'right';
  if (body.flipX !== mirror) body.setFlipX(mirror);
  const height = unit.size * 1.08;
  if (Math.abs(body.displayHeight - height) > .01 || Math.abs(body.displayWidth - height) > .01) {
    body.setDisplaySize(height, height);
  }
  if (time >= unit.hitUntil) {
    const lunge = charge === undefined && activeSwing ? Math.sin(Math.PI * swingAge / SWING_MS) * 4 : 0;
    const hover = motion.floating ? 4 + Math.sin(time / 147) * 2 : 0;
    const dx = facing === 'left' ? -lunge : facing === 'right' ? lunge : 0;
    const dy = facing === 'up' ? -lunge : facing === 'down' ? lunge : 0;
    body.setPosition(dx, dy - hover).setAngle(0);
    if (body.isTinted) body.clearTint();
  }
  return true;
}
