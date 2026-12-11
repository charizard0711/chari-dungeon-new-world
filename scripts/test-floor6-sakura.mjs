import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { makeHousingDb } from './housing-test-db.mjs';

const mechanics = '202612110005_online_sakura_floor.sql';
const layout = '202612110006_online_sakura_layout.sql';
const { db, login, rpc } = await makeHousingDb({ before: mechanics });
const users = Array.from({ length: 4 }, () => randomUUID());
const chars = [];
const value = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
const act = async (i, action, payload = {}) => { await login(users[i]); return rpc(action, payload); };
const board = async i => { await login(users[i]); return value('select online_adventure_board() value'); };
const atBoard = i => db.query('update online_presence set x=4,y=10 where user_id=$1', [users[i]]);
const adjacent = ({ x, y }) => [{ x, y: y + 1 }, { x: x + 1, y }, { x, y: y - 1 }, { x: x - 1, y }];
const same = (a, b) => a.x === b.x && a.y === b.y;
let room;

async function place(i, { x, y }, floor = 6) {
  await db.query("update online_adventure_members set floor=$2,x=$3,y=$4,attack_at='epoch' where character_id=$1", [chars[i], floor, x, y]);
  await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp() where user_id=$1", [users[i]]);
}

async function walk(i, step) {
  await login(users[i]);
  return value('select online_dungeon_walk($1) value', [JSON.stringify({
    session: randomUUID(), sequence: 1, floor: 6, roomId: room, steps: [step],
  })]);
}

const save = patch => db.query('select online_sakura_save($1,online_sakura_state($1)||$2::jsonb)', [room, JSON.stringify(patch)]);
const state = () => value('select online_sakura_state($1) value', [room]);
const setHealth = (i, hp) => db.query('update online_characters set hp=$2 where id=$1', [chars[i], hp]);
const pulse = async (i, stamp) => {
  await login(users[i]);
  await db.query("select set_config('test.sakura_now',$1,false)", [String(stamp)]);
  return value('select online_combat_pulse() value');
};

try {
  for (const [i, uid] of users.entries()) {
    await db.query('insert into auth.users values($1)', [uid]);
    await login(uid);
    chars.push((await rpc('create_character', { name: `SakuraQA${i}`, gender: 'male' })).characters[0].id);
    await rpc('join', { character_id: chars[i] });
    await atBoard(i);
  }
  const dark = await value('select online_dark_plan() value');
  const exit5 = dark.props.find(p => p.id === 'dark_exit');
  const atExit5 = { x: exit5.x, y: exit5.y + 1 };
  async function oldClear(i) {
    const id = (await act(i, 'room_board_create')).adventure.id;
    await db.query(`update online_adventure_rooms set status='cleared',
      snapshot=snapshot||'{"discovered":["entry","depth2","depth3","depth4","depth5"]}' where id=$1`, [id]);
    await db.query(`select online_dark_save($1,online_dark_state($1)||
      '{"stairs":true,"enemies":[],"bossEncounter":{"phase":"cleared","at":1}}')`, [id]);
    await place(i, atExit5, 5);
    assert.equal((await act(i, 'interact', { id: 'dark_exit' })).adventure.inside, false);
    await atBoard(i);
    assert.equal((await board(i)).own.completed, true);
    return id;
  }
  room = await oldClear(0);
  const archived = await oldClear(3);
  await act(3, 'room_finish');
  const previousDark = await value('select online_dark_state($1) value', [room]);
  await db.exec(await readFile(`supabase/migrations/${mechanics}`, 'utf8'));
  await db.exec(await readFile(`supabase/migrations/${layout}`, 'utf8'));
  const plan = JSON.parse(await readFile('src/online/adventure/floor6-sakura.json', 'utf8'));
  assert.deepEqual(await value('select online_sakura_plan() value'), plan);
  assert.equal(await value("select has_function_privilege('authenticated','online_sakura_enter(uuid)','execute') value"), false);
  assert.equal((await board(3)).own, null, 'an archived adventure remains archived');
  assert.ok(await value('select finished_at value from online_adventure_members where room_id=$1', [archived]));
  assert.equal((await board(0)).own.maxFloor, 5);
  assert.equal((await board(0)).own.completed, false);
  await assert.rejects(act(0, 'room_board_resume', { floor: 6 }), /まだ到達/);
  await assert.rejects(act(0, 'room_finish'), /第6層/);
  assert.equal((await act(0, 'room_board_resume', { floor: 5 })).adventure.floor, 5);
  await assert.rejects(act(0, 'interact', { id: 'dark_exit', nextFloor: 6 }), /近く/);
  await place(0, atExit5, 5);
  assert.equal((await act(0, 'interact', { id: 'dark_exit' })).adventure.inside, false, 'the pre-6F action still exits to town');
  await atBoard(0);
  await act(0, 'room_board_resume', { floor: 5 });
  await place(0, atExit5, 5);
  const entered = await act(0, 'interact', { id: 'dark_exit', nextFloor: 6 });
  assert.equal(entered.adventure.floor, 6);
  assert.deepEqual({ x: entered.adventure.x, y: entered.adventure.y }, plan.spawn);
  assert.equal(entered.adventure.exploration.tiles.length, Math.ceil(plan.width * plan.height / 8) * 2);
  assert.equal((await board(0)).own.maxFloor, 6);
  assert.deepEqual(await value('select online_dark_state($1) value', [room]), previousDark);

  await act(0, 'room_return');
  await atBoard(0);
  await act(0, 'room_board_recruit', { goal: 'boss', floor: 6, vacancies: 2 });
  for (const i of [1, 2]) {
    assert.equal((await board(i)).listings.find(listing => listing.id === room).floor, 6);
    assert.equal((await act(i, 'room_board_join', { room_id: room })).adventure.floor, 6);
  }
  assert.equal((await act(0, 'room_board_resume', { floor: 6 })).adventure.floor, 6);
  const configGate = { x: plan.gate.x + 1, y: plan.gate.y };
  const atGate = { x: configGate.x, y: configGate.y + 1 };
  const walkable = p => ['.', 'A', 'B'].includes(plan.rows[p.y]?.[p.x]);
  const approach = p => adjacent(p).find(walkable);
  for (const key of ['sakura_fox', 'sakura_lantern', 'sakura_samurai']) {
    const enemy = plan.enemies.find(item => item.key === key);
    await save({ enemies: [enemy], telegraphs: [], realtimeAt: 0 });
    await place(0, approach(enemy));
    const closeMob = await pulse(0, Date.now());
    assert.ok(closeMob.snapshot.telegraphs.some(w => w.source === enemy.id), `${key} attacks a nearby player`);
  }
  await save({ enemies: [] });
  await place(0, atGate);
  assert.equal((await walk(0, configGate)).ack.accepted, 0);
  await place(0, approach(plan.crests[1]));
  assert.deepEqual((await walk(0, plan.crests[1])).snapshot.sakuraCrests, []);
  for (const [index, crest] of plan.crests.entries()) {
    await place(index % 2, approach(crest));
    const moved = await walk(index % 2, crest);
    assert.equal(moved.ack.accepted, 1);
    assert.deepEqual(moved.snapshot.sakuraCrests, plan.crests.slice(0, index + 1).map(c => c.id));
  }
  await place(0, atGate);
  assert.equal((await walk(0, configGate)).ack.accepted, 1);
  const chest = plan.props.find(p => p.id === 'sakura_chest_deadend');
  await place(0, approach(chest));
  assert.equal((await walk(0, chest)).ack.accepted, 0);
  assert.deepEqual((await act(0, 'interact', { id: chest.id })).adventure.snapshot.personalChests[chars[0]], [chest.id]);
  await assert.rejects(act(0, 'interact', { id: chest.id }), /開封済み/);
  await place(1, approach(chest));
  assert.deepEqual((await act(1, 'interact', { id: chest.id })).adventure.snapshot.personalChests[chars[1]], [chest.id]);
  await place(0, { x: 24, y: 48 });
  await db.query("update online_characters set inventory=inventory||'{\"warp\":2}' where id=$1", [chars[0]]);
  const recalled = await act(0, 'use_item', { kind: 'warp' });
  assert.deepEqual({ x: recalled.adventure.x, y: recalled.adventure.y }, plan.spawn);
  assert.equal(recalled.active.inventory.warp, 1);
  console.log('PASS old 5F continuation, personal saved-room progression, F6 recruitment, shared ordered crests, treasure and recall');

  const nearPad = { x: plan.bossPad.x, y: plan.bossPad.y + 1 };
  await place(0, nearPad);
  await place(1, { x: 34, y: 15 });
  await place(2, atGate);
  const opening = await walk(0, plan.bossPad);
  assert.equal(opening.snapshot.bossEncounter.phase, 'opening');
  assert.equal((await walk(2, configGate)).ack.accepted, 0, 'outside helpers cannot join the opening');
  await assert.rejects(act(0, 'attack', { dir: 'up' }), /登場演出中|ボス戦中/);
  await db.exec(`create or replace function public.online_adventure_now_ms() returns bigint
   language sql volatile security definer set search_path=public,pg_temp as $$select
   coalesce(nullif(current_setting('test.sakura_now',true),'')::bigint,floor(extract(epoch from clock_timestamp())*1000)::bigint)$$`);
  const start = opening.snapshot.bossEncounter.at;
  const battle = (await pulse(0, start + 2810)).snapshot;
  assert.equal(battle.bossEncounter.phase, 'battle');
  const boss = battle.enemies.find(e => e.id === plan.boss.id);
  assert.equal(boss.hp, plan.boss.hp);
  assert.equal(await value('select online_enemy_attack_element($1) value', [JSON.stringify(boss)]), null);
  assert.equal((await walk(2, configGate)).ack.accepted, 0, 'outside helpers cannot enter during battle');
  await assert.rejects(act(0, 'use_item', { kind: 'warp' }), /ボス戦中/);
  const buff = plan.effectPanels.find(p => p.id === 'sakura_panel_arena_attack');
  await place(0, approach(buff));
  assert.equal((await walk(0, buff)).ack.accepted, 1);
  assert.ok(Number(await value("select online_panel_rate($1,'attack') value", [chars[0]])) > 1);

  const close = { x: boss.x, y: boss.y + 1 };
  let castAt = start + 4600;
  for (const [pattern, move] of ['sweep', 'charge', 'stomp'].entries()) {
    await save({ enemies: [{ ...boss, pattern, nextMoveAt: 0, nextAttackAt: 0 }], telegraphs: [],realtimeAt: 0 });
    await place(0, close);
    await place(1, { x: boss.x - 4, y: boss.y + 5 });
    const warning = (await pulse(0, castAt)).snapshot.telegraphs.find(w => w.source === boss.id);
    assert.equal(warning.kind, `sakura_${move}`);
    assert.ok(warning.tiles.some(tile => same(tile, close)));
    assert.deepEqual({ x: warning.originX, y: warning.originY }, { x: boss.x, y: boss.y });
    assert.deepEqual({ x: warning.targetX, y: warning.targetY }, close);
    assert.equal(warning.resolvesAt, warning.castAt + warning.durationMs);
    const playerHp = await value('select hp value from online_characters where id=$1', [chars[0]]);
    if (move !== 'charge') await place(0, { x: boss.x + 4, y: boss.y + 4 });
    const result = await pulse(0, warning.resolvesAt + 1);
    assert.equal(result.snapshot.telegraphs.some(w => w.kind === warning.kind), false);
    assert.equal(result.hp < playerHp, move === 'charge');
    castAt = warning.resolvesAt + 2300;
  }

  await place(0, close);
  await setHealth(0, 100);
  const dormant = { ...boss, hp: Math.floor(boss.max / 2) + 1, def: 0, nextAttackAt: 9e12, nextMoveAt: 9e12 };
  await save({ enemies: [dormant], telegraphs: [], sakuraRage: false });
  const rage = (await act(0, 'attack', { dir: 'up', compactAttack: true })).compactAttack;
  assert.equal(rage.snapshot.sakuraRage, true);
  assert.ok(rage.snapshot.sakuraRageAt);
  await save({ enemies: [{ ...dormant, hp: 1 }], telegraphs: [] });
  await place(0, close);
  const clear = (await act(0, 'attack', { dir: 'up', compactAttack: true })).compactAttack;
  assert.equal(clear.snapshot.bossEncounter.phase, 'cleared');
  assert.equal(clear.snapshot.bossChest.id, 'sakura_reward');
  assert.deepEqual({ x: clear.snapshot.bossChest.x, y: clear.snapshot.bossChest.y }, { x: boss.x, y: boss.y });
  assert.equal(clear.snapshot.bossChest.eligible, true);
  await assert.rejects(act(2, 'interact', { id: 'sakura_reward' }), /近づいて/);
  await place(2, { x: boss.x + 1, y: boss.y });
  await assert.rejects(act(2, 'interact', { id: 'sakura_reward' }), /参加した人/);
  assert.ok((await act(0, 'interact', { id: 'sakura_reward' })).bossChestRewards.length);
  await assert.rejects(act(0, 'interact', { id: 'sakura_reward' }), /開封済み/);
  await place(1, close);
  assert.ok((await act(1, 'interact', { id: 'sakura_reward' })).bossChestRewards.length);
  assert.equal((await board(0)).own.completed, true);
  console.log('PASS start pad, entry lock, three telegraphs, neutral damage, evasion, rage, compact attacks and individual boss rewards');

  const exit6 = plan.props.find(p => p.id === 'sakura_exit');
  await place(0, approach(exit6));
  assert.equal((await act(0, 'interact', { id: exit6.id })).adventure.inside, false);
  await atBoard(0);
  assert.equal((await act(0, 'room_board_resume', { floor: 6 })).adventure.floor, 6);

  await db.query('update online_profiles set super_account=true where user_id=$1', [users[0]]);
  const replay = await act(0, 'boss_test_warp');
  assert.equal(replay.adventure.snapshot.bossEncounter.phase, 'waiting');
  assert.equal(replay.adventure.snapshot.sakuraGateOpen, true);
  assert.equal(replay.adventure.snapshot.sakuraRage, false);
  await db.query('update online_presence set location=\'town\' where user_id=$1', [users[0]]);
  await atBoard(0);
  assert.equal((await act(0, 'room_board_resume', { floor: 6 })).adventure.floor, 6);
  await act(0, 'room_return');
  await atBoard(0);
  await act(0, 'room_finish');
  assert.equal((await board(0)).own, null);
  console.log('PASS SUPER replay, exit to town, re-entry and finishing a completed 6F adventure');
} catch (error) {
  console.error(error.message, (error.where ?? '').split('\n').slice(0, 5).join('\n'),
    error.stack?.split('\n').find(line => line.includes('test-floor6-sakura.mjs')));
  process.exitCode = 1;
} finally {
  await db.close();
}
