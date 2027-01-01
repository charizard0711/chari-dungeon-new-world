import type Phaser from 'phaser';

type SignOptions = {fare?: number; message?: string; pointer?: 'center' | 'right'; depth?: number};

/** A brass world-space sign that redraws only when its instructions change. */
export function mountDungeonSign(scene: Phaser.Scene, x: number, y: number, name: string,
 {fare, message: initialMessage, pointer = 'center', depth = 72}: SignOptions = {}) {
 const plate = scene.add.graphics();
 const station = fare !== undefined;
 const title = scene.add.text(0, 0, name, {
  fontFamily: '"Yu Gothic", Meiryo, sans-serif',
  fontSize: '16px',resolution: 3,stroke:'#10151a',strokeThickness:2,
  fontStyle: 'bold',
  color: '#fff0cc',
 }).setOrigin(.5);
 const price = station ? scene.add.text(0, 0, `${fare}G`, {
  fontFamily: 'Meiryo, sans-serif',
  fontSize: '13px',resolution: 2,
  fontStyle: 'bold',
  color: '#ffd185',
 }).setOrigin(0, .5) : undefined;
 const detail = station || initialMessage ? scene.add.text(0, 0, '', {
  fontFamily: 'Meiryo, sans-serif',
  fontSize: '13px',resolution: 2,
  color: '#efdfc1',
  align: 'center',
  lineSpacing: 3,
 }).setOrigin(.5) : undefined;
 const root = scene.add.container(x, y, [plate, title]);
 if (price) root.add(price);
 if (detail) root.add(detail);
 root.setDepth(depth).setName('dungeon-sign-' + name).setVisible(false);
 let lastMessage: string | undefined;
 let halfWidth = 0;

 function draw(message: string) {
  if (message === lastMessage) return;
  lastMessage = message;
  detail?.setText(message);
  const titleRow = title.width + (price ? price.width + 31 : 0);
  const width = Math.ceil(Math.max(titleRow + 28, (detail?.width ?? 0) + 26));
  const height = detail ? Math.max(46, 31 + detail.height) : 29;
  halfWidth = width / 2;
  const left = -halfWidth;
  const top = station ? -height - 6 : -height / 2;

  plate.clear()
   .fillStyle(0x060907, .55).fillRoundedRect(left, top + 2, width, height + 2, 5)
   .fillStyle(0x172822, .98).fillRoundedRect(left, top, width, height, 4)
   .fillStyle(0x31413a).fillRoundedRect(left + 2, top + 2, width - 4, 6, 2)
   .lineStyle(2, 0xca9957).strokeRoundedRect(left, top, width, height, 4)
   .lineStyle(1, 0x73512e).strokeRoundedRect(left + 2, top + 2, width - 4, height - 4, 2)
   .lineStyle(1, 0xffdb9a, .85).lineBetween(left + 5, top + 1, -left - 5, top + 1);

  for (const pin of [left + 7, -left - 7]) {
   const pinY = detail ? top + 7 : 0;
   plate.fillStyle(0x5b3d21).fillCircle(pin, pinY + .6, 2.2)
    .fillStyle(0xd4a35f).fillCircle(pin, pinY, 1.7)
    .fillStyle(0xffdb8d).fillCircle(pin - .5, pinY - .6, .7);
  }

  if (detail) {
   const headingY = top + 13;
   title.setPosition(price ? -titleRow / 2 + 20 + title.width / 2 : 0, headingY);
   detail.setPosition(0, top + 25 + detail.height / 2);
   plate.lineStyle(1, 0xb38a52, .48).lineBetween(left + 10, top + 23, -left - 10, top + 23);
   if (price) {
    price.setPosition(titleRow / 2 - price.width, headingY);
    const railX = -titleRow / 2 + 7;
    plate.lineStyle(1.15, 0xf3c679)
     .strokeRoundedRect(railX - 5, headingY - 6, 10, 10, 2)
     .lineBetween(railX - 5, headingY - 1, railX + 5, headingY - 1)
     .lineBetween(railX - 2, headingY + 4, railX - 4, headingY + 7)
     .lineBetween(railX + 2, headingY + 4, railX + 4, headingY + 7)
     .fillStyle(0xf3c679).fillCircle(railX - 2.3, headingY + 1.5, .65)
     .fillCircle(railX + 2.3, headingY + 1.5, .65);
    const tip = pointer === 'right' ? -left - 15 : 0;
    plate.fillTriangle(tip - 5, -7, tip + 5, -7, tip, -1);
   }
  }
 }

 draw(initialMessage ?? '');
 // Phaser has translated the text by the time this event fires. Re-fit the
 // brass plaque and station fare to the new glyph widths, including hidden signs.
 const refit = () => {
  const message = lastMessage ?? '';
  lastMessage = undefined;
  draw(message);
 };
 window.addEventListener('chari-language-changed', refit);
 root.once('destroy', () => window.removeEventListener('chari-language-changed', refit));
 return {
  setVisible(visible: boolean) {
   root.setVisible(visible);
   if (!visible) return;
   if (station) {
    const view = scene.cameras.main.worldView;
    const margin = halfWidth + 6;
    if (view.width >= margin * 2) root.x = Math.max(view.left + margin, Math.min(x, view.right - margin));
   }
   // Clear the character and its name while crossing a sign in the new courts.
   const {player,packet}=scene as Phaser.Scene & {player?:{x:number;y:number};packet?:{adventure?:{floor:number}}};
   if (player && (packet?.adventure?.floor??0)>=3) {
    const dy=(player.y+.5)*48-y;
    const overlaps=Math.abs((player.x+.5)*48-root.x)<halfWidth+21&&dy>(station?-91:-50)&&dy<(station?42:66);
    root.setAlpha(overlaps?.22:1);
   }
  },
  setMessage: draw,
  destroy() {root.destroy();},
 };
}
