import type Phaser from 'phaser';

type Zone = readonly [x: number, y: number, radiusX: number, radiusY: number, sway: number, lift: number, phase: number];
type Profile = {
  crop: readonly [x: number, y: number, width: number, height: number];
  period: number;
  start: number;
  zones: readonly Zone[];
};

// Coordinates are in the original kiosk artwork. Counter edges and fixtures
// stay outside the displacement zones so the booth never moves with its clerk.
const portraits = new Map<string, Profile>([
  ['barber', { crop: [536, 646, 172, 282], period: 1940, start: 160, zones: [
    [615, 728, 78, 82, 11, 17, 0], [620, 810, 73, 86, 6, 8, -.45],
  ] }],
  ['lottery', { crop: [318, 584, 410, 294], period: 2160, start: 920, zones: [
    [530, 683, 104, 96, 13, 15, .2], [568, 785, 124, 77, 7, 8, -.5], [385, 745, 65, 49, 6, 19, -1.3],
  ] }],
  ['estate', { crop: [504, 655, 236, 240], period: 2450, start: 490, zones: [
    [628, 734, 78, 77, 7, 15, 0], [623, 817, 100, 60, 5, 8, -.35],
  ] }],
  ['housing_booth', { crop: [164, 192, 152, 142], period: 2180, start: 1360, zones: [
    [256, 229, 38, 36, 4, 7, .25], [254, 277, 48, 43, 3, 4, -.6], [191, 284, 24, 20, 2, 4, -.9],
  ] }],
]);
const frameCount = 16;
const columns = 4;

function bakePortrait(scene: Phaser.Scene, shop: Phaser.GameObjects.Image, key: string, profile: Profile) {
  const [left, top, cropWidth, cropHeight] = profile.crop;
  const source = shop.texture.getSourceImage();
  if (!(source instanceof HTMLImageElement)) return false;
  const density = source.width > 800 ? .5 : 1;
  const width = Math.round(cropWidth * density);
  const height = Math.round(cropHeight * density);
  const input = document.createElement('canvas');
  input.width = width;
  input.height = height;
  const ctx = input.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  ctx.drawImage(source, left, top, cropWidth, cropHeight, 0, 0, width, height);
  const sourcePixels = ctx.getImageData(0, 0, width, height).data;
  const texture = scene.textures.createCanvas(key, width * columns, height * (frameCount / columns));
  if (!texture) return false;
  const output = texture.getContext();
  const frame = output.createImageData(width, height);
  const weights = profile.zones.map(([cx, cy, rx, ry]) => {
    const values = new Float32Array(width * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const r = ((left + x / density - cx) / rx) ** 2 + ((top + y / density - cy) / ry) ** 2;
      const influence = Math.max(0, 1 - r);
      values[y * width + x] = influence * influence * (3 - 2 * influence);
    }
    return values;
  });
  for (let pose = 0; pose < frameCount; pose++) {
    const phase = pose * 2 * Math.PI / frameCount;
    const displacements = profile.zones.map(([, , , , sway, lift, lag]) => [
      sway * density * Math.sin(phase + lag), lift * density * Math.cos(phase + lag),
    ]);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = y * width + x;
      let dx = 0, dy = 0, visible = 0;
      for (let zone = 0; zone < weights.length; zone++) {
        const amount = weights[zone][i];
        visible = Math.max(visible, amount);
        dx += displacements[zone][0] * amount;
        dy += displacements[zone][1] * amount;
      }
      const edge = Math.min(1, Math.min(x, y, width - 1 - x, height - 1 - y) / 5);
      const alpha = Math.min(1, visible * 12) * edge;
      const pixel = i * 4;
      if (!alpha) {
        frame.data[pixel + 3] = 0;
        continue;
      }
      const sx = Math.max(0, Math.min(width - 1.01, x - dx * edge));
      const sy = Math.max(0, Math.min(height - 1.01, y - dy * edge));
      const ix = Math.floor(sx), iy = Math.floor(sy);
      const fx = sx - ix, fy = sy - iy;
      const a = (iy * width + ix) * 4, b = a + width * 4;
      for (let channel = 0; channel < 4; channel++) {
        const upper = sourcePixels[a + channel] * (1 - fx) + sourcePixels[a + 4 + channel] * fx;
        const lower = sourcePixels[b + channel] * (1 - fx) + sourcePixels[b + 4 + channel] * fx;
        frame.data[pixel + channel] = (upper * (1 - fy) + lower * fy) * (channel === 3 ? alpha : 1);
      }
    }
    const x = (pose % columns) * width, y = Math.floor(pose / columns) * height;
    output.putImageData(frame, x, y);
    texture.add(pose, 0, x, y, width, height);
  }
  texture.refresh();
  return true;
}

export function mountShopkeeperIdle(scene: Phaser.Scene, plaza: Map<string, Phaser.GameObjects.Image>) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const shops = Array.from(plaza.values()).flatMap(shop => {
    const profile = portraits.get(shop.texture.key);
    if (!profile) return [];
    const key = `shopkeeper-idle-${shop.texture.key}`;
    if (!scene.textures.exists(key) && !bakePortrait(scene, shop, key, profile)) return [];
    const [left, top, width, height] = profile.crop;
    const source = shop.texture.getSourceImage();
    const sx = shop.displayWidth / source.width, sy = shop.displayHeight / source.height;
    const x = shop.x - shop.displayWidth * shop.originX + left * sx;
    const y = shop.y - shop.displayHeight * shop.originY + top * sy;
    const sprite = scene.add.image(x, y, key, 0).setOrigin(0)
      .setDisplaySize(width * sx, height * sy).setDepth(shop.depth + .001).setName(key);
    return [{ sprite, profile, frame: 0 }];
  });
  const update = (time: number) => {
    const view = scene.cameras.main.worldView;
    for (const motion of shops) {
      const { sprite, profile } = motion;
      if (sprite.x > view.right || sprite.x + sprite.displayWidth < view.left ||
          sprite.y > view.bottom || sprite.y + sprite.displayHeight < view.top) continue;
      const pose = Math.floor((time + profile.start) * frameCount / profile.period) % frameCount;
      if (pose === motion.frame) continue;
      sprite.setFrame(pose);
      motion.frame = pose;
    }
  };
  scene.events.on('update', update);
  scene.events.once('shutdown', () => scene.events.off('update', update));
}
