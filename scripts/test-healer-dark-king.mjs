import assert from 'node:assert/strict';
import { makeHousingDb } from './housing-test-db.mjs';

const { db, login, rpc } = await makeHousingDb();
const row = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
const ids = [];
const users = [];
const members = [
  { hp: 105, floor: 5, x: 32, y: 11, location: 'dungeon', fresh: true },
  { hp: 1, floor: 5, x: 34, y: 12, location: 'dungeon', fresh: true },
  { hp: 20, floor: 5, x: 35, y: 32, location: 'dungeon', fresh: true },
  { hp: 30, floor: 5, x: 35, y: 10, location: 'town', fresh: true },
  { hp: 31, floor: 4, x: 33, y: 14, location: 'dungeon', fresh: true },
  { hp: 32, floor: 5, x: 35, y: 11, location: 'dungeon', fresh: false },
  { hp: 0, floor: 5, x: 36, y: 12, location: 'dungeon', fresh: true },
];

try {
  for (const [index, member] of members.entries()) {
    const uid = `10000000-1000-4000-8000-${String(index + 1).padStart(12, '0')}`;
    users.push(uid);
    await db.query('insert into auth.users values ($1)', [uid]);
    await login(uid);
    const { characters: [character] } = await rpc('create_character', { name: 'Arena' + index, gender: 'male' });
    ids.push(character.id);
    await rpc('join', { character_id: character.id });
    await db.query('update online_characters set hp=$1 where id=$2', [member.hp, character.id]);
    await db.query(`update online_presence set location=$1, seen_at=clock_timestamp() -
      case when $2 then interval '0 seconds' else interval '20 seconds' end where character_id=$3`,
    [member.location, member.fresh, character.id]);
  }
  const room = await row(`insert into online_adventure_rooms (name,creator,snapshot)
    values ('Boss QA',$1,'{}') returning id value`, [ids[0]]);
  for (const [index, member] of members.entries()) {
    await db.query('insert into online_adventure_members (room_id,character_id,floor,x,y) values ($1,$2,$3,$4,$5)',
      [room, ids[index], member.floor, member.x, member.y]);
  }
  const plan = await row('select online_dark_plan() value');
  await db.query("update online_characters set invulnerable_until=clock_timestamp()+interval '10 minutes' where id=$1", [ids[0]]);
  const state = () => row('select online_dark_state($1) value', [room]);
  const save = value => db.query('select online_dark_save($1,$2::jsonb)', [room, JSON.stringify(value)]);
  const defaults = await state();
  const health = () => row(`select array_agg(c.hp order by ids.ordering) value from
    unnest($1::uuid[]) with ordinality ids(id,ordering) join online_characters c using(id)`, [ids]);
  const refreshFighters = () => db.query('update online_presence set seen_at=clock_timestamp() where character_id=any($1::uuid[])', [ids.slice(0, 5)]);
  const battle = (hp, phase = 'battle') => ({
    ...defaults,
    enemies: [{ ...plan.boss, hp, nextMoveAt: 9999999999999, nextAttackAt: 9999999999999 }],
    bossEncounter: { phase, at: Date.now() - 2000 },
    darkGateOpen: true,
    darkBossPhase: 2,
    darkEclipsesDone: 2,
  });
  assert.equal(plan.boss.name, '黒蝕王 ダークロード');
  await refreshFighters();
  await save(battle(642));
  await save(battle(641));
  assert.equal((await state()).darkKingSplit, undefined, 'nothing above half HP');

  await db.exec('begin');
  await save(battle(640));
  assert.deepEqual(await health(), [53, 1, 20, 30, 31, 32, 0], 'split bypasses invulnerability and never kills');
  await db.exec('rollback');
  assert.equal((await state()).darkKingSplit, undefined, 'rollback restores the latch');
  assert.deepEqual(await health(), members.map(member => member.hp), 'rollback restores fighter HP too');

  await save(battle(640));
  const split = (await state()).darkKingSplit;
  assert.deepEqual(split.fighting.sort(), ids.slice(0, 2).sort());
  assert.ok(split.at > 0);
  assert.deepEqual(await health(), [53, 1, 20, 30, 31, 32, 0]);
  await db.query('update online_characters set hp=hp-4 where id=$1', [ids[0]]);
  assert.equal((await health())[0], 53, 'immunity remains effective against ordinary attacks');

  await db.query('update online_adventure_members set y=13 where character_id=$1', [ids[2]]);
  await save(battle(641));
  await save(battle(635));
  assert.deepEqual((await state()).darkKingSplit, split, 'later and stale saves preserve one event');
  assert.deepEqual(await health(), [53, 1, 20, 30, 31, 32, 0], 'late arrival and repeat crossing take no damage');

  await save(battle(1280, 'waiting'));
  assert.equal((await state()).darkKingSplit, undefined, 'new encounters clear the previous event');
  await save(battle(1280, 'opening'));
  await save(battle(641));
  await save(battle(0, 'cleared'));
  assert.equal((await state()).darkKingSplit, undefined, 'a boss already defeated cannot split');
  await save(battle(1280, 'waiting'));
  await save(battle(641));
  await db.query("update online_adventure_members set x=$2,y=$3,attack_at='epoch' where character_id=$1",
    [ids[0], plan.boss.x, plan.boss.y + 1]);
  await login(users[0]);
  const strike = await rpc('attack', { dir: 'up' });
  assert.equal(strike.active.hp, 27, 'combat response includes the corrected health');
  assert.deepEqual(strike.adventure.snapshot.darkKingSplit, (await state()).darkKingSplit, 'combat response includes the replay-safe event');
  assert.deepEqual(strike.adventure.snapshot.darkKingSplit.fighting.sort(), ids.slice(0, 3).sort());
  assert.deepEqual((await health()).slice(0, 6), [27, 1, 10, 30, 31, 32]);

  const config = await row('select online_snow_plan() value');
  const support = (snapshot, at) => row('select online_snow_support($1,$2::jsonb,$3::jsonb,$4) value',
    [room, JSON.stringify(config), JSON.stringify(snapshot), at]);
  const rear = (snapshot, [vx, vy]) => {
    const [boss, healer] = snapshot.enemies;
    return -(healer.x - boss.x) * vx - (healer.y - boss.y) * vy;
  };
  const mage = config.bossSquad.find(enemy => enemy.healer);
  const initialHeal = Date.now();
  for (const [dir, [vx, vy]] of Object.entries({ up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] })) {
    const b = { ...config.boss, hp: 210, x: 35, y: 17, dir };
    const healer = { ...mage, x: b.x + 2 * vx, y: b.y + 2 * vy };
    const blocker = { ...config.bossSquad[0], x: b.x + vx, y: b.y + vy };
    let snapshot = {
      enemies: [b, healer, blocker], snowGateOpen: true, iceWalls: [],
      bossEncounter: { phase: 'battle', at: initialHeal - 1000 },
    };
    let at = initialHeal;
    for (let turn = 0; turn < 8 && !snapshot.snowHealing; turn++) {
      const before = snapshot.enemies[1];
      snapshot = await support(snapshot, at);
      const after = snapshot.enemies[1];
      assert(Math.abs(before.x - after.x) + Math.abs(before.y - after.y) <= 1, 'takes one adjacent step');
      assert.notDeepEqual([after.x, after.y], [blocker.x, blocker.y], 'routes around allies');
      assert.equal(after.attackBeat, undefined, 'healer does not attack');
      at += 451;
    }
    assert(rear(snapshot, [vx, vy]) >= 1, dir + ' reaches the back of the boss');
    assert(snapshot.snowHealing, dir + ' heals from behind');

    const healed = await support(snapshot, snapshot.snowHealing.endsAt);
    assert.equal(healed.enemies[0].hp, 210 + Math.round(b.max * .06));
    assert.equal(healed.snowHealing, undefined);

    const turned = { ...snapshot, enemies: [{ ...b, dir: { up: 'down', down: 'up', left: 'right', right: 'left' }[dir] }, ...snapshot.enemies.slice(1)] };
    const cancelled = await support(turned, turned.snowHealing.endsAt);
    assert.equal(cancelled.snowHealing, undefined);
    assert.equal(cancelled.enemies[0].hp, 210, 'boss turning away before completion cancels the cast');
  }
  console.log('PASS F2 rear path and heal on all headings, F5 atomic half-HP split, audience, exclusions and replay');
} finally {
  await db.close();
}
