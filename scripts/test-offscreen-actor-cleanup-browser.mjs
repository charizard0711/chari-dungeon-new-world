import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5778';
const baseline = process.argv.includes('--baseline');
const origin = `http://localhost:${port}`;
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 940 } });
  const page = await context.newPage();
  const errors = [], external = [];
  page.on('pageerror', error => errors.push(error.message));
  await context.route('**/*', route => {
    const request = route.request();
    if (new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method())) return route.continue();
    external.push(request.url());
    return route.abort();
  });
  await page.goto(`${origin}/dark-floor-check.html?mute=1&clean=1`);
  await page.waitForFunction(() => {
    const scene = window.__game?.scene.keys.OnlineTownScene;
    return scene?.preview && !scene.busy && scene.adventureView && scene.game.config.audio.noAudio;
  }, null, { timeout: 60_000 });

  const result = await page.evaluate(async () => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const players = scene.packet.players;
    const self = players.find(player => player.character_id === scene.packet.active.id);
    const remote = { ...self, character_id: 'off-camera-test-player', name: 'Off-camera test', x: self.x + 25, y: self.y };
    const frame = () => new Promise(resolve => scene.events.once('postupdate', resolve));
    const resources = () => ({
      textures: Object.keys(scene.textures.list).filter(key => key.startsWith('character-rig-v6-')).length,
      rigImages: scene.children.list.filter(node => node.texture?.key.startsWith('character-rig-v6-')).length,
      updateListeners: scene.events.listenerCount('postupdate'),
    });
    await frame();
    const before = resources();
    const cycles = 24;
    for (let cycle = 0; cycle < cycles; cycle++) {
      scene.packet.players = [...players, remote];
      scene.drawPlayers();
      await frame();
      const actor = scene.actors.get(remote.character_id);
      if (!actor?.culled || actor.renderer.characterRig.image.visible) throw new Error('Fixture player must remain off-camera');
      scene.packet.players = players;
      scene.drawPlayers();
      if (scene.actors.has(remote.character_id)) throw new Error('Departed fixture player still in the roster');
      await frame();
    }
    const afterOffscreen = resources();

    // A visible player binds a body to its rig before leaving. Test that path too.
    scene.packet.players = [...players, { ...remote, x: self.x + 1 }];
    scene.drawPlayers();
    await frame();
    const visibleActor = scene.actors.get(remote.character_id);
    if (!visibleActor || visibleActor.culled) throw new Error('Visible cleanup fixture must be on-camera');
    scene.packet.players = players;
    scene.drawPlayers();
    await frame();
    return { cycles, before, afterOffscreen, afterVisible: resources() };
  });

  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  assert.deepEqual(result.afterVisible, result.afterOffscreen, 'a departing visible player releases its resources');
  const expected = baseline ? Object.fromEntries(Object.entries(result.before).map(([key, count]) => [key, count + result.cycles])) : result.before;
  assert.deepEqual(result.afterOffscreen, expected, 'a departing off-camera player releases its unbound rig');
  console.log(JSON.stringify({ baseline, ...result }));
} finally {
  await browser.close();
}
