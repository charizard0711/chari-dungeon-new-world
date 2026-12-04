import type Phaser from 'phaser';

export const PARTY_FOG_DEPTH = 1000;
// Weather in the abyss and storm sits one layer above the main sight mask.
export const BOSS_PRESENTATION_DEPTH = PARTY_FOG_DEPTH + 1.4;

type Image = Phaser.GameObjects.Image;
type Container = Phaser.GameObjects.Container;
type TileCovered = (x: number, y: number) => boolean;
const TILE = 48;

/** Redraw only the part of an already visible sprite covered by the fog.
 * Its regular pixels keep the world draw order, and the terrain stays hidden.
 */
export function mountBossOverhang(scene: Phaser.Scene, fog: Phaser.GameObjects.Graphics) {
 const copies = new Map<Image, Image>();
 const mask = fog.createGeometryMask();

 function begin() {
  for (const [source, copy] of copies) {
   if (source.active) copy.setVisible(false);
   else { copy.destroy(); copies.delete(source); }
  }
 }

 function show(source: Image, tileCovered: TileCovered, parent?: Container, depthOffset = 0) {
  if (!source.active || !source.visible || parent?.visible === false) return;
  const bounds = source.getBounds();
  const left = Math.floor(bounds.left / TILE), right = Math.floor(bounds.right / TILE);
  const top = Math.floor(bounds.top / TILE), bottom = Math.floor(bounds.bottom / TILE);
  let covered = false;
  for (let y = top; y <= bottom && !covered; y++) for (let x = left; x <= right; x++) {
   if (tileCovered(x, y)) { covered = true; break; }
  }
  if (!covered) return;

  let copy = copies.get(source);
  if (!copy) {
   copy = scene.add.image(0, 0, source.texture.key, source.frame.name)
    .setName('boss-fog-overhang').setMask(mask).setDepth(BOSS_PRESENTATION_DEPTH + depthOffset);
   copies.set(source, copy);
  }
  if (copy.texture !== source.texture || copy.frame !== source.frame) copy.setTexture(source.texture.key, source.frame.name);
  copy.setPosition(source.x + (parent?.x ?? 0), source.y + (parent?.y ?? 0))
   .setOrigin(source.originX, source.originY).setScale(source.scaleX, source.scaleY)
   .setRotation(source.rotation).setFlip(source.flipX, source.flipY)
   .setAlpha(source.alpha * (parent?.alpha ?? 1)).setBlendMode(source.blendMode).setVisible(true);
  if (source.tintFill) copy.setTintFill(source.tintTopLeft, source.tintTopRight, source.tintBottomLeft, source.tintBottomRight);
  else if (source.isTinted) copy.setTint(source.tintTopLeft, source.tintTopRight, source.tintBottomLeft, source.tintBottomRight);
  else if (copy.isTinted) copy.clearTint();
 }

 return {begin, show, destroy() {
  for (const copy of copies.values()) copy.destroy();
  copies.clear();
  mask.destroy();
 }};
}
