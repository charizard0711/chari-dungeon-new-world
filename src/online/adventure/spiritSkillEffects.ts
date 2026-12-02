import type Phaser from 'phaser';
import type {SpiritElement} from '../spiritEggs';
import type {WorldPlayer} from '../worldApi';

type Point = {x: number; y: number};
type Graphics = Phaser.GameObjects.Graphics;
type Direction = WorldPlayer['dir'];
type Tile = Point & {offset: number; seed: number; detail: boolean};
type WaveStrip = Point & {forward: number; width: number};
type Cast = {
  element: SpiritElement; tiles: Tile[]; links: [Tile, Tile][]; waves: WaveStrip[]; origin: Point; direction: Point;
  angle: number; start: number;
};
type DrawDetail = (g: Graphics, x: number, y: number, t: number, alpha: number, seed: number, cast: Cast) => void;

const TILE = 48;
const STEP_MS = 1000 / 28;
const MAX_CASTS = 4;
const MAX_TILES = 24;
const MAX_DETAILS = 5;
const vectors: Record<Direction, Point> = {
  up: {x: 0, y: -1}, down: {x: 0, y: 1}, left: {x: -1, y: 0}, right: {x: 1, y: 0},
};
const timing: Record<SpiritElement, {impact: number; after: number}> = {
  fire: {impact: 115, after: 550}, ice: {impact: 155, after: 515},
  thunder: {impact: 84, after: 370}, wind: {impact: 130, after: 455},
  water: {impact: 145, after: 480}, dark: {impact: 168, after: 525},
  light: {impact: 118, after: 510},
};
const palette: Record<SpiritElement, [base: number, middle: number, bright: number]> = {
  fire: [0x7e2b16, 0xff6630, 0xffdf9c],
  ice: [0x284b82, 0x61cef3, 0xe4fcff],
  thunder: [0x514d9c, 0xaca6ff, 0xfff4ba],
  wind: [0x17695e, 0x67e3b4, 0xddfff0],
  water: [0x164caa, 0x3ebcfa, 0xd4fcff],
  dark: [0x271343, 0xb45be7, 0xffc6ff],
  light: [0x936638, 0xffc754, 0xfff7d7],
};
const layer = new WeakMap<Phaser.Scene, {cast(cast: Cast): void}>();
const ease = (x: number) => Math.max(0, Math.min(1, x));
const worldPoint = ({x, y}: Point): Point => ({x: (x + .5) * TILE, y: (y + .5) * TILE});

export function spiritSkillImpactMs(element: SpiritElement) {
  return timing[element].impact;
}

function polygon(g: Graphics, color: number, alpha: number, ...coords: number[]) {
  g.fillStyle(color, alpha).beginPath().moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2) g.lineTo(coords[i], coords[i + 1]);
  g.closePath().fillPath();
}

// A filled arc has pointed ends and a curved crest. Its second edge tapers to the same endpoints.
function crescent(g: Graphics, color: number, alpha: number, x: number, y: number, angle: number,
  width: number, lift: number, thickness: number) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  g.fillStyle(color, alpha).beginPath().moveTo(x - width / 2 * dx, y - width / 2 * dy);
  const segments = 8;
  const edge = (i: number, height: number) => {
    const along = (i / segments - .5) * width, rise = Math.sin(i * Math.PI / segments) * height;
    g.lineTo(x + along * dx + rise * dy, y + along * dy - rise * dx);
  };
  for (let i = 1; i <= segments; i++) edge(i, lift);
  for (let i = segments - 1; i >= 0; i--) edge(i, lift - thickness);
  g.closePath().fillPath();
}

function sparks(g: Graphics, x: number, y: number, t: number, alpha: number, seed: number, color: number, rise: number) {
  g.fillStyle(color, alpha);
  for (let i = 0; i < 4; i++) {
    const angle = seed + i * 2.39996, distance = 6 + (21 + (i % 3) * 4) * t;
    const px = x + Math.cos(angle) * distance;
    const py = y + Math.sin(angle) * distance * .55 - Math.sin(t * Math.PI * .84) * rise;
    g.fillCircle(px, py, 1 + (1 - t) * (i % 2 ? 1.5 : .7));
  }
}

function flame(g: Graphics, x: number, y: number, w: number, h: number, curl: number, color: number, alpha: number) {
  const slices = 7;
  const edge = (step: number, side: number) => {
    const u = step / slices;
    const bend = curl * u ** 1.45 + Math.sin(u * Math.PI * 1.24) * w * .28;
    const radius = w * (.58 + .36 * Math.sin(u * Math.PI * 1.4)) * (1 - u) ** .65;
    const px = x + bend + radius * side, py = y - h * u;
    if (step === 0 && side === -1) g.moveTo(px, py);
    else g.lineTo(px, py);
  };
  g.fillStyle(color, alpha).beginPath();
  for (let i = 0; i <= slices; i++) edge(i, -1);
  for (let i = slices - 1; i >= 0; i--) edge(i, 1);
  g.closePath().fillPath();
}

const drawFire: DrawDetail = (g, x, y, t, alpha, seed) => {
  const lift = (1 - .67 * t) * (1 + .11 * Math.sin(seed + t * 7));
  const curl = 7 * Math.sin(seed + t * 6);
  g.fillStyle(0xff7c24, alpha * .18).fillEllipse(x, y - 18, 56, 43, 20);
  flame(g, x - 14, y + 3, 13, 40 * lift, -curl - 15, 0xed3f21, alpha * .84);
  flame(g, x + 12, y + 3, 14, 56 * lift, curl + 15, 0xff7524, alpha * .83);
  flame(g, x, y + 5, 25, 76 * lift, curl - 15, 0xea4b21, alpha * .76);
  flame(g, x, y + 4, 18, 66 * lift, curl - 7, 0xffa33c, alpha * .95);
  flame(g, x + 1, y + 3, 10, 45 * lift, curl * .7 - 7, 0xfff0b9, alpha);
  crescent(g, 0xffbb62, alpha * .83, x, y - 1, t * .58, 38 + t * 13, 7 + t * 14, 3.3);
  sparks(g, x, y - 8, t, alpha, seed, 0xffba60, 39);
};

const drawIce: DrawDetail = (g, x, y, t, alpha, seed) => {
  const height = (1 - .58 * ease((t - .42) / .58)) * (1.08 - .08 * Math.cos(seed));
  for (const [offset, width, h, slant] of [[-12, 8, 30, -6], [12, 8, 29, 8], [0, 11, 59, 4]]) {
    const px = x + offset, tip = y - h * height;
    polygon(g, 0x4bb9e5, alpha * .83, px - width, y - 1, px + slant, tip,
      px + width, y - 2, px + 2, y + 7);
    polygon(g, 0xc6f5ff, alpha * .90, px + slant, tip, px + 2, y + 7,
      px + width, y - 2);
    g.lineStyle(1.5, 0xebfbff, alpha * .93).lineBetween(px + slant, tip, px - 2, y - 4);
  }
  sparks(g, x, y - 15, t, alpha * .86, seed, 0xccf9ff, 30);
};

const drawThunder: DrawDetail = (g, x, y, t, alpha, seed, cast) => {
  const jitter = 8 + Math.sin(seed) * 7;
  const top = y - 83 + t * 17;
  const strength = alpha * (1 - ease(t * 1.33)) ** .6;
  for (const [width, color, opacity] of [[16, 0x7259e8, .18], [8, 0xa096ff, .6], [2.7, 0xfff7cf, .92]]) {
    g.lineStyle(width, color, strength * opacity).beginPath().moveTo(x - jitter, top)
      .lineTo(x + 12, top + 22).lineTo(x - 7, top + 39)
      .lineTo(x + jitter, y - 20).lineTo(x, y + 1).strokePath();
  }
  const side = cast.direction.x || 1;
  g.lineStyle(2.4, 0xd7c4ff, strength).beginPath().moveTo(x - 7, top + 39)
    .lineTo(x - 19 * side, y - 20).lineTo(x - 26 * side, y - 21).lineTo(x - 34 * side, y - 6).strokePath();
  sparks(g, x, y, t, alpha * .8, seed, 0xffeda7, 21);
};

const drawWind: DrawDetail = (g, x, y, t, alpha, seed) => {
  const heading = seed + t * 2.25;
  crescent(g, 0x70e8b6, alpha * .62, x, y - 9 - 10 * t, heading, 70, 24, 9);
  crescent(g, 0xe7fff0, alpha, x, y - 12 - 10 * t, heading, 57, 22, 2.8);
  crescent(g, 0xa3f1d2, alpha * .72, x, y + 3, heading + Math.PI, 52, 18, 4.8);
  sparks(g, x, y + 1, t, alpha * .52, seed, 0xc7ffe8, 18);
};

const drawWater: DrawDetail = (g, x, y, t, alpha, seed, cast) => {
  const drift = (t - .25) * 20;
  const px = x + cast.direction.x * drift, py = y - 5 + cast.direction.y * drift;
  const angle = cast.angle + Math.PI / 2;
  crescent(g, 0x2d7eeb, alpha * .76, px, py, angle, 59, 32, 19);
  crescent(g, 0x42e0f9, alpha * .86, px, py - 2, angle, 57, 32, 11);
  crescent(g, 0xe7ffff, alpha, px, py - 4, angle, 51, 28, 3.4);
  g.lineStyle(1.8, 0xabedfc, alpha * (1 - t)).strokeEllipse(x, y + 5, 19 + t * 32, 10 + t * 13, 16);
  sparks(g, px, py - 6, t, alpha, seed, 0xa4eeff, 28);
};

const drawDark: DrawDetail = (g, x, y, t, alpha, seed) => {
  const rotation = seed + t * 3.6, radius = 62 - t * 27;
  g.fillStyle(0x100520, alpha * .84).fillEllipse(x, y - 9, radius * .66, radius * .43, 20);
  for (let i = 0; i < 3; i++) {
    const angle = rotation + i * 2.094;
    crescent(g, 0x9e3cdb, alpha * .84, x, y - 9, angle, radius, radius * .34, 7);
    crescent(g, 0xe79dff, alpha * .83, x, y - 9, angle, radius - 6, radius * .34, 2.6);
  }
  const pulse = Math.sin(Math.PI * Math.min(1, t * 1.45)) * 9 + 3;
  polygon(g, 0xffc6ff, alpha * .84, x, y - 11 - pulse, x + pulse * .62, y - 11,
    x, y - 11 + pulse, x - pulse * .62, y - 11);
};

const drawLight: DrawDetail = (g, x, y, t, alpha, seed) => {
  const tip = y - 78 + t * 25;
  const width = (8 + Math.sin(seed) * 3) * (1 - t * .65);
  polygon(g, 0xffc75c, alpha * .37, x - width, tip, x + width, tip, x + 14, y - 3, x, y + 7, x - 14, y - 3);
  polygon(g, 0xfff6d8, alpha * .94, x - width * .28, tip, x + width * .28, tip, x + 4, y - 2, x, y + 5, x - 4, y - 2);
  const star = 11 + t * 9;
  polygon(g, 0xfff8d7, alpha, x, y - star, x + 3, y - 2, x + star, y + 1,
    x + 3, y + 4, x, y + star, x - 3, y + 4, x - star, y + 1, x - 3, y - 2);
  sparks(g, x, y, t, alpha * .78, seed, 0xffdf97, 36);
};

const details: Record<SpiritElement, DrawDetail> = {
  fire: drawFire, ice: drawIce, thunder: drawThunder, wind: drawWind,
  water: drawWater, dark: drawDark, light: drawLight,
};

function inside(view: Phaser.Geom.Rectangle, {x, y}: Point, padding: number) {
  return x >= view.left - padding && x <= view.right + padding &&
    y >= view.top - padding && y <= view.bottom + padding;
}

function waveStrips(tiles: Tile[], origin: Point, direction: Point): WaveStrip[] {
  const rows = new Map<number, Tile[]>();
  const sideways = (p: Point) => p.x * direction.y - p.y * direction.x;
  for (const tile of tiles) {
    const forward = ((tile.x - origin.x) * direction.x + (tile.y - origin.y) * direction.y) / TILE;
    const row = rows.get(forward);
    if (row) row.push(tile);
    else rows.set(forward, [tile]);
  }
  const strips: WaveStrip[] = [];
  for (const [forward, row] of rows) {
    row.sort((a, b) => sideways(a) - sideways(b));
    let first = row[0];
    for (let i = 0; i < row.length; i++) {
      const last = row[i], next = row[i + 1];
      if (next && sideways(next) - sideways(last) === TILE) continue;
      strips.push({x: (first.x + last.x) / 2, y: (first.y + last.y) / 2,
        forward, width: sideways(last) - sideways(first) + TILE * .82});
      first = next;
    }
  }
  return strips;
}

function drawWaves(g: Graphics, cast: Cast, age: number, view: Phaser.Geom.Rectangle) {
  const {element, direction, angle, origin} = cast;
  const water = element === 'water';
  const [base, body, crest] = water ? [0x2065d6, 0x4ed5fb, 0xdcfdff] : [0xc5351a, 0xff8733, 0xffe1a0];
  const across = angle + Math.PI / 2;
  const launch = ease((age + 100) / 112);
  if (age >= -100 && age <= 34 && inside(view, origin, 34) && cast.waves.some(wave =>
    wave.forward === 1 && Math.abs((wave.x - origin.x) * direction.y - (wave.y - origin.y) * direction.x) < wave.width / 2)) {
    const x = origin.x + direction.x * (10 + launch * 19), y = origin.y + direction.y * (10 + launch * 19);
    const alpha = Math.sin(launch * Math.PI * .78);
    crescent(g, body, alpha * .74, x, y + 4, across, 15 + launch * 36, 13, 10);
    crescent(g, crest, alpha, x, y + 1, across, 18 + launch * 24, 12, 2.5);
  }
  for (const wave of cast.waves) {
    if (!inside(view, wave, wave.width * .55 + 70)) continue;
    const time = age - (wave.forward - 1) * 32;
    if (time <= -42 || time >= 225) continue;
    const flow = ease((time + 42) / 215);
    const alpha = ease((time + 42) / 55) * (1 - ease(time / 225));
    const width = wave.width * (.83 + flow * .17);
    const x = wave.x - direction.x * (1 - flow) * 21, y = wave.y - direction.y * (1 - flow) * 21;
    const lift = (water ? 32 : 21) + Math.sin(flow * Math.PI) * 16;
    crescent(g, base, alpha * .82, x, y + 7, across, width, lift, water ? 25 : 18);
    crescent(g, body, alpha * .91, x, y + 3, across, width * .96, lift, water ? 15 : 11);
    crescent(g, crest, alpha * .93, x, y + 2, across, width * .89, lift - 1, water ? 4.2 : 3.2);
  }
}

function drawCast(g: Graphics, cast: Cast, ms: number, view: Phaser.Geom.Rectangle) {
  const {element, tiles, origin} = cast;
  const {impact, after} = timing[element];
  const [base, middle, bright] = palette[element];
  if (ms < impact + 70 && inside(view, origin, 40)) {
    const charge = ease(ms / impact), remaining = 1 - ease((ms - impact) / 70);
    g.lineStyle(1.5, bright, .67 * remaining).strokeEllipse(origin.x, origin.y + 11,
      15 + charge * 22, 6 + charge * 8, 16);
    g.fillStyle(middle, .22 * remaining).fillEllipse(origin.x, origin.y + 11,
      24 + charge * 17, 11 + charge * 6, 16);
  }
  if (cast.waves.length) drawWaves(g, cast, ms - impact, view);
  // Join neighboring affected tiles only, so walls and gaps interrupt the wave.
  for (const [from, to] of cast.links) {
    const age = ms - impact - Math.max(from.offset, to.offset);
    if (age < -36 || age > 180 || !inside(view, from, 60) && !inside(view, to, 60)) continue;
    const progress = ease((age + 36) / 110), alpha = progress * (1 - ease(age / 180));
    const endX = from.x + (to.x - from.x) * progress, endY = from.y + (to.y - from.y) * progress + 7;
    const x = (from.x + endX) / 2, y = (from.y + 7 + endY) / 2 + Math.sin(from.seed * 2) * 7 * progress;
    g.lineStyle(element === 'dark' || element === 'water' ? 8 : 5, middle, alpha * .31)
      .beginPath().moveTo(from.x, from.y + 7).lineTo(x, y).lineTo(endX, endY).strokePath();
    g.lineStyle(1.7, bright, alpha * .79).beginPath()
      .moveTo(from.x, from.y + 7).lineTo(x, y).lineTo(endX, endY).strokePath();
  }
  for (const tile of tiles) {
    if (!inside(view, tile, 78)) continue;
    const age = ms - impact - tile.offset;
    if (age < -32 || age >= after) continue;
    const t = ease(age / after);
    const alpha = ease((age + 32) / 42) * (1 - t) ** 1.35;
    const width = 24 + t * 22;
    g.fillStyle(base, alpha * .38).fillEllipse(tile.x, tile.y + 7, width, width * .48, 12);
    g.lineStyle(1.8, middle, alpha * .75).strokeEllipse(tile.x, tile.y + 7, width, width * .48, 12);
    if (tile.detail) details[element](g, tile.x, tile.y, t, alpha, tile.seed, cast);
  }
}

function mount(scene: Phaser.Scene) {
  const g = scene.add.graphics().setDepth(117).setName('spirit-skill-effects').setVisible(false);
  const casts: Cast[] = [];
  let nextFrame = 0;
  const update = (time: number) => {
    if (!casts.length || time < nextFrame) return;
    nextFrame = time - time % STEP_MS + STEP_MS;
    g.clear();
    for (let i = casts.length - 1; i >= 0; i--) {
      const cast = casts[i], ms = time - cast.start;
      const {impact, after} = timing[cast.element];
      if (ms >= impact + after + 44) casts.splice(i, 1);
      else drawCast(g, cast, ms, scene.cameras.main.worldView);
    }
    g.setVisible(casts.length > 0);
  };
  scene.events.on('update', update);
  scene.events.once('shutdown', () => {
    scene.events.off('update', update);
    casts.length = 0;
    layer.delete(scene);
    g.destroy();
  });
  const controller = {cast(cast: Cast) {
    if (casts.length >= MAX_CASTS) casts.shift();
    casts.push(cast);
    if (casts.length === 1) nextFrame = 0;
  }};
  layer.set(scene, controller);
  return controller;
}

export function playSpiritSkillEffect(scene: Phaser.Scene, element: SpiritElement, targets: readonly Point[],
  origin: Point, dir: Direction = 'down') {
  if (!targets.length) return;
  const view = scene.cameras.main.worldView;
  const start = worldPoint(origin);
  const direction = vectors[dir] ?? vectors.down;
  const marked = new Map<string, Tile>();
  const tiles: Tile[] = [];
  for (const target of targets) {
    const p = worldPoint(target);
    const key = p.x + ',' + p.y;
    if (marked.has(key) || !inside(view, p, TILE * 2)) continue;
    const distance = Math.abs(target.x - origin.x) + Math.abs(target.y - origin.y);
    const tile = {...p, offset: Math.min(44, Math.max(-16, (distance - 2) * 11)),
      seed: (target.x * .81 + target.y * 1.63) % (Math.PI * 2), detail: false};
    tiles.push(tile);
    marked.set(key, tile);
    if (tiles.length === MAX_TILES) break;
  }
  if (!tiles.length) return;
  tiles.sort((a, b) => a.offset - b.offset || a.x - b.x || a.y - b.y);
  const offsets = element === 'wind' ? [[1, 1], [-1, 1]] :
    element === 'water' ? [[direction.y, -direction.x]] : [[1, 0], [0, 1]];
  const links: Cast['links'] = [];
  for (const tile of tiles) for (const [dx, dy] of offsets) {
    const neighbor = marked.get((tile.x + dx * TILE) + ',' + (tile.y + dy * TILE));
    if (neighbor) links.push(tile.offset <= neighbor.offset ? [tile, neighbor] : [neighbor, tile]);
  }
  const detailsCount = Math.min(MAX_DETAILS, tiles.length);
  for (let i = 0; i < detailsCount; i++) tiles[Math.floor((i + .5) * tiles.length / detailsCount)].detail = true;
  const waves = element === 'fire' || element === 'water' ? waveStrips(tiles, start, direction) : [];
  (layer.get(scene) ?? mount(scene)).cast({
    element, tiles, links, waves, origin: start, direction, angle: Math.atan2(direction.y, direction.x), start: scene.time.now,
  });
}
