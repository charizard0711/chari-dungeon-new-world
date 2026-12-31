import type Phaser from 'phaser';
import {playSignature} from './arcBurst';
import {actionSoundVolume} from '../actionAudio';
import {SAKURA_FLOOR, inSakuraArena} from './sakuraLayout';
import {drawSakuraDefeat, drawSakuraEnemy, drawSakuraIntroduction, sakuraEnemyArt} from './sakuraMotion';
import type {AdventureSnapshot} from './types';

type Point = {x: number; y: number};
type Warning = AdventureSnapshot['telegraphs'][number];
type Scene = Phaser.Scene & {player: Point; combatImpactUntil?: number};
type Strike = {warning: Warning; origin: Point; at: number};

const T = 48;
const BOSS = SAKURA_FLOOR.boss;
const OPENING_MS = 2800, DEFEAT_MS = 2350;
const heading = {right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2};
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const feet = (p: Point) => ({x: (p.x + .5) * T, y: (p.y + .95) * T});

export function mountSakuraCombat(scene: Scene) {
 const art = sakuraEnemyArt(BOSS.key)!;
 const figure = scene.add.image(0, 0, art.texture).setOrigin(.5, .93).setVisible(false).setName('sakura-oboro-presentation');
 const unit = {body: figure, size: art.size, dir: 'down' as const, swingDir: 'down' as const,
  moving: false, strideAt: 0, stepDuration: 420, swingAt: -Infinity, hitUntil: 0, dead: false};
 const impact = scene.add.graphics().setDepth(39).setName('sakura-attack-impact');
 const ceremony = scene.add.graphics().setDepth(40).setName('sakura-boss-ceremony');
 const strikes: Strike[] = [];
 let defeatAt: number | undefined;
 let encounterAt: number | undefined;

 const sound = (key: string, volume: number, rate = 1) => {
  const level = actionSoundVolume(scene) * volume;
  if (level > 0 && scene.cache.audio.exists(key)) scene.sound.play(key, {volume: level, rate});
 };
 function flyingPetals(g: Phaser.GameObjects.Graphics, point: Point, progress: number, spread: number, alpha: number, count: number) {
  for (let i = 0; i < count; i++) {
   const angle = i * 2.39996, radius = spread * progress * (.3 + (i % 8) / 10);
   const x = point.x + Math.cos(angle) * radius + Math.sin(progress * 12 + i) * 9;
   const y = point.y + Math.sin(angle) * radius * .36 - progress * (18 + (i % 5) * 16);
   g.fillStyle(i % 3 ? 0xf387af : 0xffecd7, alpha).fillEllipse(x, y, 3 + i % 5, 2 + i % 2);
  }
 }
 function arc(g: Phaser.GameObjects.Graphics, origin: Point, radius: number, angle: number, alpha: number, color: number, weight: number) {
  g.lineStyle(weight, color, alpha).beginPath().arc(origin.x, origin.y, radius, angle - 1.1, angle + 1.1).strokePath();
 }
 function area(warning: Warning, caster?: Point) {
  if (warning.source !== BOSS.id || !warning.kind?.startsWith('sakura')) return;
  const origin = {x: warning.originX ?? caster?.x ?? BOSS.x, y: warning.originY ?? caster?.y ?? BOSS.y};
  strikes.push({warning, origin, at: scene.time.now});
  if (strikes.length > 4) strikes.shift();
  const nearby = warning.tiles.some(t => Math.abs(t.x - scene.player.x) + Math.abs(t.y - scene.player.y) <= 6);
  if (nearby) {
   if(warning.pattern===0&&playSignature(scene,6,actionSoundVolume(scene)))return;
   const stomp = warning.pattern === 2;
   sound('online-mob-attack-' + (stomp ? 'stone' : 'blade'), .64, stomp ? .72 : .88);
  }
 }
 function drawStrike(strike: Strike, age: number, canSee: (x: number, y: number) => boolean) {
  const {warning, origin} = strike;
  const marks = warning.tiles;
  const epicenter = warning.pattern === 2 ? {x: warning.targetX ?? marks[0]?.x ?? origin.x,
   y: warning.targetY ?? marks[0]?.y ?? origin.y} : origin;
  const progress = clamp(age / 670), alpha = Math.pow(1 - progress, 1.6), p = feet(epicenter);
  let shown = 0;
  for (const tile of warning.tiles) {
   if (!canSee(tile.x, tile.y)) continue;
   const x = (tile.x + .5) * T, y = (tile.y + .5) * T;
   impact.fillStyle(warning.pattern === 1 ? 0xffbe90 : 0xfe82ae, .18 * alpha).fillCircle(x, y, 12 + 13 * progress);
   if (shown % 3 === 0) flyingPetals(impact, {x, y}, progress, 49, alpha * .8, 4);
   if (++shown >= 40) break;
  }
  if (!canSee(epicenter.x, epicenter.y)) return;
  const angle = heading[warning.dir ?? 'down'];
  if (warning.pattern === 1) {
   const reach = Math.max(1, ...warning.tiles.map(t => Math.abs(t.x - origin.x) + Math.abs(t.y - origin.y))) * T;
   const distance = Math.min(reach, reach * (progress * 2.9 + .16));
   const tip = {x: p.x + Math.cos(angle) * distance, y: p.y - 14 + Math.sin(angle) * distance};
   impact.lineStyle(19, 0xf47298, alpha * .25).lineBetween(p.x, p.y - 14, tip.x, tip.y)
    .lineStyle(6, 0xffdcad, alpha * .85).lineBetween(p.x, p.y - 14, tip.x, tip.y)
    .lineStyle(1, 0xfff1dd, alpha).lineBetween(p.x, p.y - 14, tip.x, tip.y);
   flyingPetals(impact, tip, progress + .2, 117, alpha, 12);
  } else if (warning.pattern === 2) {
   for (let ring = 0; ring < 3; ring++) impact.lineStyle(5 - ring, ring === 1 ? 0xffeed2 : 0xf475b1, alpha * .8)
    .strokeEllipse(p.x, p.y - 12, (28 + 215 * progress) * (1 - ring * .13), (17 + 157 * progress) * (1 - ring * .13));
   flyingPetals(impact, p, progress + .13, 161, alpha * .9, 20);
  } else {
   const origin = {x: p.x, y: p.y - 24};
   arc(impact, origin, 39 + 93 * progress, angle, alpha * .47, 0xf56f9d, 19);
   arc(impact, origin, 44 + 91 * progress, angle, alpha * .93, 0xffbdcf, 6);
   arc(impact, origin, 48 + 91 * progress, angle, alpha, 0xfff0dc, 1.6);
   flyingPetals(impact, origin, progress + .1, 146, alpha, 16);
  }
 }
 function update(state: AdventureSnapshot, now: number, canSee: (x: number, y: number) => boolean,
  canSeeBody = canSee) {
  impact.clear();
  ceremony.clear();
  figure.setVisible(false);
  const encounter = state.bossEncounter;
  const inside = inSakuraArena(scene.player.x, scene.player.y);
  const phase = encounter?.phase;
  if (encounter?.phase === 'opening' && encounterAt !== encounter.at) {
   encounterAt = encounter.at;
   defeatAt = undefined;
   strikes.length = 0;
   if (inside && now - encounter.at < 1300) sound('online-mob-attack-beast', .59, .79);
  }
  if (!inside) {strikes.length = 0; return false;}
  for (let i = strikes.length - 1; i >= 0; i--) {
   const age = scene.time.now - strikes[i].at;
   if (age >= 670) strikes.splice(i, 1);
   else drawStrike(strikes[i], age, canSee);
  }
  if (encounter?.phase === 'opening' && canSeeBody(BOSS.x, BOSS.y)) {
   const p = feet(BOSS), progress = clamp((now - encounter.at) / OPENING_MS);
   const step = 1 - Math.pow(1 - clamp(progress * 2), 2);
   const y = p.y - 51 * (1 - step);
   unit.moving = progress < .58;
   unit.strideAt = scene.time.now - ((progress * 2200) % unit.stepDuration);
   if (unit.moving) drawSakuraEnemy(unit, BOSS.key, scene.time.now, now);
   else drawSakuraIntroduction(figure, art.size,progress);
   figure.setDisplaySize(figure.displayWidth * (.74 + .26 * step), figure.displayHeight * (.74 + .26 * step))
    .setPosition(p.x, y).setDepth(y / T - .1).setAlpha(.4 + step * .6).setVisible(true);
   flyingPetals(ceremony, p, progress + .14, 145, .85 * Math.sin(progress * Math.PI), 32);
   ceremony.lineStyle(2.5, 0xffc5ce, .68 * Math.sin(progress * Math.PI))
    .strokeEllipse(p.x, p.y, 56 + 169 * progress, 21 + 53 * progress);
   return false;
  }
  const boss = phase === 'cleared' || state.sakuraRage ? state.enemies.find(enemy => enemy.id === BOSS.id) : undefined;
  if (phase === 'battle' && boss && boss.hp > 0 && canSeeBody(boss.x, boss.y)) {
   const age = now - (state.sakuraRageAt ?? 0);
   const p = feet(boss), pulse = (Math.sin(scene.time.now * .006) + 1) / 2;
   ceremony.lineStyle(2, 0xf787b5, .38 + .29 * pulse).strokeEllipse(p.x, p.y, 69 + pulse * 9, 22 + pulse * 4);
   const flare = 1 - clamp(age / 1000);
   if (flare > 0) {
    ceremony.lineStyle(4, 0xffb4cd, flare * .7).strokeEllipse(p.x, p.y, 86 + 205 * (1 - flare), 33 + 104 * (1 - flare));
    flyingPetals(ceremony, p, 1.1 - flare, 153, flare, 27);
   }
  }
  if (phase !== 'cleared' || !boss || boss.hp !== 0 || !encounter || defeatAt === undefined && now - encounter.at > 3100) return false;
  if (defeatAt === undefined && scene.time.now >= (scene.combatImpactUntil ?? 0)) {
   defeatAt = scene.time.now;
   sound('boss_last_groan', .76, .87);
  }
  const age = defeatAt === undefined ? 0 : scene.time.now - defeatAt;
  if (age >= DEFEAT_MS) return false;
  if (canSeeBody(boss.x, boss.y)) {
   const p = feet(boss), rise = clamp((age - 650) / (DEFEAT_MS - 650));
   const y = p.y - 100 * rise * rise;
   drawSakuraDefeat(figure, art.size,age);
   figure.setPosition(p.x, y).setDepth(y / T - .1).setAlpha(1 - rise).setVisible(true);
   flyingPetals(ceremony, p, rise + .1, 169, Math.sin(rise * Math.PI) * .9, 32);
   ceremony.lineStyle(3, 0xffdbc0, Math.sin(rise * Math.PI)).strokeEllipse(p.x, p.y, 83 + 106 * rise, 28 + 31 * rise);
  }
  return true;
 }
 return {
  introPose: figure, area, update,
  activeCast: () => strikes.find(s => scene.time.now - s.at < 495)?.warning,
  destroy() {figure.destroy(); impact.destroy(); ceremony.destroy(); strikes.length = 0;},
 };
}
