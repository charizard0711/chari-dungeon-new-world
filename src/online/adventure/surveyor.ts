import type Phaser from 'phaser';
import { PARTY_FOG_DEPTH } from './bossPresentation';

export const SURVEYOR_ID = 'surveyor';
export const SURVEYOR_TEXTURE = 'dungeon_surveyor_v1';
export const SURVEYOR_FRAME_SIZE = 128;
export const SURVEYOR_LINE = 'さっきね、奥から熱い風が吹いたの。すぐあとに、雪の匂いがしてね……';

export function mountSurveyorSpeech(
  scene: Phaser.Scene,
  sprite: Phaser.GameObjects.Image,
  tile: { x: number; y: number },
) {
  const plate = scene.add.graphics();
  const text = scene.add.text(0, 0, SURVEYOR_LINE, {
    fontFamily: 'Meiryo, sans-serif',
    fontSize: '13px',
    color: '#f8edd7',
    lineSpacing: 5,
    wordWrap: { width: 580, useAdvancedWrap: true },
  }).setOrigin(.5).setName('dungeon-surveyor-line');
  const bubble = scene.add.container(0, 0, [plate, text])
    .setDepth(PARTY_FOG_DEPTH + .5).setName('dungeon-surveyor-speech').setVisible(false);
  let until = 0;
  let speaking = false;
  let previousWidth = 580;
  let previousShape = '';

  return {
    speak() { until = scene.time.now + 6500; },
    update(visible: boolean, player: { x: number; y: number }) {
      sprite.setVisible(visible);
      if (!visible || Math.abs(tile.x - player.x) + Math.abs(tile.y - player.y) > 2) until = 0;
      const nextSpeaking = until > scene.time.now;
      if (speaking !== nextSpeaking) {
        speaking = nextSpeaking;
        sprite.setFrame(speaking ? 1 : 0);
        bubble.setVisible(speaking);
      }
      if (!speaking) return;

      const view = scene.cameras.main.worldView;
      const wrap = Math.max(100, Math.min(580, Math.floor(view.width - 32)));
      if (wrap !== previousWidth) {
        text.setWordWrapWidth(wrap, true);
        previousWidth = wrap;
      }
      const halfWidth = Math.ceil(text.width / 2 + 10);
      const halfHeight = Math.ceil(text.height / 2 + 8);
      const above = sprite.y - sprite.displayHeight - 10;
      const below = above - 2 * halfHeight < view.top + 6;
      const y = below ? sprite.y + halfHeight + 12 : above - halfHeight;
      const left = view.left + halfWidth + 6;
      const right = view.right - halfWidth - 6;
      const x = Math.max(left, Math.min(sprite.x, right));
      bubble.setPosition(x, y);
      const tip = Math.round(Math.max(-halfWidth + 12, Math.min(sprite.x - x, halfWidth - 12)));
      const signature = [halfWidth, halfHeight, tip, below].join(':');
      if (signature === previousShape) return;
      previousShape = signature;

      const tail = below ? -halfHeight : halfHeight;
      plate.clear()
        .fillStyle(0x101b20, .98)
        .fillRoundedRect(-halfWidth, -halfHeight, halfWidth * 2, halfHeight * 2, 6)
        .lineStyle(1, 0xb29360, .94)
        .strokeRoundedRect(-halfWidth, -halfHeight, halfWidth * 2, halfHeight * 2, 6)
        .fillStyle(0x101b20)
        .fillTriangle(tip - 6, tail, tip + 6, tail, tip, tail + (below ? -7 : 7));
    },
    destroy() { bubble.destroy(); },
  };
}
