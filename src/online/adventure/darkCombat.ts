import type Phaser from 'phaser';
import { Audio } from '../../audio/manager';
import { actionSoundVolume } from '../actionAudio';
import { DARK_FLOOR, inDarkArena } from './darkLayout';
import type { AdventureEnemy, AdventureSnapshot } from './types';

const TILE = 48;
const BOSS = 'dark_lord';
const BOSS_HEIGHT = 168;
const OPENING_MS = 2800;
const DEFEAT_MS = 2280;
const MOTION = ['front', 'side', 'back', 'raise', 'swing', 'kneel'] as const;
const SPRITES = [...MOTION, 'warden', 'hound', 'knight', 'wraith'];
const DARK_ART = 'assets/online/dark-enemies-v1/';
const PURPLE = 0xb87cff;
const LILAC = 0xf5d7ff;
const INK = 0x1a0929;

type Point = { x: number; y: number };
type Warning = AdventureSnapshot['telegraphs'][number];
type Visible = (x: number, y: number) => boolean;
type Unit = {
  body: Phaser.GameObjects.Image;
  size: number;
  dir: string;
  moving: boolean;
  strideAt: number;
  stepDuration: number;
  swingAt: number;
  hitUntil: number;
};
type Strike = { warning: Warning; at: number; origin: Point; tiles: Point[] };

const textureKey = (sprite: string) => 'dark-enemy-' + sprite;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const center = (tile: Point): Point => ({ x: (tile.x + .5) * TILE, y: (tile.y + .5) * TILE });

export function preloadDarkCombat(scene: Phaser.Scene) {
  for (const sprite of SPRITES) {
    if (!scene.textures.exists(textureKey(sprite))) {
      scene.load.image(textureKey(sprite), DARK_ART + sprite + '.webp');
    }
  }
}

export function darkEnemyTexture(enemy: Pick<AdventureEnemy, 'key' | 'id' | 'elite' | 'boss'>) {
  if (enemy.id === BOSS || enemy.boss) return textureKey('front');
  if (enemy.elite) return textureKey('warden');
  if (enemy.key === 'dark_hound') return textureKey('hound');
  if (enemy.key === 'dark_knight') return textureKey('knight');
  return textureKey('wraith');
}

export function updateDarkEnemy(unit: Unit, enemy: AdventureEnemy, warning: Warning | undefined, time: number) {
  const boss = enemy.id === BOSS;
  const facing = warning?.dir ?? unit.dir;
  const side = facing === 'left' || facing === 'right';
  const swingAge = time - unit.swingAt;
  const attacking = swingAge >= 0 && swingAge < 380;
  const windup = !!warning && !attacking;
  const stride = unit.moving ? (time - unit.strideAt) / Math.max(90, unit.stepDuration) : time / 1450;
  const sway = Math.sin(stride * Math.PI * 2);
  const leap = attacking ? Math.sin(Math.PI * swingAge / 380) : 0;
  let key = darkEnemyTexture(enemy);
  if (boss) {
    const pose = attacking ? 'swing' : windup ? 'raise' : facing === 'up' ? 'back' : side ? 'side' : 'front';
    key = textureKey(pose);
  }
  const height = unit.size * (1 + leap * .035);
  if (unit.body.texture.key !== key) unit.body.setTexture(key);
  unit.body.setFlipX(facing === 'left').setOrigin(.5, boss ? .95 : .9);
  unit.body.setDisplaySize(height * unit.body.width / unit.body.height, height);
  if (time < unit.hitUntil) return;
  const bob = enemy.key === 'dark_wraith' ? 5 + 3 * sway : unit.moving ? Math.abs(sway) * 3 : sway * .7;
  unit.body.setPosition((facing === 'left' ? -1 : 1) * (side ? leap * 8 : 0), -bob);
  unit.body.setAngle(unit.moving ? sway * 2.2 : boss ? 0 : sway * .7);
  if (windup && boss) unit.body.setTint(warning.kind === 'eclipse' ? 0xdebcff : 0xebd0ff);
  else unit.body.clearTint();
}

export function mountDarkCombat(scene: Phaser.Scene & { player: Point; combatImpactUntil?: number }) {
  const graphics = scene.add.graphics().setDepth(103).setName('dark-combat-effects');
  const figure = scene.add.image(0, 0, textureKey('front')).setDepth(104).setOrigin(.5, .95)
    .setVisible(false).setName('dark-lord-ceremony');
  const strikes: Strike[] = [];
  let encounterStamp: number | undefined;
  let inOpening = false;
  let defeatAt: number | undefined;
  let arrivalPlayed = false;
  let lastAudioAt = -Infinity;

  function sound(key: 'warp' | 'seal' | 'weaponGreatsword') {
    if (actionSoundVolume(scene) <= 0 || scene.time.now - lastAudioAt < 200) return;
    lastAudioAt = scene.time.now;
    void Audio.playSe(key);
  }

  function updateCamera(snapshot: AdventureSnapshot) {
    const camera = scene.cameras.main;
    const inside = inDarkArena(scene.player.x, scene.player.y);
    const opening = inside && snapshot.bossEncounter?.phase === 'opening';
    const boss = inside ? snapshot.enemies.find(enemy => enemy.id === BOSS && enemy.hp > 0) : undefined;
    const distance = opening ? (scene.player.y - DARK_FLOOR.boss.y + 2.5) * TILE :
      boss ? Math.max(0, (scene.player.y - boss.y + 2) * TILE) : 0;
    const targetZoom = opening ? Math.min(.83, camera.height / Math.max(550, distance + 90)) :
      1 - clamp((distance - 110) / 240) * (camera.height < 400 ? .27 : .13);
    const targetOffset = opening ? distance * .56 : distance * .23;
    const ease = (from: number, to: number, epsilon: number) =>
      Math.abs(from - to) <= epsilon ? to : from + (to - from) * .18;
    const zoom = ease(camera.zoom, targetZoom, .002);
    const offset = ease(camera.followOffset.y, targetOffset, .3);
    if (zoom !== camera.zoom) camera.setZoom(zoom);
    if (offset !== camera.followOffset.y) camera.setFollowOffset(0, offset);
  }

  function area(warning: Warning, caster?: Point) {
    const eclipse = warning.kind === 'eclipse';
    const tiles = warning.tiles.filter(tile => Math.abs(tile.x - scene.player.x) + Math.abs(tile.y - scene.player.y) <= 17)
      .slice(0, 20);
    if (!eclipse && tiles.length === 0) return;
    const origin = warning.originX !== undefined && warning.originY !== undefined ?
      { x: warning.originX, y: warning.originY } : caster ?? tiles[0] ?? DARK_FLOOR.boss;
    if (strikes.length >= 3) strikes.shift();
    strikes.push({ warning, origin, tiles, at: scene.time.now });
    sound(eclipse ? 'warp' : 'weaponGreatsword');
  }

  function pulse(x: number, y: number, size: number, strength: number, tint = PURPLE) {
    if (strength <= 0) return;
    graphics.fillStyle(INK, strength * .55).fillEllipse(x, y, size * 1.14, size * .48);
    graphics.lineStyle(5, tint, strength * .26).strokeEllipse(x, y, size, size * .39);
    graphics.lineStyle(1.6, tint, strength * .83).strokeEllipse(x, y, size, size * .39);
  }

  function slash(x: number, y: number, angle: number, age: number, power: number) {
    graphics.save().translateCanvas(x, y).rotateCanvas(angle);
    const stretch = .72 + .38 * clamp(age / 250);
    graphics.scaleCanvas(stretch, stretch);
    for (const [width, color, alpha] of [[18, 0x54168c, .68], [9, PURPLE, .87], [2.5, LILAC, 1]]) {
      graphics.lineStyle(width, color, alpha * power).beginPath();
      graphics.arc(0, -12, 82, .23, Math.PI - .18).strokePath();
    }
    graphics.restore();
  }

  function renderStrike({ warning, origin, tiles }: Strike, age: number, canSee: Visible) {
    const t = clamp(age / 730), power = 1 - t;
    const p = center(origin);
    if (warning.kind === 'eclipse') {
      const camera = scene.cameras.main.worldView;
      const x = Math.min(camera.right - 80, Math.max(camera.left + 80, p.x));
      const y = Math.min(camera.bottom - 80, Math.max(camera.top + 64, p.y));
      const radius = 48 + 188 * t;
      graphics.fillStyle(INK, power * .29).fillCircle(x, y - 26, radius);
      graphics.lineStyle(12, 0x6a238c, power * .38).strokeCircle(x, y - 26, radius);
      graphics.lineStyle(2.2, LILAC, power).strokeCircle(x, y - 26, radius);
      for (let i = 0; i < 14; i++) {
        const angle = i * Math.PI / 7 + t * .18;
        const edgeX = x + Math.cos(angle) * radius, edgeY = y - 26 + Math.sin(angle) * radius;
        graphics.lineStyle(2.5, PURPLE, power * .65)
          .lineBetween(edgeX, edgeY, x + Math.cos(angle) * (radius + 21), y - 26 + Math.sin(angle) * (radius + 21));
      }
      for (const brazier of DARK_FLOOR.braziers) {
        if (!canSee(brazier.x, brazier.y) || !warning.safeTiles?.some(tile => tile.x === brazier.x && tile.y === brazier.y)) continue;
        const safe = center(brazier);
        pulse(safe.x, safe.y, 60 + 65 * t, power, 0xffc171);
      }
      return;
    }
    const shown = tiles.filter(tile => canSee(tile.x, tile.y));
    if (!shown.length) return;
    if (warning.pattern === 0 && canSee(origin.x, origin.y)) {
      const angles = { down: 0, right: -Math.PI / 2, up: Math.PI, left: Math.PI / 2 };
      slash(p.x, p.y - 10, angles[warning.dir ?? 'down'], age, power);
    }
    for (const [index, tile] of shown.entries()) {
      const { x, y } = center(tile);
      pulse(x, y + 6, 22 + t * 31, power * .75);
      if (warning.pattern === 0 || index % 2 !== 0) continue;
      const lean = index % 4 === 0 ? 1 : -1;
      const height = warning.pattern === 2 ? 72 : 41;
      graphics.fillStyle(0x56277b, power * .72)
        .fillTriangle(x - 11, y + 12, x + 11, y + 10, x + lean * 11, y - height * power);
      graphics.lineStyle(1.8, LILAC, power * .95)
        .lineBetween(x - lean * 4, y + 9, x + lean * 11, y - height * power);
    }
  }

  function show(sprite: typeof MOTION[number], x: number, y: number, size: number, alpha: number) {
    const key = textureKey(sprite);
    if (figure.texture.key !== key) figure.setTexture(key);
    figure.setDisplaySize(size * figure.width / figure.height, size);
    figure.setVisible(true).setPosition(x, y).setAlpha(alpha);
  }

  function update(snapshot: AdventureSnapshot, now: number, canSee: Visible) {
    graphics.clear();
    figure.setVisible(false);
    const encounter = snapshot.bossEncounter;
    if (encounterStamp !== encounter?.at) {
      encounterStamp = encounter?.at;
      arrivalPlayed = false;
      defeatAt = undefined;
    }
    const inside = inDarkArena(scene.player.x, scene.player.y);
    const opening = inside && encounter?.phase === 'opening';
    if (opening) {
      if (!inOpening) strikes.length = 0;
      const t = clamp((now - encounter.at) / OPENING_MS);
      const emerge = 1 - (1 - clamp((t - .05) / .65)) ** 2;
      const p = center(DARK_FLOOR.boss), y = p.y + 13 - 81 * (1 - emerge);
      const glow = Math.sin(Math.PI * clamp(t * 1.03));
      pulse(p.x, y + 6, 43 + emerge * 144, glow);
      const height = 82 + emerge * (BOSS_HEIGHT - 82);
      const gait = t < .64 ? Math.abs(Math.sin(emerge * Math.PI * 5)) * 4 : 0;
      show(t > .65 && t < .87 ? 'raise' : 'front', p.x, y - gait, height, clamp(t * 4.5));
      for (let index = 0; index < 12; index++) {
        const f = (index * .146 + t * 1.4) % 1;
        graphics.fillStyle(index % 3 === 0 ? LILAC : PURPLE, Math.sin(f * Math.PI) * glow * .79)
          .fillCircle(p.x + Math.sin(index * 2.7) * (23 + f * 54), y - f * 95, index % 3 + 1);
      }
      if (!arrivalPlayed && t > .68) {
        sound('seal');
        arrivalPlayed = true;
      }
    }
    inOpening = opening;
    const boss = inside && encounter?.phase === 'cleared' ?
      snapshot.enemies.find(enemy => enemy.id === BOSS && enemy.hp === 0) : undefined;
    let disappearing = false;
    if (boss && encounter && (defeatAt !== undefined || now - encounter.at < 3100)) {
      if (defeatAt === undefined && scene.time.now >= (scene.combatImpactUntil ?? 0)) {
        defeatAt = scene.time.now;
        sound('warp');
      }
      const age = defeatAt === undefined ? 0 : scene.time.now - defeatAt;
      disappearing = age < DEFEAT_MS;
      if (disappearing && defeatAt !== undefined) {
        const p = center(boss), lift = clamp((age - 620) / (DEFEAT_MS - 620));
        show('kneel', p.x, p.y + 13 - lift * 35, BOSS_HEIGHT, 1 - lift ** 1.5);
        pulse(p.x, p.y + 14, 62 + 125 * lift, Math.sin(lift * Math.PI));
        for (let i = 0; i < 15; i++) {
          const drift = (lift + i * .13) % 1;
          graphics.fillStyle(i % 2 ? LILAC : PURPLE, Math.sin(drift * Math.PI) * lift)
            .fillCircle(p.x + Math.sin(i * 2.7) * (16 + 22 * drift), p.y - drift * 134, 1.5 + i % 3);
        }
      }
    }
    for (let index = strikes.length - 1; index >= 0; index--) {
      const strike = strikes[index], age = scene.time.now - strike.at;
      if (age >= 730) strikes.splice(index, 1);
      else renderStrike(strike, age, canSee);
    }
    return disappearing;
  }

  return {
    area, updateCamera, update,
    activeCast() {
      return strikes.find(strike => strike.warning.source === BOSS && scene.time.now - strike.at < 380)?.warning;
    },
    destroy() {
      graphics.destroy();
      figure.destroy();
      strikes.length = 0;
    },
  };
}
