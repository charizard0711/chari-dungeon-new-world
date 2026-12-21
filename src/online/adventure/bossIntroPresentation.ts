import type Phaser from 'phaser';
import type { onlineCameraFollow } from '../cameraFollow';

type IntroScene = Phaser.Scene & {cameraFollow?: ReturnType<typeof onlineCameraFollow>};

export function mountBossIntroPresentation(scene: IntroScene, name: string) {
 const camera = scene.cameras.main;
 const focus = scene.add.zone(0, 0, 1, 1).setName('boss-intro-focus');
 const title = scene.add.text(0, 0, name, {
  fontFamily: 'Meiryo', fontStyle: 'bold', fontSize: camera.width < 500 ? '17px' : '23px',
  color: '#fff0c6', stroke: '#140f1e', strokeThickness: 3,
  backgroundColor: '#11111de6', padding: {x: 15, y: 6},
 }).setName('boss-intro-name').setScrollFactor(0).setOrigin(.5, 1).setDepth(2201).setVisible(false);
 let active = false;

 function stop() {
  if (!active) return;
  active = false;
  scene.cameraFollow?.focus();
  title.setVisible(false);
 }

 return {
  update(pose?: Phaser.GameObjects.Image, landingY?: number) {
   if (!pose?.visible) { stop(); return; }
   const top = (landingY ?? pose.y) - pose.originY * pose.displayHeight;
   const centerY = top + pose.displayHeight * .48;
   // Keep the arena in view near its north edge, leaving room for any overhanging art.
   const topLimit = Math.min(0, top - 12);
   focus.setPosition(pose.x, Math.max(centerY, topLimit + camera.height / 2));
   scene.cameraFollow?.focus(focus);
   active = true;
   title.setPosition(camera.width / 2, camera.height - 15).setVisible(true);
  },
  // Adventure teardown runs after Phaser has already shut down the scene camera.
  destroy() { focus.destroy(); title.destroy(); },
 };
}
