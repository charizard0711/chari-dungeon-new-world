import { katanaSlashColor } from './equipmentAccessories';
import type Phaser from 'phaser';
import type { Dir, Vec2, WeaponType } from './types';
const TILE=32;
import { directionVector } from './weaponSkills';

export const BOW_DRAW_MS = 150;
const VOLLEY_SHOTS = 5, VOLLEY_STEP_MS = 110;
const lastShot = (VOLLEY_SHOTS - 1) * VOLLEY_STEP_MS;
export const VOLLEY_MOTION_MS = lastShot + 100;

// The first shot is immediate. Recoil between shots, then lower the arm
// only after the last shot. Times here are before playback-rate scaling.
export function volleyPhase(ms: number) {
  if (ms >= lastShot) return .51 + .49 * Math.min(1, (ms - lastShot) / (VOLLEY_MOTION_MS - lastShot));
  return .51 + .10 * ((ms % VOLLEY_STEP_MS) / VOLLEY_STEP_MS);
}

export const skillImpactTime = (type: WeaponType) => type === 'katana' ? 640 : type === 'bow' ? BOW_DRAW_MS + 300 : type === 'handgun' ? 100 : type === 'greatsword' ? 270 : type === 'dagger' ? 90 : 150;
const world = (p: Vec2) => ({ x: (p.x + .5) * TILE, y: (p.y + .5) * TILE });
function art(scene: Phaser.Scene, key: string, x: number, y: number, w: number, h = w, additive = true) {
  const image = scene.add.image(x, y, key).setDisplaySize(w, h).setDepth(24).setName('painted-skill-fx');
  if (additive) image.setBlendMode(1);
  return image;
}
function fade(scene: Phaser.Scene, sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, duration: number, delay = 0) {
  scene.tweens.add({ targets: sprite, alpha: 0, duration, delay, onComplete: () => sprite.destroy() });
}
export function paintedImpact(scene: Phaser.Scene, tile: Vec2, color = 0xffffff) {
  const p = world(tile), flash = art(scene, 'fx_impact', p.x, p.y, TILE * 1.6).setTint(color);
  scene.tweens.add({ targets: flash, displayWidth: TILE * 2.0, displayHeight: TILE * 2.0, alpha: 0, duration: 280, onComplete: () => flash.destroy() });
}
export function paintedVanish(scene: Phaser.Scene, tile: Vec2) {
  const p = world(tile), mist = art(scene, 'fx_shadow', p.x, p.y, TILE * 1.6, TILE * 1.6, false).setAlpha(.65);
  scene.tweens.add({targets:mist,displayWidth:TILE*2.1,displayHeight:TILE*2.1,alpha:0,duration:340,onComplete:()=>mist.destroy()});
}

export function paintedStun(scene: Phaser.Scene, tile: Vec2) {
  const p = world(tile), burst = art(scene, 'fx_skill_stun_v3', p.x, p.y - TILE * .4, TILE * 1.15);
  scene.tweens.add({ targets: burst, displayWidth: TILE * 1.45, displayHeight: TILE * 1.45, alpha: 0,
    duration: 650, ease: 'Cubic.out', onComplete: () => burst.destroy() });
}

/** Art is emitted from the wielder and follows only tiles validated by planSkill. */
export function playPaintedSkill(scene: Phaser.Scene, type: WeaponType, origin: Vec2, dir: Dir, tiles: Vec2[], weaponKey: string, color: number, tileSize=32, playbackRate=1, shotOrigin?:{x:number;y:number;depth:number}, onShot?:()=>void) {
  const tween=(config:any)=>scene.tweens.add({...config,...(typeof config.duration==='number'?{duration:config.duration*playbackRate}:{}),...(typeof config.delay==='number'?{delay:config.delay*playbackRate}:{})});
  const later=(delay:number,fn:()=>void)=>scene.time.delayedCall(delay*playbackRate,fn);
  const fadeFx=(sprite:Phaser.GameObjects.Image|Phaser.GameObjects.Sprite,duration:number,delay=0)=>fade(scene,sprite,duration*playbackRate,delay*playbackRate);
  const TILE=tileSize,world=(p:Vec2)=>({x:(p.x+.5)*TILE,y:(p.y+.5)*TILE});
  const p = shotOrigin??world(origin), d = directionVector(dir), angle = Math.atan2(d.y, d.x);
  const end = world(tiles[tiles.length - 1] ?? origin);if(shotOrigin){if(d.x)end.y=p.y;else end.x=p.x;}
  const distance = Math.hypot(end.x - p.x, end.y - p.y);
  const emit = (key: string, x: number, y: number, w: number, h = w) => art(scene, key, x, y, w, h);
  const crescent = (x: number, y: number, size: number, rotation: number, turn: number, duration: number, delay = 0) => {
    const slash = emit('fx_crescent', x, y, size).setRotation(rotation).setAlpha(0);
    if (type === 'katana') slash.setTint(katanaSlashColor({key:weaponKey.replace(/^star_/,''),starred:weaponKey.startsWith('star_')}));
    if (type === 'dagger') slash.setTint(0xd4a7ff);
    if (type === 'greatsword') slash.setTint(0xffc488);
    if (type === 'longsword') slash.setTint(0xa1c7ff);
    tween({ targets: slash, alpha: .9, duration: 55, delay });
    tween({ targets: slash, rotation: rotation + turn, duration, delay, ease: 'Cubic.out' });
    fadeFx(slash, duration - 60, delay + 60);
  };
  if (type === 'katana') {
    if (!scene.anims.exists('katana-tornado-v2')) scene.anims.create({key:'katana-tornado-v2', frames:scene.anims.generateFrameNumbers('fx_katana_tornado_v2',{start:0,end:7}), frameRate:18, repeat:-1});
    const tornado = scene.add.sprite(p.x, p.y + TILE * .3, 'fx_katana_tornado_v2')
      .setOrigin(.5,.88).setDisplaySize(TILE * 2.3,TILE * 3.1).setDepth(24)
      .setName('painted-skill-fx').setAlpha(.86).play('katana-tornado-v2');
    crescent(p.x + d.x * TILE * .35, p.y + d.y * TILE * .35, TILE * 2.1, angle - .8, 1.7, 210);
    tween({ targets: tornado, x:end.x, y:end.y + TILE * .3, duration:640, ease:'Linear', onComplete:()=>fadeFx(tornado,180) });
  } else if (type === 'greatsword') {
    crescent(p.x, p.y, TILE * 3.2, angle, Math.PI * 2.1, 430);
    crescent(p.x, p.y, TILE * 2.7, angle + Math.PI, Math.PI * 2.1, 430, 55);
    scene.cameras.main.shake(130, .0015);
  } else if (type === 'longsword') {
    crescent(p.x + d.x * TILE * .35, p.y + d.y * TILE * .35, TILE * 2.8, angle + .7, 2.8, 340);
  } else if (type === 'dagger') {
    const mist = art(scene, 'fx_skill_dagger_v3', p.x, p.y, TILE * 1.7, TILE * 1.1, false).setAlpha(.65);
    fadeFx(mist, 300);
    const last = tiles[tiles.length - 1];
    const target = last ? world(last) : {x:p.x+d.x*TILE, y:p.y+d.y*TILE};
    crescent(target.x, target.y, TILE * 1.7, angle - .5, 3.0, 250);
  } else if (type === 'bow') {
    // The equipped bow is already painted in the rig that provided the origin.
    if (!shotOrigin) {
      const bow = art(scene, weaponKey, p.x + d.x * 8, p.y + d.y * 8, TILE * 1.6, TILE * 2.1, false).setRotation(angle + Math.PI / 2);
      tween({ targets: bow, x: bow.x - d.x * 4, y: bow.y - d.y * 4, duration: 130, yoyo: true });
      fadeFx(bow, 100, 170);
    }
    const charge = emit('fx_impact', p.x + d.x * 13, p.y + d.y * 13, TILE * 2.2).setAlpha(.75);
    fadeFx(charge, 160);
    if (distance > 0) later(BOW_DRAW_MS, () => {onShot?.();
      const arrowKey = `arrow_${weaponKey.replace(/^star_/, '')}`;
      const arrow = art(scene, arrowKey, p.x, p.y, TILE * 1.6, TILE * 1.6, false).setRotation(angle + Math.PI / 4);if(shotOrigin)arrow.setDepth(shotOrigin.depth);
      tween({ targets: arrow, x: end.x, y: end.y, duration: 300, ease: 'Linear', onComplete: () => arrow.destroy() });
    });
  } else if (type === 'handgun') {
    for (let shot = 0; shot < VOLLEY_SHOTS; shot++) later(shot * VOLLEY_STEP_MS, () => {onShot?.();
      const muzzle = emit('fx_impact', p.x + d.x * 13, p.y + d.y * 13, 25).setTint(0xffcb80);
      fadeFx(muzzle, 95);
      if (!distance) return;
      const bullet = art(scene,scene.textures.exists('online_bullet')?'online_bullet':'fx_bolt',p.x,p.y,shotOrigin?12:TILE*.85,shotOrigin?5:TILE*.4,false).setRotation(angle);if(shotOrigin)bullet.setDepth(shotOrigin.depth);
      tween({ targets: bullet, x: end.x, y: end.y, duration: 100, onComplete: () => bullet.destroy() });
    });
  } else if (type === 'lance') {
    const directions: Dir[] = ['up', 'down', 'left', 'right'];
    for (const direction of directions) {
      const vector = directionVector(direction);
      const line = tiles.filter(tile => vector.x ? tile.y === origin.y && Math.sign(tile.x-origin.x) === vector.x
        : tile.x === origin.x && Math.sign(tile.y-origin.y) === vector.y);
      const last = line[line.length - 1];
      if (!last) continue;
      const target = world(last), length = Math.hypot(target.x-p.x, target.y-p.y);
      const beam = emit('fx_beam', p.x, p.y, 1, TILE * .7).setOrigin(0, .5)
        .setRotation(Math.atan2(vector.y, vector.x)).setTint(0xb1f1ff);
      tween({ targets: beam, displayWidth: length, duration: 150, ease: 'Cubic.out' });
      fadeFx(beam, 220, 150);
    }
  } else {
    if (!distance) return;
    for (let shot = 0; shot < 3; shot++) later(shot * 160, () => {
      const cross = emit('fx_skill_cross_v3', p.x, p.y, TILE).setRotation(angle);
      tween({ targets: cross, x: end.x, y: end.y, duration: 150,
        ease: 'Linear', onComplete: () => {
          tween({ targets: cross, displayWidth: TILE, displayHeight: TILE,
            alpha: 0, duration: 180, onComplete: () => cross.destroy() });
        } });
    });
    scene.cameras.main.shake(140, .001);
  }
}
