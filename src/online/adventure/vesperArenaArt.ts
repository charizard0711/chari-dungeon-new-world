import type Phaser from 'phaser';
import { ADVENTURE_CONFIG as C } from './layout';

const TILE = 48;
const PATH = 'assets/online/vesper-arena-v1/';
const ART = { emblem: 'vesper-arena-emblem', gate: 'vesper-arena-gate', crystals: 'vesper-arena-crystals' };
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
  const center = 50.5 * TILE;
  const gate = scene.add.image(center, 6 * TILE, ART.gate).setOrigin(.5, 1)
    .setDisplaySize(4 * TILE, 3.5 * TILE).setDepth(25).setName('vesper-crystal-gate');
  const grille = scene.add.graphics().setDepth(27).setName('vesper-crystal-grille');
  const top = 3.86 * TILE, bottom = 5.72 * TILE;
  const gap = 13.1, left = center - 3 * gap, width = 6 * gap;
  // Continue the raised iron teeth already painted into the open arch. This
  // layer fades away while the original synchronized portcullis motor plays.
  for (let bar = 0; bar < 7; bar++) {
    const x = left + gap * bar;
    grille.fillStyle(0x1e151d).fillRect(x - 3.3, top, 6.6, bottom - top);
    grille.fillStyle(0x493440).fillRect(x - 2.2, top, 4.4, bottom - top);
    grille.fillStyle(0x905e52).fillRect(x - 1.9, top, .9, bottom - top);
    grille.fillStyle(0x74534b).fillTriangle(x - 3.2, bottom, x + 3.2, bottom, x, bottom + 7);
    grille.fillStyle(0xc39368).fillTriangle(x - 1.2, bottom, x + 1, bottom, x, bottom + 5);
  }
  for (const y of [4.63 * TILE, 5.38 * TILE]) {
    grille.fillStyle(0x241a23).fillRect(left - 4, y - 3, width + 8, 7);
    grille.fillStyle(0x644850).fillRect(left - 4, y - 2, width + 8, 3);
    for (let bar = 0; bar < 7; bar++) grille.fillStyle(0xc9a574).fillCircle(left + gap * bar, y, 1.3);
  }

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
    update(opening: number, cleared: boolean, canSee: (x: number, y: number) => boolean) {
      gate.setVisible(!cleared);
      grille.setVisible(!cleared && opening < 1).setAlpha(Math.min(1, Math.max(0, 1 - opening)));
      for (const { crystal, x, y } of crystals) crystal.setVisible(canSee(x, y));
    },
    destroy() { gate.destroy(); grille.destroy(); for (const { crystal } of crystals) crystal.destroy(); },
  };
}
