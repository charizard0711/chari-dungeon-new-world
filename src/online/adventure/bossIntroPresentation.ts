import type Phaser from 'phaser';
import type { onlineCameraFollow } from '../cameraFollow';

type IntroScene = Phaser.Scene & {cameraFollow?: ReturnType<typeof onlineCameraFollow>};

export function mountBossIntroPresentation(scene: IntroScene, name: string) {
 const camera = scene.cameras.main;
 const focus = scene.add.zone(0, 0, 1, 1).setName('boss-intro-focus');
 const title = scene.add.text(0, 0, name, {
  fontFamily: 'Meiryo', fontStyle: 'bold', fontSize: '16px', resolution: 2,
  color: '#ff5159', stroke: '#070c16', strokeThickness: 4,
 }).setName('boss-intro-name').setOrigin(.5, 1).setDepth(2201).setVisible(false);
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
   // Keep the name below the HUD as the guardian drops into view.
   const safeTop=focus.y-camera.height/2+58+title.height;
   const head=pose.y-pose.originY*pose.displayHeight+(landingY===undefined?-5:pose.displayHeight*.11);
   title.setPosition(pose.x,Math.max(safeTop,head)).setAlpha(pose.alpha).setVisible(pose.y>=safeTop);
  },
  // Adventure teardown runs after Phaser has already shut down the scene camera.
  destroy() { focus.destroy(); title.destroy(); },
 };
}
