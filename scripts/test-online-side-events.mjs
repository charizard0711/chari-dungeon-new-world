import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { makeHousingDb } from './housing-test-db.mjs';

const { db, login, rpc } = await makeHousingDb();
const users = [randomUUID(), randomUUID()];
const characters = [];
const value = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
const adjacent = ({ x, y }) => [{ x, y: y + 1 }, { x: x + 1, y }, { x, y: y - 1 }, { x: x - 1, y }];
const same = (a, b) => a.x === b.x && a.y === b.y;
const json = JSON.stringify;
let room;

async function place(index, floor, { x, y }, location = 'dungeon') {
  await db.query('update online_adventure_members set floor=$2,x=$3,y=$4 where character_id=$1', [characters[index], floor, x, y]);
  await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp(),location=$2 where character_id=$1",
    [characters[index], location]);
}

async function action(index, floor, name, payload = {}) {
  await login(users[index]);
  return value('select online_side_events($1,$2) value', [name, json({ id: `side-${floor}`, roomId: room, floor, ...payload })]);
}

async function walk(index, floor, ...steps) {
  await login(users[index]);
  return value('select online_dungeon_walk($1::jsonb) value', [json({ session: randomUUID(), sequence: 1, roomId: room, floor, steps })]);
}

const patchState = (floor, patch) => db.query('update online_side_event_states set state=state||$3::jsonb where room_id=$1 and floor=$2',
  [room, floor, json(patch)]);
const updateGold = (index, gold) => db.query('update online_characters set gold=$2 where id=$1', [characters[index], gold]);
const getHp = (index) => value('select hp value from online_characters where id=$1', [characters[index]]);

try {
  for (const [index, user] of users.entries()) {
    await db.query('insert into auth.users values($1)', [user]);
    await login(user);
    characters.push((await rpc('create_character', { name: `SideQA${index}`, gender: 'male' })).characters[0].id);
    await rpc('join', { character_id: characters[index] });
    await db.query('update online_presence set x=4,y=10 where user_id=$1', [user]);
  }
  await login(users[0]);
  room = (await rpc('room_board_create')).adventure.id;
  const plan = await value("select data value from online_adventure_config where id='floor1'");
  const crystal = plan.props.find(prop => prop.id === 'entry_crystal');
  await place(0, 1, { x: crystal.x, y: crystal.y + 1 });
  await rpc('room_return');
  await db.query('update online_presence set x=4,y=10 where user_id=$1', [users[0]]);
  await rpc('room_board_recruit', { goal: 'explore', floor: 1, vacancies: 1 });
  await login(users[1]);
  assert.equal((await rpc('room_board_join', { room_id: room })).adventure.id, room);
  await db.query(`update online_adventure_rooms set snapshot=snapshot||'{"enemies":[],"telegraphs":[]}' where id=$1`, [room]);

  await place(0, 1, plan.spawn);
  await place(1, 1, { x: plan.spawn.x + 1, y: plan.spawn.y });
  await login(users[0]);
  const initial = (await rpc('poll')).sideEvent;
  assert.equal(initial.kind, 'A');
  assert.deepEqual(initial, (await action(1, 1, 'list')).sideEvent, 'layout is shared by all characters in the room');
  assert.equal(await value('select count(*)::int value from online_side_event_states'), 0, 'stationary rooms allocate no event state');
  const branches = await value('select jsonb_object_agg(floor,candidates) value from online_side_event_layouts');
  for (let floor = 1; floor <= 5; floor++) {
    assert.equal(branches[floor].length, 3);
    const randomLayouts = await value('select count(distinct online_side_event_layout(gen_random_uuid(),$1))::int value from generate_series(1,120)', [floor]);
    assert.equal(randomLayouts, 3, 'all candidates can be selected');
  }
  assert.equal(await value("select has_function_privilege('anon','online_side_events(text,jsonb)','execute') value"), false);
  assert.equal(await value("select has_function_privilege('authenticated','online_side_events(text,jsonb)','execute') value"), true);
  assert.equal(await value("select has_table_privilege('authenticated','online_side_event_receipts','select') value"), false);

  // A. Closed branch blocks authoritative movement, then each character can take a reward once.
  const { wall, reward } = initial.layout.nodes;
  const approach = layout => adjacent(layout.nodes.wall).find(point => plan.rows[point.y]?.[point.x] === '.' &&
    !layout.blocked.some(blocked => same(blocked, point)));
  const entry = approach(initial.layout);
  assert.ok(entry);
  await assert.rejects(action(0, 1, 'strike'), /隣で/);
  await assert.rejects(action(0, 1, 'strike', { roomId: randomUUID() }), /エリア/);
  await place(0, 1, entry);
  assert.equal((await walk(0, 1, wall)).ack.accepted, 0);
  for (let hits = 1; hits <= 3; hits++) {
    if (hits > 1) await patchState(1, { hitAt: 0 });
    const response = await action(0, 1, 'strike');
    assert.equal(response.sideEvent.state.hits, hits);
    assert.equal(response.sideEvent.state.open, hits === 3);
    if (hits === 1) await assert.rejects(action(1, 1, 'claim'), /先に仕掛け/);
  }
  assert.equal((await walk(0, 1, wall)).ack.accepted, 1);
  for (const index of [0, 1]) {
    assert.equal((await action(index, 1, 'list')).sideEvent.claimed, false);
    await place(index, 1, reward);
    const result = await action(index, 1, 'claim');
    assert.equal(result.sideEvent.claimed, true);
    assert.ok(result.active.inventory);
    await assert.rejects(action(index, 1, 'claim'), /受け取り済み/);
  }
  // Keep the chosen slot fixed while testing the other real placement geometries.
  const stableSlot = branches[1].findIndex(layout => same(layout.nodes.wall, wall));
  for (const layout of branches[1].filter(layout => !same(layout.nodes.wall, wall))) {
    const [first, second] = [stableSlot, branches[1].indexOf(layout)];
    const candidates = [...branches[1]];
    [candidates[first], candidates[second]] = [candidates[second], candidates[first]];
    await db.query('update online_side_event_layouts set candidates=$1 where floor=1', [json(candidates)]);
    await db.query('delete from online_side_event_states where room_id=$1 and floor=1', [room]);
    await place(0, 1, approach(layout));
    assert.equal((await walk(0, 1, layout.nodes.wall)).ack.accepted, 0);
    await assert.rejects(rpc('move', layout.nodes.wall), /移動できません/);
    for (let hits = 1; hits <= 3; hits++) {
      if (hits > 1) await patchState(1, { hitAt: 0 });
      assert.equal((await action(0, 1, 'strike')).sideEvent.state.open, hits === 3);
    }
    assert.equal((await walk(0, 1, layout.nodes.wall)).ack.accepted, 1);
  }
  await db.query('update online_side_event_layouts set candidates=$1 where floor=1', [json(branches[1])]);
  console.log('PASS A all three walls block and open correctly, shared strikes, and individual treasure');

  // B. Purchase applies actual coins and inventory, and the treasure clue is personal.
  await place(0, 2, { x: 1, y: 1 });
  const shop = (await action(0, 2, 'list')).sideEvent;
  assert.equal(shop.kind, 'B');
  await assert.rejects(action(0, 2, 'buy', { key: 'potion' }), /商人に近づいて/);
  await place(0, 2, adjacent(shop.layout.nodes.merchant)[0]);
  await updateGold(0, 0);
  await assert.rejects(action(0, 2, 'buy', { key: 'potion' }), /所持金/);
  await updateGold(0, 350);
  const coins = await value('select inventory value from online_characters where id=$1', [characters[0]]);
  const potion = await action(0, 2, 'buy', { key: 'potion' });
  assert.equal(potion.active.gold, 270);
  assert.equal(potion.active.inventory.potion, (coins.potion ?? 0) + 1);
  await assert.rejects(action(0, 2, 'buy', { key: 'potion' }), /受け取り済み/);
  assert.equal((await action(0, 2, 'buy', { key: 'warp' })).active.gold, 140);
  assert.equal((await action(0, 2, 'buy', { key: 'map' })).active.gold, 50);
  await place(1, 2, shop.layout.nodes.reward);
  await assert.rejects(action(1, 2, 'claim'), /地図を購入/);
  await place(0, 2, adjacent(shop.layout.nodes.reward)[0]);
  assert.deepEqual((await action(0, 2, 'claim')).sideEvent.bought, ['map', 'potion', 'warp']);
  console.log('PASS B authoritative prices, actual items, map ownership, and purchase idempotency');

  // C. The two marked cells hit only players who stay inside the warning.
  await place(0, 3, { x: 1, y: 1 });
  const trap = (await action(0, 3, 'list')).sideEvent;
  const mimic = trap.layout.nodes.mimic;
  const approaching = adjacent(mimic)[0];
  await place(0, 3, approaching);
  await place(1, 3, { x: 1, y: 1 });
  assert.equal((await walk(0, 3, mimic)).ack.accepted, 0);
  await assert.rejects(action(0, 3, 'strike'), /宝箱を調べて/);
  assert.equal((await action(0, 3, 'interact')).sideEvent.state.phase, 'active');
  await patchState(3, { nextAt: 0 });
  const telegraph = (await value('select online_combat_pulse() value')).sideEvent.state;
  assert.equal(telegraph.warning.length, 2);
  assert.deepEqual(telegraph.warning[0], approaching);
  const hp = await Promise.all([getHp(0), getHp(1)]);
  await value('select online_side_event_mimic_tick($1,$2) value', [room, telegraph.resolveAt]);
  assert.equal(await getHp(0), hp[0] - 8);
  assert.equal(await getHp(1), hp[1]);
  for (let hits = 1; hits <= 3; hits++) {
    if (hits > 1) await patchState(3, { hitAt: 0 });
    assert.equal((await action(0, 3, 'strike')).sideEvent.state.hp, 3 - hits);
  }
  assert.equal((await action(0, 3, 'claim')).sideEvent.claimed, true);
  console.log('PASS C disguised mimic, real movement collision, telegraph, damage, and treasure');

  // D. Standing at opposite plates opens the shared gate. A solo player can push from the far side.
  await place(0, 4, { x: 1, y: 1 });
  const puzzle = (await action(0, 4, 'list')).sideEvent;
  const { gate, plateA, plateB, weight } = puzzle.layout.nodes;
  const storm = await value('select online_storm_plan() value');
  const grounded = point => '0123456789.AS'.includes(storm.rows[point.y]?.[point.x] ?? '#');
  const atGate = adjacent(gate).find(point => grounded(point) && !puzzle.layout.blocked.some(blocked => same(blocked, point)));
  const behindStone = { x: 2 * weight.x - plateB.x, y: 2 * weight.y - plateB.y };
  assert.ok(atGate);
  await place(0, 4, atGate);
  assert.equal((await walk(0, 4, gate)).ack.accepted, 0);
  await place(1, 4, plateB);
  await place(0, 4, adjacent(plateA).find(grounded));
  const joined = await walk(0, 4, plateA);
  assert.equal(joined.ack.accepted, 1);
  assert.equal(joined.sideEvent.state.open, true);
  await db.query('delete from online_side_event_states where room_id=$1 and floor=4', [room]);
  await place(0, 4, behindStone);
  await assert.rejects(action(0, 4, 'push'), /仲間と/);
  await place(1, 4, plateB, 'town');
  await place(0, 4, plateA);
  await assert.rejects(action(0, 4, 'push'), /反対側/);
  await place(0, 4, behindStone);
  assert.equal((await action(0, 4, 'push')).sideEvent.state.weighted, true);
  await place(0, 4, adjacent(plateA).find(grounded));
  const solo = await walk(0, 4, plateA);
  assert.equal(solo.ack.accepted, 1);
  assert.equal(solo.sideEvent.state.open, true);
  await place(0, 4, gate);
  assert.equal((await action(0, 4, 'claim')).sideEvent.claimed, true);
  console.log('PASS D simultaneous plates, blocked gate, and solo stone placement');

  // E. Timed movement is read from the server clock. Trail rewards survive escaped chases.
  await place(0, 5, { x: 1, y: 1 });
  const chase = (await action(0, 5, 'list')).sideEvent;
  await assert.rejects(action(0, 5, 'interact'), /モグラに近づいて/);
  await place(0, 5, chase.layout.nodes.mole);
  await updateGold(0, 0);
  assert.equal((await action(0, 5, 'interact')).sideEvent.state.phase, 'active');
  await assert.rejects(action(0, 5, 'catch'), /もう少し/);
  await patchState(5, { startedAt: Date.now() - 1250 });
  const running = (await action(0, 5, 'list')).sideEvent.state;
  assert.deepEqual(running.mole, chase.layout.route[2]);
  assert.deepEqual(running.trail, [chase.layout.nodes.mole]);
  assert.equal((await action(0, 5, 'gem', { index: 0 })).active.gold, 25);
  await assert.rejects(action(0, 5, 'gem', { index: 0 }), /受け取り済み/);
  await place(0, 5, running.mole);
  assert.equal((await action(0, 5, 'catch')).active.gold, 205);
  assert.deepEqual((await action(0, 5, 'list')).sideEvent.picked, [0]);
  await patchState(5, { phase: 'active', startedAt: Date.now() - 20_000 });
  const escaped = (await action(0, 5, 'list')).sideEvent;
  assert.equal(escaped.state.phase, 'escaped');
  assert.equal(escaped.state.mole, null);
  await place(0, 5, escaped.state.trail[1]);
  assert.equal((await action(0, 5, 'gem', { index: 1 })).active.gold, 230);
  console.log('PASS E paced chase, one-time catch, stable gems, and post-escape rewards');
} catch (error) {
  console.error(error.message, (error.where ?? '').split('\n').slice(0, 4).join('\n'),
    error.stack?.split('\n').find(line => line.includes('test-online-side-events.mjs')));
  process.exitCode = 1;
} finally {
  await db.close();
}
