import type Phaser from 'phaser';
import {mountDungeonSign} from './dungeonSign';
import {
 DARK_FLOOR as floor, DARK_BRAZIER_RADIUS, DARK_SHOCK_DURATION, DARK_SHOCK_PERIOD,
 darkGateClosed, darkHazardAt, darkTile, darkWallSurface, type DarkSnapshot,
} from './darkLayout';
import {streamTerrain, TERRAIN_CHUNK} from './terrainChunks';

const TILE = 48;
const PATH = 'assets/online/dark-floor-v1/';
const SIGN_DEPTH = 1002;
const sheets = {floor: 64, rock: 64, face: 64, abyss: 48, sigil: 48};

export function preloadDarkArt(scene: Phaser.Scene) {
 for (const [name, size] of Object.entries(sheets)) {
  const key = 'dark_' + name;
  if (!scene.textures.exists(key)) scene.load.spritesheet(key, PATH + name + '.webp', {frameWidth: size, frameHeight: size});
 }
 if (!scene.textures.exists('dark_fog')) scene.load.image('dark_fog', PATH + 'fog.webp');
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
 const zoom = Math.min(.70, camera.height / 690);
 const width = Math.ceil(camera.width / zoom) + 4, height = Math.ceil(camera.height / zoom) + 4;
 const haze = scene.add.tileSprite(0, 0, width, height, 'dark_fog').setOrigin(0).setDepth(fog.depth + 1)
  .setTint(0xb9a0d2).setAlpha(.68).setName('dark-abyss-fog');
 haze.setMask(fog.createGeometryMask());
 return {
  update() {
   const view = camera.worldView;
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
    stamp.setTexture(engraved ? 'dark_sigil' : 'dark_floor', engraved ? localY * 8 + localX : variation)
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

function texture(scene: Phaser.Scene, name: string, width: number, height: number, draw: (g: Phaser.GameObjects.Graphics) => void) {
 if (scene.textures.exists(name)) return;
 const g = scene.add.graphics();
 draw(g);
 g.generateTexture(name, width, height);
 g.destroy();
}

function jewel(g: Phaser.GameObjects.Graphics, x: number, y: number, size: number, light: number) {
 g.fillStyle(light, .17).fillCircle(x, y, size * 1.43)
  .fillStyle(0x181323).fillCircle(x, y, size + 2).lineStyle(1, 0xac8a67).strokeCircle(x, y, size + 2)
  .fillStyle(light, .72).fillTriangle(x, y - size, x + size * .78, y, x, y + size)
  .fillStyle(light).fillTriangle(x, y - size, x - size * .78, y, x, y + size)
  .fillStyle(0xf8eef9, .87).fillTriangle(x, y - size + 2, x - size * .51, y - 1, x + 1, y - 2);
}

function flame(g: Phaser.GameObjects.Graphics, x: number, y: number, size: number, color: number) {
 g.fillStyle(color, .12).fillEllipse(x, y - size * .2, size * 2.1, size * 2.2);
 g.fillStyle(color).beginPath().moveTo(x, y - size).lineTo(x + size * .17, y - size * .36)
  .lineTo(x + size * .42, y - size * .58).lineTo(x + size * .56, y - size * .18)
  .lineTo(x + size * .48, y + size * .35).lineTo(x + size * .16, y + size * .5)
  .lineTo(x - size * .36, y + size * .39).lineTo(x - size * .51, y + size * .1)
  .lineTo(x - size * .35, y - size * .42).lineTo(x - size * .13, y - size * .2).closePath().fillPath();
 g.fillStyle(0xffeff2, .85).fillTriangle(x, y - size * .39, x - size * .25, y + size * .34, x + size * .27, y + size * .17);
}

function cup(g: Phaser.GameObjects.Graphics, x: number, y: number, width: number) {
 g.fillStyle(0x110d1a, .73).fillEllipse(x, y + 23, width * 1.26, 13);
 g.fillStyle(0x29222a).fillEllipse(x, y + 19, width * .84, 17)
  .lineStyle(1, 0x926d55).strokeEllipse(x, y + 17, width * .81, 12)
  .fillStyle(0x47404b).fillRoundedRect(x - 6, y + 3, 12, 15, 3);
 g.fillStyle(0x302535).fillEllipse(x, y + 6, width, 16);
 g.fillStyle(0x171222).fillEllipse(x, y + 2, width - 4, 13)
  .lineStyle(2, 0xa88766).strokeEllipse(x, y + 2, width - 3, 13)
  .lineStyle(1, 0xe6c4a4, .56).lineBetween(x - width * .36, y - 2, x + width * .28, y - 2);
}

function prepareDarkScenery(scene: Phaser.Scene) {
 texture(scene, 'dark_prop_hit', 12, 12, g => {g.fillStyle(0xffffff).fillRect(0, 0, 12, 12);});
 const colors = {locked: 0x807487, ready: 0xe9a965, active: 0xcbb2f0};
 for (const [state, light] of Object.entries(colors)) {
  texture(scene, 'dark-seal-' + state, 72, 91, g => {
   g.fillStyle(0x07050d, .66).fillEllipse(36, 80, 69, 16);
   g.fillStyle(0x231d27).fillRoundedRect(10, 67, 52, 16, 4)
    .fillStyle(0x49404a).fillRoundedRect(13, 63, 46, 15, 4).lineStyle(2, 0xa98463).strokeRoundedRect(13, 63, 46, 15, 4);
   g.fillStyle(0x302939).beginPath().moveTo(17, 66).lineTo(17, 30).lineTo(36, 9)
    .lineTo(55, 30).lineTo(55, 66).closePath().fillPath();
   g.lineStyle(2, 0xa9896d).beginPath().moveTo(17, 65).lineTo(17, 30).lineTo(36, 9)
    .lineTo(55, 30).lineTo(55, 65).strokePath();
   g.fillStyle(0x191622).fillRoundedRect(22, 31, 28, 32, 5)
    .lineStyle(1, 0x70504b).strokeRoundedRect(22, 31, 28, 32, 5);
   jewel(g, 36, 40, 11, light);
   rune(g, 36, 61, 4.7, light);
   g.lineStyle(1, 0xe7c5a6, .66).lineBetween(19, 29, 36, 12).lineBetween(15, 67, 53, 67);
  });
 }
 for (const lit of [false, true]) {
  texture(scene, 'dark-brazier-' + (lit ? 'lit' : 'cold'), 68, 76, g => {
   cup(g, 34, 43, 48);
   if (lit) flame(g, 34, 29, 25, 0x90edd1);
   else g.fillStyle(0x543843, .84).fillEllipse(34, 43, 25, 6)
    .fillStyle(0xb9908d, .62).fillCircle(33, 42, 2).fillCircle(39, 43, 1.7);
   rune(g, 34, 57, 4, lit ? 0xc7ffeb : 0xb99c9c);
  });
 }
 texture(scene, 'dark_hearth', 86, 86, g => {
  cup(g, 43, 51, 62);
  cup(g, 15, 57, 16);
  cup(g, 71, 57, 16);
  flame(g, 43, 31, 24, 0x94c9eb);
  rune(g, 43, 62, 5, 0xcbd9f5);
 });
 texture(scene, 'dark-pillar', 64, 97, g => {
  g.fillStyle(0x060510, .72).fillEllipse(32, 85, 57, 15)
   .fillStyle(0x292532).fillRoundedRect(8, 70, 48, 17, 4)
   .fillStyle(0x49414e).fillRoundedRect(13, 67, 38, 13, 3)
   .fillStyle(0x4b4354).fillRoundedRect(20, 13, 25, 61, 3)
   .fillStyle(0x282333).fillRoundedRect(35, 14, 10, 60, 2)
   .fillStyle(0x524650).fillRoundedRect(15, 11, 35, 13, 4);
  for (let y = 23; y < 69; y += 17) g.lineStyle(1, 0x211f29, .9).lineBetween(20, y, 45, y);
  g.lineStyle(1, 0xa7969e, .86).lineBetween(22, 24, 22, 64).lineBetween(16, 13, 46, 13)
   .lineBetween(14, 68, 47, 68);
  rune(g, 32, 44, 5, 0xc7a9bb, .55);
 });
 texture(scene, 'dark-lantern', 59, 95, g => {
  const x = 28;
  g.fillStyle(0x060510, .7).fillEllipse(x, 85, 51, 12)
   .fillStyle(0x211a24).fillRoundedRect(12, 76, 32, 9, 3)
   .fillStyle(0x5b4945).fillRoundedRect(22, 20, 9, 57, 3)
   .lineStyle(1, 0xb68f64).lineBetween(25, 23, 25, 73)
   .fillStyle(0x382c37).fillRoundedRect(15, 9, 26, 29, 5)
   .lineStyle(2, 0xb18d66).strokeRoundedRect(15, 9, 26, 29, 5);
  flame(g, x, 23, 13, 0xe8ac74);
  g.lineStyle(1, 0x956b61).lineBetween(19, 9, 19, 37).lineBetween(36, 9, 36, 37);
 });
 texture(scene, 'dark-statue', 77, 114, g => {
  g.fillStyle(0x07050d, .65).fillEllipse(39, 100, 68, 17);
  g.fillStyle(0x352e38).fillRoundedRect(13, 90, 51, 14, 4).lineStyle(2, 0x62515a).strokeRoundedRect(13, 90, 51, 14, 4);
  g.fillStyle(0x2a2735).beginPath().moveTo(13, 88).lineTo(22, 51).lineTo(27, 34).lineTo(50, 34)
   .lineTo(57, 51).lineTo(62, 88).closePath().fillPath();
  g.fillStyle(0x5c535d).fillTriangle(17, 87, 27, 37, 34, 88);
  g.fillStyle(0x16121e).fillTriangle(60, 88, 49, 41, 44, 89);
  g.fillStyle(0x4c444f).fillTriangle(24, 40, 39, 13, 53, 42);
  g.fillStyle(0x14101c).fillRoundedRect(30, 29, 17, 16, 5);
  g.lineStyle(1, 0x8c747e).lineBetween(26, 38, 39, 15).lineBetween(24, 49, 18, 77);
  jewel(g, 39, 56, 4, 0xc4a4cd);
  g.lineStyle(3, 0x6d6267).lineBetween(54, 47, 50, 90).lineBetween(46, 58, 60, 59);
 });
 texture(scene, 'dark-throne', 156, 141, g => {
  g.fillStyle(0x080611, .66).fillEllipse(78, 124, 139, 20);
  g.fillStyle(0x171221).fillRoundedRect(15, 107, 126, 20, 4)
   .fillStyle(0x38313e).fillRoundedRect(26, 95, 104, 24, 4)
   .lineStyle(2, 0x7f6359).strokeRoundedRect(26, 95, 104, 24, 4);
  g.fillStyle(0x332c3d).beginPath().moveTo(38, 99).lineTo(38, 33).lineTo(52, 31).lineTo(78, 9)
   .lineTo(105, 31).lineTo(118, 33).lineTo(118, 99).closePath().fillPath();
  g.lineStyle(2, 0xb09276).beginPath().moveTo(39, 98).lineTo(39, 33).lineTo(54, 31).lineTo(78, 9)
   .lineTo(104, 31).lineTo(117, 33).lineTo(117, 98).strokePath();
  g.fillStyle(0x351a2d).fillRoundedRect(54, 37, 49, 62, 14)
   .lineStyle(2, 0x6c4354).strokeRoundedRect(54, 37, 49, 62, 14);
  g.fillStyle(0x6b324e, .74).fillRoundedRect(57, 73, 41, 19, 5);
  for (const x of [30, 111]) {
   g.fillStyle(0x4a3c49).fillRoundedRect(x, 73, 15, 33, 5).lineStyle(2, 0x8f736b).strokeRoundedRect(x, 73, 15, 33, 5);
  }
  jewel(g, 78, 29, 9, 0xbb8fbd);
  rune(g, 78, 61, 10, 0xbb90b9, .65);
 });
 texture(scene, 'dark-gate-arch', 180, 115, g => {
  g.fillStyle(0x080712, .7).fillEllipse(90, 107, 172, 14);
  for (const x of [7, 139]) {
   g.fillStyle(0x22202c).fillRoundedRect(x, 27, 34, 76, 5)
    .fillStyle(0x4e4355).fillRoundedRect(x + 4, 28, 26, 68, 4)
    .lineStyle(2, 0x9a7c6d).strokeRoundedRect(x + 4, 28, 26, 68, 4);
   for (let y = 42; y <= 82; y += 12) g.lineStyle(1, 0x2a202d).lineBetween(x + 5, y, x + 28, y);
   jewel(g, x + 17, 57, 6, 0xc5a5cd);
  }
  g.fillStyle(0x342b3b).beginPath().moveTo(11, 38).lineTo(42, 25).lineTo(90, 6).lineTo(138, 25)
   .lineTo(169, 38).lineTo(141, 54).lineTo(90, 33).lineTo(39, 54).closePath().fillPath();
  g.lineStyle(3, 0xab8774).beginPath().moveTo(11, 38).lineTo(42, 25).lineTo(90, 6)
   .lineTo(138, 25).lineTo(169, 38).strokePath();
  g.lineStyle(2, 0x8a647f).beginPath().moveTo(23, 42).lineTo(43, 34).lineTo(90, 14)
   .lineTo(137, 34).lineTo(157, 42).strokePath();
  jewel(g, 90, 25, 10, 0xc6a4cd);
 });
 texture(scene, 'dark-gate-doors', 124, 59, g => {
  g.fillStyle(0x1b1625).fillRoundedRect(1, 1, 122, 57, 4)
   .lineStyle(2, 0x916e5e).strokeRoundedRect(2, 2, 120, 56, 4);
  for (let x = 9; x < 120; x += 14) {
   g.lineStyle(4, 0x544653).lineBetween(x, 5, x, 54).lineStyle(1, 0x9b827e).lineBetween(x - 1, 5, x - 1, 53);
  }
  g.lineStyle(2, 0x624b68).lineBetween(7, 11, 62, 49).lineBetween(62, 49, 119, 11);
  jewel(g, 62, 30, 11, 0xc89ec5);
 });
 texture(scene, 'dark-start-pad', 48, 48, g => {
  g.fillStyle(0x21162b).fillRoundedRect(3, 3, 42, 42, 6)
   .lineStyle(2, 0xd2a781).strokeRoundedRect(3, 3, 42, 42, 6)
   .lineStyle(1, 0xd8aacd, .8).strokeCircle(24, 24, 16)
   .fillStyle(0xdb9abf, .16).fillCircle(24, 24, 14);
  rune(g, 24, 24, 11, 0xf3d0e8);
  for (const x of [9, 39]) for (const y of [9, 39]) g.fillStyle(0xedc9a4).fillCircle(x, y, 1.3);
 });
}

type DarkScene = Phaser.Scene & {packet: {
 adventure: {snapshot: DarkSnapshot};
 serverTime?: number;
 clockReceivedAt?: number;
}};
type Point = {x: number; y: number};
const propSize: Record<string, readonly [number, number]> = {
 pillar: [57, 89], lantern: [51, 80], statue: [61, 90], throne: [148, 127],
};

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

export function mountDarkScenery(scene: DarkScene) {
 prepareDarkScenery(scene);
 const titleSigns = floor.areas.filter(area => area.id !== 'gate').map(area => {
  const x = area.sign.x + .5, y = area.sign.y + .15;
  const message = area.id === 'entry' ? '黒廟の番人を倒し、三つの封印を解く' : undefined;
  return {area, sign: mountDungeonSign(scene, x * TILE, y * TILE, area.name, {message, depth: SIGN_DEPTH})};
 });
 const decor = floor.decor.map(prop => {
  const [width, height] = propSize[prop.art] ?? propSize.pillar;
  const view = scene.add.image((prop.x + .5) * TILE, (prop.y + 1) * TILE, 'dark-' + prop.art)
   .setOrigin(.5, 1).setDisplaySize(width, height).setDepth(prop.y + .66).setVisible(false);
  return {prop, view};
 });
 const directions = ['西', '東', '北'];
 const seals = floor.seals.map((p, index) => {
  const x = (p.x + .5) * TILE, y = (p.y + 1) * TILE;
  const view = scene.add.image(x, y, 'dark-seal-locked').setOrigin(.5, 1).setDepth(p.y + .71).setVisible(false).setName(p.id);
  const sign = mountDungeonSign(scene, index === 2 ? x + 84 : x, y - 94, directions[index] + 'の封印', {
   message: '黒廟の番人を倒すと解けます', depth: SIGN_DEPTH,
  });
  return {p, view, sign};
 });
 const braziers = floor.braziers.map(p => {
  const x = (p.x + .5) * TILE, y = (p.y + 1) * TILE;
  const view = scene.add.image(x, y, 'dark-brazier-cold').setOrigin(.5, 1).setDepth(p.y + .71).setVisible(false).setName(p.id);
  const sign = mountDungeonSign(scene, x, y - 77, '守護の火', {message: '火を灯すと周囲が安全地帯に', depth: SIGN_DEPTH});
  return {p, view, sign, lit: false};
 });
 const gateX = (floor.gate.x + floor.gate.w * .5) * TILE, gateY = (floor.gate.y + 1) * TILE;
 const doors = scene.add.image(gateX, gateY + 6, 'dark-gate-doors').setOrigin(.5, 1).setDisplaySize(124, 43)
  .setDepth(floor.gate.y + .55).setVisible(false).setName('dark-gate-doors');
 const arch = scene.add.image(gateX, gateY + 19, 'dark-gate-arch').setOrigin(.5, 1).setDisplaySize(176, 68)
  .setDepth(floor.gate.y + .82).setVisible(false).setName('dark-gate-arch');
 const gateSign = mountDungeonSign(scene, gateX, gateY + 39, '黒蝕の大門', {message: '西・東・北の封印を解く', depth: SIGN_DEPTH});
 const padX = (floor.bossPad.x + .5) * TILE, padY = (floor.bossPad.y + .5) * TILE;
 const pad = scene.add.image(padX, padY, 'dark-start-pad').setDepth(-1.1).setVisible(false).setName('dark-start-floor');
 const padSign = mountDungeonSign(scene, padX, padY - 41, 'ボス開始', {message: '踏むとダークロードが現れる', depth: SIGN_DEPTH});
 const groundEffects = scene.add.graphics().setDepth(-1.15).setName('dark-area-ground');
 const airEffects = scene.add.graphics().setDepth(38).setName('dark-ambient-effects');
 const lanterns = decor.filter(({prop}) => prop.art === 'lantern');
 let previousGate: boolean | undefined;
 let lastEffects = -Infinity;

 return {
  update(canSee: (x: number, y: number) => boolean, stairsOpen: boolean) {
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
   }
   for (const {p, view, sign} of seals) {
    const seen = canSee(p.x, p.y);
    view.setVisible(seen);
    sign.setVisible(seen);
    if (!seen) continue;
    const expires = state.darkSeals?.[p.id] ?? 0;
    const seconds = Math.max(0, Math.ceil((expires - serverNow) / 1000));
    const next = state.darkGateOpen || seconds > 0 ? 'dark-seal-active' : state.darkMidbossDown ? 'dark-seal-ready' : 'dark-seal-locked';
    if (view.texture.key !== next) view.setTexture(next);
    sign.setMessage(state.darkGateOpen ? (state.darkSealsSynchronized ? '協力して開門済み' : '開門済み') : seconds ?
     '解除中　残り ' + seconds + ' 秒' : state.darkMidbossDown ? 'クリックして封印を解く' : '黒廟の番人を倒すと解けます');
   }
   for (const brazier of braziers) {
    const {p, view, sign} = brazier;
    const seen = canSee(p.x, p.y), seconds = Math.max(0, Math.ceil(((state.darkBraziers?.[p.id] ?? 0) - serverNow) / 1000));
    brazier.lit = seconds > 0;
    view.setVisible(seen);
    sign.setVisible(seen && !stairsOpen);
    if (!seen) continue;
    const next = brazier.lit ? 'dark-brazier-lit' : 'dark-brazier-cold';
    if (view.texture.key !== next) view.setTexture(next);
    sign.setMessage(brazier.lit ? '安全地帯　残り ' + seconds + ' 秒' : '火を灯すと周囲が安全地帯に');
   }
   const gateTile = floor.gate.x + 1;
   const gateSeen = canSee(gateTile, floor.gate.y) || canSee(gateTile, floor.gate.y + 1);
   const closed = darkGateClosed(state);
   arch.setVisible(gateSeen);
   doors.setVisible(gateSeen);
   gateSign.setVisible(gateSeen && canSee(gateTile, floor.gate.y + 1));
   gateSign.setMessage(state.darkGateOpen ? (closed ? '戦闘中のため閉鎖' : '開門済み') :
    state.darkMidbossDown ? '制限時間内に西・東・北の封印を解く' : '黒廟の番人を倒し、三つの封印を解く');
   if (closed !== previousGate) {
    scene.tweens.killTweensOf(doors);
    const scaleX = closed ? 1 : .16, alpha = Number(closed);
    if (gateSeen && previousGate !== undefined) scene.tweens.add({targets: doors, scaleX, alpha, duration: 500, ease: 'Cubic.easeOut'});
    else doors.setScale(scaleX, doors.scaleY).setAlpha(alpha);
    previousGate = closed;
   }
   const waiting = !!state.darkGateOpen && !state.stairs && !stairsOpen && (!phase || phase === 'waiting') && canSee(floor.bossPad.x, floor.bossPad.y);
   pad.setVisible(waiting);
   padSign.setVisible(waiting);
   if (waiting) pad.setAlpha(.84 + .16 * Math.sin(now * .004));

   if (now - lastEffects < 85) return;
   lastEffects = now;
   groundEffects.clear();
   airEffects.clear();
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
     rune(groundEffects, x, y, 12, 0xf4d4fb);
     shadowWisp(airEffects, x, y, (now * .002 + p.x) % 1, color);
    }
   }
   for (const {p, lit, view} of braziers) {
    if (!lit || !at(p)) continue;
    const glow = .5 + Math.sin(now * .008 + p.x) * .5;
    safetyMark(groundEffects, p.x, p.y, glow);
    shadowWisp(airEffects, view.x, view.y - 52, (now * .0018 + p.y / 9) % 1, 0x8bf9ce);
   }
   for (const {prop, view} of lanterns) {
    if (!view.visible || !camera.contains(view.x, view.y - 45)) continue;
    shadowWisp(airEffects, view.x, view.y - 61, (now * .001 + prop.x / 8) % 1, 0xe7a371);
   }
  },
  destroy() {
   for (const {sign} of titleSigns) sign.destroy();
   for (const {view} of decor) view.destroy();
   for (const {view, sign} of [...seals, ...braziers]) {view.destroy(); sign.destroy();}
   scene.tweens.killTweensOf(doors);
   for (const object of [gateSign, padSign, doors, arch, pad, groundEffects, airEffects]) object.destroy();
  },
 };
}
