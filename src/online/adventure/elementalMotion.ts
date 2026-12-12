import type Phaser from 'phaser';
import { CARDINAL_ROW } from './mobCardinalArt';
import type { AdventureEnemy } from './types';

const ROOT = 'assets/online/elemental-motion-v1/';
const MOB_CELL = 128;
const BOSS_CELL = 224;
type Direction = NonNullable<AdventureEnemy['dir']>;
type Unit = {
  body: Phaser.GameObjects.Image;
  size: number;
  dir: Direction;
  swingDir?: Direction;
  moving: boolean;
  strideAt: number;
  stepDuration: number;
  swingAt: number;
  hitUntil: number;
};
export interface ElementalMotionCue {
  dir?: Direction;
  pattern?: number;
  castAt?: number;
  resolvesAt?: number;
  durationMs?: number;
  resolved?: boolean;
  poseImpactAt?: number;
}
interface Motion {
  key: string;
  floor: number;
  texture: string;
  size: number;
  boss: boolean;
  attackMs: number;
  reach: number;
  hop: number;
  hover: number;
  wingMs: number;
}

function motion(key: string, floor: number, size: number, attackMs: number, reach: number,
  hop: number, hover = 0, wingMs = 0, boss = false): Motion {
  return {key, floor, texture: 'elemental-motion-' + key, size, boss, attackMs, reach, hop, hover, wingMs};
}

const NEW_ROOT = 'assets/online/deep-motion-v1/';
const deep = [
  motion('spore_cap',11,69,365,6,4),
  motion('spore_moth',11,73,315,8,1,9,165),
  motion('spore_miseria',11,196,531,4,1,7,275,true),
  motion('sand_scarab',12,62,326,8,2),
  motion('sand_guard',12,79,407,11,1.5),
  motion('sand_kairos',12,207,609,15,2,0,0,true),
  motion('wreck_wisp',13,66,363,6,2,9,254),
  motion('wreck_sailor',13,75,388,10,3),
  motion('wreck_morgan',13,188,464,12,2,6,331,true),
  motion('gear_drone',14,63,310,6,1,10,187),
  motion('gear_soldier',14,73,378,8,1),
  motion('gear_gerhardt',14,206,583,15,3,0,0,true),
  motion('tempest_fox',15,69,310,9,4,2,186),
  motion('tempest_ram',15,76,403,11,4),
  motion('tempest_twins',15,213,486,17,6,0,0,true),
  motion('root_bird',16,72,320,7,2,6,164),
  motion('root_golem',16,82,445,10,1),
  motion('root_elda',16,217,617,12,2,0,0,true),
  motion('rose_bat',17,67,334,8,2,7,166),
  motion('rose_knight',17,74,389,12,2),
  motion('rose_valeris',17,189,436,14,4,0,0,true),
  motion('mirror_jelly',18,69,358,6,1,8,263),
  motion('mirror_sentinel',18,76,397,11,1),
  motion('mirror_rifrea',18,202,518,4,1,9,286,true),
  motion('rift_spark',19,65,307,5,1,9,190),
  motion('rift_knight',19,79,385,10,2),
  motion('rift_void',19,201,448,15,4,0,0,true),
  motion('scales_eye',20,72,364,5,2,8,199),
  motion('scales_guard',20,76,397,10,2),
  motion('scales_justia',20,229,573,6,2,8,324,true),
];

const units = [
  ...deep,
  motion('wind_fox', 7, 64, 316, 7, 4, 3, 213),
  motion('wind_guard', 7, 73, 370, 8, 3, 7, 185),
  motion('wind_verga', 7, 189, 480, 14, 5, 0, 0, true),
  motion('light_eye', 8, 63, 348, 3, 1, 8, 195),
  motion('light_knight', 8, 73, 395, 9, 2),
  motion('light_luxia', 8, 213, 551, 4, 2, 8, 340, true),
  motion('water_crab', 9, 68, 360, 6, 1.4),
  motion('water_jelly', 9, 64, 381, 5, 3, 8, 319),
  motion('water_nereus', 9, 202, 544, 8, 1.5, 1, 409, true),
  motion('twin_lizard', 10, 67, 335, 8, 2),
  motion('twin_ram', 10, 76, 368, 10, 4),
  motion('twin_ignivel', 10, 232, 576, 8, 3, 0, 469, true),
];
const byKey = new Map(units.map(entry => [entry.key, entry]));
export const elementalEnemyArt = (key: string) => byKey.get(key);

// Only the current three atlases and its boss portrait/defeat pair belong to this floor's map cache.
export function preloadElementalMotion(scene: Phaser.Scene, floor: number) {
  for (const {key, texture, floor: id, boss} of units) {
    if (id !== floor) continue;
    const root = floor >= 11 ? NEW_ROOT : ROOT;
    const cell = boss ? BOSS_CELL : MOB_CELL;
    if (!scene.textures.exists(texture)) {
      scene.load.spritesheet(texture, root + key + '.webp', {frameWidth: cell, frameHeight: cell});
    }
    if (boss && !scene.textures.exists(texture + '-poses')) {
      scene.load.spritesheet(texture + '-poses', root + key + '-poses.webp', {frameWidth: cell, frameHeight: cell});
    }
  }
}

const bound = (n: number) => Math.max(0, Math.min(1, n));

function drawFrame(body: Phaser.GameObjects.Image, texture: string, index: number, size: number) {
  if (body.texture.key !== texture) {
    if (!body.scene.textures.exists(texture)) return false;
    body.setTexture(texture, index);
    body.input?.hitArea?.setTo?.(0, 0, body.width, body.height);
  } else if (Number(body.frame.name) !== index) body.setFrame(index);
  if (body.originY !== .94) body.setOrigin(.5, .94);
  if (body.flipX) body.setFlipX(false);
  if (Math.abs(body.displayWidth - size) > .01 || Math.abs(body.displayHeight - size) > .01) {
    body.setDisplaySize(size, size);
  }
  return true;
}
function bossPose(body: Phaser.GameObjects.Image, size: number, key: string, index: number) {
  const art = elementalEnemyArt(key);
  return !!art?.boss && drawFrame(body, art.texture + '-poses', index, size);
}

export function drawElementalIntroduction(body:Phaser.GameObjects.Image,size:number,key:string,age=0) {
  const deep=(elementalEnemyArt(key)?.floor??0)>=11;
  return bossPose(body,size,key,deep&&age>750&&age<1950?1:0);
}
export function drawElementalDefeat(body:Phaser.GameObjects.Image,size:number,key:string,age=0) {
  const deep=(elementalEnemyArt(key)?.floor??0)>=11;
  return bossPose(body,size,key,deep?(age<445?2:3):1);
}

// Offset flight cycles once per actor without timers or per-scene cleanup.
const flightOffsets = new WeakMap<Unit, number>();
let serial = 0;
function flightClock(unit: Unit, now: number) {
  let phase = flightOffsets.get(unit);
  if (phase === undefined) {
    phase = serial++ * 137 % 1241;
    flightOffsets.set(unit, phase);
  }
  return now + phase;
}

/** Rows face south, west, east and north. Columns are ready, stride, wind-up and strike. */
export function drawElementalEnemy(unit: Unit, key: string, time: number, serverTime: number,
  cue?: ElementalMotionCue) {
  const art = elementalEnemyArt(key);
  if (!art) return false;
  const finish = cue?.resolvesAt;
  const casting = finish !== undefined && !cue?.resolved && serverTime < finish;
  const start = cue?.castAt ?? (finish ?? serverTime) - (cue?.durationMs ?? 920);
  const charge = casting ? bound((serverTime - start) / Math.max(1, finish - start)) : 0;
  const age = cue?.poseImpactAt !== undefined && Number.isFinite(cue.poseImpactAt) ? time - cue.poseImpactAt :
    finish !== undefined && !casting ? serverTime - finish : time - unit.swingAt;
  // Multi-frame attacks such as the twin breath stay anchored until their effect ends.
  const sustained = art.boss && cue?.resolved && cue.pattern === 0;
  const striking = !casting && (sustained || age >= 0 && age < art.attackMs);
  const phase = sustained ? .45 : striking ? age / art.attackMs : 0;
  const moving = unit.moving && !casting && !striking;
  const stride = moving ? bound((time - unit.strideAt) / Math.max(1, unit.stepDuration)) : 0;
  const facing = casting ? cue?.dir ?? unit.dir : striking ? cue?.dir ?? unit.swingDir ?? unit.dir : unit.dir;
  const flight = art.wingMs ? flightClock(unit, time) / art.wingMs : 0;
  const pose = casting ? (charge < .15 ? 0 : 2)
    : striking ? (phase < .15 ? 2 : phase < .69 ? 3 : phase < .84 ? 1 : 0)
    : moving ? +(stride >= .14 && stride < .72)
    : Math.floor(flight) % 2;
  if (!drawFrame(unit.body, art.texture, (CARDINAL_ROW[facing] ?? 0) * 4 + pose, unit.size)) return false;
  // Do not cancel the separate hit tween.
  if (time < unit.hitUntil) return true;

  const impulse = striking ? Math.sin(Math.PI * Math.pow(phase, .72)) : 0;
  const thrust = art.reach * (impulse - .32 * charge);
  const lift = art.hover * (1 + .36 * Math.sin(Math.PI * flight)) +
    art.hop * (moving ? Math.sin(Math.PI * stride) : impulse);
  const x = facing === 'left' ? -thrust : facing === 'right' ? thrust : 0;
  const y = facing === 'up' ? -thrust : facing === 'down' ? thrust : 0;
  unit.body.setPosition(x, y - lift);
  if (unit.body.angle) unit.body.setAngle(0);
  if (unit.body.isTinted) unit.body.clearTint();
  return true;
}
