import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const origin = 'http://localhost:' + (process.argv[2] ?? '5891');
const armors = process.argv[3] ? [process.argv[3]] : ['crimson', 'aqua'];
const weapon = 'w_longsword_fire';
const shield = 's_iron_round';
const captures = process.env.VANGUARD_CAPTURE_DIR;
const directions = [['down', 0, 1], ['up', 0, -1], ['left', -1, 0], ['right', 1, 0]];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });

try {
  if (captures) await mkdir(captures, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  const art = new Set();
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    const path = new URL(response.url()).pathname;
    if (response.ok() && path.includes('-vanguard-v1/')) art.add(path);
  });
  await page.route('**/*', route => {
    const request = route.request();
    return new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method())
      ? route.continue() : route.abort();
  });
  await page.goto(origin + '/rig-check.html?mute=1&mobile=0');
  await page.waitForFunction(() => {
    const scene = window.__game?.scene.keys.OnlineTownScene;
    return scene?.preview && scene.sys.isActive() && scene.actors.has('qa') &&
      !scene.busy && scene.hud?.townUI && scene.game.config.audio.noAudio;
  });

  const town = () => window.__game.scene.keys.OnlineTownScene;
  const ready = async (key, gender, dir, pose) => {
    try {
      await page.waitForFunction(({ key, gender, dir, pose, weapon, shield }) => {
        const scene = window.__game.scene.keys.OnlineTownScene;
        const actor = scene.actors.get('qa');
        const rig = actor?.renderer.characterRig;
        return actor?.weapon?.key === weapon && actor.shield?.key === shield &&
          rig?.image.visible && rig.lookKey === gender + ':' + key + ':silver' &&
          rig.signature.includes('|' + shield + '|' + dir + '|' + pose + '|');
      }, { key, gender, dir, pose, weapon, shield }, { timeout: 6000 });
    } catch (error) {
      const setup = await page.evaluate(() => {
        const scene = window.__game.scene.keys.OnlineTownScene;
        const actor = scene.actors.get('qa');
        return { gear: scene.packet.active.gear, signature: actor?.renderer.characterRig.signature };
      });
      throw new Error(
        `Expected ${gender} ${key} ${dir} ${pose}, observed ${JSON.stringify(setup)}`,
        { cause: error },
      );
    }
  };
  const equip = async (key, gender) => {
    await page.evaluate(({ key, gender, weapon, shield }) => {
      const scene = window.__game.scene.keys.OnlineTownScene;
      const { active, players } = scene.packet;
      Object.assign(active.gear, {
        weapon: true, weapon_key: weapon, shield: true, shield_key: shield,
        armor: true, armor_key: key,
      });
      Object.assign(active, { gender, hair_color: 'silver' });
      Object.assign(active.equipment, { weapon: [weapon], shield: [shield], armor: [key] });
      Object.assign(players[0], { gender, hair_color: 'silver', weapon, shield, armor: key, dir: 'down' });
      scene.playerSignature = '';
      scene.syncPlayer();
      scene.drawPlayers();
    }, { key, gender, weapon, shield });
  };

  const hood = await page.evaluateHandle(town);
  async function hoodHue() {
    return hood.evaluate(scene => {
      const { image, frames } = scene.actors.get('qa').renderer.characterRig.look.body;
      const { sx, sy, cw } = frames[0];
      const pixels = image.getContext('2d').getImageData(sx + cw / 2 - 8, sy + 17, 16, 11).data;
      const channels = [0, 0, 0];
      let pixelsRead = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const [r, g, b, a] = pixels.subarray(i, i + 4);
        if (a < 180 || Math.max(r, g, b) - Math.min(r, g, b) < 16) continue;
        channels[0] += r;
        channels[1] += g;
        channels[2] += b;
        pixelsRead++;
      }
      return channels.map(channel => channel / Math.max(1, pixelsRead));
    });
  }

  for (const armor of armors) {
    for (const gender of ['male', 'female']) {
      for (const starred of [false, true]) {
        const key = (starred ? 'star_' : '') + armor;
        await equip(key, gender);
        await ready(key, gender, 'down', 'idle');
        const channels = await hoodHue();
        const dominant = armor === 'crimson' ? (starred ? 1 : 0) : (starred ? 0 : 2);
        assert.ok(channels[dominant] > Math.max(...channels.filter((_, i) => i !== dominant)) + 5,
          `${gender} ${key} hood has unexpected colors: ${channels.map(Math.round)}`);

        for (const [dir, dx, dy] of directions) {
          await Promise.all([
            ready(key, gender, dir, 'walk'),
            page.evaluate(({ dx, dy }) => {
              const scene = window.__game.scene.keys.OnlineTownScene;
              return scene.action('move', { x: scene.player.x + dx, y: scene.player.y + dy });
            }, { dx, dy }),
          ]);
          await ready(key, gender, dir, 'idle');
          if (captures && gender === 'male' && dir === 'up') {
            await page.screenshot({ path: join(captures, key + '-rear.png') });
          }
          await Promise.all([
            ready(key, gender, dir, 'attack'),
            page.evaluate(({ dir, weapon }) => {
              const scene = window.__game.scene.keys.OnlineTownScene;
              scene.showTrainingHit({
                character_id: 'qa', dir, damage: 0, action_kind: 'attack', weapon_key: weapon,
                origin_x: scene.player.x, origin_y: scene.player.y, hit_target: false,
              });
            }, { dir, weapon }),
          ]);
          await ready(key, gender, dir, 'idle');
        }
        assert.ok(art.has(`/assets/characters/${armor}-vanguard-v1/${armor}_${gender}.png`));
        console.log(`PASS: ${gender} ${key}, four directions with a sword and shield`);
      }
    }
  }

  await page.evaluate(armor => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    scene.packet.active.equipment.armor = armor.flatMap(key => [key, 'star_' + key]);
    scene.hud.townUI.open('inventory', 'armor');
  }, armors);
  for (const armor of armors) {
    const key = 'armor_' + armor;
    await page.waitForFunction(key => {
      const scene = window.__game.scene.keys.OnlineTownScene;
      return scene.textures.exists('star_' + key);
    }, key);
    const iconPixels = await page.evaluate(key => {
      const scene = window.__game.scene.keys.OnlineTownScene;
      return [key, 'star_' + key].map(texture => {
        const source = scene.textures.get(texture).getSourceImage();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 64;
        const frame = canvas.getContext('2d');
        frame.drawImage(source, 0, 0, 64, 64);
        const data = frame.getImageData(0, 0, 64, 64).data;
        return [...data];
      });
    }, key);
    assert.ok(iconPixels.every(pixels => pixels.some((value, i) => i % 4 === 3 && value > 200)));
    assert.notDeepEqual(iconPixels[0], iconPixels[1], `${key} has distinct normal and dyed icons`);
    assert.ok(art.has(`/assets/characters/${armor}-vanguard-v1/${key}.webp`));
  }
  if (captures) await page.screenshot({ path: join(captures, 'equipment-icons.png') });
  await hood.dispose();
  assert.deepEqual(errors, []);
  console.log('PASS: new armor atlases, all dye colors and their equipment icons');
} finally {
  await browser.close();
}
