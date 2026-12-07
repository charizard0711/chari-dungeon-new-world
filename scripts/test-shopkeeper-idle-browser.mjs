import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const origin = 'http://localhost:' + (process.argv[2] ?? '5828');
const portraits = [
  { id: 'housing_booth', slot: 0 },
  { id: 'merchant', slot: 1, standalone: true },
  { id: 'lottery', slot: 2 },
  { id: 'guide', slot: 3, standalone: true },
  { id: 'barber', slot: 4 },
  { id: 'estate', slot: 5 },
];
const cycle = 14_700;
const slotDuration = 2100;
const phases = [100, 320, 440, 560, 680, 800, 920, 1040, 1160, 1500];
const captures = process.env.SHOPKEEPER_SCREENSHOT_DIR;
if (captures) await mkdir(captures, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });

async function openTown(reducedMotion) {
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
  return { page, errors };
}

function sample(page, id, time, offscreen = false) {
  return page.evaluate(({ id, time, offscreen }) => {
    const game = window.__game;
    const town = game.scene.keys.OnlineTownScene;
    const camera = town.cameras.main;
    const npc = town.npcSprites.get(id)?.sprite;
    const fixture = npc ?? town.children.getAll().find(object => object.texture?.key === id);
    const portrait = town.children.getByName('shopkeeper-idle-' + id);
    if (!fixture) throw new Error(`Missing NPC or booth: ${id}`);
    camera.centerOn(offscreen ? -850 : fixture.x, offscreen ? -750 : fixture.y - fixture.displayHeight / 2);
    camera.preRender();
    game.step(time, 16);
    const { x, y, width, height } = fixture.getBounds();
    const canvas = game.canvas.getBoundingClientRect();
    const scaleX = canvas.width / game.scale.gameSize.width;
    const scaleY = canvas.height / game.scale.gameSize.height;
    const left = canvas.x + (camera.x + x - camera.scrollX) * scaleX;
    const top = canvas.y + (camera.y + y - camera.scrollY) * scaleY;
    return {
      registration: { x, y, width, height, frame: npc ? undefined : fixture.frame.name, depth: fixture.depth, rotation: fixture.rotation },
      present: !!(npc ?? portrait),
      visible: npc ? npc.texture.key !== 'online_npcs_v1' : portrait?.visible ?? false,
      frame: (npc ?? portrait)?.frame.name,
      interactive: !!portrait?.input?.enabled,
      clip: { x: left - 8, y: top - 8, width: width * scaleX + 16, height: height * scaleY + 16 },
    };
  }, { id, time, offscreen });
}

try {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const { page, errors } = await openTown(reducedMotion);
    try {
      if (reducedMotion === 'no-preference') {
        const schedule = await page.evaluate(async cycle => {
          const { npcGestureFrame } = await import('/src/online/npcPresentation.ts');
          const ids = ['housing_booth', 'merchant', 'lottery', 'guide', 'barber', 'estate'];
          const active = Object.fromEntries(ids.map(id => [id, 0]));
          let overlap = 0;
          for (let time = 0; time < cycle; time += 20) {
            const now = ids.filter(id => npcGestureFrame(id, time, 8) !== undefined);
            for (const id of now) active[id]++;
            overlap = Math.max(overlap, now.length);
          }
          return { active, overlap };
        }, cycle);
        assert.equal(schedule.overlap, 1, 'town NPCs gesture one at a time');
        assert.ok(Object.values(schedule.active).every(frames => frames >= 40 && frames <= 60),
          'each NPC moves briefly during the shared idle cycle');
      }
      const start = await page.evaluate(cycle => {
        const game = window.__game;
        const town = game.scene.keys.OnlineTownScene;
        game.loop.sleep();
        town.cameraFollow.stop();
        return (Math.ceil(town.time.now / cycle) + 1) * cycle;
      }, cycle);
      for (const [index, { id, slot, standalone = false }] of portraits.entries()) {
        const startSlot = start + index * cycle + slot * slotDuration;
        const parked = await sample(page, id, startSlot + phases[0]);
        assert.equal(parked.present, standalone || reducedMotion === 'no-preference', id + ' overlays honor reduced motion');
        assert.equal(parked.visible, false, id + ' rests in the original pose');
        if (captures && reducedMotion === 'no-preference') {
          await page.screenshot({ path: join(captures, id + '-rest.png'), clip: parked.clip });
        }

        const frames = new Set();
        let savedMotion = false;
        for (const phase of phases.slice(1)) {
          const view = await sample(page, id, startSlot + phase);
          assert.deepEqual(view.registration, parked.registration, id + ' retains its sprite position and registration');
          assert.equal(view.interactive, false, id + ' overlay never intercepts clicks');
          if (!view.visible) continue;
          assert.equal(reducedMotion, 'no-preference', id + ' honors reduced motion');
          frames.add(view.frame);
          if (captures && phase >= 680 && frames.size > 1 && !savedMotion) {
            await page.screenshot({ path: join(captures, id + '-gesture.png'), clip: parked.clip });
            savedMotion = true;
          }
        }
        if (reducedMotion === 'no-preference') {
          assert.ok(frames.size >= (id === 'merchant' ? 2 : 3), id + ' has several gesture poses');
        } else {
          assert.equal(frames.size, 0);
        }
        const recovered = await sample(page, id, startSlot + 1800);
        assert.equal(recovered.visible, false, id + ' returns to rest after the gesture');
        const offscreen = await sample(page, id, startSlot + cycle + 650, true);
        assert.equal(offscreen.visible, false, id + ' stays inactive outside the camera');
        if (id === 'merchant' && reducedMotion === 'no-preference') {
          const alternate = await sample(page, id, startSlot + cycle + 780);
          assert.equal(alternate.visible, true);
          assert.equal(frames.has(alternate.frame), false, 'merchant alternates between left and right glances');
          await sample(page, id, startSlot + cycle + 1800);
        }
      }

      if (reducedMotion === 'no-preference') {
        const point = await page.evaluate(() => {
          const game = window.__game, town = game.scene.keys.OnlineTownScene;
          const booth = town.children.getAll().find(object => object.texture?.key === 'barber');
          town.player.x = 7;
          town.player.y = 19;
          const camera = town.cameras.main;
          camera.centerOn(booth.x, booth.y - booth.displayHeight / 2);
          camera.preRender();
          game.loop.wake(true);
          const bounds = game.canvas.getBoundingClientRect();
          return {
            x: bounds.left + (camera.x + booth.x - camera.scrollX) * bounds.width / game.scale.gameSize.width,
            y: bounds.top + (camera.y + booth.y - booth.displayHeight * .24 - camera.scrollY) * bounds.height / game.scale.gameSize.height,
          };
        });
        if (process.env.SHOPKEEPER_SCREENSHOT) await page.screenshot({ path: process.env.SHOPKEEPER_SCREENSHOT });
        await page.mouse.click(point.x, point.y);
        await page.getByRole('dialog', { name: '南門の床屋' }).waitFor({ state: 'visible' });
      }
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  }
  console.log('PASS: intermittent gestures for six town NPCs, stationary booth interaction, off-screen culling, reduced motion.');
} finally {
  await browser.close();
}
