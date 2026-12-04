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

console.log('PASS: town and dungeon RPC lock scopes, private lock helpers and idempotent legacy migrations.');
