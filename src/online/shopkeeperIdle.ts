import type Phaser from 'phaser';
import { NPC_IDLE_INTERVAL, npcGestureFrame } from './npcPresentation';
import { SHOP_GESTURES, type ShopGesture, type Shopkeeper } from './shopkeeperGestures';

const frameCount = 8;
const columns = 4;
const isShopkeeper = (key: string): key is Shopkeeper => Object.prototype.hasOwnProperty.call(SHOP_GESTURES, key);

function bakeGesture(scene: Phaser.Scene, shop: Phaser.GameObjects.Image, key: string, profile: ShopGesture) {
  const [left, top, cropWidth, cropHeight] = profile.crop;
  const source = shop.texture.getSourceImage();
  if (!(source instanceof HTMLImageElement)) return false;
  const density = source.width > 800 ? .6 : 1;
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
    const progress = (pose + 1) / (frameCount + 1);
    const amount = Math.sin(Math.PI * progress) ** 2;
    const displacements = profile.zones.map(([, , , , dx, dy]) => [dx * density * amount, dy * density * amount]);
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
    if (profile.draw) {
      output.save();
      output.beginPath();
      output.rect(x, y, width, height);
      output.clip();
      output.setTransform(density, 0, 0, density, x - left * density, y - top * density);
      profile.draw(output, amount, progress);
      output.restore();
    }
    texture.add(pose, 0, x, y, width, height);
  }
  texture.refresh();
  return true;
}

export function mountShopkeeperIdle(scene: Phaser.Scene, plaza: Map<string, Phaser.GameObjects.Image>) {
  if (scene.game.canvas.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const shops = Array.from(plaza.values()).flatMap(shop => {
    const id = shop.texture.key;
    if (!isShopkeeper(id)) return [];
    const profile = SHOP_GESTURES[id];
    if (!profile) return [];
    const key = `shopkeeper-idle-${shop.texture.key}`;
    if (!scene.textures.exists(key) && !bakeGesture(scene, shop, key, profile)) return [];
    const [left, top, width, height] = profile.crop;
    const source = shop.texture.getSourceImage();
    const sx = shop.displayWidth / source.width, sy = shop.displayHeight / source.height;
    const x = shop.x - shop.displayWidth * shop.originX + left * sx;
    const y = shop.y - shop.displayHeight * shop.originY + top * sy;
    const sprite = scene.add.image(x, y, key, 0).setOrigin(0)
      .setDisplaySize(width * sx, height * sy).setDepth(shop.depth + .001).setName(key).setVisible(false);
    return [{ sprite, id, frame: undefined as number | undefined }];
  });
  let nextPoseAt = 0;
  const update = (time: number) => {
    if (time < nextPoseAt) return;
    nextPoseAt = time + NPC_IDLE_INTERVAL;
    const view = scene.cameras.main.worldView;
    for (const motion of shops) {
      const { sprite, id } = motion;
      const visible = sprite.x <= view.right && sprite.x + sprite.displayWidth >= view.left &&
        sprite.y <= view.bottom && sprite.y + sprite.displayHeight >= view.top;
      const pose = visible ? npcGestureFrame(id, time, frameCount) : undefined;
      if (pose === motion.frame) continue;
      if (pose === undefined) sprite.setVisible(false);
      else sprite.setFrame(pose).setVisible(true);
      motion.frame = pose;
    }
  };
  scene.events.on('update', update);
  scene.events.once('shutdown', () => scene.events.off('update', update));
}
