import assert from 'node:assert/strict';
import { makeHousingDb } from './housing-test-db.mjs';

const migration = '202612020002_online_compact_attacks.sql';
const { db, login, rpc } = await makeHousingDb({ before: migration });
const uid = '11111111-1111-4111-8111-111111111111';
const weapon = 'w_handgun_fire';
const floorNames = ['snow', 'magma', 'storm', 'dark'];
const query = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.value;
const size = state => Buffer.byteLength(JSON.stringify(state));

try {
  await db.query('insert into auth.users values($1)', [uid]);
  await login(uid);
  const id = (await rpc('create_character', { name: 'Burst Test', gender: 'male' })).characters[0].id;
  await rpc('join', { character_id: id });
  await db.query('update online_presence set x=4,y=10 where user_id=$1', [uid]);
  const room = (await rpc('room_board_create', { name: 'Burst Test' })).adventure.id;
  await db.query("update online_adventure_rooms set snapshot=snapshot||'{\"discovered\":[\"entry\",\"depth2\",\"depth3\",\"depth4\",\"depth5\"]}' where id=$1", [room]);
  await db.query("update online_characters set gear=gear||jsonb_build_object('weapon',true,'weapon_key',$2::text) where id=$1", [id, weapon]);
  assert.equal(Number(await query('select online_attack_duration($1) value', [id])), 299);
  const sites = [[35, 65], [33, 45], [34, 48], [35, 52]];

  async function reset(floor) {
    const [x, y] = sites[floor - 2];
    const name = floorNames[floor - 2];
    await db.query("update online_adventure_members set floor=$2,x=$3,y=$4,attack_at='epoch' where character_id=$1", [id, floor, x, y]);
    const hold = Date.now() + 60_000;
    const enemies = Array.from({ length: 28 }, (_, i) => ({
      id: 'shoot-test-' + i, key: 'm_guard', name: 'Target ' + i, x: i ? 6 + i : x, y: i ? 5 : y - 1,
      hp: 4000, max: 4000, def: 0, atk: 0, dir: 'down', nextMoveAt: hold, nextAttackAt: hold, nextAreaAt: hold,
    }));
    await db.query(`select online_${name}_save($1,online_${name}_state($1)||$2::jsonb)`,
      [room, JSON.stringify({ enemies, seq: 0, telegraphs: [], events: [], realtimeAt: Date.now() })]);
    return { x, y };
  }

  async function benchmark(payload, count, floor) {
    await reset(floor);
    const times = [];
    let reply;
    for (let i = 0; i < count; i++) {
      await db.query("update online_adventure_members set attack_at='epoch' where character_id=$1", [id]);
      const start = performance.now();
      reply = await rpc('attack', payload);
      if (i >= 5) times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    return {
      reply, bytes: size(reply), medianMs: Number(times[Math.floor(times.length * .5)].toFixed(2)),
      p95Ms: Number(times[Math.min(times.length - 1, Math.floor(times.length * .95))].toFixed(2)),
    };
  }

  const baseline = await benchmark({ dir: 'up' }, 42, 5);
  const fs = await import('node:fs/promises');
  await db.exec(await fs.readFile('supabase/migrations/' + migration, 'utf8'));
  for (const [i, name] of floorNames.entries()) {
    const floor = i + 2;
    const { x, y } = await reset(floor);
    await db.query("update online_characters set invisible_until=clock_timestamp()+interval '10 seconds' where id=$1", [id]);
    const { compactAttack: state, ...rest } = await rpc('attack', { dir: 'up', compactAttack: true });
    assert.deepEqual(rest, {});
    assert.equal(state.roomId, room);
    assert.equal(state.characterId, id);
    assert.equal(state.floor, floor);
    assert.equal(state.invisibleUntil, 0, 'a shot still reveals the attacker');
    assert.equal(state.positions.find(p => p.character_id === id).dir, 'up');
    assert.deepEqual(state.snapshot.events[0].hit_tiles, [{ x, y: y - 1 }]);
    assert.equal(state.snapshot.events[0].weapon_key, weapon);
    assert.ok(state.snapshot.events[0].damage > 0);
    assert.equal(state.snapshot.enemies[0].hp, 4000 - state.snapshot.events[0].damage);
    await assert.rejects(rpc('attack', { dir: 'up', compactAttack: true }), /少し待って/);
    await db.query("update online_adventure_members set attack_at='epoch' where character_id=$1", [id]);
    const legacy = await rpc('attack', { dir: 'left' });
    assert.equal(legacy.adventure.floor, floor);
    assert.ok(legacy.active && legacy.characters && legacy.players, 'older clients retain the full response');
    assert.deepEqual(legacy.adventure.snapshot.events.at(-1).hit_tiles, []);
    console.log('PASS ' + name + ' compact hit and legacy miss');
  }

  const compact = await benchmark({ dir: 'up', compactAttack: true }, 42, 5);
  const oldClient = await benchmark({ dir: 'up' }, 42, 5);
  const info = ({ bytes, medianMs, p95Ms }) => ({ bytes, medianMs, p95Ms });
  assert.equal(compact.reply.compactAttack.snapshot.events.length, 30);
  assert.equal(compact.reply.compactAttack.snapshot.seq, 42);
  assert.ok(compact.bytes < oldClient.bytes * .8, 'compact response removes redundant snapshots and menus');
  console.log(JSON.stringify({
    environment: 'local PGlite, 28 enemies and a full event buffer, no network',
    baseline: info(baseline), compact: info(compact), fullCompatibility: info(oldClient),
  }));
} finally {
  await db.close();
}
