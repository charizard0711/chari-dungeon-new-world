import {preloadRouteScenery,mountRouteScenery,ROUTE_STONES} from './routeScenery';
import type Phaser from 'phaser';
import {mountDungeonSign} from './dungeonSign';
import {PARTY_FOG_DEPTH} from './bossPresentation';
import {BOSS_ENTRY_SEALED,mountTriggerPanel} from './triggerPanels';
import {
 STORM_FLOOR as floor, STORM_SHOCK_DURATION, STORM_SHOCK_PERIOD, stormGateClosed,
 stormShockTile, stormTile, stormWallCorners, stormWallSurface, type StormSnapshot,
} from './stormLayout';
import {streamTerrain, TERRAIN_CHUNK} from './terrainChunks';
import {paintAbyssWallCorners} from './abyssWallCorners';

const TILE = 48;
const PATH = 'assets/online/storm-floor-v1/';
const OBJECTS = 'assets/online/storm-objects-v2/';
const objects = {
 'storm-gate-arch': 'gate-arch', 'storm-gate-bars': 'gate-bars', 'storm-relay-painted': 'relay',
 storm_hearth: 'hearth', 'storm-painted-bridge': 'bridge',
 'storm-electric-arc': 'electric-arc', 'storm-thunder-impact': 'thunder-impact',
};
const sections = {floor: 64, rock: 64, arcade: 64, cloud: 48, medallion: 48};
const scenery = {
 coil: {key: 'storm_coil', size: 72},
 obelisk: {key: 'storm_obelisk', size: 81},
 spire: {key: 'storm_spire', size: 77},
 statue: {key: 'storm_statue', size: 94},
};

export function preloadStormArt(scene: Phaser.Scene) {
 preloadRouteScenery(scene,4);
 for (const [name, size] of Object.entries(sections)) {
  const key = 'storm_' + name;
  if (!scene.textures.exists(key)) scene.load.spritesheet(key, PATH + name + '.webp', {frameWidth: size, frameHeight: size});
 }
 for (const [name, {key}] of Object.entries(scenery)) {
  if (!scene.textures.exists(key)) scene.load.image(key, PATH + name + '.webp');
 }
 for (const [key, name] of Object.entries(objects)) {
  if (!scene.textures.exists(key)) scene.load.image(key, OBJECTS + name + '.webp');
 }
 if (!scene.textures.exists('storm_fog_clouds')) scene.load.image('storm_fog_clouds', PATH + 'fog-clouds.webp');
}

export function mountStormFog(scene: Phaser.Scene, fog: Phaser.GameObjects.Graphics) {
 const camera = scene.cameras.main;
 const clouds = scene.add.tileSprite(0, 0, camera.width + 4, camera.height + 4, 'storm_fog_clouds').setOrigin(0).setDepth(fog.depth + 1)
  .setTint(0x9d91cf).setAlpha(.71).setName('storm-fog-clouds');
 const mask = fog.createGeometryMask();
 clouds.setMask(mask);
 return {
  update() {
   const view = camera.worldView;
   if (clouds.width !== camera.width + 4 || clouds.height !== camera.height + 4)
    clouds.setSize(camera.width + 4, camera.height + 4);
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
const CORNER_STONE={stone:0x595b78,rim:0xaaa6bc,face:0x262a40};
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
     const corner=stormWallCorners(x,y);
     if(corner)paintAbyssWallCorners(ink,corner,sx,sy,TILE,CORNER_STONE);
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
    if(engravedFrame<0&&(tile==='.'||tile==='H'))stamp.setTexture(ROUTE_STONES,variation*16+1).clearTint().setDisplaySize(TILE,TILE);
    else stamp.setTexture(engravedFrame >= 0 ? 'storm_medallion' : 'storm_floor', engravedFrame >= 0 ? engravedFrame : variation)
     .setTint(FLOOR_TINT[tile] ?? FLOOR_TINT['.']).setDisplaySize(TILE, TILE);
    chunk.batchDraw(stamp, sx, sy);
    if (north === '#') ink.fillStyle(0x080b17, .52).fillRect(sx, sy, TILE, 5).fillStyle(0x0e101d, .28).fillRect(sx, sy + 5, TILE, 4);
    if (stormTile(x - 1, y) === '#') ink.fillStyle(0x0b1024, .38).fillRect(sx, sy, 3, TILE);
    if (tile === 'P' || tile === 'R') {
     const horizontal = Number(stormTile(x - 1, y) === 'P') + Number(stormTile(x + 1, y) === 'P');
     const vertical = Number(north === 'P') + Number(south === 'P');
     stamp.setTexture('storm-painted-bridge').setTint(tile === 'R' ? 0xbbb0d3 : 0xb8c6e5)
      .setOrigin(.5).setRotation(vertical > horizontal ? Math.PI / 2 : 0).setDisplaySize(TILE, TILE);
     chunk.batchDraw(stamp, sx + TILE / 2, sy + TILE / 2);
     stamp.setOrigin(0).setRotation(0);
     if (stormShockTile(x, y)) {
      ink.fillStyle(0x242036, .98).fillRoundedRect(sx + 10, sy + 10, 28, 28, 4)
       .lineStyle(2, 0xe2ad58, .96).strokeRoundedRect(sx + 10, sy + 10, 28, 28, 4);
      bolt(ink, sx + 24, sy + 24, .84, 0xffdc89);
     }
    }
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

function bolt(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, color: number, alpha = 1) {
 g.fillStyle(color, alpha).beginPath().moveTo(x + s * 2, y - s * 11).lineTo(x - s * 7, y + s)
  .lineTo(x - s, y + s).lineTo(x - s * 3, y + s * 10).lineTo(x + s * 8, y - s * 3)
  .lineTo(x + s, y - s * 3).closePath().fillPath();
}

function prepareStormProps(scene: Phaser.Scene) {
 if (scene.textures.exists('storm_relay_hit')) return;
 const hit = scene.add.graphics().fillStyle(0xffffff).fillRect(0, 0, 12, 12);
 hit.generateTexture('storm_relay_hit', 12, 12);
 hit.destroy();
}

type StormScene = Phaser.Scene & {packet: {
 adventure: {snapshot: StormSnapshot};
 active?: {id: string} | null;
 serverTime?: number;
 clockReceivedAt?: number;
}};

export function mountStormScenery(scene: StormScene, reveal?: (image: Phaser.GameObjects.Image) => void) {
 const route=mountRouteScenery(scene,4,floor,reveal);
 prepareStormProps(scene);
 const titleSigns = floor.areas.map(area => {
  const x = area.sign.x + .5, y = area.sign.y + .15;
  const message = area.id === 'entry' ? '雷導装甲を倒し、東西の端末を通電させる' : undefined;
  return {area, sign: mountDungeonSign(scene, x * TILE, y * TILE, area.name, {message, depth: PARTY_FOG_DEPTH+2})};
 });
 const decor = floor.decor.map(prop => {
  const art = scenery[prop.art as keyof typeof scenery] ?? scenery.spire;
  const view = scene.add.image((prop.x + .5) * TILE, (prop.y + 1) * TILE, art.key).setOrigin(.5, 1)
   .setDisplaySize(art.size, art.size).setDepth(prop.y + .64).setVisible(false);
  return {prop, view};
 });
 const relays = floor.relays.map((prop, index) => {
  const view = scene.add.image((prop.x + .5) * TILE, (prop.y + 1) * TILE, 'storm-relay-painted')
   .setOrigin(.5, 1).setDisplaySize(47, 87).setDepth(prop.y + .72).setVisible(false).setName(prop.id);
  const sign = mountDungeonSign(scene, view.x, view.y - 116, index === 0 ? '西の通電端末' : '東の通電端末', {message: '雷導装甲を倒すと起動できます'});
  return {prop, view, sign, phase: ''};
 });
 const gateX = (floor.gate.x + floor.gate.w * .5) * TILE, gateY = (floor.gate.y + 1) * TILE;
 const bars = scene.add.image(gateX, gateY + 5, 'storm-gate-bars').setOrigin(.5, 1).setDisplaySize(114, 49)
  .setDepth(floor.gate.y + .57).setVisible(false).setName('storm-gate-doors');
 const arch = scene.add.image(gateX, gateY + 15, 'storm-gate-arch').setOrigin(.5, 1).setDisplaySize(170, 82)
  .setDepth(floor.gate.y + .82).setVisible(false).setName('storm-gate-arch');
 const gateSign = mountDungeonSign(scene, gateX, gateY + 45, '雷冠の大門', {message: '東西の端末を通電させる'});
 const start=mountTriggerPanel(scene,floor.bossPad.x,floor.bossPad.y,'boss');
 const field = scene.add.graphics().setDepth(-1.15).setName('storm-ground-lightning');
 const sparks = scene.add.graphics().setDepth(40).setName('storm-ambient-lightning');
 const emitters = decor.filter(({prop}) => prop.art === 'coil' || prop.art === 'spire');
 const hearth = floor.props.find(prop => prop.kind === 'hearth');
 const ambient = Array.from({length: 6}, () => scene.add.image(0, 0, 'storm-electric-arc')
  .setDepth(40.1).setVisible(false).setName('storm-painted-ambient'));
 let lightCount = 0;
 function arc(x: number, y: number, size: number, angle: number, alpha: number, reflected: boolean) {
  if (lightCount >= ambient.length) return;
  ambient[lightCount++].setPosition(x, y).setDisplaySize(size, size * .48).setRotation(angle)
   .setAlpha(alpha).setFlipX(reflected).setVisible(true);
 }
 const fullBarScale = bars.scaleX;
 let previousGate: boolean | undefined;
 let lastEffects = -Infinity;

 return {
  update(canSee: (x: number, y: number) => boolean, stairsOpen: boolean) {
   route.update(canSee);
   const state = scene.packet.adventure.snapshot;
   const localNow = scene.time.now;
   const serverNow = (scene.packet.serverTime ?? Date.now()) + (scene.packet.clockReceivedAt === undefined ? 0 : performance.now() - scene.packet.clockReceivedAt);
   const phase = state.bossEncounter?.phase;
   for (const {area, sign} of titleSigns) {
    sign.setVisible((area.id !== 'boss' || phase !== 'opening' && phase !== 'battle') && canSee(Math.floor(area.sign.x + .5), Math.floor(area.sign.y + .15)));
   }
   for (const {prop, view} of decor) view.setVisible(canSee(prop.x, prop.y));
   for (const relay of relays) {
    const {prop, view, sign} = relay;
    const visible = canSee(prop.x, prop.y);
    view.setVisible(visible);
    sign.setVisible(visible);
    if (!visible) continue;
    const timeLeft = Math.max(0, Math.ceil(((state.stormRelays?.[prop.id] ?? 0) - serverNow) / 1000));
    const stateKey = state.stormGateOpen || timeLeft ? 'charged' : state.stormMidbossDown ? 'ready' : 'locked';
    if (relay.phase !== stateKey) {
     relay.phase = stateKey;
     view.setTint(stateKey === 'locked' ? 0x818b9f : stateKey === 'ready' ? 0xf8d7aa : 0xceecff);
    }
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
   gateSign.setMessage(state.stormGateOpen ? (closed ? BOSS_ENTRY_SEALED : '開門済み') : state.stormMidbossDown ?
    '制限時間内に東西の端末を通電' : '雷導装甲を倒し、東西の端末を通電');
   const waiting = !!state.stormGateOpen && !state.stairs && !stairsOpen && (!phase || phase === 'waiting') && canSee(floor.bossPad.x, floor.bossPad.y);
   start.update(waiting);

   if (localNow - lastEffects < 90) return;
   lastEffects = localNow;
   field.clear();
   sparks.clear();
   lightCount = 0;
   const camera = scene.cameras.main.worldView;
   const timeInPulse = serverNow % STORM_SHOCK_PERIOD;
   const charged = timeInPulse < STORM_SHOCK_DURATION;
   const precharge = timeInPulse > STORM_SHOCK_PERIOD - 900;
   if (charged || precharge) {
    for (const {x, y} of floor.hazards) {
     const px = (x + .5) * TILE, py = (y + .5) * TILE;
     if (!camera.contains(px, py) || !canSee(x, y)) continue;
     const glow = .5 + .5 * Math.sin(localNow * .013 + x);
     field.fillStyle(charged ? 0xffbc58 : 0xb97742, charged ? .18 + .1 * glow : .12)
      .fillRoundedRect(px - 21, py - 21, 42, 42, 3)
      .lineStyle(2, charged ? 0xffdc91 : 0xd79055, charged ? .96 : .62)
      .strokeRoundedRect(px - 21, py - 21, 42, 42, 3);
     if (charged) arc(px, py - 4, 43 + glow * 6, Math.sin(localNow * .018 + x) * .55, .78 + .2 * glow, glow > .5);
    }
   }
   for (const {prop, view, phase: charge} of relays) {
    if (!view.visible || !camera.contains(view.x, view.y - 42) || charge === 'locked') continue;
    const t = .5 + .5 * Math.sin(localNow * .01 + prop.x);
    const y = view.y - view.displayHeight * .71;
    sparks.fillStyle(charge === 'charged' ? 0x91e6ff : 0xffca83, .1 + .13 * t).fillEllipse(view.x, y, 23 + 6 * t, 27 + 9 * t);
    if (charge === 'charged') arc(view.x, y, 32 + 5 * t, -.6 + t * 1.3, .52 + .36 * t, t < .5);
   }
   const hearthUsed = scene.packet.active && state.stormHearthUsed?.includes(scene.packet.active.id);
   if (hearth && !hearthUsed && canSee(hearth.x, hearth.y)) {
    const x = (hearth.x + .5) * TILE, y = (hearth.y + 1) * TILE - 45;
    const t = .5 + .5 * Math.sin(localNow * .009);
    if (camera.contains(x, y)) {
     sparks.fillStyle(0x79ddff, .1 + .08 * t).fillEllipse(x, y, 30 + 7 * t, 17 + 4 * t);
     arc(x, y - 4, 28 + 8 * t, -1.05 + .95 * t, .22 + .36 * t, t > .5);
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
    arc(x, y - height, 26 + height, prop.art === 'coil' ? -.19 : -.84, .49 - phase / 1120, Math.floor(localNow / 90) % 2 === 0);
   }
   for (let index = lightCount; index < ambient.length; index++) ambient[index].setVisible(false);
  },
  destroy() {
   route.destroy();
   for (const {sign} of titleSigns) sign.destroy();
   for (const {view} of decor) view.destroy();
   for (const {view, sign} of relays) {view.destroy(); sign.destroy();}
   scene.tweens.killTweensOf(bars);
   for (const view of [gateSign, start, bars, arch, field, sparks, ...ambient]) view.destroy();
  },
 };
}
