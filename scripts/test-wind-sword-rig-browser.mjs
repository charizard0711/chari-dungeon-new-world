import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = 'http://localhost:' + (process.argv[2] ?? '5841');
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
  await page.goto(origin + '/rig-check.html?mute=1&mobile=0');
  await page.waitForFunction(() => {
    const town = window.__game?.scene.keys.OnlineTownScene;
    return town?.preview && !town.busy && town.hud?.townUI && town.game.config.audio.noAudio;
  });
  await page.getByLabel('QA 服').selectOption('dawn');
  await page.getByLabel('QA 髪色').selectOption('black');
  await page.evaluate(() => {
    const town = window.__game.scene.keys.OnlineTownScene;
    const key = 'star_w_wind_sss';
    const active = town.packet.active;
    const actor = town.packet.players[0];
    Object.assign(active.gear, { weapon: true, weapon_key: key, shield: false, boots: true, boots_key:'boots_dawn' });
    active.equipment.weapon = [key];
    Object.assign(actor, { weapon: key, shield: null, boots: 'boots_dawn', dir: 'right' });
    town.playerSignature = '';
    town.syncPlayer();
    town.drawPlayers();
  });

  async function assertComposed(direction, phase) {
    try {
      await page.waitForFunction(({ direction, phase }) => {
        const town = window.__game.scene.keys.OnlineTownScene;
        const actor = town.actors.get('qa');
        const view = actor?.renderer.characterRig;
        return actor?.weapon?.key === 'w_wind_sss' && actor.weapon.starred && view?.image.visible && view.visual?.options.grip &&
          view.look?.arms.profileArm?.[direction] &&
          view.signature.includes(`|${direction}|${phase}|`) && !actor.renderer.weapon.visible;
      }, { direction, phase }, { timeout: 3500 });
    } catch (error) {
      const pose = await page.evaluate(() => window.__game.scene.keys.OnlineTownScene.actors.get('qa')?.renderer.characterRig.signature);
      throw new Error(`Expected ${direction} ${phase} with a composed wind sword, observed ${pose}`, { cause: error });
    }
  }

  for (const direction of ['right', 'left']) {
    await Promise.all([
      assertComposed(direction, 'walk'),
      page.evaluate(dir => {
        const town = window.__game.scene.keys.OnlineTownScene;
        return town.action('move', { x: town.player.x + (dir === 'right' ? 1 : -1), y: town.player.y });
      }, direction),
    ]);
    await assertComposed(direction, 'idle');
    if (direction === 'right' && process.env.CAPTURE_FIXED_WIND) {
      await page.screenshot({ path: process.env.CAPTURE_FIXED_WIND });
    }
    await Promise.all([
      assertComposed(direction, 'attack'),
      page.evaluate(dir => {
        const town = window.__game.scene.keys.OnlineTownScene;
        town.showTrainingHit({ character_id: 'qa', dir, damage: 0, action_kind: 'attack',
          weapon_key: 'star_w_wind_sss', origin_x: town.player.x, origin_y: town.player.y, hit_target: false });
      }, direction),
    ]);
    await assertComposed(direction, 'idle');
  }
  assert.deepEqual(errors, []);
  console.log('PASS: Dawn armor and starred wind sword share the same grip in both profiles across idle, walk and attack.');
} finally {
  await browser.close();
}
