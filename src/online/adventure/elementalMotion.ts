import {showSovereign, sovereignPose, showFinale, showStride, strideSample, hasSovereignStride, bossMotionUrl, sovereignKey, chargeTween, recoveryTween} from './sovereignPoses';
import {actionFrame, readyFrame, ceremonyFrame} from './actorFrames';
import arc from './arcSpecs.json';
import type Phaser from 'phaser';
import { CARDINAL_ROW } from './mobCardinalArt';
import type { AdventureEnemy } from './types';

const ROOT = 'assets/online/elemental-motion-v1/';
const MOB_CELL = 128;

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
  impactDuration?: number;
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
  motion('steam_newt',21,67,347,7,4),
  motion('steam_crab',21,76,395,9,2),
  motion('steam_salamandra',21,213,531,12,4,0,0,true),
  motion('aurora_owl',22,72,317,8,2,10,181),
  motion('aurora_bear',22,81,436,12,3),
  motion('aurora_skoll',22,205,480,18,8,0,0,true),
  motion('torrent_eel',23,69,322,9,1,7,218),
  motion('torrent_kappa',23,76,382,10,3),
  motion('torrent_raiju',23,210,469,14,5,0,0,true),
  motion('cinder_hawk',24,74,328,10,1,8,166),
  motion('cinder_lion',24,79,388,13,4),
  motion('cinder_garuda',24,221,490,16,2,11,246,true),
  motion('chime_bell',25,64,331,6,1,9,182),
  motion('chime_armor',25,78,415,11,2),
  motion('chime_seraph',25,205,536,8,1,7,334,true),
  motion('abyss_angler',26,68,336,9,1,5,217),
  motion('abyss_siren',26,75,388,10,1,4,344),
  motion('abyss_kraken',26,218,576,13,1,6,361,true),
  motion('solar_scarab',27,64,315,9,3),
  motion('solar_priest',27,76,423,7,2),
  motion('solar_sol',27,214,526,15,4,0,0,true),
  motion('blizzard_hare',28,68,306,10,7),
  motion('blizzard_yak',28,81,425,14,2),
  motion('blizzard_hresvelgr',28,224,489,17,1,12,283,true),
  motion('umbra_imp',29,67,320,8,2,7,164),
  motion('umbra_knight',29,84,405,15,5),
  motion('umbra_vlad',29,203,540,15,3,0,0,true),
  motion('prism_whelp',30,76,362,7,1,9,179),
  motion('prism_sentinel',30,81,417,12,3),
  motion('prism_iris',30,247,610,12,2,10,346,true),
];

const units = [
  ...deep,
  ...arc.flatMap(s=>[
    motion(s.scout,s.floor,70,336,9,4,4),
    motion(s.guard,s.floor,82,413,13,6),
    motion(s.boss,s.floor,s.floor%5===0?236:209,535,14,5,[32,35,38,40,42,45,46,47,49,50].includes(s.floor)?9:0,0,true)
  ]),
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

// Only the current three atlases belong to this floor's map cache.
export function preloadElementalMotion(scene: Phaser.Scene, floor: number) {
  for (const {key, texture, floor: id, boss} of units) {
    if (id !== floor) continue;
    if (boss || floor > 30) {
      if (!scene.textures.exists(texture)) {
        const role=boss?'boss':key===arc[id-31].scout?'scout':'guard';
        const cell=boss?224:128;
        scene.load.spritesheet(texture,boss?bossMotionUrl(id):'assets/online/acting-v1/'+role+id+'.webp',{frameWidth:cell,frameHeight:cell});
      }
      continue;
    }
    const root = floor >= 11 ? NEW_ROOT : ROOT;
    const cell = MOB_CELL;
    if (!scene.textures.exists(texture)) {
      scene.load.spritesheet(texture, root + key + '.webp', {frameWidth: cell, frameHeight: cell});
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
  return !!art?.boss && drawFrame(body, art.texture, index, size);
}

export function drawElementalIntroduction(body:Phaser.GameObjects.Image,size:number,key:string,age=0) {
  const art = elementalEnemyArt(key);
  if (art?.boss && age >= 1240 && age <= 2070 && showFinale(body,art.floor,'landing',size)) return true;
  if (art?.boss && age > 2070 && showSovereign(body,art.floor,'down',age < 2420 ? 1 : 0,size)) return true;
  return bossPose(body,size,key,ceremonyFrame(age,false));
}
export function drawElementalDefeat(body:Phaser.GameObjects.Image,size:number,key:string,age=0) {
  const art = elementalEnemyArt(key);
  // The new stagger and fallen body bracket the original kneeling motion.
  if (art?.boss && (age < 175 || age >= 720) &&
    showFinale(body,art.floor,age < 175 ? 'hurt' : 'defeat',size)) return true;
  return bossPose(body,size,key,ceremonyFrame(age,true));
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

export function drawElementalEnemy(unit: Unit, key: string, time: number, serverTime: number,
  cue?: ElementalMotionCue) {
  const art = elementalEnemyArt(key);
  if (!art) return false;
  const finish = cue?.resolvesAt;
  const casting = finish !== undefined && !cue?.resolved && serverTime < finish;
  const start = cue?.castAt ?? (finish ?? serverTime) - (cue?.durationMs ?? 920);
  const charge = casting ? bound((serverTime - start) / Math.max(1, finish - start)) : 0;
  const age = cue?.resolved && finish !== undefined ? Math.max(0, serverTime - finish) :
    cue?.poseImpactAt !== undefined && Number.isFinite(cue.poseImpactAt) ? time - cue.poseImpactAt :
    finish !== undefined && !casting ? serverTime - finish : time - unit.swingAt;
  // Multi-frame attacks such as the twin breath stay anchored until their effect ends.
  const sustained = art.boss && cue?.resolved && (cue.pattern === 0 || art.floor === 30);
  const duration = Math.max(1, cue?.impactDuration ?? art.attackMs);
  const striking = !casting && (sustained || age >= 0 && age < duration);
  const phase = striking ? bound(age / duration) : 0;
  const extension = sustained ? bound((phase - .55) / .45) : phase;
  const moving = unit.moving && !casting && !striking;
  const stride = moving ? bound((time - unit.strideAt) / Math.max(1, unit.stepDuration)) : 0;
  const facing = casting ? cue?.dir ?? unit.dir : striking ? cue?.dir ?? unit.swingDir ?? unit.dir : unit.dir;
  const flight = art.wingMs ? flightClock(unit, time) / art.wingMs : art.hover ? flightClock(unit,time)/390 : 0;
  const pose = casting ? (charge < .15 ? 0 : 2)
    : striking ? (phase < .15 ? 2 : phase < .69 ? 3 : phase < .84 ? 1 : 0)
    : moving ? +(stride >= .14 && stride < .72)
    : art.wingMs ? Math.floor(flight) % 2 : 0;
  let frame = (CARDINAL_ROW[facing] ?? 0) * 4 + pose;
  if (art.boss) {
    const detailed = (casting || striking) && unit.body.scene.textures.exists(sovereignKey(art.floor));
    if (casting) frame = actionFrame(facing, undefined, detailed ? chargeTween(charge) : charge);
    else if (striking && (cue?.resolved || cue?.pattern !== undefined)) {
      frame = actionFrame(facing, undefined, undefined, detailed ? recoveryTween(extension) : extension);
    } else if (moving) frame = actionFrame(facing, stride);
    else frame = readyFrame(facing, pose);
  }
  const extraStep = art.boss && moving && hasSovereignStride(art.floor) &&
    showStride(unit.body,art.floor,facing,strideSample(stride),unit.size);
  const accent = art.boss && showSovereign(unit.body, art.floor, facing,
    sovereignPose(moving, casting ? charge : undefined, striking ? extension : undefined,
      !cue?.resolved && cue?.pattern === undefined), unit.size);
  if (!accent && !extraStep) {
    if (!drawFrame(unit.body, art.texture, frame, unit.size)) return false;
    if (art.boss && facing==='right') unit.body.setFlipX(true);
  }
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
