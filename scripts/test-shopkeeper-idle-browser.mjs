import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = 'http://localhost:' + (process.argv[2] ?? '5828');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
const boothNames = ['barber', 'lottery', 'estate', 'housing_booth'];

try {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const request = route.request();
      return new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method())
        ? route.continue() : route.abort();
    });
    await page.goto(origin + '/rig-check.html?mute=1');
    await page.waitForFunction(() => {
      const town = window.__game?.scene.keys.OnlineTownScene;
      return town?.preview && !town.busy && town.hud?.townUI && town.game.config.audio.noAudio;
    });

    if (reducedMotion === 'reduce') {
      assert.equal(await page.evaluate(() => window.__game.scene.keys.OnlineTownScene.children.getAll()
        .filter(object => object.name.startsWith('shopkeeper-idle-')).length), 0);
      await page.close();
      assert.deepEqual(errors, []);
      continue;
    }

    for (const name of boothNames) {
      const data = await page.evaluate(name => {
        const town = window.__game.scene.keys.OnlineTownScene;
        const patch = town.children.getByName('shopkeeper-idle-' + name);
        if (!patch) throw new Error(`Missing shopkeeper portrait: ${name}`);
        town.cameraFollow.stop();
        town.cameras.main.centerOn(patch.x, patch.y);
        const gallery = patch.texture;
        const first = gallery.get(0), other = gallery.get(4);
        const getPixels = frame => gallery.context.getImageData(frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight).data;
        const left = getPixels(first), right = getPixels(other);
        let moved = 0;
        for (let i = 0; i < left.length; i += 4) {
          if (left[i + 3] > 0 && Math.abs(left[i] - right[i]) > 12) moved++;
        }
        return { frame: patch.frame.name, x: patch.x, y: patch.y, interactive: !!patch.input, moved };
      }, name);
      assert.equal(data.interactive, false);
      assert.ok(data.moved > 150, `${name} has visibly different portrait frames`);
      await page.waitForFunction(({ name, frame, x, y }) => {
        const portrait = window.__game.scene.keys.OnlineTownScene.children.getByName('shopkeeper-idle-' + name);
        return portrait.frame.name !== frame && portrait.x === x && portrait.y === y;
      }, { name, ...data });
    }

    const point = await page.evaluate(() => {
      const game = window.__game, town = game.scene.keys.OnlineTownScene;
      town.player.x = 7;
      town.player.y = 19;
      const portrait = town.children.getByName('shopkeeper-idle-barber');
      const camera = town.cameras.main;
      camera.centerOn(portrait.x, portrait.y);
      camera.preRender();
      const bounds = game.canvas.getBoundingClientRect();
      return {
        x: bounds.left + (camera.x + portrait.x + portrait.displayWidth / 2 - camera.scrollX) * bounds.width / game.scale.gameSize.width,
        y: bounds.top + (camera.y + portrait.y + portrait.displayHeight / 2 - camera.scrollY) * bounds.height / game.scale.gameSize.height,
      };
    });
    if (process.env.SHOPKEEPER_SCREENSHOT) await page.screenshot({ path: process.env.SHOPKEEPER_SCREENSHOT });
    await page.mouse.click(point.x, point.y);
    await page.getByRole('dialog', { name: '南門の床屋' }).waitFor({ state: 'visible' });
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('PASS: four animated shopkeepers, stationary counter interaction, reduced-motion preference.');
} finally {
  await browser.close();
}
