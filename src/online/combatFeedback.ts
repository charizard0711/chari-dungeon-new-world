import type Phaser from 'phaser';

const MAX_PROJECTILES = 16;
const MAX_NUMBERS = 20;
const NUMBER_MS = 850;
type Projectile = {
  image: Phaser.GameObjects.Image;
  x: number; y: number; targetX: number; targetY: number;
  start: number; duration: number;
};
type DamageNumber = { text: Phaser.GameObjects.Text; y: number; start: number; travel: number };

export function combatPointVisible(scene: Phaser.Scene, x: number, y: number, margin = 72) {
  const view = scene.cameras.main.worldView;
  return !view.width || !view.height ||
    x >= view.left - margin && x <= view.right + margin && y >= view.top - margin && y <= view.bottom + margin;
}

/** Visual-only pools. Authoritative results and the attack cadence come from the server. */
export function mountCombatFeedback(scene: Phaser.Scene) {
  const shots: Projectile[] = [];
  const numbers: DamageNumber[] = [];
  let nextShot = 0, nextNumber = 0;

  function projectile(key: string, x: number, y: number, targetX: number, targetY: number,
                      depth: number, duration: number, arrow: boolean) {
    let shot = shots.find(entry => !entry.image.visible);
    if (!shot && shots.length < MAX_PROJECTILES) {
      const image = scene.add.image(x, y, key).setName('online-shot');
      shot = { image, x, y, targetX, targetY, start: 0, duration: 0 };
      shots.push(shot);
    }
    shot ??= shots[nextShot++ % shots.length];
    shot.x = x;
    shot.y = y;
    shot.targetX = targetX;
    shot.targetY = targetY;
    shot.start = scene.time.now;
    shot.duration = Math.max(1, duration);
    if (shot.image.texture.key !== key) shot.image.setTexture(key);
    shot.image.setPosition(x, y).setDisplaySize(arrow ? 24 : 12, arrow ? 24 : 5)
      .setDepth(depth).setRotation(Math.atan2(targetY - y, targetX - x) + (arrow ? Math.PI / 4 : 0))
      .setVisible(true);
  }

  function numberLabel(x:number,y:number) {
    let label = numbers.find(entry => !entry.text.visible);
    if (!label && numbers.length < MAX_NUMBERS) {
      const text = scene.add.text(x, y, '', {
        fontFamily: 'Meiryo', fontSize: '22px', fontStyle: 'bold', color: '#ffe297',
        stroke: '#361f12', strokeThickness: 4,
      }).setOrigin(.5).setName('online-damage-number');
      label = { text, y, start: 0, travel: 38 };
      numbers.push(label);
    }
    label ??= numbers[nextNumber++ % numbers.length];
    label.y = y;
    label.start = scene.time.now;
    label.text.setPosition(x,y).setAlpha(1).setVisible(true);
    return label;
  }

  function recovery(amount:number,x:number,y:number) {
    const label=numberLabel(x,y);
    label.travel=26;
    label.text.setText('+'+amount).setFontSize(21).setColor('#94ffbd').setStroke('#06271b',4).setDepth(381);
  }

  function damage(amount: number, x: number, y: number, taken = false, ally=false) {
    const label=numberLabel(x,y);
    label.travel = taken ? 34 : 38;
    label.text.setText(String(amount)).setFontSize(taken ? 23 : 22).setColor(taken ? '#ff4242' : ally ? '#ffffff' : '#ffdb29')
      .setStroke(taken ? '#461e28' : '#361f12', 4).setDepth(taken ? 1100 : 125);
  }

  function update(time: number) {
    for (const shot of shots) {
      if (!shot.image.visible) continue;
      const progress = Math.min(1, Math.max(0, (time - shot.start) / shot.duration));
      const eased = progress * progress;
      shot.image.setPosition(shot.x + (shot.targetX - shot.x) * eased, shot.y + (shot.targetY - shot.y) * eased);
      if (progress >= 1) shot.image.setVisible(false);
    }
    for (const label of numbers) {
      if (!label.text.visible) continue;
      const progress = Math.min(1, Math.max(0, (time - label.start) / NUMBER_MS));
      label.text.setY(label.y - label.travel * progress).setAlpha(1 - progress);
      if (progress >= 1) label.text.setVisible(false);
    }
  }

  return {
    projectile, damage, recovery, update,
    destroy() {
      for (const shot of shots) shot.image.destroy();
      for (const label of numbers) label.text.destroy();
      shots.length = 0;
      numbers.length = 0;
    },
  };
}
