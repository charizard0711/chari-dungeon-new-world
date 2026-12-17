import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { makeHousingDb } from './housing-test-db.mjs';

const origin = 'http://localhost:' + (process.argv[2] ?? '5914');
const tileSize = 48;
const user = randomUUID();
const { db, login, rpc } = await makeHousingDb();
const calls = [];
let browser;

const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const adjacent = ({ x, y }) => [{ x, y: y + 1 }, { x: x + 1, y }, { x, y: y - 1 }, { x: x - 1, y }];

async function pollAt(characterId, cell) {
  await db.query("update online_adventure_members set x=$2,y=$3,dir='up' where character_id=$1",
    [characterId, cell.x, cell.y]);
  await db.query("update online_presence set location='dungeon',seen_at=clock_timestamp() where character_id=$1", [characterId]);
  return rpc('poll');
}

async function updateScene(page, state) {
  await page.evaluate(state => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    scene.scene.restart({ state: { ...state, clockReceivedAt: performance.now(), clockLatencyMs: 0 }, preview: true });
  }, state);
  await page.waitForFunction(({ id, x, y }) => {
    const scene = window.__game?.scene.keys.OnlineTownScene;
    return scene?.preview && !scene.busy && scene.adventureView && scene.game.config.audio.noAudio &&
      scene.hud?.overlayMode === 'none' && scene.packet.adventure?.id === id && scene.player?.x === x && scene.player?.y === y;
  }, state.adventure);
}

async function assertArt(page, name, texture) {
  try {
    await page.waitForFunction(({ name, texture }) => {
      const scene = window.__game?.scene.keys.OnlineTownScene;
      const part = scene?.children.getByName(name);
      return !!part?.visible && (!texture || part.texture.key === texture) &&
        scene.cameras.main.worldView.contains(part.x, part.y);
    }, { name, texture }, { timeout: 8000 });
  } catch (error) {
    const state = await page.evaluate(name => {
      const scene = window.__game?.scene.keys.OnlineTownScene;
      const part = scene?.children.getByName(name);
      const player = scene?.player;
      const camera = scene?.cameras.main.worldView;
      return { event: scene?.sideEvent?.kind, floor: scene?.sceneFloor,
        player: player && { x: player.x, y: player.y }, camera,
        part: part && { x: part.x, y: part.y, visible: part.visible, texture: part.texture.key } };
    }, name);
    throw Error(`${name} did not display ${texture} in the game viewport: ${JSON.stringify(state)}`, { cause: error });
  }
}

async function clickCell(page, cell, button = 'left') {
  const point = await page.evaluate(({ cell, tileSize }) => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const camera = scene.cameras.main;
    const canvas = scene.game.canvas.getBoundingClientRect();
    const worldOrigin = camera.getWorldPoint(0, 0), worldUnit = camera.getWorldPoint(100, 100);
    const x = (cell.x + .5) * tileSize, y = (cell.y + .5) * tileSize;
    return {
      x: canvas.x + (x - worldOrigin.x) * 100 / (worldUnit.x - worldOrigin.x) * canvas.width / scene.scale.width,
      y: canvas.y + (y - worldOrigin.y) * 100 / (worldUnit.y - worldOrigin.y) * canvas.height / scene.scale.height,
    };
  }, { cell, tileSize });
  await page.mouse.click(point.x, point.y, { button });
}

async function waitForPosition(page, cell) {
  await page.waitForFunction(({ x, y }) => {
    const player = window.__game?.scene.keys.OnlineTownScene?.confirmedPacket?.adventure;
    return player?.x === x && player.y === y;
  }, cell, { timeout: 8000 });
}

try {
  await db.query('insert into auth.users values($1)', [user]);
  await login(user);
  const created = await rpc('create_character', { name: 'Wall QA', gender: 'male' });
  const characterId = created.characters[0].id;
  await rpc('join', { character_id: characterId });
  await db.query('update online_presence set x=4,y=10 where character_id=$1', [characterId]);
  const createdRoom = await rpc('room_board_create');
  const roomId = createdRoom.adventure.id;
  await db.query(`update online_adventure_rooms set snapshot = snapshot || '{"enemies":[],"telegraphs":[]}' where id=$1`, [roomId]);
  const initial = await rpc('poll');
  assert.equal(initial.sideEvent?.kind, 'A');
  const { wall, reward } = initial.sideEvent.layout.nodes;
  const plan = (await db.query("select data from online_adventure_config where id='floor1'")).rows[0].data;
  const locked = initial.sideEvent.layout.blocked;
  const ground = ({ x, y }) => plan.rows[y]?.[x] === '.';
  const wallSide = adjacent(wall).filter(p => ground(p) && !locked.some(q => distance(p, q) === 0))
    .sort((a, b) => distance(a, plan.spawn) - distance(b, plan.spawn))[0];
  const rewardSide = adjacent(reward).filter(ground).sort((a, b) => distance(a, wall) - distance(b, wall))[0];
  assert.ok(wallSide && rewardSide, 'the event layout has reachable neighboring cells');
  const initialScene = await pollAt(characterId, wallSide);

  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  const errors = [], externalRequests = [], badResponses = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.url().startsWith(origin + '/') && response.status() >= 400) badResponses.push(response.url());
  });
  await page.route('**/*', route => {
    const request = route.request();
    if (new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method())) return route.continue();
    externalRequests.push(new URL(request.url()).origin);
    return route.abort();
  });
  await page.exposeFunction('privateSideEventRpc', async (name, args) => {
    try {
      calls.push([name, args]);
      if (name === 'online_world') return { data: await rpc(args.action, args.payload), error: null };
      if (name === 'online_dungeon_walk') {
        const moved = await db.query('select public.online_dungeon_walk($1) as data', [JSON.stringify(args.payload)]);
        return { data: moved.rows[0].data, error: null };
      }
      assert.equal(name, 'online_side_events');
      const response = await db.query('select public.online_side_events($1,$2) as data',
        [args.action, JSON.stringify(args.payload ?? {})]);
      return { data: response.rows[0].data, error: null };
    } catch (error) {
      return { data: null, error: { code: error.code, message: error.message } };
    }
  });

  await page.goto(origin + '/snow-floor-check.html?mute=1&clean=1');
  await page.waitForFunction(() => window.__game?.scene.keys.OnlineTownScene?.adventureView, null, { timeout: 45_000 });
  await page.evaluate(async () => {
    const { online } = await import('/src/online/api.ts');
    online.rpc = (name, args) => ({ abortSignal: () => window.privateSideEventRpc(name, args) });
  });
  await updateScene(page, initialScene);
  // Exercise the compact gameplay transport with timers still paused in the preview.
  await page.evaluate(() => Object.defineProperty(window.__game.scene.keys.OnlineTownScene, 'confirmedDungeonWalk', { value: true }));
  const absent = name => page.evaluate(name => !window.__game.scene.keys.OnlineTownScene.children.getByName(name)?.visible, name);
  await assertArt(page, 'side-event-wall', 'side-event-art-wall-0');
  assert.ok(await absent('side-event-reward'), 'the chest is hidden when the wall is intact');
  const wallBlocked = () => page.evaluate(({ x, y }) => window.__game.scene.keys.OnlineTownScene.blocked(x, y), wall);
  assert.ok(await wallBlocked(), 'closed wall blocks moving into the tile');
  for (const texture of ['side-event-art-wall-1', 'side-event-art-wall-2', 'side-event-art-wall-open']) {
    await clickCell(page, wall, 'right');
    await assertArt(page, 'side-event-wall', texture);
    if (texture !== 'side-event-art-wall-open') {
      assert.ok(await absent('side-event-reward'), 'the first two hits keep the chest hidden');
      assert.ok(await wallBlocked());
      await page.waitForFunction(()=>window.__game.scene.keys.OnlineTownScene.canAttack(),null,{timeout:3000});
    }
  }
  assert.equal(calls.filter(([name, args]) => name === 'online_side_events' && args.action === 'strike').length, 3);
  assert.equal(await wallBlocked(), false);
  await clickCell(page, rewardSide);
  try {
    await waitForPosition(page, rewardSide);
  } catch (error) {
    const failure = await page.evaluate(() => {
      const scene = window.__game?.scene.keys.OnlineTownScene;
      const position = scene?.confirmedPacket?.adventure;
      return { current: position && { x: position.x, y: position.y }, log: scene?.logHistory?.at(-1),
        destination: scene?.destination, hover: scene?.adventureHover };
    });
    throw Error(`Could not enter the wall opening: ${JSON.stringify({ wall, wallSide, rewardSide, ...failure,
      commands: calls.map(([name, args]) => [name, args.action]) })}`, { cause: error });
  }
  const { x, y } = (await db.query('select x,y from online_adventure_members where character_id=$1', [characterId])).rows[0];
  assert.deepEqual({ x, y }, rewardSide, 'the player crosses the opening on the server, too');
  assert.ok(calls.some(([name]) => name === 'online_dungeon_walk'));
  await assertArt(page, 'side-event-reward', 'online_chest_rare');
  const bag = () => db.query('select inventory,equipment,instances from online_characters where id=$1', [characterId]);
  const before = (await bag()).rows[0];
  if(process.argv.includes('--keys')){
    const key=reward.x!==x?(reward.x>x?'d':'a'):(reward.y>y?'s':'w');
    await page.keyboard.down(key);
    try{await assertArt(page,'side-event-reward','online_chest_rare-open')}
    finally{await page.keyboard.up(key)}
  }else await clickCell(page, reward);
  await assertArt(page, 'side-event-reward', 'online_chest_rare-open');
  assert.equal(calls.filter(([name, args]) => name === 'online_side_events' && args.action === 'claim').length, 1);
  const after = (await bag()).rows[0];
  assert.notDeepEqual(after, before, 'opening the chest awards actual inventory');
  const inventoryInUi = await page.evaluate(() => {
    const { inventory, equipment, instances } = window.__game.scene.keys.OnlineTownScene.packet.active;
    return { inventory, equipment, instances };
  });
  assert.deepEqual(inventoryInUi, after);
  assert.equal((await rpc('poll')).sideEvent.claimed, true);

  if (process.argv.includes('--keys')) {
    const crossing = await pollAt(characterId, { x: 93, y: 37 });
    const snapshot = crossing.adventure.snapshot;
    snapshot.bridge = { phase: 'down', at: Date.now() };
    snapshot.effectPanels = [{ id: 'bank', kind: 'attack_up', x: 98, y: 36 }];
    await updateScene(page, crossing);
    for (const phase of ['down', 'rising', 'up', 'down']) {
      await page.evaluate(phase => {
        window.__game.scene.keys.OnlineTownScene.packet.adventure.snapshot.bridge.phase = phase;
      }, phase);
      await page.waitForTimeout(180);
      assert.equal(await page.evaluate(() => window.__game.scene.keys.OnlineTownScene.children.getByName('effect-panel-bank')?.visible), phase === 'up', phase);
    }
    await page.evaluate(() => {
      const s = window.__game.scene.keys.OnlineTownScene;
      const me = s.packet.players.find(p => p.character_id === s.packet.active.id);
      me.x = s.packet.adventure.x = 91;
      s.playDeathReturn();
    });
    await page.waitForSelector('.online-death-transition[data-phase="opening"]');
    assert.equal(await page.evaluate(() => {
      const s = window.__game.scene.keys.OnlineTownScene;
      const a = s.actors.get(s.packet.active.id), image = a.renderer.characterRig.image;
      return !a.fall && image.visible && Math.abs(image.x - 91.5 * 48) < 3 &&
        a.body.isCropped && a.body._crop.width === 0;
    }), true, 'only the current outfit is visible at respawn');
    await page.waitForFunction(() => !window.__game.scene.keys.OnlineTownScene.deathPlaying);
  }

  const surveyor = { x: 76, y: 73 }, surveyorSide = { x: 77, y: 73 }, away = { x: 78, y: 74 };
  const surveyorScene = await pollAt(characterId, surveyorSide);
  await updateScene(page, surveyorScene);
  await assertArt(page, 'dungeon-surveyor', 'dungeon_surveyor_v1');
  const surveyorBody = await page.evaluate(({ x, y }) => {
    const scene = window.__game.scene.keys.OnlineTownScene;
    const sprite = scene.children.getByName('dungeon-surveyor');
    return { frame: String(sprite.frame.name), blocked: scene.blocked(x, y) };
  }, surveyor);
  assert.deepEqual(surveyorBody, { frame: '0', blocked: true });

  const surveyorLine = 'さっきね、奥から熱い風が吹いたの。すぐあとに、雪の匂いがしてね……';
  const waitForSurveyorSpeech = () => page.waitForFunction(line => {
    const scene = window.__game?.scene.keys.OnlineTownScene;
    const sprite = scene?.children.getByName('dungeon-surveyor');
    const bubble = scene?.children.getByName('dungeon-surveyor-speech');
    return String(sprite?.frame.name) === '1' && bubble?.visible &&
      bubble.getByName('dungeon-surveyor-line')?.text === line && scene.hud?.overlayMode === 'none';
  }, surveyorLine, { timeout: 8000 });
  const beforeTalk = calls.length;
  await clickCell(page, surveyor);
  await waitForSurveyorSpeech();
  assert.equal(calls.length, beforeTalk, 'the dialogue is local and sends no commerce command');
  assert.equal(await page.getByRole('dialog', { name: '迷宮の旅商人' }).count(), 0);
  assert.equal((await rpc('poll')).active.gold, surveyorScene.active.gold);

  await clickCell(page, away);
  await waitForPosition(page, away);
  await page.waitForFunction(() => !window.__game?.scene.keys.OnlineTownScene?.children.getByName('dungeon-surveyor-speech')?.visible);
  assert.ok(calls.slice(beforeTalk).some(([name]) => name === 'online_dungeon_walk'), 'movement stays available while talking');
  await clickCell(page, surveyorSide);
  await waitForPosition(page, surveyorSide);
  await clickCell(page, surveyor);
  await waitForSurveyorSpeech();

  const snow = (await db.query('select public.online_snow_plan() as plan')).rows[0].plan;
  await db.query('update online_characters set gold=500 where id=$1', [characterId]);
  await db.query('update online_adventure_members set floor=2,x=$2,y=$3 where character_id=$1', [characterId, snow.spawn.x, snow.spawn.y]);
  await db.query(`select public.online_snow_save($1,public.online_snow_state($1)||'{"enemies":[],"telegraphs":[]}')`, [roomId]);
  const snowEvent = (await rpc('poll')).sideEvent;
  assert.equal(snowEvent.kind, 'B');
  const { merchant } = snowEvent.layout.nodes;
  const merchantSide = adjacent(merchant).find(p => snow.rows[p.y]?.[p.x] === '.');
  assert.ok(merchantSide, 'the merchant has a walkable neighboring cell');
  const shopScene = await pollAt(characterId, merchantSide);
  await updateScene(page, shopScene);
  assert.ok(await page.evaluate(() => {
    const children = window.__game.scene.keys.OnlineTownScene.children;
    return !children.getByName('dungeon-surveyor') && !children.getByName('dungeon-surveyor-speech');
  }), 'leaving floor one removes the surveyor and her active dialogue');
  await assertArt(page, 'side-event-merchant', 'side-event-art-merchant');
  await clickCell(page, merchant);
  const dialog = page.getByRole('dialog', { name: '迷宮の旅商人' });
  await dialog.waitFor({ state: 'visible' });
  await dialog.getByText('所持金 500 G', { exact: true }).waitFor();
  const potion = dialog.getByRole('button', { name: '回復ポーションを購入' });
  await potion.click();
  await dialog.getByText('所持金 420 G', { exact: true }).waitFor();
  await dialog.getByText('購入済み', { exact: true }).waitFor();
  assert.ok(await potion.isDisabled());
  const paid = await rpc('poll');
  assert.equal(paid.active.gold, 420);
  assert.equal(paid.active.inventory.potion, (shopScene.active.inventory.potion ?? 0) + 1);
  assert.deepEqual(paid.sideEvent.bought, ['potion']);
  await dialog.getByRole('button', { name: '閉じる' }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
  assert.deepEqual(externalRequests, []);
  assert.deepEqual(badResponses, []);
  console.log('PASS Phaser floors 1–2: crystal wall and reward, surveyor dialogue and cleanup, and purchase in the real shop dialog');
} catch (error) {
  console.error(error.stack?.split('\n').slice(0, 5).join('\n') ?? String(error));
  process.exitCode = 1;
} finally {
  await browser?.close();
  await db.close();
}
