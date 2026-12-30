import type Phaser from 'phaser';
import type { AdventureSnapshot } from './types';

const TILE = 48;
const FRAME_SIZE = 128;
const ART_FRAMES = 16;
const ASSET_ROOT = 'assets/online/magma-techniques-v1/';
const SHEETS = {
  breath: 'magma-technique-breath',
  shockwave: 'magma-technique-shockwave',
  meteor: 'magma-technique-meteor',
  'meteor-impact': 'magma-technique-meteor-impact',
} as const;
type TechniqueArt = keyof typeof SHEETS;
type Art = TechniqueArt | 'flame';
type Tile = { x: number; y: number };
type Warning = AdventureSnapshot['telegraphs'][number];
type Visible = (x: number, y: number) => boolean;

export type MagmaStrike = {
  warn: Warning;
  start: number;
  origin: Tile;
  tiles: Tile[];
  heading: number;
  meteors: Tile[];
};

const facing = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 };
const limits = (value: number) => Math.max(0, Math.min(1, value));
const middle = (coordinate: number) => (coordinate + .5) * TILE;
const cellDistance = (a: Tile, b: Tile) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const frame = (progress: number) => Math.min(ART_FRAMES - 1, Math.floor(limits(progress) * ART_FRAMES));

export function preloadMagmaTechniqueEffects(scene: Phaser.Scene) {
  for (const [name, key] of Object.entries(SHEETS)) {
    if (scene.textures.exists(key)) continue;
    scene.load.spritesheet(key, ASSET_ROOT + name + '.webp', { frameWidth: FRAME_SIZE, frameHeight: FRAME_SIZE });
  }
}

export function prepareMagmaStrike(warn: Warning, start: number, tiles: Tile[], origin: Tile): MagmaStrike {
  const tip = tiles.reduce((point, tile) => ({ x: point.x + tile.x, y: point.y + tile.y }), { x: 0, y: 0 });
  const heading = warn.dir ? facing[warn.dir] : Math.atan2(tip.y / tiles.length - origin.y, tip.x / tiles.length - origin.x);
  const meteors: Tile[] = [];
  if (warn.pattern === 2) {
    // The server marks the center and four neighbors of each strike. Prefer those centers.
    const cells = new Set(tiles.map(tile => `${tile.x},${tile.y}`));
    const surroundingCount = ({ x, y }: Tile) => Number(cells.has(`${x - 1},${y}`)) + Number(cells.has(`${x + 1},${y}`))
      + Number(cells.has(`${x},${y - 1}`)) + Number(cells.has(`${x},${y + 1}`));
    const centers = tiles.map(tile => ({ tile, count: surroundingCount(tile) })).sort((a, b) => b.count - a.count);
    for (const { tile } of centers) {
      if (meteors.every(center => cellDistance(tile, center) > 2)) meteors.push(tile);
      if (meteors.length === 3) break;
    }
  }
  return { warn, start, origin, tiles, heading, meteors };
}

export function mountMagmaTechniqueEffects(scene: Phaser.Scene, graphics: Phaser.GameObjects.Graphics) {
  const sprites: Phaser.GameObjects.Image[] = [];
  let count = 0;

  function place(art: Art, pose: number, x: number, y: number, width: number, height: number, opacity: number,
    pivotY = .89, rotation = 0) {
    if (opacity <= .025 || count >= 19) return;
    const key = art === 'flame' ? 'magma-fire-loop' : SHEETS[art];
    const index = count++;
    const sprite = sprites[index] ?? (sprites[index] = scene.add.image(0, 0, key, pose).setDepth(103.2));
    if (sprite.texture.key !== key) sprite.setTexture(key, pose);
    else if (Number(sprite.frame.name) !== pose) sprite.setFrame(pose);
    sprite.setName(key).setVisible(true).setOrigin(.5, pivotY).setPosition(x, y)
      .setDisplaySize(width, height).setRotation(rotation).setAlpha(opacity);
  }

  function cinders(x: number, y: number, age: number, intensity: number, seed: number, spread: number) {
    for (let i = 0; i < 4; i++) {
      const t = limits((age - i * 23) / (415 + 19 * i));
      if (t === 0 || t === 1) continue;
      const dx = Math.sin(i * 21.4 + seed) * spread * t;
      const rise = Math.sqrt(t) * (24 + (i % 3) * 9);
      const px = x + dx, py = y - rise;
      const alpha = intensity * (1 - t);
      graphics.fillStyle(0xff7942, .21 * alpha).fillCircle(px, py, 3 - t);
      graphics.fillStyle(i % 2 ? 0xffb15d : 0xffeabb, .9 * alpha).fillCircle(px, py, 1.55 - t * .5);
    }
  }

  function breath(strike: MagmaStrike, age: number, canSee: Visible) {
    const { origin, tiles, heading } = strike;
    const dx = Math.cos(heading), dy = Math.sin(heading);
    const sideways = Math.abs(dx) > .5;
    const x = middle(origin.x) + (sideways ? dx * 76 : 0);
    const y = middle(origin.y) - (sideways ? 18 : dy < 0 ? 119 : 31);
    let reach = 0, width = 0;
    for (const tile of tiles) {
      if (!canSee(tile.x, tile.y)) continue;
      const tx = middle(tile.x) - x, ty = middle(tile.y) - y;
      reach = Math.max(reach, tx * dx + ty * dy);
      width = Math.max(width, Math.abs(-tx * dy + ty * dx));
    }
    if (reach <= 0) return;
    const p = age / 760;
    const power = 1 - limits((p - .55) / .45);
    // The painted frames contain the expansion, breakup and smoke. Dimensions stay fixed during the cast.
    place('breath', frame(p), x, y, Math.max(106, Math.min(280, 74 + width * 1.7)),
      Math.min(480, (reach + TILE * .35) * 128 / 105), .96 * power, .0625, heading - Math.PI / 2);
    const length = Math.min(reach, 312);
    for (let i = 0; i < 7; i++) {
      const t = limits((age - i * 31) / 510);
      if (t === 0 || t === 1) continue;
      const across = Math.sin(i * 7.2) * (6 + t * Math.min(width, 68));
      const px = x + dx * length * t - dy * across, py = y + dy * length * t + dx * across;
      if (!canSee(Math.floor(px / TILE), Math.floor((py + 20) / TILE))) continue;
      graphics.fillStyle(i % 2 ? 0xff9b51 : 0xffd685, power * (1 - t) * .81).fillCircle(px, py, 1.4 + t * 1.4);
    }
    graphics.fillStyle(0xff832a, .34 * power).fillCircle(x, y, 9);
    graphics.fillStyle(0xffe6a6, .71 * power).fillCircle(x, y, 4);
  }

  function shockwave(strike: MagmaStrike, age: number, canSee: Visible) {
    const { origin, tiles } = strike;
    const p = age / 690, power = 1 - limits(p);
    if (canSee(origin.x, origin.y)) {
      place('shockwave', frame(age / 576), middle(origin.x), middle(origin.y) + 11,
        218, 218, Math.min(1, power * 1.95), .55);
    }
    let accents = 0;
    for (const tile of tiles) {
      if (!canSee(tile.x, tile.y)) continue;
      const localAge = age - Math.min(232, cellDistance(tile, origin) * 28);
      if (localAge < 0 || localAge > 495) continue;
      const t = localAge / 495, glow = Math.sin(t * Math.PI);
      const x = middle(tile.x), y = middle(tile.y) + 8;
      graphics.fillStyle(0xcc3d12, glow * .31).fillEllipse(x, y, 48, 22);
      graphics.lineStyle(2.3, 0xffad59, glow * .67).strokeEllipse(x, y, 9 + t * 46, 5 + 22 * t);
      if (accents >= 7 || cellDistance(tile, origin) % 2 === 0) continue;
      accents++;
      place('flame', Math.floor(localAge / 33) + (tile.x + tile.y) % 6, x, y + 3, 37, 58, glow * .88);
      if (accents <= 4) cinders(x, y, localAge, power, tile.x * 3 + tile.y, 24);
    }
  }

  function meteors(strike: MagmaStrike, elapsed: number, canSee: Visible) {
    for (const [index, tile] of strike.meteors.entries()) {
      if (!canSee(tile.x, tile.y)) continue;
      const x = middle(tile.x), y = middle(tile.y) + 7;
      if (elapsed < 0) {
        const p = limits((elapsed + 410) / 410);
        const height = (1 - p * p) * 153;
        place('meteor', frame(.18 + p * .67), x + height * .29, y - height,
          75, 115, limits(p * 7), .85);
        graphics.fillStyle(0xffa243, .23 * p).fillEllipse(x, y, 29 + 14 * p, 10 + 5 * p);
        continue;
      }
      const p = limits(elapsed / 645);
      place('meteor-impact', frame(p), x, y + 3, 117, 124, (1 - limits((p - .57) / .43)), .90);
      graphics.fillStyle(0xf15a1c, (1 - p) ** 2 * .38).fillEllipse(x, y, 65, 23);
      graphics.lineStyle(2, 0xffbf6b, (1 - p) ** 2 * .8).strokeEllipse(x, y, 13 + 52 * p, 7 + 24 * p);
      cinders(x, y, elapsed, 1 - p, index * 11 + tile.y, 42);
    }
  }

  function draw(strike: MagmaStrike, age: number, canSee: Visible) {
    if (strike.warn.pattern === 0 && age >= 0) breath(strike, age, canSee);
    else if (strike.warn.pattern === 1 && age >= 0) shockwave(strike, age, canSee);
    else if (strike.warn.pattern === 2) meteors(strike, age, canSee);
  }

  return {
    draw,
    plume(x: number, y: number, width: number, height: number, opacity: number, time: number, seed: number) {
      place('flame', (Math.floor(time / (1000 / 30)) + seed) % 40, x, y, width, height, opacity);
    },
    begin() { count = 0; },
    end() { for (let i = count; i < sprites.length; i++) sprites[i].setVisible(false); },
    destroy() { for (const sprite of sprites) sprite.destroy(); },
  };
}
