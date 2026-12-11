import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = 'http://localhost:' + (process.argv[2] ?? '5902');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });

async function run(scenario) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  try {
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const request = route.request();
      return new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method())
        ? route.continue() : route.abort();
    });
    await page.goto(origin + '/rig-check.html?mute=1&mobile=0');
    await page.waitForFunction(() => {
      const scene = window.__game?.scene.keys.OnlineTownScene;
      return scene?.preview && scene.actors.has('qa') && !scene.busy && scene.game.config.audio.noAudio;
    }, null, { timeout: 45_000 });

    const result = await page.evaluate(async scenario => {
      const { online } = await import('/src/online/api.ts');
      const scene = window.__game.scene.keys.OnlineTownScene;
      const fresh = structuredClone(scene.packet);
      fresh.active.location = 'town';
      fresh.friends = [{ id: 'friend', name: 'Incoming', incoming: true, status: 'pending', online: true }];
      const room = { id: 'saved-room', name: 'Saved adventure', floor: 1, x: 49, y: 77, inside: false,
        members: [], snapshot: { enemies: [], keys: ['amber'], opened: [], stairs: false, messages: [],
          events: [], telegraphs: [], trapDisabled: true, tick: 0, seq: 0, version: 1 } };
      const guildRequests = [{ id: 'request', guildId: 'guild', guildName: 'Guild', characterId: 'friend',
        name: 'Incoming', kind: 'invite', incoming: true }];
      Object.assign(fresh, { guildRequests, adventure: null });
      const calls = [];
      let mode = scenario === 'legacy' ? 'missing' : 'fresh';
      let releaseResponse;
      const ok = data => ({ data, error: null });
      const townResponse = () => ({ characterId: fresh.active.id, players: fresh.players, messages: [], trainingHits: [] });
      const pollCount = () => calls.filter(call => call === 'online_world:poll').length;
      const wait = async condition => {
        const deadline = performance.now() + 9000;
        while (!condition()) {
          if (performance.now() >= deadline) throw Error(`Timed out in ${mode}: ${calls.join(', ')}`);
          await new Promise(requestAnimationFrame);
        }
      };

      online.rpc = (name, args) => ({ abortSignal: async () => {
        calls.push(name + (args?.action ? ':' + args.action : ''));
        if (name === 'online_town_live') return ok(townResponse());
        if (name === 'online_town_walk') {
          Object.assign(fresh.players[0], args.payload.steps.at(-1));
          return ok({ ...townResponse(), walkBatch: { accepted: args.payload.steps.length, stopped: false } });
        }
        if (name === 'online_town_metadata') {
          if (mode === 'missing') return { data: null, error: { code: 'PGRST202' } };
          if (mode === 'shifted') return ok({ worldChanged: true });
          if (mode === 'deferred') return ok({ pollDeferred: true });
          if (mode === 'slow') return new Promise(resolve => {
            const stalePlayer = { ...fresh.players[0] };
            releaseResponse = () => resolve(ok({ ...fresh, friends: [], players: [stalePlayer] }));
          });
          return ok(fresh);
        }
        if (name === 'online_world' && args.action === 'poll') {
          if (mode !== 'shifted') return ok({ ...fresh, adventure: room });
          return ok({ ...fresh, active: { ...fresh.active, location: 'dungeon' },
            players: [{ ...fresh.players[0], x: room.x, y: room.y }], adventure: { ...room, inside: true } });
        }
        if (name === 'online_combat_pulse') return ok({ deferred: true });
        return ok({});
      }});

      const makeRefreshDue = () => { scene.lastWorldSnapshotAt = performance.now() - 5000; };
      const metadataCount = () => calls.filter(call => call === 'online_town_metadata').length;
      const previousPosition = fresh.players[0].x;
      scene.packet = scene.confirmedPacket = { ...fresh, friends: [], guildRequests: [], adventure: room };
      scene.preview = false;
      try {
        makeRefreshDue();
        await wait(() => scene.packet.friends?.length === 1 && !scene.pollBusy);
        const refreshedTown = { pollCount: pollCount(), room: scene.packet.adventure,
          guildBadge: scene.packet.guildRequests?.length };
        if (scenario === 'legacy') {
          makeRefreshDue();
          await wait(() => pollCount() >= 2 && !scene.pollBusy);
          return { ...refreshedTown, metadataCount: metadataCount(), legacyPolls: pollCount() };
        }

        mode = 'deferred';
        makeRefreshDue();
        await wait(() => metadataCount() >= 2 && !scene.pollBusy);
        const pollsAfterDeferred = pollCount();
        mode = 'slow';
        await wait(() => releaseResponse);
        await scene.action('move', { x: previousPosition + 1, y: fresh.players[0].y });
        releaseResponse();
        await wait(() => !scene.pollBusy);
        const survivedLateReply = scene.packet.friends.length === 1 && scene.packet.players[0].x === previousPosition + 1;

        mode = 'shifted';
        makeRefreshDue();
        await wait(() => scene.adventureView && scene.sceneFloor === 1);
        return { ...refreshedTown, pollsAfterDeferred, survivedLateReply,
          compactWalks: calls.filter(call => call === 'online_town_walk').length,
          shiftedPolls: pollCount(), resumedKeys: scene.packet.adventure?.snapshot.keys };
      } finally {
        scene.preview = true;
      }
    }, scenario);
    assert.deepEqual(errors, []);
    return result;
  } finally {
    await page.close();
  }
}

try {
  const current = await run('current');
  assert.deepEqual(current, { pollCount: 0, room: null, guildBadge: 1, pollsAfterDeferred: 0,
    survivedLateReply: true, compactWalks: 1, shiftedPolls: 1, resumedKeys: ['amber'] });
  const legacy = await run('legacy');
  assert.deepEqual(legacy, { pollCount: 1, room: null, guildBadge: 1, metadataCount: 1, legacyPolls: 2 });
  console.log('PASS lightweight town synchronization, deferred and legacy polls, movement and saved floor recovery');
} finally {
  await browser.close();
}
