import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const [port = '5325', screenshots] = process.argv.slice(2);
const url = 'http://localhost:' + port + '/dark-floor-check.html?mute=1';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];

async function open(options) {
  const page = await browser.newPage(options);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && response.url().startsWith(new URL(url).origin)) errors.push(response.url());
  });
  await page.goto(url);
  await page.waitForFunction(() => {
    const scene = window.__game?.scene.keys.OnlineTownScene;
    return scene?.packet?.adventure?.floor === 5 && scene.preview && scene.adventureView && scene.game.config.audio.noAudio;
  });
  return page;
}

async function show(page, name) {
  await page.getByRole('button', { name, exact: true }).click();
}

async function capture(page, file) {
  if (!screenshots) return;
  const nav = page.locator('nav[aria-label="黒蝕の王廟プレビュー"]');
  await nav.evaluate(element => element.style.display = 'none');
  await page.screenshot({ path: join(screenshots, file + '.png') });
  await nav.evaluate(element => element.style.display = 'flex');
}

async function opening(page) {
  await show(page, '黒蝕王 ダークロード登場');
  await page.waitForFunction(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const boss = scene.children.getByName('dark-lord-ceremony');
    if (!boss?.visible || boss.alpha < .85) return false;
    const bounds = boss.getBounds();
    const visible = scene.cameras.main.worldView;
    return scene.cameras.main.zoom === 1 && boss.displayHeight >= 134 &&
      bounds.bottom > visible.top && bounds.top < visible.bottom &&
      bounds.right > visible.left && bounds.left < visible.right;
  });
}

async function seated(page) {
  await show(page, '玉座で待機');
  await page.waitForFunction(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const boss = scene.children.getByName('dark-lord-ceremony');
    if (!boss?.visible || boss.texture.key !== 'dark-lord-throne-poses' || Number(boss.frame.name) !== 0) return false;
    const throne = scene.children.getByName('dark-throne-decor');
    const bounds = boss.getBounds(), area = scene.cameras.main.worldView;
    return throne?.visible && boss.depth > throne.depth && bounds.bottom > throne.getBounds().top &&
      !boss.input && !scene.enemyAt(35, 3) && !scene.enemyAt(35, 8) &&
      scene.cameras.main.zoom === 1 && bounds.bottom > area.top && bounds.top < area.bottom;
  });
}

async function roseForm(page) {
  await show(page, '第二形態・消失と奇襲');
  await page.waitForFunction(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const root = scene.children.getByName('adventure-enemy-dark_lord');
    return root?.visible && root.list[1].texture.key === 'dark-lord-rose-armor' &&
      scene.children.getByName('dark-lord-rose-aura-front')?.visible;
  });
  await capture(page, 'rose-form');
  await page.waitForFunction(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const root = scene.children.getByName('adventure-enemy-dark_lord');
    const veil = scene.packet.adventure.snapshot.darkKingVeil;
    return veil?.until - veil?.at === 1000 && root?.visible === false && !root.list[1].input.enabled &&
      !scene.enemyAt(veil.fromX, veil.fromY) && !scene.children.getByName('dark-lord-rose-aura-front')?.visible;
  });
  await page.waitForFunction(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const root = scene.children.getByName('adventure-enemy-dark_lord');
    const blink = scene.packet.adventure.snapshot.darkKingBlink;
    return !!blink && root?.visible && root.x === (blink.toX + .5) * 48 &&
      root.y === (blink.toY + .95) * 48 && !!scene.enemyAt(blink.toX, blink.toY);
  });
  await page.waitForFunction(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const root = scene.children.getByName('adventure-enemy-dark_lord');
    return root?.visible && root.list[1].texture.key === 'dark-lord-rose-strike';
  });
  await capture(page, 'rose-strike');
}

async function edgeVisibility(page) {
  await page.evaluate(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const packet = structuredClone(scene.packet);
    const snapshot = packet.adventure.snapshot;
    const boss = snapshot.enemies.find(enemy => enemy.id === 'dark_lord');
    Object.assign(boss, { x: 35, y: 4, hp: boss.max / 2 });
    Object.assign(packet.adventure, { x: 35, y: 6 });
    Object.assign(packet.players[0], { x: 35, y: 6 });
    scene.scene.restart({ state: packet, preview: true });
  });
  await page.waitForFunction(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const boss = scene.children.getByName('adventure-enemy-dark_lord');
    const body = boss?.list[1];
    const throne = scene.children.getByName('dark-throne-decor');
    const fog = scene.children.getByName('party-sight-fog');
    const haze = scene.children.getByName('dark-abyss-fog');
    const camera = scene.cameras.main;
    if (!boss?.visible || !throne?.visible || body.texture.key !== 'dark-lord-rose-armor') return false;
    const bodyBounds = body.getBounds(), chairBounds = throne.getBounds();
    const copies = scene.children.getAll('name', 'boss-fog-overhang').filter(image => image.visible);
    const bossCopy = copies.find(image => image.texture === body.texture);
    const throneCopy = copies.find(image => image.texture === throne.texture);
    return boss.depth > throne.depth && bodyBounds.top < chairBounds.bottom && bodyBounds.bottom > chairBounds.top &&
      bodyBounds.left < chairBounds.right && bodyBounds.right > chairBounds.left && camera.zoom === 1 &&
      bossCopy?.depth > throneCopy?.depth && throneCopy?.depth > haze.depth &&
      bossCopy.mask?.geometryMask === fog && throneCopy.mask?.geometryMask === fog;
  });
  await capture(page, 'unshaded-overhang');
  await page.evaluate(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const snapshot = scene.packet.adventure.snapshot;
    snapshot.enemies.find(enemy => enemy.id === 'dark_lord').hidden = true;
    scene.adventureView.sync();
  });
  await page.waitForFunction(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const boss = scene.children.getByName('adventure-enemy-dark_lord');
    return boss?.visible === false && !scene.children.getAll('name', 'boss-fog-overhang')
      .some(image => image.visible && image.texture.key !== 'dark-throne');
  });
}

async function kingSplit(page, file) {
  await show(page, '黒蝕王の一閃');
  await page.waitForFunction(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const effect = scene.hud?.children.getByName('dark-king-split-screen');
    return effect?.visible && effect.commandBuffer.length > 100;
  });
  await capture(page, file);
  await page.waitForFunction(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    return scene.hud?.children.getByName('dark-king-split-screen')?.visible === false;
  });
  await page.evaluate(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const packet = structuredClone(scene.packet);
    packet.adventure.snapshot.darkKingSplit = { at: Date.now(), fighting: ['qa'] };
    window.previousDarkView = scene.adventureView;
    scene.scene.restart({ state: packet, preview: true });
  });
  await page.waitForFunction(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    return scene.adventureView && scene.adventureView !== window.previousDarkView;
  });
  assert.ok(await page.evaluate(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    return !scene.hud?.children.getByName('dark-king-split-screen')?.visible;
  }), 'an already recorded split is never replayed on entry');
}

try {
  if (screenshots) await mkdir(screenshots, { recursive: true });
  const desktop = await open({ viewport: { width: 1440, height: 960 } });
  for (const [name, file, x, y] of [
    ['深淵の渡り廊下', 'abyss', 35, 46],
    ['黒廟の番人', 'warden', 22, 38],
    ['西の封灯', 'seal', 13, 25],
  ]) {
    await show(desktop, name);
    await desktop.waitForFunction(({ x, y }) => {
      const scene = window.__game.scene.keys.OnlineTownScene;
      return scene.player.x === x && scene.player.y === y && scene.adventureView;
    }, { x, y });
    await capture(desktop, file);
  }
  await seated(desktop);
  await capture(desktop, 'throne');
  await opening(desktop);
  await capture(desktop, 'entrance');
  await desktop.waitForFunction(() => window.__game.scene.keys.OnlineTownScene.packet.adventure.snapshot.bossEncounter.phase === 'battle');

  for (const [pattern, name] of ['闇刃の薙ぎ払い', '黒十字斬り', '影紋爆発', '黒蝕'].entries()) {
    await show(desktop, name);
    await desktop.waitForFunction(pattern => {
      const scene = window.__game.scene.keys.OnlineTownScene;
      return scene.packet.adventure.snapshot.telegraphs.some(warning => warning.pattern === pattern);
    }, pattern);
    await desktop.waitForFunction(pattern => {
      const scene = window.__game.scene.keys.OnlineTownScene;
      const lord = scene.children.getByName('adventure-enemy-dark_lord');
      const body = lord?.visible ? lord.list[1] : scene.children.getByName('dark-lord-ceremony');
      const frame = Number(body?.frame.name);
      return body?.visible && body.texture.key === 'deep-boss-motion-dark-lord-signature' &&
        body.texture.getFrameNames().length === 64 && Math.floor(frame / 16) === pattern && frame % 4 < 2;
    }, pattern);
    await capture(desktop, 'windup-' + pattern);
    if (pattern === 3) {
      await desktop.waitForFunction(() => {
        const scene = window.__game.scene.keys.OnlineTownScene;
        const warning = scene.packet.adventure.snapshot.telegraphs[0];
        const markers = scene.children.getByName('dark-eclipse-markers');
        return warning?.kind === 'eclipse' && warning.tiles.length === 0 && warning.safeTiles.length > 0 &&
          markers?.commandBuffer.length > 0;
      });
      await capture(desktop, 'eclipse-tell');
    }
    const deadline = await desktop.evaluate(pattern =>
      window.__game.scene.keys.OnlineTownScene.packet.adventure.snapshot.telegraphs
        .find(warning => warning.pattern === pattern)?.resolvesAt, pattern);
    assert.ok(deadline);
    const effect = 'dark-painted-' + ['arc', 'cross', 'ray', 'shadow'][pattern];
    await desktop.waitForFunction(({ deadline, effect, pattern }) => {
      const scene = window.__game.scene.keys.OnlineTownScene;
      const lord = scene.children.getByName('adventure-enemy-dark_lord');
      const body = lord?.list[1];
      const frame = Number(body?.frame.name);
      return Date.now() >= deadline && lord?.visible && body.texture.key === 'deep-boss-motion-dark-lord-signature' &&
        Math.floor(frame / 16) === pattern && frame % 4 >= 2 && scene.children.list.some(
        object => object.name === 'dark-painted-effect' && object.visible && object.texture.key === effect);
    }, { deadline, effect, pattern });
    assert.ok(await desktop.evaluate(() => window.__game.scene.keys.OnlineTownScene.children.list
      .filter(object => object.name === 'dark-painted-effect').length) <= 24);
    await capture(desktop, 'attack-' + pattern);
    if (pattern === 3) {
      await desktop.waitForFunction(() => {
        const scene = window.__game.scene.keys.OnlineTownScene;
        return scene.children.getByName('dark-eclipse-markers')?.commandBuffer.length === 0;
      });
    }
  }
  await kingSplit(desktop, 'dark-king-split');
  await roseForm(desktop);
  await edgeVisibility(desktop);
  await show(desktop, '討伐後');
  await desktop.waitForFunction(() => {
    const lord = window.__game.scene.keys.OnlineTownScene.children.getByName('dark-lord-ceremony');
    return lord?.visible && lord.texture.key === 'deep-boss-motion-dark-lord-ceremony' && Number(lord.frame.name) >= 8;
  });
  await capture(desktop, 'kneel');
  await desktop.waitForFunction(() => window.__game.scene.keys.OnlineTownScene.children.list.some(
    object => object.visible && object.input?.enabled && object.texture?.key === 'boss_stage_stairs'));

  const stats = await desktop.evaluate(() => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const objects = scene.children.list;
    return {
      chunks: objects.filter(object => object.name === 'dark-terrain-chunk').length,
      effects: objects.filter(object => object.name === 'dark-combat-effects').length,
      missing: objects.flatMap(object => object.type === 'Container' ? object.list : [object])
        .filter(object => object.visible && object.texture?.key === '__MISSING').length,
    };
  });
  assert.equal(stats.missing, 0);
  assert.ok(await desktop.evaluate(() => {
    const { textures } = window.__game;
    return ['dark-seal', 'dark-brazier', 'dark-safe-flame', 'dark-gate-arch', 'dark-throne']
      .every(key => textures.exists(key));
  }));
  assert.equal(stats.effects, 1);
  assert.ok(stats.chunks > 0 && stats.chunks <= 16, 'Unexpected terrain chunk count ' + stats.chunks);
  const phone = await open({ viewport: { width: 390, height: 844 }, isMobile: true, deviceScaleFactor: 2, hasTouch: true });
  await opening(phone);
  await capture(phone, 'mobile-entrance');
  await kingSplit(phone, 'mobile-dark-king-split');
  assert.deepEqual(errors, []);
  console.log('PASS F5 terrain, four attacks, Eclipse safety, kneel and stairs, desktop and mobile intro and one-time split', stats);
} finally {
  await browser.close();
}
