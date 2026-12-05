import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = 'http://localhost:' + (process.argv[2] ?? '5785');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });

try {
  for (const mobile of [false, true]) {
    const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
    try {
      const page = await context.newPage();
      const errors = [], external = [];
      page.on('pageerror', error => errors.push(error.message));
      await context.route('**/*', route => {
        const request = route.request();
        if (new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method())) return route.continue();
        external.push(request.url());
        return route.abort();
      });
      await page.goto(origin + '/dark-floor-check.html?mute=1&mobile=' + Number(mobile));
      await page.waitForFunction(() => {
        const town = window.__game?.scene.keys.OnlineTownScene;
        return town?.preview && !town.busy && town.adventureView && town.game.config.audio.noAudio;
      });
      await page.getByRole('button', { name: '討伐後', exact: true }).click();
      await page.waitForFunction(() => {
        const town = window.__game.scene.keys.OnlineTownScene;
        return !town.busy && town.adventureView && town.packet.adventure.snapshot.bossEncounter.phase === 'cleared';
      });
      await page.locator('nav[aria-label="黒蝕の王廟プレビュー"]').evaluate(nav => nav.hidden = true);
      await page.evaluate(() => {
        const town = window.__game.scene.keys.OnlineTownScene;
        const adventure = town.packet.adventure;
        adventure.snapshot.bossEncounter.at = Date.now() - 120_000;
        adventure.snapshot.bossChest = { id: 'dark_reward', x: adventure.x, y: adventure.y - 1, eligible: true, opened: false };
        window.chestCommands = [];
        town.registry.set('townTestTransport', (action, payload) => {
          window.chestCommands.push([action, payload]);
          const packet = structuredClone(town.packet);
          if (action === 'interact' && payload.id === 'dark_reward') {
            packet.adventure.snapshot.bossChest.opened = true;
            packet.active.inventory.potion += 2;
            packet.bossChestRewards = [{ kind: 'potion', category: 'item', amount: 2 }];
          }
          return packet;
        });
        town.adventureView.sync();
      });
      await page.waitForFunction(() => window.__game.scene.keys.OnlineTownScene.children.getByName('boss-diamond-chest')?.visible);

      // The lower edge extends into the player's tile. The higher-depth body used
      // to take that hit, then the map handler treated it as a click on the player.
      const point = await page.evaluate(() => {
        const town = window.__game.scene.keys.OnlineTownScene;
        const chest = town.children.getByName('boss-diamond-chest');
        const body = town.actors.get(town.packet.active.id).body;
        const camera = town.cameras.main;
        const origin = camera.getWorldPoint(0, 0), unit = camera.getWorldPoint(100, 100);
        const canvas = town.game.canvas.getBoundingClientRect();
        const worldX = chest.x, worldY = chest.y - 2;
        return {
          x: canvas.x + (worldX - origin.x) * 100 / (unit.x - origin.x) * canvas.width / town.scale.width,
          y: canvas.y + (worldY - origin.y) * 100 / (unit.y - origin.y) * canvas.height / town.scale.height,
          inPlayerTile: Math.floor(worldY / 48) === town.player.y,
          overlapping: body.depth > chest.depth && body.getBounds().contains(worldX, worldY) && chest.getBounds().contains(worldX, worldY),
        };
      });
      assert.equal(point.inPlayerTile, true);
      assert.equal(point.overlapping, true);
      if (mobile) await page.touchscreen.tap(point.x, point.y);
      else await page.mouse.click(point.x, point.y);
      await page.waitForFunction(() => {
        const town = window.__game.scene.keys.OnlineTownScene;
        return town.children.getByName('boss-diamond-chest')?.texture.key === 'online_chest_diamond_open'
          && town.logHistory.some(log => log.msg.startsWith('ダイヤの宝箱から'));
      });
      assert.deepEqual(await page.evaluate(() => window.chestCommands), [['interact', { id: 'dark_reward' }]]);
      const rewards = await page.evaluate(() => {
        const town = window.__game.scene.keys.OnlineTownScene;
        return town.logHistory.map(log => log.msg).filter(msg => msg.startsWith('ダイヤの宝箱から'));
      });
      assert.equal(rewards.length, 1);
      assert.match(rewards[0], /×2 を手に入れました。$/);
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
      console.log(`PASS ${mobile ? 'touch' : 'mouse'}: diamond chest opens where a player overlaps its lower edge`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
