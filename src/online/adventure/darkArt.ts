import {preloadRouteScenery,mountRouteScenery,ROUTE_STONES} from './routeScenery';
import type Phaser from 'phaser';
import {mountDungeonSign} from './dungeonSign';
import {BOSS_ENTRY_SEALED,mountTriggerPanel} from './triggerPanels';
import {
 DARK_FLOOR as floor, DARK_BRAZIER_RADIUS, DARK_SHOCK_DURATION, DARK_SHOCK_PERIOD,
 darkGateClosed, darkHazardAt, darkTile, darkWallCorners, darkWallSurface, type DarkSnapshot,
} from './darkLayout';
import {streamTerrain, TERRAIN_CHUNK} from './terrainChunks';
import {paintAbyssWallCorners} from './abyssWallCorners';

const TILE = 48;
const PATH = 'assets/online/dark-floor-v1/';
const OBJECTS = 'assets/online/dark-objects-v2/';
const SIGN_DEPTH = 1002;
const sheets = {floor: 64, rock: 64, face: 64, abyss: 48, sigil: 48};
const objectImages = {
 'dark-seal': 'seal', 'dark-brazier': 'brazier', dark_hearth: 'hearth',
 'dark-lantern': 'lantern', 'dark-statue': 'statue', 'dark-pillar': 'pillar',
 'dark-gate-arch': 'arch', 'dark-gate-doors': 'doors', 'dark-throne': 'throne',
 'dark-shadow-flame': 'shadow-flame',
};

export function preloadDarkArt(scene: Phaser.Scene) {
 preloadRouteScenery(scene,5);
 for (const [name, size] of Object.entries(sheets)) {
  const key = 'dark_' + name;
  if (!scene.textures.exists(key)) scene.load.spritesheet(key, PATH + name + '.webp', {frameWidth: size, frameHeight: size});
 }
 if (!scene.textures.exists('dark_fog')) scene.load.image('dark_fog', PATH + 'fog.webp');
 for (const [key, name] of Object.entries(objectImages)) {
  if (!scene.textures.exists(key)) scene.load.image(key, OBJECTS + name + '.webp');
 }
 if (!scene.textures.exists('dark-safe-flame')) {
  scene.load.spritesheet('dark-safe-flame', OBJECTS + 'safe-flame.webp', {frameWidth: 64, frameHeight: 64});
 }
}

export function darkPropArt(prop: {kind: string; chestType?: string}): {key: string; frame?: number; alpha?: number} {
 if (prop.kind === 'portal') return {key: 'adventure_detail_v2', frame: 14};
 if (prop.kind === 'hearth') return {key: 'dark_hearth'};
 if (prop.kind === 'seal' || prop.kind === 'brazier') return {key: 'dark_prop_hit', alpha: .001};
 if (prop.kind === 'stairs') return {key: 'boss_stage_stairs'};
 return {key: 'online_chest_' + (prop.chestType ?? 'common')};
}

export function mountDarkFog(scene: Phaser.Scene, fog: Phaser.GameObjects.Graphics) {
 const camera = scene.cameras.main;
 const haze = scene.add.tileSprite(0, 0, camera.width + 4, camera.height + 4, 'dark_fog').setOrigin(0).setDepth(fog.depth + 1)
  .setTint(0xb9a0d2).setAlpha(.68).setName('dark-abyss-fog');
 haze.setMask(fog.createGeometryMask());
 return {
  update() {
   const view = camera.worldView;
   if (haze.width !== camera.width + 4 || haze.height !== camera.height + 4)
    haze.setSize(camera.width + 4, camera.height + 4);
   haze.setPosition(view.x - 2, view.y - 2);
   const x = Math.round(view.x * .3), y = Math.round(view.y * .3);
   if (x !== haze.tilePositionX || y !== haze.tilePositionY) haze.setTilePosition(x, y);
  },
  destroy() {haze.clearMask(true); haze.destroy();},
 };
}

const TINT: Record<string, number> = {
 '.': 0xc9bccb, H: 0xc7d2d9, B: 0xe2c4bf, V: 0xdbbbd5, A: 0xe4bcd2, P: 0xcdc3d0, R: 0xd7c4be,
};
const edges = [
 {dx: 0, dy: -1, x: 0, y: 0, w: TILE, h: 3},
 {dx: 0, dy: 1, x: 0, y: TILE - 3, w: TILE, h: 3},
 {dx: -1, dy: 0, x: 0, y: 0, w: 3, h: TILE},
 {dx: 1, dy: 0, x: TILE - 3, y: 0, w: 3, h: TILE},
];
const floorTile = (tile: string) => tile !== '#' && tile !== 'M';
const CORNER_STONE={stone:0x545064,rim:0xa599ae,face:0x232031};

export function drawDarkGround(scene: Phaser.Scene) {
 const stamp = scene.make.image({key: 'dark_floor', frame: 0, add: false}).setOrigin(0);
 const ink = scene.make.graphics({x: 0, y: 0}, false);
 const streaming = streamTerrain(scene, floor.width, floor.height, (chunkX, chunkY) => {
  const size = TERRAIN_CHUNK * TILE;
  const render = scene.add.renderTexture(chunkX * TILE, chunkY * TILE, size, size).setOrigin(0)
   .setDepth(-5).setName('dark-terrain-chunk');
  render.beginDraw();
  ink.clear();
  for (let y = chunkY; y < Math.min(floor.height, chunkY + TERRAIN_CHUNK); y++) {
   for (let x = chunkX; x < Math.min(floor.width, chunkX + TERRAIN_CHUNK); x++) {
    const tile = darkTile(x, y);
    const left = (x - chunkX) * TILE, top = (y - chunkY) * TILE;
    const variation = (x * 23 + y * 11 + x * y) % 8;
    const north = darkTile(x, y - 1), south = darkTile(x, y + 1);
    stamp.setFlip(false, false);
    if (tile === 'M') {
     const flipX = Math.floor(x / 12) % 2 !== 0, flipY = Math.floor(y / 12) % 2 !== 0;
     const cx = flipX ? 11 - x % 12 : x % 12, cy = flipY ? 11 - y % 12 : y % 12;
     stamp.setTexture('dark_abyss', cy * 12 + cx).setFlip(flipX, flipY).setTint(0xc3addc).setDisplaySize(TILE, TILE);
     render.batchDraw(stamp, left, top);
     if (floorTile(north) || darkWallSurface(x, y - 1)) {
      ink.fillStyle(0x040509, .6).fillRect(left, top, TILE, 10).fillStyle(0x080713, .26).fillRect(left, top + 10, TILE, 8);
     }
     const corner=darkWallCorners(x,y);
     if(corner)paintAbyssWallCorners(ink,corner,left,top,TILE,CORNER_STONE);
     continue;
    }
    if (tile === '#') {
     if (!darkWallSurface(x, y)) continue;
     const wallStart = left, wallEnd = left + TILE;
     stamp.setTexture('dark_rock', variation).setTint(0xc8bad4).setDisplaySize(TILE, TILE);
     render.batchDraw(stamp, left, top);
     const openSouth = south !== '#', openNorth = north !== '#';
     if (openSouth) {
      stamp.setTexture('dark_face', variation % 4).setTint(0x8e7b9b).setDisplaySize(TILE, 17);
      render.batchDraw(stamp, left, top + 31);
      ink.fillStyle(0x968ca2, .32).fillRect(left, top + 25, TILE, 5)
       .fillStyle(0x0e0d19, .64).fillRect(left, top + 32, TILE, 5)
       .fillStyle(0x05060e, .78).fillRect(left, top + 45, TILE, 3);
      ink.lineStyle(2, 0xaca1a7, .74).lineBetween(wallStart, top + 27, wallEnd, top + 27);
      ink.lineStyle(1, 0x100c16, .96).lineBetween(wallStart, top + 32, wallEnd, top + 32);
      const joint = left + (variation % 2 ? 15 : 34);
      ink.lineStyle(1, 0x090910, .85).lineBetween(joint, top + 35, joint, top + 45);
     }
     if (openNorth) ink.fillStyle(0x9c8aa9, .47).fillRect(left, top, TILE, 4);
     const bevelEnd = top + (openSouth ? 27 : TILE);
     const topJoint = top + (openNorth ? 4 : 0);
     if (darkTile(x - 1, y) !== '#') {
      ink.fillStyle(0xaba3b6, .37).beginPath().moveTo(left, top).lineTo(left + 6, topJoint)
       .lineTo(left + 6, bevelEnd).lineTo(left, bevelEnd + (openSouth ? 5 : 0)).closePath().fillPath();
      ink.lineStyle(1, 0xcebac2, .64).lineBetween(left + 5, topJoint, left + 5, bevelEnd);
     }
     if (darkTile(x + 1, y) !== '#') {
      ink.fillStyle(0x0a0a14, .6).beginPath().moveTo(wallEnd, top).lineTo(wallEnd - 6, topJoint)
       .lineTo(wallEnd - 6, bevelEnd).lineTo(wallEnd, bevelEnd + (openSouth ? 5 : 0)).closePath().fillPath();
     }
     continue;
    }
    const localX = x - floor.boss.x + 3, localY = y - floor.boss.y + 2;
    const engraved = tile === 'A' && localX >= 0 && localX < 8 && localY >= 0 && localY < 8;
    if(tile==='.'||tile==='H')stamp.setTexture(ROUTE_STONES,variation*16+2).clearTint().setDisplaySize(TILE,TILE);
    else stamp.setTexture(engraved ? 'dark_sigil' : 'dark_floor', engraved ? localY * 8 + localX : variation)
     .setTint(TINT[tile] ?? TINT['.']).setDisplaySize(TILE, TILE);
    render.batchDraw(stamp, left, top);
    if (north === '#') ink.fillStyle(0x080712, .52).fillRect(left, top, TILE, 6)
     .fillStyle(0x0b0a14, .24).fillRect(left, top + 6, TILE, 5);
    if (darkTile(x - 1, y) === '#') ink.fillStyle(0x090713, .42).fillRect(left, top, 4, TILE);
    for (const {dx, dy, x: bx, y: by, w, h} of edges) {
     if (darkTile(x + dx, y + dy) !== 'M') continue;
     ink.fillStyle(0x0d0916, .92).fillRect(left + bx, top + by, w, h);
     const metal = tile === 'P' ? 0xa07a57 : 0x918694;
     ink.fillStyle(metal, .78).fillRect(left + bx + (dx > 0 ? -1 : 0), top + by + (dy > 0 ? -1 : 0),
      dx ? 2 : w, dy ? 2 : h);
    }
    if (tile === 'P' || tile === 'R') {
     ink.fillStyle(0x171221, .38).fillRect(left + 3, top + 3, TILE - 6, TILE - 6)
      .lineStyle(1, 0x8d6c57, .66).strokeRect(left + 3, top + 3, TILE - 6, TILE - 6);
     for (const ax of [8, 40]) for (const ay of [8, 40]) ink.fillStyle(0xcaa478, .69).fillCircle(left + ax, top + ay, 1.45);
    }
    if (darkHazardAt(x, y)) {
     ink.fillStyle(0x272032, .97).fillRoundedRect(left + 11, top + 11, 26, 26, 4)
      .lineStyle(1, 0xc2a1c9, .9).strokeRoundedRect(left + 11, top + 11, 26, 26, 4);
     rune(ink, left + 24, top + 24, 8, 0xd6b5d8, .85);
    }
   }
  }
  render.batchDraw(ink, 0, 0);
  render.endDraw();
  return render;
 });
 scene.events.once('shutdown', () => {stamp.destroy(); ink.destroy();});
 streaming.update();
 return {destroy: streaming.destroy};
}

function rune(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number, alpha = 1) {
 g.lineStyle(1.4, color, alpha).beginPath().moveTo(x, y - r).lineTo(x + r, y + r * .1)
  .lineTo(x, y + r).lineTo(x - r, y + r * .1).closePath().strokePath()
  .lineBetween(x - r * .6, y + r * .2, x + r * .6, y + r * .2)
  .lineBetween(x, y - r * 1.1, x, y + r * 1.1)
  .fillStyle(color, alpha).fillCircle(x, y + r * .15, r * .22);
}

function prepareDarkHitArea(scene: Phaser.Scene) {
 if (scene.textures.exists('dark_prop_hit')) return;
 const g = scene.add.graphics();
 g.fillStyle(0xffffff).fillRect(0, 0, 12, 12);
 g.generateTexture('dark_prop_hit', 12, 12);
 g.destroy();
}

type DarkScene = Phaser.Scene & {packet: {
 adventure: {snapshot: DarkSnapshot};
 serverTime?: number;
 clockReceivedAt?: number;
}};
type Point = {x: number; y: number};
const propSize: Record<string, readonly [number, number]> = {
 pillar: [57, 89], lantern: [53, 84], statue: [64, 93], throne: [151, 134],
};
const sealTint = {locked: 0xb4a7b8, ready: 0xffebcc, active: 0xf0e4ff};

function fitProp(image: Phaser.GameObjects.Image, maxWidth: number, maxHeight: number) {
 return image.setScale(Math.min(maxWidth / image.width, maxHeight / image.height));
}

function safetyMark(g: Phaser.GameObjects.Graphics, x: number, y: number, glow: number) {
 const centerX = (x + .5) * TILE, centerY = (y + .5) * TILE;
 const radius = DARK_BRAZIER_RADIUS;
 g.fillStyle(0x7ad8bd, .07 + glow * .025);
 for (let dy = -radius; dy <= radius; dy++) {
  const reach = radius - Math.abs(dy);
  g.fillRect((x - reach) * TILE, (y + dy) * TILE, (1 + reach * 2) * TILE, TILE);
 }
 g.lineStyle(2, 0x87e7c5, .33 + glow * .21).strokeEllipse(centerX, centerY, 93 + glow * 8, 50 + glow * 5)
  .lineStyle(1, 0xbdffeb, .58).strokeEllipse(centerX, centerY, 74, 37);
 for (const dx of [-1, 1]) for (const dy of [-1, 1]) rune(g, centerX + dx * 24, centerY + dy * 14, 4.3, 0xc1fce3, .94);
}

function shadowWisp(g: Phaser.GameObjects.Graphics, x: number, y: number, age: number, base: number) {
 const px = x + Math.sin(age * 5 + x * .04) * 9, py = y - age * 28;
 g.fillStyle(base, (1 - age) * .32).fillEllipse(px, py, 13 + age * 7, 4 + age * 5)
  .fillStyle(base, (1 - age) * .77).fillCircle(px + 2, py - 2, 1.2 + age * .78);
}

export function mountDarkScenery(scene: DarkScene, paintOverhang: (image: Phaser.GameObjects.Image, depthOffset: number) => void) {
 const route=mountRouteScenery(scene,5,floor,image=>paintOverhang(image,0));
 prepareDarkHitArea(scene);
 const titleSigns = floor.areas.filter(area => area.id !== 'gate').map(area => {
  const x = area.sign.x + .5, y = area.sign.y + .15;
  const message = area.id === 'entry' ? '黒廟の番人を倒し、三つの封印を解く' : undefined;
  return {area, sign: mountDungeonSign(scene, x * TILE, y * TILE, area.name, {message, depth: SIGN_DEPTH})};
 });
 const decor = floor.decor.map(prop => {
  const [width, height] = propSize[prop.art] ?? propSize.pillar;
  const view = fitProp(scene.add.image((prop.x + .5) * TILE, (prop.y + 1) * TILE, 'dark-' + prop.art), width, height)
   .setOrigin(.5, 1).setDepth(prop.y + .66).setVisible(false);
  if (prop.art === 'throne') view.setName('dark-throne-decor');
  return {prop, view};
 });
 const directions = ['西', '東', '北'];
 const seals = floor.seals.map((p, index) => {
  const x = (p.x + .5) * TILE, y = (p.y + 1) * TILE;
  const view = fitProp(scene.add.image(x, y, 'dark-seal'), 74, 90).setOrigin(.5, 1)
   .setTint(sealTint.locked).setDepth(p.y + .71).setVisible(false).setName(p.id);
  const sign = mountDungeonSign(scene, index === 2 ? x + 84 : x, y - 119, directions[index] + 'の封印', {
   message: '黒廟の番人を倒すと解けます', depth: SIGN_DEPTH,
  });
  return {p, view, sign, phase: 'locked' as keyof typeof sealTint};
 });
 const braziers = floor.braziers.map(p => {
  const x = (p.x + .5) * TILE, y = (p.y + 1) * TILE;
  const view = fitProp(scene.add.image(x, y, 'dark-brazier'), 69, 57).setOrigin(.5, 1)
   .setDepth(p.y + .71).setVisible(false).setName(p.id);
  const flame = scene.add.image(x, y - view.displayHeight * .76, 'dark-safe-flame', 0).setOrigin(.5, .85)
   .setDisplaySize(49, 49).setDepth(p.y + .73).setVisible(false).setName(p.id + '-flame');
  const sign = mountDungeonSign(scene, x, y - 113, '守護の火', {message: '火を灯すと周囲が安全地帯に', depth: SIGN_DEPTH});
  return {p, view, flame, sign, lit: false};
 });
 const gateX = (floor.gate.x + floor.gate.w * .5) * TILE, gateY = (floor.gate.y + 1) * TILE;
 const doorY = gateY + 6;
 const doors = scene.add.image(gateX, doorY, 'dark-gate-doors').setOrigin(.5, 1).setDisplaySize(124, 46)
  .setDepth(floor.gate.y + .55).setVisible(false).setName('dark-gate-doors');
 const arch = scene.add.image(gateX, gateY + 19, 'dark-gate-arch').setOrigin(.5, 1).setDisplaySize(176, 68)
  .setDepth(floor.gate.y + .82).setVisible(false).setName('dark-gate-arch');
 const gateSign = mountDungeonSign(scene, gateX, gateY + 39, '黒蝕の大門', {message: '西・東・北の封印を解く', depth: SIGN_DEPTH});
 const start=mountTriggerPanel(scene,floor.bossPad.x,floor.bossPad.y,'boss');
 const groundEffects = scene.add.graphics().setDepth(-1.15).setName('dark-area-ground');
 const airEffects = scene.add.graphics().setDepth(38).setName('dark-ambient-effects');
 const lanterns = decor.filter(({prop}) => prop.art === 'lantern');
 const shadowFlames = Array.from({length: 6}, () => scene.add.image(0, 0, 'dark-shadow-flame')
  .setOrigin(.5, .92).setDepth(38.1).setVisible(false).setName('dark-shadow-ambient'));
 let flameCount = 0;
 function shadowFlame(x: number, y: number, size: number, sway: number, alpha: number, flip: boolean) {
  if (flameCount >= shadowFlames.length) return;
  shadowFlames[flameCount++].setPosition(x, y).setDisplaySize(size * .58, size).setRotation(sway)
   .setAlpha(alpha).setFlipX(flip).setVisible(true);
 }
 let previousGate: boolean | undefined;
 let lastEffects = -Infinity;

 return {
  update(canSee: (x: number, y: number) => boolean, stairsOpen: boolean) {
   route.update(canSee);
   const now = scene.time.now;
   const state = scene.packet.adventure.snapshot;
   const serverNow = (scene.packet.serverTime ?? Date.now()) +
    (scene.packet.clockReceivedAt === undefined ? 0 : performance.now() - scene.packet.clockReceivedAt);
   const phase = state.bossEncounter?.phase;
   const fighting = phase === 'opening' || phase === 'battle';
   for (const {area, sign} of titleSigns) {
    sign.setVisible((area.id !== 'arena' || !fighting) && canSee(Math.floor(area.sign.x + .5), Math.floor(area.sign.y + .15)));
   }
   for (const {prop, view} of decor) {
    view.setVisible((prop.art !== 'throne' || !stairsOpen) && canSee(prop.x, prop.y));
    // Copy the crown over the fog without covering the boss in the arena.
    if (prop.art === 'throne') paintOverhang(view, -.1);
   }
   for (const seal of seals) {
    const {p, view, sign} = seal;
    const seen = canSee(p.x, p.y);
    view.setVisible(seen);
    sign.setVisible(seen);
    if (!seen) continue;
    const expires = state.darkSeals?.[p.id] ?? 0;
    const seconds = Math.max(0, Math.ceil((expires - serverNow) / 1000));
    const next = state.darkGateOpen || seconds > 0 ? 'active' : state.darkMidbossDown ? 'ready' : 'locked';
    if (seal.phase !== next) {
     seal.phase = next;
     view.setTint(sealTint[next]);
    }
    sign.setMessage(state.darkGateOpen ? (state.darkSealsSynchronized ? '協力して開門済み' : '開門済み') : seconds ?
     '解除中　残り ' + seconds + ' 秒' : state.darkMidbossDown ? 'クリックして封印を解く' : '黒廟の番人を倒すと解けます');
   }
   for (const brazier of braziers) {
    const {p, view, flame, sign} = brazier;
    const seen = canSee(p.x, p.y), seconds = Math.max(0, Math.ceil(((state.darkBraziers?.[p.id] ?? 0) - serverNow) / 1000));
    brazier.lit = seconds > 0;
    view.setVisible(seen);
    flame.setVisible(seen && brazier.lit);
    sign.setVisible(seen && !stairsOpen);
    if (!seen) continue;
    sign.setMessage(brazier.lit ? '安全地帯　残り ' + seconds + ' 秒' : '火を灯すと周囲が安全地帯に');
   }
   const gateTile = floor.gate.x + 1;
   const gateSeen = canSee(gateTile, floor.gate.y) || canSee(gateTile, floor.gate.y + 1);
   const closed = darkGateClosed(state);
   arch.setVisible(gateSeen);
   doors.setVisible(gateSeen);
   gateSign.setVisible(gateSeen && canSee(gateTile, floor.gate.y + 1));
   gateSign.setMessage(state.darkGateOpen ? (closed ? BOSS_ENTRY_SEALED : '開門済み') :
    state.darkMidbossDown ? '制限時間内に西・東・北の封印を解く' : '黒廟の番人を倒し、三つの封印を解く');
   if (closed !== previousGate) {
    scene.tweens.killTweensOf(doors);
    const y = doorY - (closed ? 0 : 32), alpha = Number(closed);
    if (gateSeen && previousGate !== undefined) scene.tweens.add({targets: doors, y, alpha, duration: 500, ease: 'Cubic.easeOut'});
    else doors.setY(y).setAlpha(alpha);
    previousGate = closed;
   }
   const waiting = !!state.darkGateOpen && !state.stairs && !stairsOpen && (!phase || phase === 'waiting') && canSee(floor.bossPad.x, floor.bossPad.y);
   start.update(waiting);

   if (now - lastEffects < 85) return;
   lastEffects = now;
   groundEffects.clear();
   airEffects.clear();
   flameCount=0;
   const camera = scene.cameras.main.worldView;
   const at = (p: Point) => camera.contains((p.x + .5) * TILE, (p.y + .5) * TILE) && canSee(p.x, p.y);
   const pulse = serverNow % DARK_SHOCK_PERIOD, charged = pulse < DARK_SHOCK_DURATION, charging = pulse > DARK_SHOCK_PERIOD - 950;
   if (charged || charging) {
    for (const p of floor.hazards) {
     if (!at(p)) continue;
     const x = (p.x + .5) * TILE, y = (p.y + .5) * TILE;
     const color = charged ? 0xd89ae9 : 0xc7b4dc;
     groundEffects.fillStyle(color, charged ? .19 : .10).fillRoundedRect(x - 20, y - 20, 40, 40, 4)
      .lineStyle(2, color, .92).strokeRoundedRect(x - 20, y - 20, 40, 40, 4);
     if (!charged) continue;
     const sway = Math.sin(now * .009 + p.x + p.y);
     rune(groundEffects, x, y, 12 + sway * 1.2, 0xf4d4fb);
     shadowFlame(x, y + 10, 47 + 7 * sway, sway * .13, .8 + .14 * sway, Math.floor(now / 170 + p.y) % 2 === 0);
     shadowWisp(airEffects, x, y, (now * .002 + p.x) % 1, color);
    }
   }
   for (const {p, phase, view} of seals) {
    if (phase === 'locked' || !at(p)) continue;
    const gemY = view.y - view.displayHeight * .64, active = phase === 'active';
    const color = active ? 0xe2adff : 0xffbf75;
    const strength = .07 + (.5 + .5 * Math.sin(now * .004 + p.x)) * .07;
    airEffects.fillStyle(color, strength).fillCircle(view.x, gemY, active ? 15 : 11);
    if (active) {
     const sway = Math.sin(now * .008 + p.y);
     shadowFlame(view.x, gemY + 6, 27 + sway * 4, sway * .15, .51 + sway * .14, Math.floor(now / 170 + p.y) % 2 === 0);
     rune(groundEffects, view.x, (p.y + .73) * TILE, 16, 0xe4b8ff, .38 + strength);
    }
    shadowWisp(airEffects, view.x, gemY - 4, (now * .0013 + p.y / 9) % 1, color);
   }
   for (const {p, lit, view, flame} of braziers) {
    if (!lit || !at(p)) continue;
    const glow = .5 + Math.sin(now * .008 + p.x) * .5;
    const frame = Math.floor(now / 125 + p.y) % 4;
    if (Number(flame.frame.name) !== frame) flame.setFrame(frame);
    safetyMark(groundEffects, p.x, p.y, glow);
    shadowWisp(airEffects, view.x, flame.y - 15, (now * .0018 + p.y / 9) % 1, 0x8bf9ce);
   }
   for (const {prop, view} of lanterns) {
    const lampY = view.y - view.displayHeight * .83;
    if (!view.visible || !camera.contains(view.x, lampY)) continue;
    const sway = Math.sin(now * .013 + prop.x * .8), rise = (1 + sway) * .5;
    airEffects.fillStyle(0xe99d56, .06 + rise * .09).fillEllipse(view.x, lampY, 23 + rise * 9, 20 + rise * 9)
     .fillStyle(0xffac64, .28 + rise * .26).fillEllipse(view.x + sway * 1.3, lampY - 2, 4 + rise * 1.8, 7 + rise * 3)
     .fillStyle(0xffd4a4, .35 + rise * .29).fillEllipse(view.x + sway, lampY, 2.2, 4 + rise * 1.7);
    shadowWisp(airEffects, view.x, lampY - 5, (now * .001 + prop.x / 8) % 1, 0xe7a371);
   }
   for (let i=flameCount; i<shadowFlames.length; i++) shadowFlames[i].setVisible(false);
  },
  destroy() {
   route.destroy();
   for (const {sign} of titleSigns) sign.destroy();
   for (const {view} of decor) view.destroy();
   for (const {view, sign} of [...seals, ...braziers]) {view.destroy(); sign.destroy();}
   for (const {flame} of braziers) flame.destroy();
   for (const flame of shadowFlames) flame.destroy();
   scene.tweens.killTweensOf(doors);
   for (const object of [gateSign, start, doors, arch, groundEffects, airEffects]) object.destroy();
  },
 };
}
