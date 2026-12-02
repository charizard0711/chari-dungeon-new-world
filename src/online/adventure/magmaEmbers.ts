import type Phaser from 'phaser';

const EMBER_LANES = 4;
const EMBER_COLORS = [0xffc76c, 0xff9a48, 0xff7433] as const;

/** Paints a few rising sparks from a fixed emitter, using the scene's ambient Graphics. */
export function paintMagmaEmbers(
  graphics: Phaser.GameObjects.Graphics,
  timeMs: number,
  x: number,
  y: number,
  seed: number,
  intensity = 1,
) {
  if (intensity <= 0) return;

  for (let lane = 0; lane < EMBER_LANES; lane++) {
    const period = 1660 + lane * 93;
    const time = timeMs + lane * 438 + seed * 131;
    const cycle = Math.floor(time / period);
    const variation = Math.imul(cycle + seed * 17 + lane * 913, 0x9e3779b1) >>> 0;
    const lifetime = 1050 + (variation & 255);
    const elapsed = time - cycle * period;
    if (elapsed >= lifetime) continue;

    const age = elapsed / lifetime;
    const birthX = ((variation >>> 8) & 31) / 2 - 8;
    const sway = Math.sin(age * 6 + lane * 1.7) - Math.sin(lane * 1.7);
    const wind = Math.sin((timeMs - elapsed) * .0015 + seed) * 12;
    const px = x + birthX + wind * age + sway * (3 + age * 2);
    const py = y - (44 + ((variation >>> 13) & 31)) * age * (1.23 - age * .23);
    const radius = (.85 + ((variation >>> 18) & 7) * .09) * (1 - age * .46);
    const alpha = intensity * Math.min(1, age * 12) * (1 - age) ** 1.25;
    const color = EMBER_COLORS[Math.min(2, Math.floor(age * 3))];

    graphics.fillStyle(color, alpha * .16).fillCircle(px, py, radius + .8);
    graphics.fillStyle(color, alpha * .82).fillCircle(px, py, radius);
  }
}
