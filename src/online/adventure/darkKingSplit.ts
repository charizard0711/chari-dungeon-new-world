import type Phaser from 'phaser';
import { MAP_H, MAP_W, MAP_X, MAP_Y } from '../../layout';
import type { AdventureSnapshot } from './types';
import {playDarkKingSplitAudio} from './mobAttackAudio';

type Split = AdventureSnapshot['darkKingSplit'];
type Point = { x: number; y: number };
type SplitScene = Phaser.Scene & {
  hud?: Phaser.Scene;
  packet?: { active?: { id: string } | null; adventure?: { snapshot: AdventureSnapshot } | null };
};

const DURATION = 1020;
const CUT_LEFT = .73;
const CUT_RIGHT = .22;
const CUT_PROFILE = [[0, .06], [.12, .58], [.32, .98], [.47, .7], [.65, .92], [.83, .45], [1, .08]] as const;
const FRACTURES = [
  [.18, .06, .46, .12, .21], [.31, .20, .29, .25, .02],
  [.40, .30, .74, .23, .94], [.47, .53, .34, .65, .01],
  [.52, .58, .71, .54, .98], [.65, .69, .38, .75, .09],
  [.72, .85, .56, .94, .60], [.76, .88, .24, .91, .02],
  [.81, .78, .64, .84, .87],
] as const;
const point = (x: number, y: number): Point => ({ x: MAP_X + MAP_W * x, y: MAP_Y + MAP_H * y });
const limit = (value: number) => Math.max(0, Math.min(1, value));
const interpolate = (a: Point, b: Point, t: number): Point =>
  ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

function drawSlash(graphics: Phaser.GameObjects.Graphics, start: Point, end: Point, seam: number) {
  for (const [width, tint, opacity] of [[20, 0x6333ae, .30], [11, 0xb960ef, .62], [4, 0xebacff, .9], [1.7, 0xfff6ff, 1]]) {
    const shape = CUT_PROFILE.map(([t, weight]) => {
      const p = interpolate(start, end, t);
      return { x: p.x, y: p.y - width * weight };
    });
    for (let index = CUT_PROFILE.length - 1; index >= 0; index--) {
      const [t, weight] = CUT_PROFILE[index];
      const p = interpolate(start, end, t);
      shape.push({ x: p.x, y: p.y + width * weight * .65 });
    }
    graphics.fillStyle(tint, seam * opacity).fillPoints(shape, true);
  }
}

export function mountDarkKingSplit(scene: SplitScene) {
  // A snapshot received on entry or reconnect never replays the cut.
  let seen = scene.packet?.adventure?.snapshot.darkKingSplit?.at;
  let startedAt: number | undefined;
  let graphic: Phaser.GameObjects.Graphics | undefined;

  function update(event: Split, now: number, inside: boolean) {
    if (event && event.at !== seen) {
      seen = event.at;
      const viewer = scene.packet?.active?.id;
      if (inside && viewer && event.fighting.includes(viewer) && now - event.at < DURATION) {
        startedAt = event.at;
        playDarkKingSplitAudio(scene);
      }
    }
    if (startedAt === undefined) return;
    if (!inside || now - startedAt >= DURATION) {
      startedAt = undefined;
      graphic?.clear().setVisible(false);
      return;
    }
    if (!graphic && scene.hud) {
      graphic = scene.hud.add.graphics().setDepth(910).setName('dark-king-split-screen');
    }
    if (!graphic) return;
    graphic.clear().setVisible(true);

    const age = Math.max(0, now - startedAt);
    const fade = 1 - limit((age - 310) / (DURATION - 310));
    const extent = limit(age / 112);
    const endY = CUT_LEFT + (CUT_RIGHT - CUT_LEFT) * extent;
    const start = point(0, CUT_LEFT), end = point(extent, endY);
    const seam = Math.sin(Math.PI * limit((age + 22) / 360));

    if (extent === 1) {
      graphic.fillStyle(0x11091f, fade * .43);
      graphic.fillPoints([point(0, 0), point(1, 0), end, start], true);
      graphic.fillStyle(0x491465, fade * .18);
      graphic.fillPoints([start, end, point(1, 1), point(0, 1)], true);
    }

    // The bright diagonal gives way to fine, branching cracks in the broken screen.
    if (seam > 0) drawSlash(graphic, start, end, seam);
    graphic.lineStyle(1, 0xe7b7ff, fade).lineBetween(start.x, start.y, end.x, end.y);

    for (const [index, [along, midX, midY, farX, farY]] of FRACTURES.entries()) {
      const growth = limit((age - 85 - index * 12) / 185);
      if (!growth) continue;
      const origin = point(along, CUT_LEFT + (CUT_RIGHT - CUT_LEFT) * along);
      const middle = point(midX, midY), far = point(farX, farY);
      const bend = interpolate(origin, middle, Math.min(1, growth * 2));
      graphic.lineStyle(3, 0x170c25, fade * .87).lineBetween(origin.x, origin.y, bend.x, bend.y);
      graphic.lineStyle(1, 0xf1d1ff, fade * .86).lineBetween(origin.x, origin.y, bend.x, bend.y);
      if (growth <= .5) continue;
      const tip = interpolate(middle, far, growth * 2 - 1);
      graphic.lineStyle(1, 0xb78ce0, fade * .74).lineBetween(middle.x, middle.y, tip.x, tip.y);
      const branching = interpolate(middle, tip, .42);
      const branchX = branching.x + (index % 2 ? -1 : 1) * growth * MAP_W * .035;
      const branchY = branching.y + (index % 3 - 1) * growth * MAP_H * .044;
      graphic.lineStyle(1, 0xccade5, fade * .41).lineBetween(branching.x, branching.y, branchX, branchY);
      const shardY = middle.y + (index % 2 ? 1 : -1) * limit((age - 200) / 600) * MAP_H * .075;
      graphic.fillStyle(0x491a65, fade * .32)
        .fillTriangle(middle.x, shardY, middle.x + 9, shardY + 10, middle.x - 10, shardY - 5);
      graphic.fillStyle(0xdcaaff, fade * .62)
        .fillTriangle(middle.x, shardY, middle.x - 5, shardY - 3, middle.x + 3, shardY + 7);
    }
  }

  return { update, destroy: () => graphic?.destroy() };
}
