import type Phaser from 'phaser';

// Share the two small plates across HUD refreshes and scene restarts.
export function blockedShieldTexture(scene: Phaser.Scene, w: number, h: number, dual: boolean) {
  const key = 'shield-disabled-' + w + 'x' + h + (dual ? '-dual' : '-both');
  if (scene.textures.exists(key)) return key;
  const canvas = document.createElement('canvas');
  canvas.width = w * 3;
  canvas.height = h * 3;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(3, 3);
  ctx.beginPath();
  ctx.roundRect(.5, .5, w - 1, h - 1, 8);
  ctx.fillStyle = '#070a0e';
  ctx.fill();
  ctx.strokeStyle = '#504e4c';
  ctx.stroke();
  ctx.clip();
  ctx.strokeStyle = '#10131a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let x = -h; x < w; x += 11) {
    ctx.moveTo(x, h);
    ctx.lineTo(x + h, 0);
  }
  ctx.stroke();
  const compact = w < 90;
  ctx.save();
  ctx.translate(compact ? w / 2 : 24, compact ? 16 : h / 2);
  ctx.fillStyle = '#93999e';
  ctx.fill(new Path2D('M0 -10 Q4 -6 9 -6 L8 1 Q7 6 0 10 Q-7 6 -8 1 L-9 -6 Q-4 -6 0 -10Z'));
  const slash = new Path2D('M-10 10 L10 -10');
  ctx.strokeStyle = '#090b11';
  ctx.stroke(slash);
  ctx.strokeStyle = '#abb2b7';
  ctx.lineWidth = 1.5;
  ctx.stroke(slash);
  ctx.restore();
  ctx.fillStyle = '#c2c6ca';
  ctx.font = 'bold 11px "Yu Gothic UI", Meiryo, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(dual ? '二刀流' : '両手持ち', compact ? w / 2 : 66, compact ? 38 : h / 2);
  scene.textures.addCanvas(key, canvas);
  return key;
}