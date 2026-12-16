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
const summit = await Promise.all(["7-wind","8-light","9-water","10-twin","11-spore","12-sand","13-wreck","14-gear","15-tempest","16-root","17-rose","18-mirror","19-rift","20-scales","21-steam","22-aurora","23-torrent","24-cinder","25-chime","26-abyss","27-solar","28-blizzard","29-umbra","30-prism"].map(async id => {
  const file = new URL('../src/online/adventure/floor' + id + '.json', import.meta.url);
  const {floor, spawn} = JSON.parse(await readFile(file, 'utf8'));
  return dungeon(floor, spawn);
}));
const town = { area: 'town' };
const firstFloor = dungeon(1, maps[0].spawn);
const boss = dungeon(1, maps[0].boss.pads[0], 'vesper');
const inn = { area: 'inn', position: { x: 7, y: 8 }, house: 'adventurers-inn', width: 15, height: 10 };
const catalog = JSON.parse(await readFile(new URL('../src/online/furnishings.json', import.meta.url), 'utf8'));
const houses = [[1, 10, 9], [5, 14, 12], [9, 24, 18]].map(([tier, width, height]) => ({
  area: 'house-' + tier, tier, width, height, house: 'qa-house-' + tier,
  position: { x: Math.floor(width / 2), y: height - 3 },
}));
const interiors = houses.map(h => h.area);
const furniture = [
  'bed', 'bed-luxe', 'desk', 'desk-luxe', 'desk-chair', 'bookcase', 'crystal', 'plant', 'sofa', 'piano', 'rug', 'exit',
  ...catalog.map(item => item.key),
];
const itinerary = [
  firstFloor, boss, firstFloor,
  ...maps.slice(1).map((map, index) => dungeon(index + 2, map.spawn)),
  dungeon(6, JSON.parse(await readFile(new URL("../src/online/adventure/floor6-sakura.json",import.meta.url),"utf8")).spawn), ...summit, town, inn, town, ...houses.flatMap(h => [h, town]),
];
const resident = {
  ...Object.fromEntries(Array.from({length: 12}, (_, i) => ['house' + i, ['town']])),
  'estate-gardens': ['town'],
  online_training_barrel: ['town'],
  inn_interior: ['inn'],
  inn_patron: ['inn'],
  ...Object.fromEntries(houses.map(h => ['room-' + h.tier, [h.area]])),
  ...Object.fromEntries(furniture.map(key => ['home-' + key, interiors])),
  ...Object.fromEntries(summit.flatMap(({floor, area}) => [
    ['deep-rail-' + floor, [area]],
    ...['tiles', 'arena', 'sky', 'prop', 'event', 'column'].map(name => ['elemental' + floor + '_' + name, [area]]),
  ])),
  housing_floor: [],
  housing_furniture: [],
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
        temporary: Object.keys(scene.textures.list).filter(k=>k.startsWith("lazy_")).length,
        keys: textureKeys.filter(key => scene.textures.exists(key)),
        sharedReused: shared.every((key, index) => scene.textures.get(key) === sharedAssets[index]),
        missingImages: missingImages(scene.children.list),
        objects: scene.children.length,
        textures: textures.length,
        rgbaMiB: Math.round(pixels * 4 / (1024 * 1024)),
        updateListeners: scene.events.listenerCount('postupdate'),
        furnitureListeners: scene.events.listeners('update').filter(listener => listener.name === 'refresh').length,
      };
    };
    const results = [report('town')];
    for (const { area, floor, position, house, width, height, tier } of itinerary) {
      const state = structuredClone(initial);
      const now = Date.now();
      state.serverTime = now;
      state.clockReceivedAt = performance.now();
      state.active.location = floor ? 'dungeon' : tier ? 'house' : house ? area : 'town';
      if (position) Object.assign(state.players[0], position);
      if (house) {
        state.house = {
          id: house, name: 'Fixture interior', width, height, tier: tier ?? 1,
          furnishings: tier ? [
            {id: 'placed', key: 'dragon', x: 4, y: 5},
            {id: 'stored', key: 'harp', x: null, y: null},
          ] : [],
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
      if (tier) {
        const live = key => scene.children.list.filter(o => o.texture?.key === key);
        if (live('room-' + tier).length !== 1 || live('home-crystal').length !== 1 ||
            live('home-dragon').length !== 1 || live('home-harp').length !== 0) {
          throw new Error(area + ' did not display its own interior and placed items');
        }
        // Mirror a remote poll: relocate, store, then restore. No stale sprite or shadow should remain.
        const count = scene.children.length;
        const placed = live('home-dragon')[0];
        const x = placed.x;
        const items = scene.packet.house.furnishings;
        const refresh = async (x, y) => {
          scene.packet.house.furnishings = [{ ...items[0], x, y }, items[1]];
          await nextFrame();
          await nextFrame();
        };
        await refresh(5, 5);
        if (live('home-dragon').length !== 1 || live('home-dragon')[0].x === x || scene.children.length !== count)
          throw new Error(area + ' did not replace the moved item');
        await refresh(null, null);
        if (live('home-dragon').length !== 0 || scene.children.length !== count - 2)
          throw new Error(area + ' retained the stored sprite or its shadow');
        await refresh(4, 5);
        if (live('home-dragon').length !== 1 || scene.children.length !== count)
          throw new Error(area + ' did not restore the displayed furniture');
      }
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
      assert.equal(report.furnitureListeners, previous.furnitureListeners, `${report.area} does not accumulate furniture listeners`);
      assert.equal(report.objects, previous.objects, `${report.area} does not accumulate game objects`);
    } else firstVisit.set(report.area, report);
  }
  assert.equal(title.temporary,0,"no pending equipment textures after shutdown");
  assert.equal(reports.at(-1).textures, reports.at(-1 - itinerary.length).textures,
    'returning to town after another round does not accumulate textures');
  console.log('PASS: repeated town, all three house tiers, furniture updates, inn, dungeon floors 1 through 30 and Vesper transitions plus title reentry');
} finally {
  await browser.close();
}
