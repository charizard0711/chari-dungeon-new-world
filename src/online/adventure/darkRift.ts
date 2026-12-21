import {zeroCue} from '../zeroAudio';
import type Phaser from 'phaser';
import { MAP_H, MAP_W, MAP_X, MAP_Y } from '../../layout';
import { actionSoundVolume } from '../actionAudio';
import { playDarkKingSplitAudio } from './mobAttackAudio';
import type { AdventureSnapshot } from './types';

type Point = { x: number; y: number };
type Edges = { center: Point[]; upper: Point[]; lower: Point[] };
type RiftScene = Phaser.Scene & {
  hud?: Phaser.Scene;
  packet?: { active?: { id: string } | null; adventure?: { snapshot: AdventureSnapshot } | null };
};

const ROAR = 'dark-lord-defeat-roar';
const ROAR_PATH = 'assets/online/se-v1/action-audio/dark-lord-defeat-roar.wav';
const GLOW = 'dark-rift-glow';
const DURATION = 1470;
const FAST_OPEN = 145;
const LEFT = .81;
const RIGHT = .19;
const PINK = 0xff39a4;
const ROSE = 0xac064d;
const PALE = 0xffc8ee;
const INK = 0x09020e;

// Fraction along the slash, asymmetric width of each edge, and the cut's offset from center.
const PROFILE = [
  [0, .02, .02, 0], [.075, .31, .18, .01], [.14, .40, .49, -.01], [.20, .65, .29, .003],
  [.27, .43, .78, .012], [.34, .86, .59, -.02], [.41, .66, .91, -.007], [.49, .94, .73, .014],
  [.57, .70, .95, .003], [.64, 1, .58, -.018], [.70, .49, .78, -.005], [.77, .65, .53, .011],
  [.83, .32, .56, -.008], [.89, .43, .18, -.003], [.95, .13, .21, .004], [1, .02, .02, 0],
] as const;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
function ease(value: number) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}
const axis = (x: number) => LEFT + (RIGHT - LEFT) * x;
const point = (x: number, y: number): Point => ({ x: MAP_X + MAP_W * clamp(x), y: MAP_Y + MAP_H * clamp(y) });

export function preloadDarkLordRoar(scene: Phaser.Scene) {
  if (scene.game.config.audio.noAudio || scene.cache.audio.exists(ROAR)) return;
  scene.load.audio(ROAR, ROAR_PATH);
}

export function playDarkLordRoar(scene: Phaser.Scene) {
  const volume = actionSoundVolume(scene);
  if (volume <= 0 || !scene.cache.audio.exists(ROAR)) return;
  const sound = scene.sound.add(ROAR, { volume: volume * .9 });
  const release = () => {
    scene.events.off('shutdown', release);
    sound.destroy();
  };
  scene.events.once('shutdown', release);
  sound.once('complete', release);
  if (!sound.play()) release();
}

function band(graphics: Phaser.GameObjects.Graphics, edge: Point[], center: Point[], width: number,
  color: number, alpha: number, outward: boolean) {
  const ribbon = edge.map((p, i) => ({ x: p.x, y: p.y + (outward ? p.y - center[i].y : center[i].y - p.y) * width }));
  for (let index = edge.length - 1; index >= 0; index--) ribbon.push(edge[index]);
  graphics.fillStyle(color, alpha).fillPoints(ribbon, true);
}

function tear(graphics: Phaser.GameObjects.Graphics, extent: number, opening: number, fade: number) {
  const center: Point[] = [], upper: Point[] = [], lower: Point[] = [];
  for (const [along, top, bottom, offset] of PROFILE) {
    const x = along * extent;
    const y = axis(x) + offset * (.4 + opening * 2);
    const size = .007 + .118 * opening;
    center.push(point(x, y));
    upper.push(point(x, y - top * size));
    lower.push(point(x, y + bottom * size * .86));
  }

  graphics.fillStyle(ROSE, fade * .26).fillPoints(upper.map((p, i) =>
    ({ x: p.x, y: p.y + (p.y - center[i].y) * 1.25 })).concat(lower.map((p, i) =>
    ({ x: p.x, y: p.y + (p.y - center[i].y) * 1.25 })).reverse()), true);
  graphics.fillStyle(INK, Math.min(1, fade * 1.18)).fillPoints(upper.concat(lower.slice().reverse()), true);
  for (const edge of [upper, lower]) {
    band(graphics, edge, center, .85, 0xbf065c, fade * .31, true);
    band(graphics, edge, center, .52, ROSE, fade * .26, true);
    band(graphics, edge, center, .31, PINK, fade * .38, true);
    band(graphics, edge, center, .13, 0xff69c0, fade * .75, true);
    band(graphics, edge, center, .08, 0xff69c0, fade * .72, false);
    graphics.lineStyle(1.8, PALE, fade * .93).strokePoints(edge);
  }
  return { center, upper, lower };
}

function driveFractures(graphics: Phaser.GameObjects.Graphics, age: number, fade: number, edges: Edges) {
  for (let i = 2; i < PROFILE.length - 2; i++) {
    const growth = ease((age - 100 - (i * 43 % 170)) / 440);
    if (growth === 0) continue;
    const up = i % 2 === 0;
    const origin = (up ? edges.upper : edges.lower)[i];
    const angle = up ? -1 : 1;
    const drift = Math.sin(i * 2.8);
    const reach = (.034 + (i * 17 % 9) * .009) * MAP_H;
    const x = origin.x + drift * MAP_W * .022 * growth;
    const y = origin.y + angle * reach * growth;
    const hook = x + drift * MAP_W * .029 * growth;
    const taper = y + angle * reach * .49 * growth;

    graphics.fillStyle(ROSE, fade * .42)
      .fillTriangle(origin.x, origin.y, x, y, hook, taper);
    graphics.fillStyle(PINK, fade * .68)
      .fillTriangle(origin.x, origin.y, x + 4 * growth, y, hook, taper);
    graphics.lineStyle(1.15, PALE, fade * .76)
      .lineBetween(origin.x, origin.y, x, y).lineBetween(x, y, hook, taper);

    const fragment = ease((age - 100 - (i * 38 % 255)) / 690);
    const fragmentX = x + MAP_W * drift * fragment * .037;
    const fragmentY = y + angle * MAP_H * fragment * .08;
    const width = (5 + i % 5 * 2) * fragment;
    graphics.fillStyle(0x23051d, fade * .87)
      .fillTriangle(fragmentX - width, fragmentY, fragmentX + width, fragmentY - 4, fragmentX + 3, fragmentY + width);
    graphics.lineStyle(1.2, PINK, fade * .7)
      .lineBetween(fragmentX - width, fragmentY, fragmentX + width, fragmentY - 4);

    const sparkY = fragmentY + angle * MAP_H * fragment * .055;
    const sparkX = fragmentX + drift * MAP_W * fragment * .015;
    graphics.fillStyle(PALE, fade * fragment * .81).fillTriangle(sparkX - 1.8, sparkY, sparkX + 1.8, sparkY,
      sparkX - drift * 2, sparkY + angle * (3 + i % 6) * growth);
  }

  for (let i = 2; i < PROFILE.length - 3; i += 2) {
    const p = edges.center[i];
    const e = (i % 4 === 0 ? edges.upper : edges.lower)[i + 1];
    graphics.lineStyle(1.1, 0xc22070, fade * (.22 + .08 * (i % 5)))
      .lineBetween(p.x, p.y, e.x, (p.y + e.y) * .5);
  }
}

function bakeGlow(scene: Phaser.Scene) {
  if (scene.textures.exists(GLOW)) return;
  const texture = scene.textures.createCanvas(GLOW, 64, 64);
  if (!texture) return;
  const context = texture.getContext();
  const radial = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  radial.addColorStop(0, 'rgba(255,255,255,1)');
  radial.addColorStop(.26, 'rgba(255,255,255,.68)');
  radial.addColorStop(.62, 'rgba(255,255,255,.22)');
  radial.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = radial;
  context.fillRect(0, 0, 64, 64);
  texture.refresh();
}

function animateGlow(stamps: Phaser.GameObjects.Image[], edges: Edges, age: number, fade: number) {
  for (let i = 0; i < stamps.length; i++) {
    const edge = i % 2 === 0 ? edges.upper : edges.lower;
    const index = 1 + Math.floor(i * .5) * 2;
    const p = edge[index];
    const length = Math.min(MAP_W / 7, MAP_H * .23);
    const breath = .66 + .34 * Math.sin(age / 93 + i * 1.7);
    const brighter = i % 3 === 0;
    stamps[i].setPosition(p.x, p.y).setDisplaySize(length * (.75 + breath * .2), length * (.36 + breath * .12))
      .setRotation(Math.atan2(p.y - edge[index - 1].y, p.x - edge[index - 1].x))
      .setTint(brighter ? 0xff8bbd : PINK).setAlpha(fade * (.25 + breath * .38)).setVisible(true);
  }
}

function draw(graphics: Phaser.GameObjects.Graphics, age: number, reducedMotion: boolean) {
  const travel = 1 - Math.pow(1 - clamp(age / FAST_OPEN), 2);
  const extent = reducedMotion ? 1 : travel;
  const bloom = ease((age - 70) / 370);
  const closes = ease((age - 760) / (DURATION - 760));
  const opening = reducedMotion ? .44 : bloom * (1 - closes * .86);
  const fade = ease(age / 50) * (1 - ease((age - 560) / (DURATION - 560)));
  graphics.fillStyle(0x110512, fade * .43).fillRect(MAP_X, MAP_Y, MAP_W, MAP_H);
  const edges = tear(graphics, extent, opening, fade);
  if (reducedMotion) return { edges, fade: 0 };

  const flare = 1 - ease((age - 93) / 295);
  if (flare > 0) {
    const tip = point(extent, axis(extent));
    const along = Math.max(0, extent - .34 * flare);
    const tail = point(along, axis(along));
    graphics.fillStyle(PINK, flare * .78).fillEllipse(tip.x, tip.y, 23 * flare, 49 * flare);
    graphics.lineStyle(14 * flare, 0xff2d9c, flare * .75).lineBetween(tail.x, tail.y, tip.x, tip.y);
    graphics.lineStyle(3.5 * flare, 0xffe8f9, flare).lineBetween(tail.x, tail.y, tip.x, tip.y);
  }
  if (extent === 1) driveFractures(graphics, age, fade, edges);
  return { edges, fade: age > FAST_OPEN ? fade * ease((age - FAST_OPEN) / 180) : 0 };
}

export function mountDarkRift(scene: RiftScene) {
  let seen = scene.packet?.adventure?.snapshot.darkKingSplit?.at;
  let startedAt: number | undefined;
  let graphic: Phaser.GameObjects.Graphics | undefined;
  const stamps: Phaser.GameObjects.Image[] = [];
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function update(event: AdventureSnapshot['darkKingSplit'], now: number, inside: boolean) {
    if (event && event.at !== seen) {
      seen = event.at;
      const viewer = scene.packet?.active?.id;
      if (inside && viewer && event.fighting.includes(viewer) && now - event.at < DURATION) {
        startedAt = event.at;
        if(!zeroCue(scene,'rift'))playDarkKingSplitAudio(scene);
        else scene.time.delayedCall(470,()=>zeroCue(scene,'awaken',.85));
      }
    }
    if (startedAt === undefined) return;
    const age = Math.max(0, now - startedAt);
    if (!inside || age >= DURATION) {
      startedAt = undefined;
      graphic?.clear().setVisible(false);
      for (const stamp of stamps) stamp.setVisible(false);
      return;
    }
    if (!graphic && scene.hud) {
      graphic = scene.hud.add.graphics().setDepth(910).setName('dark-king-split-screen');
    }
    if (!graphic) return;
    const { edges, fade } = draw(graphic.clear().setVisible(true), age, prefersReducedMotion.matches);
    if (fade <= .01) {
      for (const stamp of stamps) stamp.setVisible(false);
      return;
    }
    if (!stamps.length && scene.hud) {
      bakeGlow(scene);
      if (scene.textures.exists(GLOW)) {
        for (let i = 0; i < 14; i++) stamps.push(scene.hud.add.image(0, 0, GLOW).setDepth(910.1).setBlendMode('ADD'));
      }
    }
    animateGlow(stamps, edges, age, fade);
  }

  return {
    update,
    destroy() {
      graphic?.destroy();
      for (const stamp of stamps) stamp.destroy();
    },
  };
}
