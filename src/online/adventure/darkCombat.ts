import type Phaser from 'phaser';
import { Audio } from '../../audio/manager';
import type { SeName } from '../../audio/config';
import { REFRESHED_EFFECT_ART } from '../../effectRefresh';
import optimizedPaths from '../../optimizedAssetPaths.json';
import { actionSoundVolume } from '../actionAudio';
import { DARK_BRAZIER_RADIUS, DARK_FLOOR, DARK_THRONE, inDarkArena } from './darkLayout';
import type { AdventureEnemy, AdventureSnapshot } from './types';
import {preloadCardinalMobs} from './mobCardinalArt';
import { mountDarkRift, playDarkLordRoar, preloadDarkLordRoar } from './darkRift';
import { DARK_ROSE_AURA_RISE, darkLordVeiled, drawDarkRosePose, drawDarkThronePose, hasDarkLordRose, mountDarkRoseAura,
  preloadDarkLordArt, releaseDarkLordArt } from './darkLordArt';
import { drawDeepBossCeremony, drawDeepBossMotion, drawDeepBossSignature, preloadDeepBossMotion,
  releaseDeepBossMotion, type BossMotionCue } from './deepBossMotion';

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
const ROSE_LIGHT = 0xffd3e9;
const ROSE_PINK = 0xff459b;
const ROSE_INK = 0x24051a;
const throne = {x:(DARK_THRONE.x + .5) * TILE,y:(DARK_THRONE.y + 1) * TILE - 18};
const EFFECTS = {
  arc: REFRESHED_EFFECT_ART.fx_crescent,
  cross: REFRESHED_EFFECT_ART.fx_skill_cross_v3,
  ray: REFRESHED_EFFECT_ART.fx_beam,
  seal: REFRESHED_EFFECT_ART.fx_magic,
  flare: REFRESHED_EFFECT_ART.fx_impact,
  shadow: 'assets/adventure-v1/fx_shadow.png',
  impact: 'assets/online/dark-effects-v1/shadow-impact.webp',
};
const STRIKE_MS = 780;
const MAX_STAMPS = 24;

type Point = { x: number; y: number };
type Warning = AdventureSnapshot['telegraphs'][number];
type Visible = (x: number, y: number) => boolean;
type Unit = {
  body: Phaser.GameObjects.Image;
  size: number;
  dir: string;
  swingDir?: string;
  moving: boolean;
  strideAt: number;
  stepDuration: number;
  swingAt: number;
  hitUntil: number;
};
type DarkWarning = Warning & BossMotionCue;
type Strike = { warning: DarkWarning; at: number; origin: Point; focus: Point; tiles: Point[] };
type Effect = keyof typeof EFFECTS;

const textureKey = (sprite: string) => 'dark-enemy-' + sprite;
const effectKey = (sprite: Effect) => 'dark-painted-' + sprite;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const center = (tile: Point): Point => ({ x: (tile.x + .5) * TILE, y: (tile.y + .5) * TILE });
const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function preloadDarkCombat(scene: Phaser.Scene) {
  preloadCardinalMobs(scene,5);
  preloadDarkLordArt(scene);
  preloadDarkLordRoar(scene);
  for (const sprite of SPRITES) {
    if (!scene.textures.exists(textureKey(sprite))) {
      scene.load.image(textureKey(sprite), DARK_ART + sprite + '.webp');
    }
  }
  const compact = optimizedPaths as Record<string, string>;
  for (const effect of Object.keys(EFFECTS) as Effect[]) {
    const key = effectKey(effect), path = EFFECTS[effect];
    if (!scene.textures.exists(key)) scene.load.image(key, compact[path] ?? path);
  }
  preloadDeepBossMotion(scene, 'dark-lord');
}

export function darkEnemyTexture(enemy: Pick<AdventureEnemy, 'key' | 'id' | 'elite' | 'boss'>) {
  if (enemy.id === BOSS || enemy.boss) return textureKey('front');
  if (enemy.elite) return textureKey('warden');
  if (enemy.key === 'dark_hound') return textureKey('hound');
  if (enemy.key === 'dark_knight') return textureKey('knight');
  return textureKey('wraith');
}

export function updateDarkEnemy(unit: Unit, enemy: AdventureEnemy, warning: DarkWarning | undefined, time: number,
  serverTime: number, rose = false) {
  const boss = enemy.id === BOSS;
  if (boss && rose && drawDarkRosePose(unit, warning, time, serverTime)) return;
  if (boss && drawDeepBossMotion(unit, 'dark-lord', time, serverTime, warning)) return;
  const facing = warning?.dir ?? unit.dir;
  const side = facing === 'left' || facing === 'right';
  const swingAge = time - unit.swingAt;
  const attacking = (!warning || warning.resolved) && swingAge >= 0 && swingAge < 380;
  const windup = !!warning && !warning.resolved;
  const stride = unit.moving ? (time - unit.strideAt) / Math.max(90, unit.stepDuration) : time / 1450;
  const sway = Math.sin(stride * Math.PI * 2);
  const leap = attacking ? Math.sin(Math.PI * swingAge / 380) : 0;
  let key = darkEnemyTexture(enemy);
  if (boss) {
    const pose = attacking ? 'swing' : windup ? 'raise' : facing === 'up' ? 'back' : side ? 'side' : 'front';
    key = textureKey(pose);
  }
  const height = unit.size * (1 + leap * .045 + (windup && boss ? sway * .025 : 0));
  if (unit.body.texture.key !== key) unit.body.setTexture(key);
  unit.body.setFlipX(facing === 'left').setOrigin(.5, boss ? .95 : .9);
  unit.body.setDisplaySize(height * unit.body.width / unit.body.height, height);
  if (time < unit.hitUntil) return;
  const bob = enemy.key === 'dark_wraith' ? 5 + 3 * sway : unit.moving ? Math.abs(sway) * 3 : sway * .7;
  unit.body.setPosition((facing === 'left' ? -1 : 1) * (side ? leap * 8 : 0), -bob);
  unit.body.setAngle(unit.moving ? sway * 2.2 : boss ? 0 : sway * .7);
  if (windup && boss) unit.body.setTint(warning.kind === 'eclipse' ? 0xc9a5ff : 0xebd0ff);
  else unit.body.clearTint();
}

export function mountDarkCombat(scene: Phaser.Scene & { player: Point; combatImpactUntil?: number }) {
  const kingSplit = mountDarkRift(scene);
  const roseAura = mountDarkRoseAura(scene);
  const graphics = scene.add.graphics().setDepth(103).setName('dark-combat-effects');
  const figure = scene.add.image(0, 0, textureKey('front')).setDepth(104).setOrigin(.5, .95)
    .setVisible(false).setName('dark-lord-ceremony');
  const strikes: Strike[] = [];
  const stamps: Phaser.GameObjects.Image[] = [];
  let stampCount = 0;
  let encounterStamp: number | undefined;
  let inOpening = false;
  let defeatAt: number | undefined;
  let arrivalPlayed = false;
  let ascentPlayed = false;
  let lastAudioAt = -Infinity;
  let blinkSoundAt: number | undefined;

  function sound(key: SeName) {
    if (actionSoundVolume(scene) <= 0 || scene.time.now - lastAudioAt < 200) return;
    lastAudioAt = scene.time.now;
    void Audio.playSe(key);
  }

  function updateCamera(snapshot: AdventureSnapshot) {
    const camera = scene.cameras.main;
    const inside = inDarkArena(scene.player.x, scene.player.y);
    const waiting = inside && !!snapshot.darkGateOpen && !snapshot.stairs &&
      (!snapshot.bossEncounter || snapshot.bossEncounter.phase === 'waiting');
    const opening = inside && snapshot.bossEncounter?.phase === 'opening';
    const showingDefeat = inside && snapshot.bossEncounter?.phase === 'cleared' &&
      (encounterStamp !== snapshot.bossEncounter.at || defeatAt !== undefined && scene.time.now - defeatAt < DEFEAT_MS);
    const boss = inside ? snapshot.enemies.find(enemy => enemy.id === BOSS && (enemy.hp > 0 || showingDefeat)) : undefined;
    const atThrone = waiting || opening;
    const distance = atThrone ? Math.max(0, (scene.player.y + .45) * TILE - throne.y) :
      boss ? Math.max(0, (scene.player.y - boss.y + 2) * TILE) : 0;
    const cinematic = opening || (showingDefeat && boss?.hp === 0);
    let targetZoom = atThrone ? Math.min(1, camera.height / Math.max(340, distance + 235)) :
      cinematic ? Math.min(.83, camera.height / Math.max(550, distance + 90)) :
      1 - clamp((distance - 110) / 240) * (camera.height < 400 ? .27 : .13);
    let targetOffset = atThrone ? (distance + 175) * .48 : cinematic ? distance * .56 : distance * .23;
    if (!atThrone && boss && boss.hp > 0 && hasDarkLordRose(snapshot, boss.hp, boss.max)) {
      // Fit the flame and the player together while keeping enough room to see nearby hazards.
      const playerY = (scene.player.y + .45) * TILE;
      const bossFeet = (boss.y + .95) * TILE;
      const top = Math.min(playerY - 64, bossFeet - DARK_ROSE_AURA_RISE - 8);
      const bottom = Math.max(playerY + 68, bossFeet + 32);
      targetZoom = Math.min(targetZoom, Math.max(.69, camera.height / (bottom - top)));
      const halfView = camera.height / (2 * targetZoom);
      const centerY = Math.max(bottom - halfView, Math.min(playerY - targetOffset, top + halfView));
      targetOffset = playerY - centerY;
    }
    const ease = (from: number, to: number, epsilon: number) =>
      Math.abs(from - to) <= epsilon ? to : from + (to - from) * .18;
    const zoom = ease(camera.zoom, targetZoom, .002);
    const offset = ease(camera.followOffset.y, targetOffset, .3);
    if (zoom !== camera.zoom) camera.setZoom(zoom);
    if (offset !== camera.followOffset.y) camera.setFollowOffset(0, offset);
  }

  function area(warning: Warning, caster?: Point) {
    const eclipse = warning.kind === 'eclipse';
    if (eclipse && !inDarkArena(scene.player.x, scene.player.y)) return;
    const tiles = warning.tiles.filter(tile => distance(tile, scene.player) <= 17)
      .sort((a, b) => distance(a, scene.player) - distance(b, scene.player)).slice(0, 9);
    if (!eclipse && tiles.length === 0) return;
    const origin = warning.originX !== undefined && warning.originY !== undefined ?
      { x: warning.originX, y: warning.originY } : caster ?? tiles[0] ?? DARK_FLOOR.boss;
    const footprint = warning.tiles;
    const sum = footprint.reduce((p, tile) => ({x: p.x + tile.x, y: p.y + tile.y}), {x: 0, y: 0});
    const focus = footprint.length ? {x: Math.round(sum.x / footprint.length), y: Math.round(sum.y / footprint.length)} : origin;
    if (strikes.length >= 3) strikes.shift();
    const impactAt = scene.time.now;
    strikes.push({ warning: { ...warning, resolved: true, poseImpactAt: impactAt }, origin, focus, tiles, at: impactAt });
    if (warning.source === BOSS) {
      sound(eclipse ? 'warp' : warning.pattern === 2 ? 'dynamite' : warning.pattern === 1 ? 'skillGreatsword' : 'weaponGreatsword');
    }
  }

  function stamp(effect: Effect, p: Point, width: number, height: number, alpha: number, rotation = 0,
    tint = LILAC, depth = 103.5) {
    const key = effectKey(effect);
    if (alpha <= .015 || stampCount >= MAX_STAMPS || !scene.textures.exists(key)) return;
    let image = stamps[stampCount++];
    if (!image) {
      image = scene.add.image(0, 0, key).setName('dark-painted-effect');
      stamps.push(image);
    }
    if (image.texture.key !== key) image.setTexture(key);
    if (image.depth !== depth) image.setDepth(depth);
    image.setPosition(p.x, p.y).setDisplaySize(width, height)
      .setTint(tint).setRotation(rotation).setAlpha(clamp(alpha)).setVisible(true);
  }

  function rune(p: Point, radius: number, alpha: number, tint = LILAC) {
    if (alpha <= .015) return;
    graphics.fillStyle(INK, alpha * .33).fillEllipse(p.x, p.y, radius, radius * .36);
    stamp('seal', p, radius, radius * .67, alpha, 0, tint);
  }

  function sparks(p: Point, phase: number, spread: number, alpha: number, count = 8) {
    if (alpha <= .015) return;
    for (let index = 0; index < count; index++) {
      const angle = index * 2.39996;
      const reach = spread * (.35 + (index % 5) * .15);
      const x = p.x + Math.cos(angle) * reach * phase;
      const y = p.y + Math.sin(angle) * reach * phase * .36 - 40 * phase;
      graphics.lineStyle(index % 3 === 0 ? 2 : 1.25, index % 3 === 0 ? LILAC : PURPLE, alpha)
        .lineBetween(x, y, x + Math.cos(angle) * 8 * phase, y - 3 - 9 * phase);
    }
  }

  function windup(snapshot: AdventureSnapshot, now: number, canSee: Visible) {
    const warning = snapshot.telegraphs.find(entry => entry.source === BOSS && (entry.resolvesAt ?? 0) > now);
    if (!warning || warning.castAt === undefined || warning.resolvesAt === undefined) return;
    const enemy = snapshot.enemies.find(entry => entry.id === BOSS && entry.hp > 0);
    if (!enemy || darkLordVeiled(snapshot, now)) return;
    const charge = clamp((now - warning.castAt) / Math.max(1, warning.resolvesAt - warning.castAt));
    const p = center(enemy);
    const eclipse = warning.kind === 'eclipse';
    if (!eclipse && !canSee(enemy.x, enemy.y)) return;
    if (eclipse) {
      const camera = scene.cameras.main.worldView;
      const center = {
        x: Math.max(camera.left + 64, Math.min(p.x, camera.right - 64)),
        y: Math.max(camera.top + 68, Math.min(p.y - 47, camera.bottom - 68))
      };
      const height = BOSS_HEIGHT * .94;
      if (!canSee(enemy.x, enemy.y) &&
        drawDeepBossSignature(figure, 'dark-lord', warning.dir ?? enemy.dir ?? 'down', 3, charge < .46 ? 0 : 1, height)) {
        // Keep the existing warning above the fog. The silhouette has no hit target.
        const foot = Math.max(camera.top + height, Math.min(p.y + TILE * .45, camera.bottom - 12));
        figure.setPosition(center.x, foot).setDepth(1001.15).setAlpha(.32 + charge * .39)
          .setTint(0xdeb5ff).setVisible(true);
      }
      const size = 154 - charge * 56;
      stamp('shadow', center, size, size, .17 + charge * .24, -charge * .34, 0xb797dc, 1001.2);
      stamp('flare', center, 56 + charge * 37, 56 + charge * 37, charge * .31, charge * .6, 0xdfaaff, 1001.2);
      return;
    }
    const rose = hasDarkLordRose(snapshot, enemy.hp, enemy.max);
    rune({ x: p.x, y: p.y + 18 }, 84 + charge * 63, .22 + charge * .55, rose ? ROSE_PINK : 0xd390f3);
    const hand = { x: p.x + (warning.dir === 'left' ? -27 : 20), y: p.y - 66 };
    stamp('flare', hand, 41 + charge * 62, 41 + charge * 62, .2 + charge * .65, charge * 2, rose ? ROSE_LIGHT : 0xf4b6ff);
    sparks(hand, 1 - charge * .8, 70, charge * .6, 5);
  }

  function renderStrike({ warning, origin, focus, tiles }: Strike, age: number, canSee: Visible) {
    const t = age / STRIKE_MS, power = 1 - t;
    const p = center(origin);
    if (warning.kind === 'eclipse') {
      const camera = scene.cameras.main.worldView;
      const lens = {
        x: Math.max(camera.left + 85, Math.min(p.x, camera.right - 85)),
        y: Math.max(camera.top + 86, Math.min(p.y - 40, camera.bottom - 86))
      };
      const radius = 35 + 151 * t;
      graphics.fillStyle(0x0b0415, power * .38).fillCircle(lens.x, lens.y, radius);
      graphics.lineStyle(2.4, LILAC, power * .65).strokeCircle(lens.x, lens.y, radius);
      stamp('shadow', lens, radius * 2.62, radius * 2.62, power * .88, -.42 * t, 0xc49ef2);
      stamp('impact', lens, 104 + 163 * t, 84 + 135 * t, power * .74, .28 * t, 0xf1cfff);
      sparks(lens, t, 320, power * .84, 11);
      for (const brazier of DARK_FLOOR.braziers) {
        if (!canSee(brazier.x, brazier.y) ||
          !warning.safeTiles?.some(tile => distance(tile, brazier) <= DARK_BRAZIER_RADIUS)) continue;
        const safe = center(brazier);
        rune(safe, 86 + 63 * t, power * .85, 0xffd59a);
      }
      return;
    }

    if (!tiles.some(tile => canSee(tile.x, tile.y))) return;
    if (warning.source !== BOSS) {
      const tile = tiles.find(tile => canSee(tile.x, tile.y));
      if (tile) stamp('impact', center(tile), 49 + t * 25, 49 + t * 25, power * .67, t * .2, 0xe7b5ff);
      return;
    }
    const rose = warning.kind?.startsWith('dark-rose-');
    const hot = rose ? ROSE_LIGHT : LILAC;
    const rim = rose ? ROSE_PINK : PURPLE;

    if (warning.pattern === 0) {
      const angle = { down: Math.PI / 2, right: 0, up: -Math.PI / 2, left: Math.PI }[warning.dir ?? 'down'];
      if (canSee(origin.x, origin.y)) {
        const reach = 18 + t * 136;
        const arc = { x: p.x + Math.cos(angle) * reach, y: p.y - 18 + Math.sin(angle) * reach };
        stamp('arc', arc, 162 + 118 * t, 125 + 86 * t, power * (rose ? .85 : .37), angle - .18, rose ? ROSE_INK : 0x7543bb);
        stamp('arc', arc, 151 + 96 * t, 108 + 85 * t, power, angle + .15, rose ? ROSE_PINK : 0xebbeff);
        sparks(arc, t, 125, power * .76);
      }
      for (const tile of tiles) {
        if (!canSee(tile.x, tile.y)) continue;
        stamp('flare', center(tile), 52 + 28 * t, 57 + 20 * t, power * .66, angle, rim);
      }
      return;
    }

    if (warning.pattern === 1) {
      if (canSee(origin.x, origin.y)) {
        const strike = { x: p.x, y: p.y - 6 };
        stamp('cross', strike, 134 + 136 * t, 134 + 136 * t, power, Math.PI / 4, hot);
        rune({ x: p.x, y: p.y + 11 }, 97 + 70 * t, power * .63, rim);
        sparks(strike, t, 132, power * .71);
      }
      for (const tile of tiles) {
        if (!canSee(tile.x, tile.y)) continue;
        stamp('ray', center(tile), 63 + 29 * t, 56 + 20 * t, power * .88,
          tile.x === origin.x ? Math.PI / 2 : 0, hot);
      }
      return;
    }

    if (canSee(focus.x, focus.y)) {
      const impact = center(focus);
      stamp('impact', impact, 91 + t * 62, 77 + t * 47, power * .88, t * .36, hot);
    }
    for (const tile of tiles) {
      if (!canSee(tile.x, tile.y)) continue;
      const eruption = clamp((age - distance(tile, focus) * 45) / 625);
      const rise = Math.sin(eruption * Math.PI);
      const point = center(tile);
      rune(point, 53 + eruption * 35, power * .79, rim);
      if (rise <= .02) continue;
      stamp('ray', { x: point.x, y: point.y - rise * 55 }, 45 + rise * 132, 110,
        rise * power, -Math.PI / 2, rim);
    }
    if (canSee(focus.x, focus.y)) sparks(center(focus), t, 95, power * .71, 9);
  }

  function show(sprite: typeof MOTION[number], x: number, y: number, size: number, alpha: number, progress: number) {
    if (!drawDeepBossCeremony(figure, 'dark-lord', sprite === 'kneel', progress, size)) {
      const key = textureKey(sprite);
      if (figure.texture.key !== key) figure.setTexture(key);
      figure.setDisplaySize(size * figure.width / figure.height, size);
    }
    figure.setVisible(true).setPosition(x, y).setAlpha(alpha).setDepth(104).clearTint();
  }

  function throneScene(progress: number, canSee: Visible) {
    const standing = progress >= .52;
    const walk = clamp((progress - .52) / .445);
    const p = center(DARK_FLOOR.boss);
    const y = throne.y + (p.y + TILE * .45 - throne.y) * walk;
    const row = Math.floor(y / TILE);
    if (!canSee(DARK_THRONE.x, row)) return;
    if (standing) {
      drawDeepBossMotion({
        body: figure, size: BOSS_HEIGHT, dir: 'down', moving: walk > .02 && walk < 1,
        strideAt: 0, stepDuration: 380, swingAt: -Infinity, hitUntil: 0
      }, 'dark-lord', walk * 1320 % 380, undefined, undefined);
    } else if (!drawDarkThronePose(figure, progress < .10 ? 0 : progress < .25 ? 1 : progress < .40 ? 2 : 3, 174)) {
      show('front', throne.x, y, BOSS_HEIGHT, 1, progress);
    }
    // The throne and the crown extend into the void above the north wall.
    figure.setVisible(true).setPosition(throne.x, y).setAlpha(1)
      .setDepth(walk < .32 ? 1000.2 : y / TILE - .1).clearTint();
  }

  function blinkBurst(position: Point, age: number, canSee: Visible, arriving: boolean) {
    if (age < 0 || age >= 590 || !canSee(position.x, position.y)) return;
    const p = center(position);
    const t = age / 590, power = 1 - t;
    rune({x:p.x,y:p.y + 16}, 52 + t * 99, power * .8, ROSE_PINK);
    stamp('shadow', {x:p.x,y:p.y - 50}, 54 + 104 * t, 155 - t * 58, power * .91,
      (arriving ? -.45 : .45) * t, ROSE_INK);
    stamp('arc', {x:p.x,y:p.y - 49}, 65 + 82 * t, 148 + 31 * t, power * .92,
      arriving ? .28 : Math.PI + .22, ROSE_PINK);
    sparks({x:p.x,y:p.y - 38}, t, 107, power, 7);
  }

  function update(snapshot: AdventureSnapshot, now: number, canSee: Visible) {
    graphics.clear();
    figure.setVisible(false);
    stampCount = 0;
    const encounter = snapshot.bossEncounter;
    if (encounterStamp !== encounter?.at) {
      encounterStamp = encounter?.at;
      arrivalPlayed = false;
      ascentPlayed = false;
      defeatAt = undefined;
      blinkSoundAt = undefined;
    }
    const inside = inDarkArena(scene.player.x, scene.player.y);
    const opening = inside && encounter?.phase === 'opening';
    kingSplit.update(snapshot.darkKingSplit, now, inside);
    if (inside && snapshot.darkGateOpen && !snapshot.stairs && (!encounter || encounter.phase === 'waiting')) {
      throneScene(0, canSee);
    }
    if (opening) {
      if (!inOpening) strikes.length = 0;
      const t = clamp((now - encounter.at) / OPENING_MS);
      throneScene(t, canSee);
      if (figure.visible && t > .17 && t < .55) {
        const glow = Math.sin(Math.PI * clamp((t - .17) / .38));
        rune({x:throne.x,y:throne.y + 8}, 85 + glow * 65, glow * .74, 0xda9bff);
        sparks({x:throne.x,y:throne.y - 60}, glow, 85, glow * .64, 8);
      }
      if (!arrivalPlayed && t > .39) {
        sound('seal');
        arrivalPlayed = true;
      }
    }
    inOpening = opening;
    if (inside && encounter?.phase === 'battle') {
      windup(snapshot, now, canSee);
      const blink = snapshot.darkKingBlink, veil = snapshot.darkKingVeil;
      if (veil) blinkBurst({x:veil.fromX,y:veil.fromY}, now - veil.at, canSee, false);
      if (blink) {
        const age = now - blink.at;
        if (!veil || blink.at - veil.at > 3400)
          blinkBurst({x:blink.fromX,y:blink.fromY}, age, canSee, false);
        blinkBurst({x:blink.toX,y:blink.toY}, age, canSee, true);
        if (age >= 0 && age < 450 && blinkSoundAt !== blink.at) {
          blinkSoundAt = blink.at;
          sound('warp');
        }
      }
    }
    const boss = inside && encounter?.phase === 'cleared' ?
      snapshot.enemies.find(enemy => enemy.id === BOSS && enemy.hp === 0) : undefined;
    let disappearing = false;
    if (boss && encounter && (defeatAt !== undefined || now - encounter.at < 3100)) {
      if (defeatAt === undefined && scene.time.now >= (scene.combatImpactUntil ?? 0)) {
        defeatAt = scene.time.now;
        playDarkLordRoar(scene);
      }
      const age = defeatAt === undefined ? 0 : scene.time.now - defeatAt;
      disappearing = age < DEFEAT_MS;
      if (disappearing && defeatAt !== undefined) {
        const p = center(boss), feet = p.y + TILE * .45;
        const lift = clamp((age - 610) / (DEFEAT_MS - 610));
        const rise = lift * lift;
        const release = Math.sin(lift * Math.PI);
        show('kneel', p.x, feet - 54 * rise, BOSS_HEIGHT * (1 - .11 * lift),
          1 - clamp((lift - .13) / .87), age / 610);
        if (snapshot.darkKingSplit) figure.setTint(0xffadd6);
        rune({ x: p.x, y: feet }, 93 + 129 * lift, release * .81, 0xd0a7ff);
        stamp('shadow', { x: p.x, y: feet - 63 - 56 * rise }, 135 + 112 * lift, 140 + 95 * lift,
          release * .76, lift * .58, 0xbb8be8);
        stamp('flare', { x: p.x, y: feet - 82 - 52 * lift }, 105 + 102 * lift, 136 + 157 * lift,
          release * .8, lift * .3, 0xf5ddff);
        sparks({ x: p.x, y: feet - 29 - 56 * lift }, lift, 133, release * .84, 14);
        if (!ascentPlayed && lift > .13) {
          ascentPlayed = true;
          sound('warp');
        }
      }
    }
    for (let index = strikes.length - 1; index >= 0; index--) {
      const strike = strikes[index], age = scene.time.now - strike.at;
      if (age >= STRIKE_MS) strikes.splice(index, 1);
      else renderStrike(strike, age, canSee);
    }
    for (let index = stampCount; index < stamps.length; index++) stamps[index].setVisible(false);
    return disappearing;
  }

  return {
    area, updateCamera, update, roseAura,
    activeCast() {
      return strikes.find(strike => strike.warning.source === BOSS && scene.time.now - strike.at < 420)?.warning;
    },
    destroy() {
      kingSplit.destroy();
      roseAura.destroy();
      graphics.destroy();
      figure.destroy();
      for (const image of stamps) image.destroy();
      strikes.length = 0;
      releaseDeepBossMotion(scene, 'dark-lord');
      releaseDarkLordArt(scene);
    },
  };
}
