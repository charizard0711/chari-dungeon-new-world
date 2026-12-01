import type Phaser from 'phaser';
import {mountDungeonSign} from './dungeonSign';
import {
 STORM_FLOOR as floor, STORM_SHOCK_DURATION, STORM_SHOCK_PERIOD, stormGateClosed,
 stormShockTile, stormTile, stormWallSurface, type StormSnapshot,
} from './stormLayout';
import {streamTerrain, TERRAIN_CHUNK} from './terrainChunks';

const TILE = 48;
const PATH = 'assets/online/storm-floor-v1/';
const sections = {floor: 64, rock: 64, arcade: 64, cloud: 48, medallion: 48};
const scenery = {
 coil: {key: 'storm_coil', size: 72},
 obelisk: {key: 'storm_obelisk', size: 81},
 spire: {key: 'storm_spire', size: 77},
 statue: {key: 'storm_statue', size: 94},
};

export function preloadStormArt(scene: Phaser.Scene) {
 for (const [name, size] of Object.entries(sections)) {
  const key = 'storm_' + name;
  if (!scene.textures.exists(key)) scene.load.spritesheet(key, PATH + name + '.webp', {frameWidth: size, frameHeight: size});
 }
 for (const [name, {key}] of Object.entries(scenery)) {
  if (!scene.textures.exists(key)) scene.load.image(key, PATH + name + '.webp');
 }
 if (!scene.textures.exists('storm_fog_clouds')) scene.load.image('storm_fog_clouds', PATH + 'fog-clouds.webp');
}

export function mountStormFog(scene: Phaser.Scene, fog: Phaser.GameObjects.Graphics) {
 const camera = scene.cameras.main;
 // Size for the boss intro's widest view once, so camera zoom never resizes the texture.
 const minZoom = Math.min(.72, camera.height / 645);
 const width = Math.ceil(camera.width / minZoom) + 4, height = Math.ceil(camera.height / minZoom) + 4;
 const clouds = scene.add.tileSprite(0, 0, width, height, 'storm_fog_clouds').setOrigin(0).setDepth(fog.depth + 1)
  .setTint(0x9d91cf).setAlpha(.71).setName('storm-fog-clouds');
 const mask = fog.createGeometryMask();
 clouds.setMask(mask);
 return {
  update() {
   const view = camera.worldView;
   clouds.setPosition(view.x - 2, view.y - 2);
   const x = Math.round(view.x * .28), y = Math.round(view.y * .28);
   if (x !== clouds.tilePositionX || y !== clouds.tilePositionY) clouds.setTilePosition(x, y);
  },
  destroy() {
   clouds.clearMask(true);
   clouds.destroy();
  },
 };
}

export function stormPropArt(prop: {kind: string; chestType?: string}): {key: string; frame?: number; alpha?: number} {
 if (prop.kind === 'portal') return {key: 'adventure_detail_v2', frame: 14};
 if (prop.kind === 'hearth') return {key: 'storm_hearth'};
 if (prop.kind === 'relay') return {key: 'storm_relay_hit', alpha: .001};
 if (prop.kind === 'stairs') return {key: 'boss_stage_stairs'};
 return {key: 'online_chest_' + (prop.chestType ?? 'common')};
}

const FLOOR_TINT: Record<string, number> = {'.': 0xc5cada, H: 0xf1ddd8, B: 0xcbd2ef, V: 0xe0cce7, A: 0xe4cdee, P: 0xb5bdda, R: 0xbdb5ce};
const WALL_TINT = {top: 0xcbd0e4, face: 0x838ba8};
const directions = [
 {dx: 0, dy: -1, x: 0, y: 0, w: TILE, h: 3},
 {dx: 0, dy: 1, x: 0, y: TILE - 3, w: TILE, h: 3},
 {dx: -1, dy: 0, x: 0, y: 0, w: 3, h: TILE},
 {dx: 1, dy: 0, x: TILE - 3, y: 0, w: 3, h: TILE},
];
const land = (tile: string) => tile !== '#' && tile !== 'M';

export function drawStormGround(scene: Phaser.Scene) {
 const stamp = scene.make.image({key: 'storm_floor', frame: 0, add: false}).setOrigin(0);
 const ink = scene.make.graphics({x: 0, y: 0}, false);
 const {update, destroy} = streamTerrain(scene, floor.width, floor.height, (cx, cy) => {
  const size = TERRAIN_CHUNK * TILE;
  const chunk = scene.add.renderTexture(cx * TILE, cy * TILE, size, size).setOrigin(0).setDepth(-5).setName('storm-terrain-chunk');
  chunk.beginDraw();
  ink.clear();
  for (let y = cy; y < Math.min(floor.height, cy + TERRAIN_CHUNK); y++) {
   for (let x = cx; x < Math.min(floor.width, cx + TERRAIN_CHUNK); x++) {
    const tile = stormTile(x, y);
    const sx = (x - cx) * TILE, sy = (y - cy) * TILE;
    const variation = (x * 13 + y * 27 + x * y * 3) % 8;
    const north = stormTile(x, y - 1), south = stormTile(x, y + 1);
    const mirrorX = Math.floor(x / 12) % 2 !== 0, mirrorY = Math.floor(y / 12) % 2 !== 0;
    stamp.setFlip(false, false);
    if (tile === 'M') {
     const fx = mirrorX ? 11 - x % 12 : x % 12;
     const fy = mirrorY ? 11 - y % 12 : y % 12;
     stamp.setTexture('storm_cloud', fy * 12 + fx).setFlip(mirrorX, mirrorY).setTint(0xb6b1e4).setDisplaySize(TILE, TILE);
     chunk.batchDraw(stamp, sx, sy);
     if (land(north) || stormWallSurface(x, y - 1)) ink.fillStyle(0x060a13, .56).fillRect(sx, sy, TILE, 11).fillStyle(0x070b17, .27).fillRect(sx, sy + 11, TILE, 7);
     if (land(stormTile(x - 1, y))) ink.fillStyle(0x05070f, .42).fillRect(sx, sy, 8, TILE);
     continue;
    }
    if (tile === '#') {
     if (!stormWallSurface(x, y)) continue;
     stamp.setTexture('storm_rock', variation).setTint(WALL_TINT.top).setDisplaySize(TILE, TILE);
     chunk.batchDraw(stamp, sx, sy);
     const exposedSouth = south !== '#';
     if (exposedSouth) {
      stamp.setTexture('storm_arcade', variation % 4).setTint(WALL_TINT.face).setDisplaySize(TILE, 16);
      chunk.batchDraw(stamp, sx, sy + 32);
      ink.fillStyle(0x8d8caa, .35).fillRect(sx, sy + 27, TILE, 5);
      ink.fillStyle(0x141629, .48).fillRect(sx, sy + 34, TILE, 5).fillStyle(0x090b18, .83).fillRect(sx, sy + 45, TILE, 3);
      ink.lineStyle(2, 0xd6c7b2, .63).lineBetween(sx, sy + 28, sx + TILE, sy + 28);
      ink.lineStyle(1, 0x141826, .92).lineBetween(sx, sy + 33, sx + TILE, sy + 33);
      const joint = sx + (variation % 2 ? 13 : 31);
      ink.lineStyle(1, 0x202033, .9).lineBetween(joint, sy + 35, joint, sy + 45);
     }
     if (north !== '#') ink.fillStyle(0xa9a6c4, .42).fillRect(sx, sy, TILE, 4);
     const sideEnd = sy + (exposedSouth ? 27 : TILE);
     if (stormTile(x - 1, y) !== '#') {
      ink.fillStyle(0x9293b0, .46).beginPath().moveTo(sx, sy).lineTo(sx + 6, sy + Number(north !== '#') * 4)
       .lineTo(sx + 6, sideEnd).lineTo(sx, sideEnd + Number(exposedSouth) * 5).closePath().fillPath();
      ink.lineStyle(1, 0xd2c8b9, .63).lineBetween(sx + 5, sy + Number(north !== '#') * 4, sx + 5, sideEnd);
     }
     if (stormTile(x + 1, y) !== '#') {
      ink.fillStyle(0x0a1125, .56).beginPath().moveTo(sx + TILE, sy).lineTo(sx + TILE - 5, sy + Number(north !== '#') * 4)
       .lineTo(sx + TILE - 5, sideEnd).lineTo(sx + TILE, sideEnd + Number(exposedSouth) * 5).closePath().fillPath();
     }
     continue;
    }

    const medallionX = x - floor.boss.x + 2, medallionY = y - floor.boss.y + 1;
    const arenaEngraving = tile === 'A' && medallionX >= 0 && medallionX < 6 && medallionY >= 0 && medallionY < 6;
    const sanctuaryEngraving = tile === 'H' && x >= 32 && x < 38 && y >= 44 && y < 50;
    const engravedFrame = arenaEngraving ? medallionY * 6 + medallionX : sanctuaryEngraving ? (y - 44) * 6 + x - 32 : -1;
    stamp.setTexture(engravedFrame >= 0 ? 'storm_medallion' : 'storm_floor', engravedFrame >= 0 ? engravedFrame : variation)
     .setTint(FLOOR_TINT[tile] ?? FLOOR_TINT['.']).setDisplaySize(TILE, TILE);
    chunk.batchDraw(stamp, sx, sy);
    if (north === '#') ink.fillStyle(0x080b17, .52).fillRect(sx, sy, TILE, 5).fillStyle(0x0e101d, .28).fillRect(sx, sy + 5, TILE, 4);
    if (stormTile(x - 1, y) === '#') ink.fillStyle(0x0b1024, .38).fillRect(sx, sy, 3, TILE);
    if (tile === 'P' || tile === 'R') drawBridgeTile(ink, x, y, sx, sy, stormShockTile(x, y));
    for (const {dx, dy, x: ex, y: ey, w, h} of directions) {
     if (stormTile(x + dx, y + dy) !== 'M') continue;
     ink.fillStyle(0x0b0d1f, .8).fillRect(sx + ex, sy + ey, w, h);
     const brass = tile === 'P' || tile === 'R';
     ink.fillStyle(brass ? 0xceab71 : 0x9296ad, .76).fillRect(sx + ex + (dx > 0 ? -1 : 0), sy + ey + (dy > 0 ? -1 : 0), dx ? 1 : w, dy ? 1 : h);
    }
   }
  }
  chunk.batchDraw(ink, 0, 0);
  chunk.endDraw();
  return chunk;
 });
 scene.events.once('shutdown', () => {stamp.destroy(); ink.destroy();});
 update();
 return {destroy};
}

function drawBridgeTile(g: Phaser.GameObjects.Graphics, x: number, y: number, sx: number, sy: number, shocked: boolean) {
 g.fillStyle(0x10172c, .6).fillRect(sx + 1, sy + 1, 46, 46);
 g.lineStyle(1, 0x897961, .8).strokeRect(sx + 2, sy + 2, 44, 44);
 const horizontal = [stormTile(x - 1, y), stormTile(x + 1, y)].filter(t => t === 'P').length;
 const vertical = [stormTile(x, y - 1), stormTile(x, y + 1)].filter(t => t === 'P').length;
 g.lineStyle(2, 0x2b3853, .88);
 for (let cross = 8; cross <= 40; cross += 8) {
  if (horizontal >= vertical) g.lineBetween(sx + cross, sy + 5, sx + cross, sy + 43);
  else g.lineBetween(sx + 5, sy + cross, sx + 43, sy + cross);
 }
 g.lineStyle(1, 0xae8b68, .62);
 if (horizontal >= vertical) g.lineBetween(sx, sy + 9, sx + TILE, sy + 9).lineBetween(sx, sy + 39, sx + TILE, sy + 39);
 else g.lineBetween(sx + 9, sy, sx + 9, sy + TILE).lineBetween(sx + 39, sy, sx + 39, sy + TILE);
 for (const {dx, dy, x: ex, y: ey, w, h} of directions) {
  if (stormTile(x + dx, y + dy) !== 'M') continue;
  g.fillStyle(0xc6a283, .7).fillRect(sx + ex + (dx > 0 ? -1 : 0), sy + ey + (dy > 0 ? -1 : 0), dx ? 2 : w, dy ? 2 : h);
 }
 for (const rx of [7, 41]) for (const ry of [7, 41]) g.fillStyle(0xd0ac7b, .8).fillCircle(sx + rx, sy + ry, 1.5);
 if (!shocked) return;
 g.fillStyle(0x28213b, .98).fillRoundedRect(sx + 10, sy + 10, 28, 28, 4)
  .lineStyle(2, 0xd9aa62, .94).strokeRoundedRect(sx + 10, sy + 10, 28, 28, 4);
 bolt(g, sx + 24, sy + 24, .84, 0xffd578);
}

function bolt(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, color: number, alpha = 1) {
 g.fillStyle(color, alpha).beginPath().moveTo(x + s * 2, y - s * 11).lineTo(x - s * 7, y + s)
  .lineTo(x - s, y + s).lineTo(x - s * 3, y + s * 10).lineTo(x + s * 8, y - s * 3)
  .lineTo(x + s, y - s * 3).closePath().fillPath();
}

function texture(scene: Phaser.Scene, key: string, width: number, height: number, draw: (g: Phaser.GameObjects.Graphics) => void) {
 if (scene.textures.exists(key)) return;
 const g = scene.add.graphics();
 draw(g);
 g.generateTexture(key, width, height);
 g.destroy();
}

function drawGem(g: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, color: number) {
 g.fillStyle(color, .21).fillCircle(x, y, radius * 1.6);
 g.fillStyle(0x111829).fillTriangle(x, y - radius - 2, x + radius + 2, y, x, y + radius + 2)
  .fillTriangle(x, y - radius - 2, x - radius - 2, y, x, y + radius + 2);
 g.fillStyle(color).fillTriangle(x, y - radius, x + radius, y, x, y + radius);
 g.fillStyle(color, .64).fillTriangle(x, y - radius, x - radius, y, x, y + radius);
 g.fillStyle(0xf0efff, .74).fillTriangle(x, y - radius + 2, x - radius + 2, y, x + 1, y + 1);
}

function prepareStormProps(scene: Phaser.Scene) {
 texture(scene, 'storm_relay_hit', 12, 12, g => {g.fillStyle(0xffffff).fillRect(0, 0, 12, 12);});
 const relayColors = {locked: 0x9b9fbd, ready: 0xf8c779, charged: 0x85f0f7};
 for (const [phase, light] of Object.entries(relayColors)) {
  texture(scene, 'storm-relay-' + phase, 72, 85, g => {
   g.fillStyle(0x020713, .56).fillEllipse(36, 75, 67, 17);
   g.fillStyle(0x151724).fillRoundedRect(7, 54, 58, 24, 7)
    .fillStyle(0x3c4057).fillRoundedRect(12, 50, 48, 24, 6)
    .lineStyle(2, 0xad8b63).strokeRoundedRect(12, 50, 48, 24, 6);
   for (const x of [15, 48]) {
    g.fillStyle(0x22243c).fillRoundedRect(x, 19, 9, 53, 3).fillStyle(0x6f6c93).fillRoundedRect(x + 1, 20, 4, 44, 2);
    g.lineStyle(1, 0xd2b17e, .9).lineBetween(x + 3, 23, x + 3, 63);
   }
   g.fillStyle(0x23273d).fillRoundedRect(23, 36, 26, 32, 7).lineStyle(2, 0xbda17d).strokeRoundedRect(23, 36, 26, 32, 7);
   g.fillStyle(0x1c2438).fillCircle(36, 26, 19).lineStyle(2, 0xb9a184).strokeCircle(36, 26, 19)
    .lineStyle(1, light, .76).strokeCircle(36, 26, 15);
   drawGem(g, 36, 26, 11, light);
   bolt(g, 36, 53, .65, light);
   g.lineStyle(1, 0xf6e0b6, .7).lineBetween(24, 11, 36, 6).lineBetween(36, 6, 49, 11);
  });
 }
 texture(scene, 'storm_hearth', 86, 86, g => {
  g.fillStyle(0x070716, .64).fillEllipse(43, 74, 76, 19);
  g.fillStyle(0x252839).fillRoundedRect(7, 49, 72, 25, 6)
   .fillStyle(0x595872).fillRoundedRect(10, 45, 66, 21, 6)
   .lineStyle(2, 0xc6aa77).strokeRoundedRect(10, 45, 66, 21, 6);
  g.fillStyle(0x1a253a).fillEllipse(43, 47, 63, 31).lineStyle(2, 0x8d768f).strokeEllipse(43, 47, 63, 31)
   .lineStyle(2, 0x86d6e5, .68).strokeEllipse(43, 47, 47, 19)
   .lineStyle(1, 0xdad5ff, .82).strokeEllipse(43, 47, 36, 13);
  drawGem(g, 43, 34, 15, 0xb8eafa);
  drawGem(g, 25, 43, 7, 0xbdb4ff);
  drawGem(g, 61, 43, 7, 0xbdb4ff);
 });
 texture(scene, 'storm-gate-arch', 168, 100, g => {
  g.fillStyle(0x0b1021, .58).fillEllipse(84, 91, 164, 16);
  for (const x of [6, 132]) {
   g.fillStyle(0x171c35).fillRoundedRect(x, 26, 30, 66, 5)
    .fillStyle(0x464363).fillRoundedRect(x + 4, 25, 22, 61, 4)
    .lineStyle(2, 0xab936f).strokeRoundedRect(x + 4, 25, 22, 61, 4);
   g.fillStyle(0xb29c82, .58).fillRect(x + 6, 35, 3, 38);
   g.lineStyle(1, 0x201d30, .92).lineBetween(x + 5, 52, x + 25, 52).lineBetween(x + 5, 69, x + 25, 69);
   drawGem(g, x + 15, 55, 5, 0xc0dafa);
  }
  g.fillStyle(0x21253b).beginPath().moveTo(8, 35).lineTo(39, 18).lineTo(84, 9).lineTo(129, 18)
   .lineTo(160, 35).lineTo(138, 48).lineTo(84, 36).lineTo(30, 48).closePath().fillPath();
  g.lineStyle(3, 0xaf997d).beginPath().moveTo(8, 35).lineTo(39, 18).lineTo(84, 9).lineTo(129, 18).lineTo(160, 35).strokePath();
  g.lineStyle(2, 0x8772b1).beginPath().moveTo(19, 38).lineTo(48, 27).lineTo(84, 19).lineTo(120, 27).lineTo(149, 38).strokePath();
  drawGem(g, 84, 24, 13, 0xa9cbf5);
 });
 texture(scene, 'storm-gate-bars', 112, 52, g => {
  g.fillStyle(0x17192a, .95).fillRoundedRect(1, 1, 110, 50, 5)
   .lineStyle(2, 0xb9a58a).strokeRoundedRect(2, 2, 108, 48, 4);
  for (let x = 10; x <= 103; x += 13) {
   g.lineStyle(4, 0x575775).lineBetween(x, 5, x, 48).lineStyle(1, 0xb4b4d6).lineBetween(x - 1, 5, x - 1, 48);
   g.lineStyle(2, 0x928196).lineBetween(x, 8, Math.min(x + 34, 108), 47);
  }
  drawGem(g, 56, 26, 11, 0xb8a3f9);
 });
 texture(scene, 'storm-start-pad', 48, 48, g => {
  g.fillStyle(0x0d172c, .96).fillRoundedRect(3, 3, 42, 42, 5)
   .lineStyle(2, 0xc49e61).strokeRoundedRect(3, 3, 42, 42, 5)
   .lineStyle(1, 0xe1bb86, .7).strokeRoundedRect(6, 6, 36, 36, 4)
   .lineStyle(1, 0xa891fa).strokeCircle(24, 24, 15)
   .fillStyle(0xa98bf4, .18).fillCircle(24, 24, 13);
  for (const x of [9, 39]) for (const y of [9, 39]) g.fillStyle(0xf1ce96).fillCircle(x, y, 1.5);
  bolt(g, 24, 24, 1.12, 0xe0d5ff);
 });
}

type StormScene = Phaser.Scene & {packet: {
 adventure: {snapshot: StormSnapshot};
 serverTime?: number;
 clockReceivedAt?: number;
}};

export function mountStormScenery(scene: StormScene) {
 prepareStormProps(scene);
 const titleSigns = floor.areas.map(area => {
  const x = area.sign.x + .5, y = area.sign.y + .15;
  const message = area.id === 'entry' ? '雷導装甲を倒し、東西の端末を通電させる' : undefined;
  return {area, sign: mountDungeonSign(scene, x * TILE, y * TILE, area.name, {message})};
 });
 const decor = floor.decor.map(prop => {
  const art = scenery[prop.art as keyof typeof scenery] ?? scenery.spire;
  const view = scene.add.image((prop.x + .5) * TILE, (prop.y + 1) * TILE, art.key).setOrigin(.5, 1)
   .setDisplaySize(art.size, art.size).setDepth(prop.y + .64).setVisible(false);
  return {prop, view};
 });
 const relays = floor.relays.map((prop, index) => {
  const view = scene.add.image((prop.x + .5) * TILE, (prop.y + 1) * TILE, 'storm-relay-locked')
   .setOrigin(.5, 1).setDepth(prop.y + .72).setVisible(false).setName(prop.id);
  const sign = mountDungeonSign(scene, view.x, view.y - 91, index === 0 ? '西の通電端末' : '東の通電端末', {message: '雷導装甲を倒すと起動できます'});
  return {prop, view, sign};
 });
 const gateX = (floor.gate.x + floor.gate.w * .5) * TILE, gateY = (floor.gate.y + 1) * TILE;
 const bars = scene.add.image(gateX, gateY + 5, 'storm-gate-bars').setOrigin(.5, 1).setDisplaySize(112, 44)
  .setDepth(floor.gate.y + .57).setVisible(false).setName('storm-gate-doors');
 const arch = scene.add.image(gateX, gateY + 15, 'storm-gate-arch').setOrigin(.5, 1).setDisplaySize(168, 76)
  .setDepth(floor.gate.y + .82).setVisible(false).setName('storm-gate-arch');
 const gateSign = mountDungeonSign(scene, gateX, gateY + 45, '雷冠の大門', {message: '東西の端末を通電させる'});
 const padX = (floor.bossPad.x + .5) * TILE, padY = (floor.bossPad.y + .5) * TILE;
 const pad = scene.add.image(padX, padY, 'storm-start-pad').setDepth(-1.1).setVisible(false).setName('storm-start-floor');
 const padSign = mountDungeonSign(scene, padX, padY - 37, 'ボス開始', {message: 'パネルを踏むと雷冠鳥が現れる'});
 const field = scene.add.graphics().setDepth(-1.15).setName('storm-ground-lightning');
 const sparks = scene.add.graphics().setDepth(40).setName('storm-ambient-lightning');
 const emitters = decor.filter(({prop}) => prop.art === 'coil' || prop.art === 'spire');
 const fullBarScale = bars.scaleX;
 let previousGate: boolean | undefined;
 let lastEffects = -Infinity;

 return {
  update(canSee: (x: number, y: number) => boolean, stairsOpen: boolean) {
   const state = scene.packet.adventure.snapshot;
   const localNow = scene.time.now;
   const serverNow = (scene.packet.serverTime ?? Date.now()) + (scene.packet.clockReceivedAt === undefined ? 0 : performance.now() - scene.packet.clockReceivedAt);
   const phase = state.bossEncounter?.phase;
   for (const {area, sign} of titleSigns) {
    sign.setVisible((area.id !== 'boss' || phase !== 'opening' && phase !== 'battle') && canSee(Math.floor(area.sign.x + .5), Math.floor(area.sign.y + .15)));
   }
   for (const {prop, view} of decor) view.setVisible(canSee(prop.x, prop.y));
   for (const {prop, view, sign} of relays) {
    const visible = canSee(prop.x, prop.y);
    view.setVisible(visible);
    sign.setVisible(visible);
    if (!visible) continue;
    const timeLeft = Math.max(0, Math.ceil(((state.stormRelays?.[prop.id] ?? 0) - serverNow) / 1000));
    const stateKey = state.stormGateOpen || timeLeft ? 'charged' : state.stormMidbossDown ? 'ready' : 'locked';
    const texture = 'storm-relay-' + stateKey;
    if (view.texture.key !== texture) view.setTexture(texture);
    sign.setMessage(state.stormGateOpen ? (state.stormRelaysSynchronized ? '協力で同時通電しました' : '通電済み') : timeLeft ?
     `通電中　残り ${timeLeft} 秒` : state.stormMidbossDown ? 'クリックして通電' : '雷導装甲を倒すと起動できます');
   }
   const gateTile = floor.gate.x + 1;
   const gateVisible = canSee(gateTile, floor.gate.y) || canSee(gateTile, floor.gate.y + 1);
   const closed = stormGateClosed(state);
   bars.setVisible(gateVisible);
   arch.setVisible(gateVisible);
   gateSign.setVisible(gateVisible && canSee(gateTile, floor.gate.y + 1));
   if (closed !== previousGate) {
    scene.tweens.killTweensOf(bars);
    const scaleX = fullBarScale * (closed ? 1 : .16), alpha = Number(closed);
    if (gateVisible && previousGate !== undefined) scene.tweens.add({targets: bars, scaleX, alpha, duration: 420, ease: 'Cubic.easeOut'});
    else bars.setScale(scaleX, bars.scaleY).setAlpha(alpha);
    previousGate = closed;
   }
   gateSign.setMessage(state.stormGateOpen ? (closed ? '戦闘中のため閉鎖' : '開門済み') : state.stormMidbossDown ?
    '制限時間内に東西の端末を通電' : '雷導装甲を倒し、東西の端末を通電');
   const waiting = !!state.stormGateOpen && !state.stairs && !stairsOpen && (!phase || phase === 'waiting') && canSee(floor.bossPad.x, floor.bossPad.y);
   pad.setVisible(waiting);
   if (waiting) pad.setAlpha(.88 + .12 * Math.sin(localNow * .004));
   padSign.setVisible(waiting);

   if (localNow - lastEffects < 90) return;
   lastEffects = localNow;
   field.clear();
   sparks.clear();
   const camera = scene.cameras.main.worldView;
   const timeInPulse = serverNow % STORM_SHOCK_PERIOD;
   const charged = timeInPulse < STORM_SHOCK_DURATION;
   const precharge = timeInPulse > STORM_SHOCK_PERIOD - 900;
   if (charged || precharge) {
    for (const {x, y} of floor.hazards) {
     const px = (x + .5) * TILE, py = (y + .5) * TILE;
     if (!camera.contains(px, py) || !canSee(x, y)) continue;
     field.fillStyle(charged ? 0x8ea6fe : 0xefb35f, charged ? .19 : .11)
      .fillRoundedRect(px - 20, py - 20, 40, 40, 3)
      .lineStyle(2, charged ? 0xa7e9ff : 0xf6bc73, .9).strokeRoundedRect(px - 20, py - 20, 40, 40, 3);
     if (charged) {
      const flicker = Math.sin(localNow * .025 + x) * 4;
      bolt(field, px, py, 1.03, 0xdff3ff);
      sparks.lineStyle(1.5, 0xb8e6ff, .75).beginPath()
       .moveTo(px - 14, py + 6).lineTo(px - 6, py - 2).lineTo(px + 2, py + 3).lineTo(px + flicker, py - 8).lineTo(px + 15, py - 13)
       .strokePath();
     }
    }
   }
   for (const {prop, view} of emitters) {
    if (!view.visible || !camera.contains(view.x, view.y - 20)) continue;
    const phase = (localNow + prop.x * 71) % 1300;
    if (phase > 420) continue;
    const color = prop.art === 'coil' ? 0xffd285 : 0xc0c6ff;
    const x = view.x, y = view.y - 45;
    const height = phase / 30;
    sparks.fillStyle(color, .75 - phase / 750).fillCircle(x + 8 - height, y - height, 1.5)
     .fillCircle(x - 9 + height, y + 3 - height * .62, 1.2);
   }
  },
  destroy() {
   for (const {sign} of titleSigns) sign.destroy();
   for (const {view} of decor) view.destroy();
   for (const {view, sign} of relays) {view.destroy(); sign.destroy();}
   scene.tweens.killTweensOf(bars);
   for (const view of [gateSign, padSign, bars, arch, pad, field, sparks]) view.destroy();
  },
 };
}
