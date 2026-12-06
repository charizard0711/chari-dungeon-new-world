import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = 'http://localhost:' + (process.argv[2] ?? '5823');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const request = route.request();
    return new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method())
      ? route.continue() : route.abort();
  });
  await page.goto(origin + '/dark-floor-check.html?mute=1&mobile=0');
  await page.waitForFunction(() => {
    const town = window.__game?.scene.keys.OnlineTownScene;
    return town?.preview && !town.busy && town.hud?.townUI && town.game.config.audio.noAudio;
  });
  await page.getByRole('button', { name: '玉座の門', exact: true }).click();
  await page.waitForFunction(() => {
    const town = window.__game.scene.keys.OnlineTownScene;
    return !town.busy && town.player.x === 35 && town.player.y === 21 && town.hud?.miniMap;
  });

  await page.evaluate(() => {
    const town = window.__game.scene.keys.OnlineTownScene;
    window.revealMiniMap = ({ left, top, right, bottom, skip }) => {
      const tiles = new Uint8Array(Math.ceil(70 * 98 / 8));
      for (let y = top; y <= bottom; y++) {
        for (let x = left; x <= right; x++) {
          if (x === skip?.x && y === skip?.y) continue;
          const i = y * 70 + x;
          tiles[i >> 3] |= 1 << (i & 7);
        }
      }
      town.packet.adventure.exploration = {
        revision: 50, tiles: Array.from(tiles, b => b.toString(16).padStart(2, '0')).join(''),
      };
    };
    window.revealMiniMap({ left: 30, top: 14, right: 41, bottom: 27, skip: { x: 40, y: 24 } });
    town.packet.players.push({ character_id: 'friend', name: '味方', gender: 'male', x: 32, y: 23, dir: 'left' });
    town.packet.mapPins = [
      { characterId: 'friend', name: '味方', scope: 'room', floor: 5, x: 38, y: 23 },
      { characterId: 'friend', name: '味方', scope: 'room', floor: 5, x: 40, y: 24 },
      { characterId: 'friend', name: '味方', scope: 'room', floor: 4, x: 37, y: 23 },
    ];
    window.miniMapPixel = (x, y) => {
      const { context } = window.__game.textures.get('online-mini-map');
      return Array.from(context.getImageData(x * 2, y * 2, 1, 1).data.slice(0, 3)).join(',');
    };
  });

  const stone = '105,119,129';
  const red = '148,91,104';
  const gold = '255,218,133';
  const cyan = '140,232,243';
  const orange = '255,171,112';

  await page.waitForFunction(({ red, gold, cyan, orange }) => {
    const color = window.miniMapPixel;
    return color(105, 17) === red && color(105, 38) === gold && color(90, 52) === cyan && color(121, 49) === orange;
  }, { red, gold, cyan, orange });
  const initial = await page.evaluate(() => {
    const color = window.miniMapPixel;
    return { closedGate: color(105, 27), fog: color(131, 54), otherFloor: color(116, 49), seam: color(107, 62) };
  });
  assert.notEqual(initial.closedGate, stone);
  assert.notEqual(initial.fog, orange);
  assert.notEqual(initial.otherFloor, orange);
  assert.ok(Number(initial.seam.split(',')[0]) > 60, 'Adjacent floor cells are joined without dark gaps');

  await page.evaluate(() => { window.__game.scene.keys.OnlineTownScene.packet.adventure.snapshot.darkGateOpen = true; });
  await page.waitForFunction(stone => window.miniMapPixel(105, 27) === stone, stone);

  await page.evaluate(() => { window.__game.scene.keys.OnlineTownScene.player.dir = 'right'; });
  await page.waitForFunction(gold => window.miniMapPixel(109, 42) === gold && window.miniMapPixel(105, 38) !== gold, gold);

  const mapArea = await page.evaluate(() => {
    const { canvas, scale } = window.__game;
    const rect = canvas.getBoundingClientRect();
    return { x: rect.left + rect.width * 1158 / scale.gameSize.width, y: rect.top + rect.height * 100 / scale.gameSize.height };
  });
  await page.mouse.move(mapArea.x, mapArea.y);
  await page.mouse.wheel(0, -160);
  await page.waitForFunction(cyan => window.miniMapPixel(87, 54) === cyan && window.miniMapPixel(90, 52) !== cyan, cyan);
  if (process.env.MINIMAP_SCREENSHOT) await page.screenshot({ path: process.env.MINIMAP_SCREENSHOT });
  await page.mouse.click(mapArea.x, mapArea.y);
  await page.getByRole('dialog', { name: 'マップ・味方の位置', exact: true }).waitFor({ state: 'visible' });

  await page.getByRole('button', { name: '黒廟の番人', exact: true }).click();
  await page.waitForFunction(() => {
    const town = window.__game.scene.keys.OnlineTownScene;
    return !town.busy && town.player.x === 22 && town.player.y === 38 && town.hud?.miniMap;
  });
  await page.evaluate(() => window.revealMiniMap({ left: 16, top: 32, right: 28, bottom: 41 }));
  await page.waitForFunction(() => window.miniMapPixel(95, 37) === '120,92,146');

  await page.getByRole('button', { name: '入口', exact: true }).click();
  await page.waitForFunction(() => {
    const town = window.__game.scene.keys.OnlineTownScene;
    return !town.busy && town.player.x === 31 && town.player.y === 88 && town.hud?.miniMap;
  });
  await page.evaluate(() => {
    const town = window.__game.scene.keys.OnlineTownScene;
    window.revealMiniMap({ left: 28, top: 86, right: 42, bottom: 94 });
    town.packet.players.push({ character_id: 'friend', name: '味方', gender: 'male', x: 32, y: 92, dir: 'left' });
    town.packet.mapPins = [{ characterId: 'friend', name: '味方', scope: 'room', floor: 5, x: 33, y: 93 }];
  });
  await page.waitForFunction(stone => window.miniMapPixel(95, 47) === stone, stone);
  const station = await page.evaluate(() => [window.miniMapPixel(110, 62), window.miniMapPixel(116, 64)]);
  assert.ok(station.every(rgb => Number(rgb.split(',')[0]) < 45), 'Station floor, ally and pin are hidden');

  assert.deepEqual(errors, []);
  console.log('PASS: connected terrain, boss/midboss rooms, fog and station hiding, live gate, facing, ally/pin markers, wheel zoom and full-map click.');
} finally {
  await browser.close();
}
