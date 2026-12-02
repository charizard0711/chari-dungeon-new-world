import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5371';
const baseline = process.argv.includes('--baseline');
const browser = await chromium.launch({ channel: 'chrome', headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 940 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://localhost:${port}/dark-floor-check.html?mute=1`);
  await page.waitForFunction(() => {
    const game = window.__game, scene = game?.scene.keys.OnlineTownScene;
    return scene?.preview && !scene.busy && scene.adventureView && game.config.audio.noAudio;
  }, null, { timeout: 45_000 });
  const stats = await page.evaluate(async () => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const initial = scene.packet.active, active = { ...initial, attackCooldownMs: 260,
      gear: { ...initial.gear, weapon: true, weapon_key: 'w_handgun_fire' },
      equipment: { ...initial.equipment, weapon: ['w_handgun_fire'] },
    };
    const me = { ...scene.packet.players[0], weapon: 'w_handgun_fire' };
    const allies = [[-1, -1], [1, -1], [2, 0], [0, 2], [-20, -10], [20, -11], [-15, -17], [14, -19]]
      .map(([dx, dy], i) => ({ ...me, x: me.x + dx, y: me.y + dy, character_id: 'shooter-' + i, name: '射手 ' + (i + 1) }));
    scene.packet = { ...scene.packet, active, players: [me, ...allies], trainingHits: [] };
    scene.syncPlayer();
    scene.drawPlayers();
    await sleep(400);
    let remoteRigCalls = 0, shownHits = 0, projectileCreates = 0, damageCreates = 0;
    const show = scene.showTrainingHit.bind(scene);
    scene.showTrainingHit = hit => { shownHits++; show(hit); };
    const image = scene.add.image.bind(scene.add), text = scene.add.text.bind(scene.add);
    scene.add.image = (...args) => {
      if (args[2] === 'online_bullet') projectileCreates++;
      return image(...args);
    };
    scene.add.text = (...args) => {
      if (args[3]?.color === '#ffe297') damageCreates++;
      return text(...args);
    };
    for (const remote of allies.slice(4)) {
      const renderer = scene.actors.get(remote.character_id).renderer;
      const update = renderer.update.bind(renderer);
      renderer.update = (...args) => { remoteRigCalls++; return update(...args); };
    }
    let seq = 0, last = 0, peakTweens = 0, peakObjects = 0;
    const frames = [];
    const sample = () => {
      const now = performance.now();
      if (last) frames.push(now - last);
      last = now;
      peakTweens = Math.max(peakTweens, scene.tweens.getTweens().length);
      peakObjects = Math.max(peakObjects, scene.children.length);
    };
    scene.events.on('postupdate', sample);
    const makeHit = (p, i) => ({
      id: ++seq, character_id: p.character_id, damage: 12 + i % 5, dir: 'down', weapon_key: 'w_handgun_fire',
      origin_x: p.x, origin_y: p.y, action_kind: 'attack', hit_target: true, hit_tiles: [{ x: p.x, y: p.y + 1 }],
    });
    const buffer = [];
    for (let i = 0; i < 24; i++) {
      buffer.push(...[me, ...allies].map(p => makeHit(p, i)));
      scene.packet.trainingHits = buffer.slice(-30);
      scene.drawPlayers();
      await sleep(260);
    }
    scene.events.off('postupdate', sample);
    const lastHits = scene.packet.trainingHits;
    const beforeReplay = shownHits;
    scene.packet.trainingHits = [];
    scene.renderTownEvents();
    scene.packet.trainingHits = lastHits;
    scene.renderTownEvents();
    const replayed = shownHits - beforeReplay;
    await sleep(950);
    const lingeringFeedback = scene.children.list.filter(object =>
      (object.name === 'online-shot' || object.name === 'online-damage-number') && object.visible).length;
    frames.sort((a, b) => a - b);

    scene.showTrainingHit(makeHit(me, 0));
    const firstImpactDue = scene.combatImpactUntil;
    await sleep(40);
    scene.showTrainingHit(makeHit(allies[0], 1));
    const continuedVolleyMovedImpact = scene.combatImpactUntil > firstImpactDue;
    await sleep(150);
    const expiredImpactHold = !scene.combatImpactUntil || scene.time.now >= scene.combatImpactUntil;
    const requests = [];
    scene.registry.set('townTestTransport', async (action, payload) => {
      requests.push({ action, at: performance.now() });
      await sleep(110);
      return { ...scene.packet, trainingHits: [{
        ...makeHit(me, 2), dir: payload.dir,
      }] };
    });
    const end = performance.now() + 1450;
    while (performance.now() < end) {
      void scene.performAttack('down');
      await sleep(15);
    }
    await sleep(200);
    scene.registry.remove('townTestTransport');
    return {
      frameP95Ms: Math.round(frames[Math.floor(frames.length * .95)] * 10) / 10,
      framesOver34Ms: frames.filter(n => n > 34).length,
      peakTweens, peakObjects, remoteRigCalls, projectileCreates, damageCreates, replayed, lingeringFeedback,
      requestCount: requests.length, requestGaps: requests.slice(1).map((r, i) => Math.round(r.at - requests[i].at)),
      continuedVolleyMovedImpact, expiredImpactHold, allAttack: requests.every(r => r.action === 'attack'),
    };
  }, null);
  assert.deepEqual(errors, []);
  if (!baseline) {
    assert.equal(stats.replayed, 0, 'empty snapshots must not rewind the combat cursor');
    assert.equal(stats.remoteRigCalls, 0, 'off-camera rigs must not render');
    assert.equal(stats.continuedVolleyMovedImpact, false, 'overlapping shots must not postpone earlier HP feedback');
    assert.equal(stats.expiredImpactHold, true);
    assert.equal(stats.lingeringFeedback, 0, 'pooled feedback is hidden when expired');
    assert.ok(stats.projectileCreates > 0 && stats.projectileCreates <= 16);
    assert.ok(stats.damageCreates > 0 && stats.damageCreates <= 20);
    assert.ok(stats.requestCount >= 3 && stats.allAttack && stats.requestGaps.every(gap => gap >= 245));
  }
  console.log(JSON.stringify({ build: baseline ? 'baseline' : 'updated', ...stats }));
} finally {
  await browser.close();
}
