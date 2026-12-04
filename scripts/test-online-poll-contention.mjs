import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { makeHousingDb } from './housing-test-db.mjs';

const townLock = '71390119';
const userId = '11111111-1111-4111-8111-111111111111';
const { db, login, rpc } = await makeHousingDb();

try {
  const lockKey = async name => (await db.query(
    'select hashtextextended($1, 0)::text as key', [name],
  )).rows[0].key;

  await db.query('insert into auth.users values ($1)', [userId]);
  await login(userId);
  const created = await rpc('create_character', { name: 'Lock test', gender: 'male' });
  const characterId = created.characters[0].id;
  await rpc('join', { character_id: characterId });
  const userLock = await lockKey(userId);

  async function checkLocks(area, action, expected, payload) {
    await db.exec('begin');
    try {
      const state = await rpc(action, payload);
      assert.equal(state.active?.id, characterId, `${area} ${action} returns the active player`);
      // PostgreSQL splits a bigint advisory key into the high and low 32 bits in pg_locks.
      const { rows } = await db.query(`
        select ((classid::bigint << 32) | objid::bigint)::text as key
        from pg_locks
        where pid = pg_backend_pid() and locktype = 'advisory' and granted and objsubid = 1
      `);
      assert.deepEqual(new Set(rows.map(row => row.key)), new Set(expected), `${area} ${action} lock scope`);
    } finally {
      await db.exec('rollback');
    }
  }

  for (const action of ['poll', 'list']) await checkLocks('town', action, [userLock]);
  await checkLocks('town', 'wait', [userLock, townLock]);

  await db.exec("update online_presence set x = 4, y = 10, moved_at = 'epoch' where user_id = auth.uid()");
  const room = await rpc('room_create', { name: 'Room lock test' });
  assert.equal(room.adventure?.inside, true, 'fixture enters the dungeon');
  const roomLocks = [userLock, await lockKey(`online-room:${room.adventure.id}`)];
  for (const action of ['poll', 'list', 'wait']) await checkLocks('dungeon', action, roomLocks);
  await checkLocks('dungeon with deferral enabled', 'poll', roomLocks, { allow_deferred: true });

  const permissions = [
    ['anon', 'online_world(text,jsonb)', false],
    ['authenticated', 'online_world(text,jsonb)', true],
    ...['anon', 'authenticated'].flatMap(role => [
      'online_lock_action(text)',
      'online_lock_action_pre_shared_turns(text)',
      'online_world_v7(text,jsonb)',
    ].map(signature => [role, signature, false])),
  ];
  for (const [role, signature, expected] of permissions) {
    const { rows: [{ allowed }] } = await db.query(
      "select has_function_privilege($1, $2, 'EXECUTE') as allowed", [role, signature],
    );
    assert.equal(allowed, expected, `${role} execute privileges on ${signature}`);
  }

  const pollSource = async () => (await db.query(`
    select pg_get_functiondef('public.online_world_pre_realtime_speeds(text,jsonb)'::regprocedure) as source
  `)).rows[0].source;
  const original = await pollSource();
  const migration = await fs.readFile(new URL('../supabase/migrations/202612040009_online_poll_room_backpressure.sql', import.meta.url), 'utf8');
  await db.exec(migration);
  assert.equal(await pollSource(), original, 'the poll guard can be reapplied');

  // PGlite has one DB session. Record attempts and emulate another session
  // holding exactly the supplied key to check the real world dispatch path.
  await db.exec(`
    create function test_poll_try_lock(key bigint) returns boolean language plpgsql as $$
    begin
      perform set_config('test.poll_lock_keys', concat_ws(',', nullif(current_setting('test.poll_lock_keys',true),''),key::text), false);
      return key::text is distinct from current_setting('test.held_poll_lock', true);
    end$$;
  `);
  await db.exec(original.replaceAll('pg_try_advisory_xact_lock', 'test_poll_try_lock'));
  const setHeld = async key => db.query("select set_config('test.held_poll_lock',$1,false),set_config('test.poll_lock_keys','',false)", [key]);
  const attempted = async () => (await db.query("select current_setting('test.poll_lock_keys') as keys")).rows[0].keys;
  const seenAt = async () => (await db.query('select seen_at::text as timestamp from online_presence where user_id=$1', [userId])).rows[0].timestamp;
  for (const location of ['town', 'inn', 'warehouse', 'dungeon']) {
    await db.query("update online_presence set location=$1,seen_at='epoch' where user_id=$2", [location, userId]);
    const before = await seenAt();
    for (const [index, busyKey] of roomLocks.entries()) {
      await setHeld(busyKey);
      assert.deepEqual(await rpc('poll', { allow_deferred: true }), { pollDeferred: true }, `${location} heartbeat defers on a busy lock`);
      assert.equal(await attempted(), roomLocks.slice(0, index + 1).join(','), `${location} lock order`);
      assert.equal(await seenAt(), before, `${location} deferred heartbeat writes no presence`);
    }
  }
  await db.query("update online_presence set location='town' where user_id=$1", [userId]);
  await setHeld('');
  assert.equal((await rpc('poll', { allow_deferred: true })).active?.id, characterId, 'idle town heartbeat returns the normal world');
  assert.equal(await attempted(), roomLocks.join(','));
  await setHeld(userLock);
  assert.equal((await rpc('poll')).active?.id, characterId, 'legacy requests retain their normal response');
  assert.equal(await attempted(), '');
} finally {
  await db.close();
}

const migrations = ['202611200010_online_poll_contention.sql', '202611200011_online_room_lock_order.sql'];
const { db: legacyDb } = await makeHousingDb({ before: migrations[0] });
try {
  // Replay the historical patches at the schema version they were written for.
  const definitions = async () => (await legacyDb.query(`
    select p.oid::regprocedure::text as signature, pg_get_functiondef(p.oid) as definition
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'online_world%' and p.prokind = 'f'
    order by signature
  `)).rows;
  for (const name of migrations) {
    const migration = await fs.readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8');
    await legacyDb.exec(migration);
    const afterFirstRun = await definitions();
    await legacyDb.exec(migration);
    assert.deepEqual(await definitions(), afterFirstRun, `${name} remains idempotent`);
  }
} finally {
  await legacyDb.close();
}

console.log('PASS: world RPC lock scopes, safe-area and dungeon poll deferral, private helpers, idempotent migrations.');
