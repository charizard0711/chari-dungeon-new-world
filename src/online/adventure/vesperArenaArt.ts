import type Phaser from 'phaser';
import { ADVENTURE_CONFIG as C } from './layout';

const TILE = 48;
const PATH = 'assets/online/vesper-arena-v1/';
const ART = { emblem: 'vesper-arena-emblem', crystals: 'vesper-arena-crystals' };
const emblem = { x: C.boss.x + 5, y: C.boss.y + 5, size: 9 };

export function preloadVesperArenaArt(scene: Phaser.Scene) {
  for (const [file, key] of Object.entries(ART)) {
    if (!scene.textures.exists(key)) scene.load.image(key, `${PATH}${file}.webp`);
  }
}

export function vesperArenaFrame(x: number, y: number) {
  const engraved = x >= emblem.x && x < emblem.x + emblem.size && y >= emblem.y && y < emblem.y + emblem.size;
  return engraved ? 8 : 11;
}

export function drawVesperArenaInlay(scene: Phaser.Scene) {
  // The transparent engraving is beneath the actual fractured floor tiles.
  scene.add.image((emblem.x + emblem.size / 2) * TILE, (emblem.y + emblem.size / 2) * TILE, ART.emblem)
    .setName('vesper-floor-inlay').setDisplaySize(emblem.size * TILE, emblem.size * TILE)
    .setTint(0xdcc5cc).setAlpha(.82).setDepth(-4.5);
}

export function mountVesperArenaScenery(scene: Phaser.Scene) {
  const crystals = [
    { side: 'west', y: 7, height: 1.15 }, { side: 'east', y: 9, height: .91 },
    { side: 'west', y: 17, height: .90 }, { side: 'east', y: 19, height: 1.15 },
  ].map(({ side, y, height }) => {
    const east = side === 'east';
    const edge = east ? C.boss.x + C.boss.w : C.boss.x;
    const x = east ? edge - 1 : edge;
    const crystal = scene.add.image((edge + (east ? .20 : -.20)) * TILE, (y + .95) * TILE, ART.crystals)
      .setOrigin(.5, .735).setDisplaySize(height * TILE * 1.7, height * TILE * 1.7)
      .setFlipX(east).setTint(0xcebdd2).setDepth(y + .64).setName('vesper-wall-crystals');
    return { crystal, x, y };
  });

  return {
    update(canSee: (x: number, y: number) => boolean) {
      for (const { crystal, x, y } of crystals) crystal.setVisible(canSee(x, y));
    },
    destroy() { for (const { crystal } of crystals) crystal.destroy(); },
  };
}
