import {preloadRouteScenery,mountRouteScenery,ROUTE_STONES} from './routeScenery';
import type Phaser from 'phaser';
import {paintAbyssWallCorners} from './abyssWallCorners';
import {mountDungeonSign} from './dungeonSign';
import {PARTY_FOG_DEPTH} from './bossPresentation';
import {SAKURA_FLOOR as floor, inSakuraArena, sakuraGateClosed, sakuraTile, sakuraWallCorners} from './sakuraLayout';
import {streamTerrain, TERRAIN_CHUNK} from './terrainChunks';
import {BOSS_ENTRY_SEALED, mountTriggerPanel} from './triggerPanels';
import type {AdventureSnapshot} from './types';

const T = 48;
const TREE = 'sakura_tree';
const STONE = 'sakura_stone';
const WATER = 'sakura_water';
const WOOD = 'sakura_bridge_wood';
const TORII = 'sakura_torii';
const LANTERN = 'sakura_stone_lantern';
const TEXTURE_DIR = 'assets/online/sakura-floor-v1/';
const chop = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const center = (tile: number) => (tile + .5) * T;
const seed = (x: number, y: number) => ((x * 587 + y * 727 + x * y * 107) ^ (x * 67 + y * 131)) >>> 0;
const edges = [[0, -1], [0, 1], [-1, 0], [1, 0]] as const;

export function preloadSakuraArt(scene: Phaser.Scene) {
 preloadRouteScenery(scene,6);
 scene.load.image(TREE, TEXTURE_DIR + 'tree.webp');
 scene.load.image(TORII, TEXTURE_DIR + 'torii.webp');
 scene.load.image(LANTERN, TEXTURE_DIR + 'stone-lantern.webp');
 scene.load.image(WATER, 'assets/terrain/water-v1/water.png');
 scene.load.spritesheet(WOOD, 'assets/online/housing-v1/floors.webp', {frameWidth: 256, frameHeight: 256});
 scene.load.spritesheet(STONE, 'assets/online/maze-v1/floors.webp', {frameWidth: 128, frameHeight: 128});
}

export function sakuraPropArt(prop: {kind: string; chestType?: string}): {key: string; frame?: number; alpha?: number} {
 if (prop.kind === 'portal') return {key: 'adventure_detail_v2', frame: 14};
 if (prop.kind === 'stairs') return {key: 'boss_stage_stairs'};
 return {key: 'online_chest_' + (prop.chestType === 'gold' ? 'rare' : prop.chestType ?? 'common')};
}

export function drawSakuraGround(scene: Phaser.Scene) {
 const stamp = scene.make.image({key: STONE, frame: 0, add: false}).setOrigin(0);
 const ink = scene.make.graphics({}, false);
 const terrain = streamTerrain(scene, floor.width, floor.height, (cx, cy) => {
  const size = TERRAIN_CHUNK * T;
  const texture = scene.add.renderTexture(cx * T, cy * T, size, size).setOrigin(0)
   .setDepth(-5).setName('sakura-terrain-chunk');
  texture.beginDraw();
  ink.clear();
  for (let y = cy; y < Math.min(floor.height, cy + TERRAIN_CHUNK); y++) {
   for (let x = cx; x < Math.min(floor.width, cx + TERRAIN_CHUNK); x++) {
    const tile = sakuraTile(x, y), px = (x - cx) * T, py = (y - cy) * T;
    const variation = seed(x, y);
    if (tile === 'M') {
     const corner = sakuraWallCorners(x, y);
     if (corner) paintAbyssWallCorners(ink, corner, px, py, T, {stone: 0x66745a, rim: 0xc0bb91, face: 0x242c26});
     continue;
    }
    if (tile === '#') {
     const visible = edges.some(([dx, dy]) => !['M', '#'].includes(sakuraTile(x + dx, y + dy)));
     if (!visible) continue;
     stamp.setTexture(STONE, variation % 4).setTint(0x828b78).setDisplaySize(T, T);
     texture.batchDraw(stamp, px, py);
     ink.fillStyle(0x24302a, .63).fillRect(px, py + 27, T, 21);
     ink.lineStyle(2, 0xd0c9a3, .66).lineBetween(px, py + 3, px + T, py + 3)
      .lineBetween(px, py + 25, px + T, py + 25);
     ink.lineStyle(1, 0x151f1a, .9).lineBetween(px, py + 37, px + T, py + 37)
      .lineBetween(px + 12 + variation % 24, py + 27, px + 12 + variation % 24, py + 37);
     if (sakuraTile(x - 1, y) !== '#') ink.fillStyle(0xd2d0a4, .22).fillRect(px + 2, py + 5, 4, 39);
     if (sakuraTile(x + 1, y) !== '#') ink.fillStyle(0x19221a, .57).fillRect(px + 43, py + 5, 5, 41);
     continue;
    }
    if (tile === 'W') {
     stamp.setTexture(WATER).setTint(variation % 5 ? 0xa9d6d6 : 0xc0e2db).setDisplaySize(T, T);
     texture.batchDraw(stamp, px, py);
     if (y < 43) ink.fillStyle(0x111f2a, (43-y)*.08).fillRect(px, py, T, T);
     if (sakuraTile(x, y - 1) !== 'W') ink.fillStyle(0x101e27, .4).fillRect(px, py, T, 5);
     continue;
    }
    if (tile === 'B') {
     stamp.setTexture(WOOD, 0).setTint(0xbea498).setDisplaySize(T, T);
     texture.batchDraw(stamp, px, py);
     for (const rail of [py + 3, py + 45]) {
      ink.lineStyle(5, 0x54372d, .97).lineBetween(px, rail, px + T, rail)
       .lineStyle(1, 0xe5b283, .75).lineBetween(px, rail - 1, px + T, rail - 1);
      if (x % 2 === 0) ink.fillStyle(0x956347).fillRoundedRect(px + 21, rail - 3, 6, 7, 1)
       .fillStyle(0xebb082, .85).fillRect(px + 22, rail - 2, 4, 1);
     }
     continue;
    }
    const tint = tile === 'A' ? 0xd0a3a6 : tile === 'R' ? 0xf1b19f : 0xcac5a8;
    if(tile==='.'||tile==='H')stamp.setTexture(ROUTE_STONES,(variation%8)*16+3).clearTint().setDisplaySize(T,T);
    else stamp.setTexture(STONE, variation % 4).setTint(tint).setDisplaySize(T, T);
    texture.batchDraw(stamp, px, py);
    ink.lineStyle(1, 0x283b33, .3).strokeRect(px, py, T, T);
    if (sakuraTile(x, y - 1) === '#') ink.fillStyle(0x17271c, .35).fillRect(px, py, T, 7);
    if (variation % 4 === 0) {
     ink.fillStyle(0xf9adbf, .62).fillEllipse(px + 9 + variation % 18, py + 7, 4, 2)
      .fillEllipse(px + 30, py + 14 + variation % 23, 3, 2).fillEllipse(px + 39, py + 10, 2, 3);
    }
   }
  }
  paintArenaSeal(ink, cx, cy);
  texture.batchDraw(ink, 0, 0).endDraw();
  return texture;
 });
 scene.events.once('shutdown', () => {terrain.destroy(); stamp.destroy(); ink.destroy();});
}

function paintArenaSeal(g: Phaser.GameObjects.Graphics, cx: number, cy: number) {
 const x = center(floor.boss.x - cx), y = center(floor.boss.y - cy + 2);
 const size = TERRAIN_CHUNK * T;
 if (x < -182 || x > size + 182 || y < -130 || y > size + 130) return;
 g.fillStyle(0x322a33, .21).fillEllipse(x, y, 354, 246)
  .lineStyle(3, 0xd4a88c, .61).strokeEllipse(x, y, 353, 246)
  .lineStyle(1, 0xf5bfad, .46).strokeEllipse(x, y, 334, 230)
  .lineStyle(2, 0x7f424b, .54).strokeEllipse(x, y, 320, 219);
 for (let i = 0; i < 5; i++) {
  const a = i * Math.PI * .4 - Math.PI / 2;
  const px = x + Math.cos(a) * 124, py = y + Math.sin(a) * 84;
  blossom(g, px, py, 11, 0xd39a9d, .42);
 }
 blossom(g, x, y, 82, 0xc68a94, .28);
 blossom(g, x, y, 64, 0xebabaf, .19);
 g.fillStyle(0xddb58d, .64).fillCircle(x, y, 7).fillStyle(0xffe0b3, .38).fillCircle(x - 1, y - 1, 3);
}

function blossom(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number, alpha: number) {
 g.fillStyle(color, alpha);
 for (let i = 0; i < 5; i++) {
  const a = i * Math.PI * .4 - Math.PI / 2;
  g.fillCircle(x + Math.cos(a) * r * .52, y + Math.sin(a) * r * .52, r * .44);
 }
}

function drawGateGrille(g: Phaser.GameObjects.Graphics, x: number, y: number, width: number) {
 const left = x - width * .33, right = x + width * .33;
 g.fillStyle(0x291b27, .86).fillRect(left, y - 89, right - left, 82);
 for (let col = left + 4; col < right; col += 10) {
  g.fillStyle(0x603432).fillRect(col, y - 89, 4, 82)
   .fillStyle(0xd49a78, .76).fillRect(col, y - 89, 1.5, 82);
 }
 g.fillStyle(0x39232a).fillRect(left, y - 36, right - left, 7)
  .fillStyle(0xb37a59).fillRect(left, y - 36, right - left, 1)
  .fillStyle(0x715045).fillRect(left, y - 13, right - left, 5);
}

export function mountSakuraScenery(scene: Phaser.Scene, revealOverhang: (image: Phaser.GameObjects.Image) => void, fog?: Phaser.GameObjects.Graphics) {
 const route=mountRouteScenery(scene,6,floor,revealOverhang,fog);
 const objects = floor.decor.filter(prop => prop.art !== 'torii').map(prop => {
  const px = center(prop.x), py = (prop.y + .93) * T;
  if (prop.art === 'tree') {
   const shadow = scene.add.ellipse(px + 9, py - 1, 72, 19, 0x151c18, .35).setDepth(prop.y + .01);
   const image = scene.add.image(px, py, TREE).setOrigin(.5, .91).setDepth(prop.y + .65).setName('sakura-cherry-tree');
   const height = prop.size;
   if ('white' in prop && prop.white) image.setTint(0xffecea);
   image.setDisplaySize(height * image.width / image.height, height);
   return {prop, show: (visible: boolean) => {image.setVisible(visible); shadow.setVisible(visible);}};
  }
  const gate = prop.art === 'shrine';
  const image = scene.add.image(px, py, gate ? TORII : LANTERN).setOrigin(.5, .98)
   .setDepth(prop.y + .65).setName(gate ? 'sakura-shrine' : 'sakura-stone-lantern');
  const height = gate ? prop.size * .76 : prop.size * 1.14;
  image.setDisplaySize(height * image.width / image.height, height);
  return {prop, show: (visible: boolean) => {
   image.setVisible(visible);
   if (visible && gate) revealOverhang(image);
  }};
 });
 const signs = floor.areas.map(area => ({
  area,
  sign: mountDungeonSign(scene, center(area.sign.x), center(area.sign.y) - 19, area.name, {depth:PARTY_FOG_DEPTH+2}),
 }));
 const gateX = (floor.gate.x + floor.gate.w / 2) * T, gateY = (floor.gate.y + .9) * T;
 const gateWidth = floor.gate.w * T + 45;
 const gate = scene.add.image(gateX, gateY, TORII).setOrigin(.5, .98).setDepth(floor.gate.y + .62)
  .setDisplaySize(gateWidth, gateWidth * 272/384).setName('sakura-torii-gate');
 const grille = scene.add.graphics().setDepth(floor.gate.y + .61);
 drawGateGrille(grille, gateX, gateY, gateWidth);
 const gateSign = mountDungeonSign(scene, gateX, gateY + 24, '花霞の鳥居', {message: '花紋を一、二、三の順に踏む'});
 const start = mountTriggerPanel(scene, floor.bossPad.x, floor.bossPad.y, 'boss');
 const crests = floor.crests.map(crest => {
  const x = center(crest.x), y = center(crest.y);
  const base = scene.add.graphics().setDepth(-.87).setName(crest.id);
  const text = scene.add.text(x + 12, y + 9, String(crest.order), {
   fontFamily: 'Meiryo', fontSize: '13px', fontStyle: 'bold', color: '#fff1d7', stroke: '#261728', strokeThickness: 3,
  }).setOrigin(.5).setDepth(-.85);
  return {...crest, base, text, drawn: -1};
 });
 const petals = scene.add.graphics().setDepth(31).setName('sakura-drifting-petals');
 const ripples = scene.add.graphics().setDepth(-4.7).setName('sakura-pond-ripples');
 const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 let lastPetalFrame = -Infinity;
 return {
  update(snapshot: AdventureSnapshot, canSee: (x: number, y: number) => boolean) {
   route.update(canSee);
   const view = scene.cameras.main.worldView;
   const inFrame = (x: number, y: number, margin = 56) =>
    center(x) > view.x - margin && center(x) < view.right + margin &&
    center(y) > view.y - margin && center(y) < view.bottom + margin;
   for (const {prop, show} of objects) show(inFrame(prop.x, prop.y, 150) && canSee(prop.x, prop.y));
   const phase = snapshot.bossEncounter?.phase;
   const fighting = phase === 'opening' || phase === 'battle';
   for (const {area, sign} of signs) {
    const {x, y} = area.sign;
    sign.setVisible(!(fighting && inSakuraArena(x, y)) && inFrame(x, y) && canSee(x, y));
   }
   const gateVisible = inFrame(floor.gate.x, floor.gate.y, 165) &&
    (canSee(floor.gate.x + 1, floor.gate.y - 1) || canSee(floor.gate.x + 1, floor.gate.y + 1));
   const closed = sakuraGateClosed(snapshot);
   gate.setVisible(gateVisible);
   if (gateVisible) revealOverhang(gate);
   grille.setVisible(gateVisible && closed);
   gateSign.setVisible(gateVisible && closed);
   gateSign.setMessage(snapshot.sakuraGateOpen ? BOSS_ENTRY_SEALED : '花紋を一、二、三の順に踏む');
   start.update(snapshot.sakuraGateOpen === true && snapshot.bossEncounter?.phase === 'waiting' &&
    canSee(floor.bossPad.x, floor.bossPad.y));
   const done = snapshot.sakuraCrests ?? [];
   for (const crest of crests) {
    const visible = inFrame(crest.x, crest.y) && canSee(crest.x, crest.y);
    crest.base.setVisible(visible); crest.text.setVisible(visible);
    if (!visible) continue;
    const mode = done.includes(crest.id) ? 2 : crest.order === done.length + 1 ? 1 : 0;
    if (crest.drawn === mode) continue;
    crest.drawn = mode;
    const x = center(crest.x), y = center(crest.y);
    const edge = mode === 2 ? 0x9adab3 : mode === 1 ? 0xff9db4 : 0xa18796;
    crest.base.clear().fillStyle(0x332332, .95).fillRoundedRect(x - 21, y - 21, 42, 42, 6)
     .lineStyle(2, edge, .92).strokeRoundedRect(x - 20, y - 20, 40, 40, 5)
     .lineStyle(1, 0xffd7c9, .52).strokeCircle(x - 2, y - 2, 12);
    blossom(crest.base, x - 2, y - 2, 10, edge, .97);
    crest.base.fillStyle(0xffefd0, .9).fillCircle(x - 2, y - 2, 2.3);
   }
   const now = scene.time.now;
   if (reduceMotion || now - lastPetalFrame < 48) return;
   lastPetalFrame = now;
   petals.clear();
   ripples.clear();
   const width = Math.max(1, view.width), height = Math.max(1, view.height);
   const count = chop(Math.round(width * height / 25000), 10, 33);
   for (let i = 0; i < count; i++) {
    const angle = now * .0015 + i * 2.9;
    const x = view.x + ((i * 157 + now * .038) % width) + Math.sin(angle) * 12;
    const y = view.y + ((i * 103 + now * (.018 + (i % 3) * .006)) % height);
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (!canSee(tx, ty)) continue;
    const tile = sakuraTile(tx, ty);
    if (tile === 'M' || tile === '#') continue;
    if (tile === 'W' && i % 2 === 0) {
     const t = ((now + i * 1231) % 1900) / 1900;
     ripples.lineStyle(1, 0xd9f5db, .39 * (1 - t)).strokeEllipse(center(tx), center(ty), 5 + 34 * t, 2 + 12 * t);
    }
    petals.fillStyle(i % 3 ? 0xfab1c5 : 0xffe0df, .38 + .18 * Math.sin(angle))
     .fillEllipse(x, y, 2 + 2.6 * Math.abs(Math.sin(angle)), 2.8);
   }
  },
  destroy() {
   route.destroy();
   start.destroy(); gate.destroy(); grille.destroy(); gateSign.destroy(); petals.destroy(); ripples.destroy();
   for (const {sign} of signs) sign.destroy();
   for (const {base, text} of crests) {base.destroy(); text.destroy();}
  },
 };
}
