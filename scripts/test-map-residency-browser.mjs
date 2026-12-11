import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5901';
const origin = `http://localhost:${port}`;
const names = ['maze', 'snow', 'magma', 'storm', 'dark'];
const maps = await Promise.all(names.map(async (name, index) => {
  const file = new URL(`../src/online/adventure/floor${index + 1}-${name}.json`, import.meta.url);
  return JSON.parse(await readFile(file, 'utf8'));
}));
const dungeon = (floor, position, area = `floor-${floor}`) => ({ area, floor, position });
const town = { area: 'town' };
const firstFloor = dungeon(1, maps[0].spawn);
const boss = dungeon(1, maps[0].boss.pads[0], 'vesper');
const inn = { area: 'inn', position: { x: 7, y: 8 }, house: 'adventurers-inn', width: 15, height: 10 };
const house = { area: 'house', position: { x: 6, y: 7 }, house: 'qa-house', width: 13, height: 9 };
const itinerary = [
  firstFloor, boss, firstFloor,
  ...maps.slice(1).map((map, index) => dungeon(index + 2, map.spawn)),
  town, inn, town, house, town,
];
const resident = {
  house0: ['town'],
  online_training_barrel: ['town'],
  inn_interior: ['inn'],
  inn_patron: ['inn'],
  housing_floor: ['house'],
  housing_furniture: ['house'],
  maze_floor: ['floor-1', 'vesper'],
  'vesper-arena-emblem': ['vesper'],
  snow_ice_rock: ['floor-2'],
  magma_wall: ['floor-3'],
  storm_fog_clouds: ['floor-4'],
  dark_fog: ['floor-5'],
};
const shared = ['online_npcs_v1', 'adventure_props', 'w_iron_dagger'];
const textureKeys = [...Object.keys(resident), ...shared];

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (new URL(response.url()).origin === origin && response.status() >= 400) {
      errors.push(`${response.status()} ${response.url()}`);
    }
  });
  await page.route('**/*', route => {
    const request = route.request();
    return new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method())
      ? route.continue() : route.abort();
  });
  await page.goto(`${origin}/rig-check.html?mute=1&mobile=0`);
  await page.waitForFunction(() => {
    const scene = window.__game?.scene.keys.OnlineTownScene;
    return scene?.preview && scene.sys.isActive() && scene.actors.has('qa') &&
      !scene.busy && scene.game.config.audio.noAudio;
  }, null, { timeout: 60_000 });

  const { reports, title, reentry } = await page.evaluate(async ({ itinerary, textureKeys, shared }) => {
    const { OnlineTownScene: scene, TitleScene } = window.__game.scene.keys;
    const initial = structuredClone(scene.packet);
    const sharedAssets = shared.map(key => scene.textures.get(key));
    const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
    function missingImages(objects) {
      return objects.flatMap(object => {
        if (!object.visible) return [];
        if (object.texture?.key === '__MISSING') return [object.name || object.type];
        return Array.isArray(object.list) ? missingImages(object.list) : [];
      });
    }
    async function until(ready, failure) {
      const deadline = performance.now() + 20_000;
      while (!ready()) {
        if (performance.now() > deadline) throw new Error(failure);
        await nextFrame();
      }
    }
    const report = area => {
      const textures = Object.values(scene.textures.list);
      const pixels = textures.flatMap(texture => texture.source ?? [])
        .reduce((sum, source) => sum + source.width * source.height, 0);
      return {
        area,
        keys: textureKeys.filter(key => scene.textures.exists(key)),
        sharedReused: shared.every((key, index) => scene.textures.get(key) === sharedAssets[index]),
        missingImages: missingImages(scene.children.list),
        objects: scene.children.length,
        textures: textures.length,
        rgbaMiB: Math.round(pixels * 4 / (1024 * 1024)),
        updateListeners: scene.events.listenerCount('postupdate'),
      };
    };
    const results = [report('town')];
    for (const { area, floor, position, house, width, height } of itinerary) {
      const state = structuredClone(initial);
      const now = Date.now();
      state.serverTime = now;
      state.clockReceivedAt = performance.now();
      state.active.location = floor ? 'dungeon' : house ? area : 'town';
      if (position) Object.assign(state.players[0], position);
      if (house) {
        state.house = {
          id: house, name: 'Fixture interior', width, height, tier: 1,
          ownerId: state.active.id, ownerName: state.active.name, mine: true,
          allowFriends: false, allowGuild: false, ...position,
        };
      }
      if (floor) {
        state.adventure = {
          id: 'qa-room', name: 'Fixture adventure', creator: true, status: 'active', inside: true,
          floor, ...position, members: [],
          snapshot: {
            version: 1, enemies: [], keys: [], opened: [], discovered: [], tick: 0, seq: 0,
            telegraphs: [], events: [], stairs: false, trapDisabled: true, messages: [], effectPanels: [],
            bossEncounter: { phase: 'waiting', at: now },
          },
        };
      }
      const generation = scene.generation;
      scene.packet = state;
      scene.drawPlayers();
      await until(() => scene.generation !== generation && !scene.busy && scene.sys.isActive() &&
        Boolean(scene.adventureView) === Boolean(floor), `Transition to ${area} did not finish`);
      await nextFrame();
      await nextFrame();
      results.push(report(area));
    }

    scene.scene.stop('OnlineUIScene');
    scene.scene.start('TitleScene');
    await until(() => TitleScene.sys.isActive() && !scene.sys.isActive(), 'Return to title did not finish');
    const title = report('title');
    TitleScene.scene.start('OnlineTownScene', { state: initial, preview: true });
    await until(() => scene.sys.isActive() && !scene.busy && scene.actors.has('qa'), 'Reentry from title did not finish');
    await nextFrame();
    return { reports: results, title, reentry: report('town') };
  }, { itinerary: [...itinerary, ...itinerary], textureKeys, shared });

  console.log(JSON.stringify(reports.map(({ area, objects, textures, rgbaMiB, updateListeners }) =>
    ({ area, objects, textures, rgbaMiB, updateListeners }))));
  assert.deepEqual(errors, [], 'no browser exceptions or missing files during transitions');

  const firstVisit = new Map();
  for (const report of [...reports, title, reentry]) {
    const expected = textureKeys.filter(key => shared.includes(key) || resident[key]?.includes(report.area));
    assert.deepEqual(report.keys, expected, `${report.area} retains only its own and shared assets`);
    assert.ok(report.sharedReused, `${report.area} reuses the shared assets`);
    assert.deepEqual(report.missingImages, [], `${report.area} has no missing images in its display list`);
    const previous = firstVisit.get(report.area);
    if (previous) {
      assert.equal(report.updateListeners, previous.updateListeners, `${report.area} does not accumulate listeners`);
      assert.equal(report.objects, previous.objects, `${report.area} does not accumulate game objects`);
    } else firstVisit.set(report.area, report);
  }
  assert.equal(reports.at(-1).textures, reports.at(-1 - itinerary.length).textures,
    'returning to town after another round does not accumulate textures');
  console.log('PASS: repeated town, housing, inn, dungeon floors and Vesper transitions plus title reentry');
} finally {
  await browser.close();
}
