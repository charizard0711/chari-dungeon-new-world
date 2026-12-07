import type { Atlas, Frame, Point } from './motion';
import { coloredBootFrame, wornGearColor, wornGearFinish } from './wornGear';

type Side = -1 | 1;
type Donor = { frame: Frame; x: number; sole: number; side: Side; score: number };
type LegArt = { image: HTMLCanvasElement; width: number; mirror: boolean };

const legHeight = 15.5;
const atlasDonors = new WeakMap<Atlas, Map<number, readonly Donor[]>>();
const atlasLegs = new WeakMap<Atlas, Map<string, readonly LegArt[]>>();

function scanLegs(body: Atlas, row: number) {
  let directions = atlasDonors.get(body);
  if (!directions) {
    directions = new Map();
    atlasDonors.set(body, directions);
  }
  const cached = directions.get(row);
  if (cached) return cached;

  const probe = document.createElement('canvas');
  const frames = body.frames.slice(row * 8, row * 8 + 8);
  const bestBySide = new Map<Side, Donor>();
  const { scale } = body;

  for (const frame of new Set(frames)) {
    probe.width = frame.cw;
    probe.height = frame.ch;
    const g = probe.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(body.image, frame.sx, frame.sy, frame.cw, frame.ch, 0, 0, frame.cw, frame.ch);
    const { data } = g.getImageData(0, 0, frame.cw, frame.ch);
    const alpha = (x: number, y: number) => data[(y * frame.cw + x) * 4 + 3];
    const left = Math.max(0, Math.ceil(frame.root[0] - 8 / scale));
    const right = Math.min(frame.cw - 1, Math.floor(frame.root[0] + 8 / scale));
    const bottom = Math.min(frame.ch - 1, Math.floor(frame.root[1] + 4 / scale));
    const top = Math.max(0, Math.ceil(frame.root[1] - 6 / scale));

    for (let y = bottom; y >= top; y--) {
      for (let x = left; x <= right; x++) {
        if (alpha(x, y) < 160) continue;
        let end = x;
        while (end < right && alpha(end + 1, y) >= 160) end++;
        const center = (x + end) / 2;
        const offset = (center - frame.root[0]) * scale;
        const width = (end - x + 1) * scale;
        const side: Side = offset < 0 ? -1 : 1;
        if (width >= 1.4 && width <= 6.6 && Math.abs(offset) > .65) {
          // Prefer a full row of an extended boot close to its hip.
          const score = (y - frame.root[1]) * scale - Math.abs(Math.abs(offset) - 3.1) * .46 + width * .31;
          if (score > (bestBySide.get(side)?.score ?? -Infinity)) {
            bestBySide.set(side, { frame, x: center, sole: y + 1, side, score });
          }
        }
        x = end;
      }
    }
  }

  const backup: Donor = [...bestBySide.values()].sort((a, b) => b.score - a.score)[0] ?? {
    frame: frames[0], x: frames[0].root[0], sole: frames[0].root[1] + 1, side: 1, score: -Infinity,
  };
  const selected = ([-1, 1] as const).map(side => {
    const donor = bestBySide.get(side);
    return donor && donor.score >= backup.score - 2.8 ? donor : backup;
  });
  directions.set(row, selected);
  return selected;
}

function extractLeg(body: Atlas, donor: Donor, side: Side, boots: string): LegArt {
  const { frame, sole } = donor;
  const { scale } = body;
  const source = document.createElement('canvas');
  source.width = frame.cw;
  source.height = frame.ch;
  const g = source.getContext('2d')!;
  g.drawImage(body.image, frame.sx, frame.sy, frame.cw, frame.ch, 0, 0, frame.cw, frame.ch);
  if (wornGearColor(boots) || wornGearFinish(boots)) {
    const overlay = coloredBootFrame(body, frame, boots);
    g.drawImage(overlay, 0, frame.ch - overlay.height);
  }

  const image = document.createElement('canvas');
  const width = 6.45;
  image.width = Math.ceil(width / scale);
  image.height = Math.ceil(legHeight / scale);
  const ctx = image.getContext('2d')!;
  const hipX = frame.root[0] + donor.side * 2.75 / scale;
  for (let y = 0; y < image.height; y++) {
    const sourceY = sole - image.height + y;
    const depth = y / Math.max(1, image.height - 1);
    // Follow the painted leg into the boot, leaving the surrounding cape behind.
    const center = hipX + (donor.x - hipX) * Math.min(1, depth * 1.65);
    const span = Math.round(image.width * (depth > .85 ? 1 : .9));
    const start = Math.round(center - span / 2);
    ctx.drawImage(source, start, sourceY, span, 1, (image.width - span) / 2, y, span, 1);
  }
  return { image, width, mirror: donor.side !== side };
}

function legsFor(body: Atlas, row: number, boots: string) {
  let pieces = atlasLegs.get(body);
  if (!pieces) {
    pieces = new Map();
    atlasLegs.set(body, pieces);
  }
  const key = row + ':' + boots;
  const cached = pieces.get(key);
  if (cached) return cached;
  const pair = scanLegs(body, row).map((donor, index) => extractLeg(body, donor, index === 0 ? -1 : 1, boots));
  if (pieces.size >= 8) {
    const oldest = pieces.keys().next().value;
    if (oldest !== undefined) pieces.delete(oldest);
  }
  pieces.set(key, pair);
  return pair;
}

/** Draw the planted feet in body-space units after positioning the hip. */
export function drawGreatswordLegs(
  g: CanvasRenderingContext2D,
  body: Atlas,
  row: number,
  left: Point,
  right: Point,
  boots = '',
  hip: Point = [0, -14],
) {
  const legs = legsFor(body, row, boots);
  const feet = [left, right];
  const near = left[1] > right[1] ? 0 : 1;
  for (const index of [1 - near, near]) {
    const art = legs[index];
    const [footX, footY] = feet[index];
    const rootX = hip[0] + (index === 0 ? -2.8 : 2.8);
    const height = Math.max(5, footY - hip[1]);
    g.save();
    g.transform(1, 0, (footX - rootX) / height, 1, rootX, footY - height);
    if (art.mirror) g.scale(-1, 1);
    g.drawImage(art.image, -art.width / 2, 0, art.width, height);
    g.restore();
  }
}
