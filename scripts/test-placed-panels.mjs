import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { makeHousingDb } from './housing-test-db.mjs';

const users = [randomUUID(), randomUUID()];
const characters = [];
const themes = [null, 'snow', 'magma', 'storm', 'dark'];
const centers = [[49, 78], [35, 64], [33, 43], [34, 44], [35, 51]];
const { db, login, rpc } = await makeHousingDb();
let room;

const value = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
const state = floor => value('select online_boss_chest_floor_state($1,$2) value', [room, floor]);
const save = (floor, snapshot) => floor === 1
  ? db.query('update online_adventure_rooms set snapshot=$2 where id=$1', [room, JSON.stringify(snapshot)])
  : db.query(`select online_${themes[floor - 1]}_save($1,$2)`, [room, JSON.stringify(snapshot)]);
const cast = (kind, extra = {}) => rpc('cast_panel_skill', { kind, ...extra });
const expire = index => db.query("update online_characters set character_skill_ready=character_skill_ready-'panel' where id=$1", [characters[index]]);
const setHp = (index, hp) => db.query('update online_characters set hp=$2 where id=$1', [characters[index], hp]);
const getHp = index => value('select hp value from online_characters where id=$1', [characters[index]]);
const setLevel = (index, level) => db.query('update online_characters set adventure_xp=20*($2::int-1) where id=$1', [characters[index], level]);
const placed = snapshot => snapshot.effectPanels?.filter(panel => panel.placed) ?? [];
const ownPanel = (snapshot, index) => placed(snapshot).find(panel => panel.ownerId === characters[index]);

async function position(index, floor, x, y, direction = 'right') {
  await db.query('update online_adventure_members set floor=$2,x=$3,y=$4,dir=$5 where character_id=$1',
    [characters[index], floor, x, y, direction]);
  await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp(),location='dungeon' where character_id=$1",
    [characters[index]]);
  await login(users[index]);
}

async function step(index, floor, from, to, single = false) {
  await position(index, floor, ...from);
  if (single) {
    const packet = await rpc('move', { x: to.x, y: to.y });
    assert.deepEqual([packet.adventure.x, packet.adventure.y], [to.x, to.y]);
    return packet.adventure.snapshot;
  }
  const packet = await value('select online_dungeon_walk($1) value', [JSON.stringify({
    roomId: room, floor, session: randomUUID(), sequence: 1, steps: [{ x: to.x, y: to.y }],
  })]);
  assert.equal(packet.ack.accepted, 1, `floor ${floor} can enter ${to.kind} panel at (${to.x}, ${to.y}) from (${from})`);
  return packet.snapshot;
}

try {
  for (const [index, user] of users.entries()) {
    await db.query('insert into auth.users values($1)', [user]);
    await login(user);
    const created = await rpc('create_character', { name: `Panel QA ${index}`, gender: 'male' });
    const character = created.characters[0].id;
    characters.push(character);
    await rpc('join', { character_id: character });
    await assert.rejects(cast('heal'), /ダンジョン内/);
    await db.query("update online_presence set x=4,y=10 where user_id=$1", [user]);
    if (index === 0) room = (await rpc('room_create', { name: 'Placed panels' })).adventure.id;
    else await rpc('room_join', { room_id: room });
  }

  for (const [index, [x, y]] of centers.entries()) {
    const floor = index + 1;
    const current = await state(floor) ?? await value(`select online_${themes[index]}_state($1) value`, [room]);
    await save(floor, { ...current, enemies: [], telegraphs: [], stairs: false, bossEncounter: { phase: 'waiting', at: 0 } });
    await expire(0);
    await setLevel(0, 1);
    await position(1, floor, x - 1, y);
    await position(0, floor, x, y);
    await assert.rejects(cast('attack_up'), /レベルが足りません/);
    await assert.rejects(cast('defense_up'), /レベルが足りません/);
    await assert.rejects(cast('paralysis'), /パネルを確認/);

    const castTime = await value('select online_adventure_now_ms() value');
    const packet = await cast('heal', { x: 1, y: 1, facing: 'up' });
    const heal = packet.placedPanel;
    assert.equal(packet.adventure.floor, floor);
    assert.deepEqual([heal.x, heal.y], [x + 1, y], 'server position and facing are authoritative');
    assert.deepEqual(ownPanel(packet.adventure.snapshot, 0), heal);
    assert.equal(heal.kind, 'heal');
    assert.equal(heal.destroyed, false);
    assert(packet.active.panelSkillReadyAt - castTime >= 12000);
    assert(packet.active.panelSkillReadyAt - packet.serverTime <= 12000);
    assert.equal((await rpc('poll')).active.panelSkillReadyAt, packet.active.panelSkillReadyAt);
    await assert.rejects(cast('heal'), /再使用/);
    assert.deepEqual(ownPanel(await state(floor), 0), heal);
    const hpMax = await value('select online_character_hp_max($1) value', [characters[0]]);
    await setHp(0, hpMax);
    const atFull = await step(0, floor, [x, y], heal, floor === 1);
    assert.equal(atFull.panelPlacedUsed?.[characters[0]], undefined, 'full HP leaves recovery available');

    await setHp(0, 37);
    let effective = await step(0, floor, [x, y], heal);
    assert.equal(await getHp(0), floor === 2 ? hpMax : 62);
    assert.deepEqual(effective.panelPlacedUsed[characters[0]], [heal.id]);
    await setHp(0, 37);
    effective = await step(0, floor, [x, y], heal);
    assert.equal(await getHp(0), 37, 'same panel cannot be reused by the caster');

    await position(0, floor, x - 1, y);
    await setHp(1, 40);
    effective = await step(1, floor, [x, y], heal, floor === 1);
    assert.equal(await getHp(1), floor === 2 ? hpMax : 65);
    assert.deepEqual(effective.panelPlacedUsed[characters[1]], [heal.id]);
    const pulse = await value('select online_combat_pulse() value');
    assert.deepEqual(ownPanel(pulse.snapshot, 0), heal, 'compact pulse includes the shared panel');
    assert.deepEqual(pulse.snapshot.panelPlacedUsed[characters[1]], [heal.id]);

    await expire(0);
    await setLevel(0, 5);
    await position(1, floor, x - 1, y);
    await position(0, floor, x, y, 'down');
    await assert.rejects(cast('defense_up'), /レベルが足りません/);
    const attack = (await cast('attack_up')).placedPanel;
    assert.deepEqual([attack.x, attack.y], [x, y + 1]);
    const replaced = await state(floor);
    assert.deepEqual(placed(replaced).map(panel => panel.id), [attack.id]);
    assert.deepEqual(replaced.panelPlacedUsed, {}, 'replacement prunes both teammates’ previous uses');
    await position(0, floor, x - 1, y);
    effective = await step(1, floor, [x, y], attack);
    assert.equal(effective.panelBuffs[characters[1]].attack_up.source, attack.id);
    assert.equal(await value("select online_panel_rate($1,'attack')::float value", [characters[1]]), 1.2);

    await expire(0);
    await setLevel(0, 7);
    await position(1, floor, x + 1, y);
    await position(0, floor, x, y, 'right');
    const defense = (await cast('defense_up')).placedPanel;
    // The facing square is occupied and the prior panel square remains reserved.
    assert.notDeepEqual([defense.x, defense.y], [x + 1, y]);
    assert.equal(Math.abs(defense.x - x) + Math.abs(defense.y - y), 1);
    assert.equal(await value("select online_panel_rate($1,'attack')::float value", [characters[1]]), 1.2,
      'teammate keeps an earned buff after the owner replaces the panel');
    await position(0, floor, defense.x === x - 1 ? x + 1 : x - 1, y);
    effective = await step(1, floor, [x, y], defense);
    assert.equal(effective.panelBuffs[characters[1]].defense_up.source, defense.id);
    assert.equal(await value("select online_panel_rate($1,'defense')::float value", [characters[1]]), 1.2);
    assert.deepEqual(effective.panelPlacedUsed[characters[1]], [defense.id]);
    if (floor > 1) assert.equal(placed(await state(floor - 1)).length, 1, 'earlier floor retained its panel');
  }

  await position(0, 1, 49, 77, 'up');
  await position(1, 1, 50, 77);
  await login(users[0]);
  await expire(0);
  const fallback = (await cast('heal')).placedPanel;
  assert.deepEqual([fallback.x, fallback.y], [49, 78], 'skips facing natural speed panel and occupied right cell');
  await expire(0);
  const around = [{x:49,y:76},{x:50,y:77},{x:49,y:78},{x:48,y:77}];
  await save(1, { ...await state(1), brokenFloors: around });
  await assert.rejects(cast('heal'), /置けるマスがありません/);
  assert.deepEqual(ownPanel(await state(1), 0), fallback);
  assert.equal(await value("select character_skill_ready->'panel' value from online_characters where id=$1", [characters[0]]), null);
  assert.equal(await value("select has_function_privilege('authenticated','online_place_panel(text)','EXECUTE') value"), false);
  console.log('PASS placement, independent uses and buffs, rollback, cooldown, old-floor persistence, and pulse projection on floors 1–5');
} catch (error) {
  console.error(error.message, error.where ?? '', error.stack?.split('\n').find(line => line.includes('test-placed-panels')));
  process.exitCode = 1;
} finally {
  await db.close();
}
