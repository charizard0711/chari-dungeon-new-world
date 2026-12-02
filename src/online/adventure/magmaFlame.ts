import type Phaser from 'phaser';

const TEXTURE = 'magma-fire-loop';
const CELL = 112;
const FRAME_COUNT = 40;
const FRAME_MS = 1000 / 30;

type FlameAnchor = {
  tileX: number;
  tileY: number;
  x: number;
  y: number;
  depth: number;
  width: number;
  height: number;
};

export function preloadMagmaFlame(scene: Phaser.Scene) {
  if (scene.textures.exists(TEXTURE)) return;
  scene.load.spritesheet(TEXTURE, 'assets/online/magma-floor-v3/flame-plume.webp', {
    frameWidth: CELL,
    frameHeight: CELL,
  });
}

export function mountMagmaFlame(scene: Phaser.Scene, anchor: FlameAnchor) {
  const { x, y, depth, width, height, tileX, tileY } = anchor;
  const phase = (tileX * 7 + tileY * 11) % FRAME_COUNT;
  const body = scene.add.image(x, y, TEXTURE, phase)
    .setOrigin(.5, .89)
    .setDisplaySize(width, height)
    .setDepth(depth)
    .setVisible(false)
    .setName(`magma-flame-${tileX}-${tileY}`);
  let frame = phase;
  let visible = false;
  let used = false;

  return {
    update(time: number, seen: boolean, spent = false) {
      if (visible !== seen) body.setVisible(visible = seen);
      if (!seen) return;
      if (used !== spent) {
        used = spent;
        body.setAlpha(used ? .55 : 1);
      }
      const next = (Math.floor(time / FRAME_MS) + phase) % FRAME_COUNT;
      if (next === frame) return;
      frame = next;
      body.setFrame(frame);
    },
    destroy() { body.destroy(); },
  };
}
