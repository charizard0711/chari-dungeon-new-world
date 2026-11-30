import type Phaser from 'phaser';

type SignOptions = {winter: boolean; fare?: number};

/** A world-space plate that redraws only when the station instructions change. */
export function mountDungeonSign(scene: Phaser.Scene, x: number, y: number, name: string, {winter, fare}: SignOptions) {
 const plate = scene.add.graphics();
 const title = scene.add.text(0, 0, name, {
  fontFamily: '"Yu Gothic", Meiryo, sans-serif',
  fontSize: '15px',
  fontStyle: 'bold',
  color: '#f3f6ed',
 }).setOrigin(.5);
 const station = fare !== undefined;
 const price = station ? scene.add.text(0, 0, `${fare}G`, {
  fontFamily: 'Meiryo, sans-serif',
  fontSize: '12px',
  fontStyle: 'bold',
  color: '#ffda96',
 }).setOrigin(0, .5) : undefined;
 const detail = station ? scene.add.text(0, 0, '', {
  fontFamily: 'Meiryo, sans-serif',
  fontSize: '12px',
  color: '#cadde7',
 }).setOrigin(.5) : undefined;
 const root = scene.add.container(x, y, [plate, title, ...(price && detail ? [price, detail] : [])])
  .setDepth(72).setName('dungeon-sign-' + name).setVisible(false);
 const accent = winter ? 0x9cd8ec : 0xe4c283;
 const top = station ? -51 : -15;
 const height = station ? 45 : 30;
 let lastMessage: string | undefined;

 function draw(message: string) {
  if (message === lastMessage) return;
  lastMessage = message;
  detail?.setText(message);
  const rowWidth = title.width + (price ? price.width + 19 : 0);
  const width = Math.ceil(Math.max(rowWidth + 30, (detail?.width ?? 0) + 24));
  const left = -width / 2;
  plate.clear()
   .fillStyle(0x00050c, .42).fillRoundedRect(left - 1, top + 2, width + 2, height + 1, 6)
   .fillStyle(winter ? 0x101f2e : 0x201f21, .97).fillRoundedRect(left, top, width, height, 5)
   .lineStyle(1, accent, .68).strokeRoundedRect(left, top, width, height, 5)
   .lineStyle(1, accent, .27).lineBetween(left + 8, top + 2, -left - 8, top + 2);
  if (price && detail) {
   const separator = -rowWidth / 2 + title.width + 9;
   title.setPosition(-rowWidth / 2 + title.width / 2, top + 13);
   price.setPosition(separator + 10, top + 13);
   detail.setPosition(0, top + 32);
   plate.lineStyle(1, accent, .46).lineBetween(separator, top + 7, separator, top + 19);
   plate.lineStyle(1, accent, .22).lineBetween(left + 9, top + 23, -left - 9, top + 23);
  } else {
   for (const x of [left + 8, -left - 8]) {
    plate.fillStyle(accent, .9).fillTriangle(x, -3, x - 2, 0, x + 2, 0)
     .fillTriangle(x, 3, x - 2, 0, x + 2, 0);
   }
  }
 }

 draw('');
 return {
  setVisible(visible: boolean) {root.setVisible(visible);},
  setMessage: draw,
  destroy() {root.destroy();},
 };
}
