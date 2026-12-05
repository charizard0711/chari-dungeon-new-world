import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { makeHousingDb } from './housing-test-db.mjs';

const migration = '202612050003_online_skip_unused_room_history.sql';
const uid = '11111111-1111-4111-8111-111111111111';
const { db, login, rpc } = await makeHousingDb({ before: migration });
const bytes = value => Buffer.byteLength(JSON.stringify(value));

try {
  await db.query('insert into auth.users values($1)', [uid]);
  await login(uid);
  const { characters: [{ id: cid }] } = await rpc('create_character', { name: 'HistoryQA', gender: 'male' });
  await rpc('join', { character_id: cid });
  await db.query('update online_presence set x=4,y=10 where user_id=$1', [uid]);

  await db.query(`
    with history as (
      insert into online_adventure_rooms(name,creator,status,snapshot,created_at)
      select 'History '||entry,$1,case when entry%2=0 then 'cleared' else 'abandoned' end,
        jsonb_build_object('historyFixture',entry),now()-make_interval(days=>entry)
      from generate_series(1,512) as entry
      returning id,created_at
    )
    insert into online_adventure_members(room_id,character_id,finished_at)
    select id,$1,created_at+interval '30 minutes' from history
  `, [cid]);

  const history = async () => (await db.query(`
    select r.id,r.name,r.status,r.snapshot,r.created_at,m.finished_at
    from online_adventure_rooms r join online_adventure_members m on m.room_id=r.id
    where m.character_id=$1 and r.name like 'History %'
    order by r.created_at
  `, [cid])).rows;

  const savedHistory = await history();
  const baselineTown = await rpc('poll');
  assert.equal(baselineTown.roomHistory.length, 512);
  assert.equal(baselineTown.adventure, null);

  const { adventure: room } = await rpc('room_board_create', { name: 'Current adventure' });
  assert.equal(room.inside, true);
  await db.query("update online_adventure_rooms set snapshot=jsonb_set(snapshot,'{keys}','[\"amber\"]') where id=$1", [room.id]);
  const baselineDungeon = await rpc('poll');
  assert.equal(baselineDungeon.roomHistory.length, 512);
  assert.deepEqual(baselineDungeon.adventure.snapshot.keys, ['amber']);

  const sql = await readFile(new URL('../supabase/migrations/' + migration, import.meta.url), 'utf8');
  await db.exec(sql);
  await db.exec(sql);

  const dungeon = await rpc('poll');
  assert.deepEqual(dungeon.roomHistory, []);
  assert.equal(dungeon.adventure.id, room.id);
  assert.equal(dungeon.adventure.inside, true);
  assert.deepEqual(dungeon.adventure.snapshot.keys, ['amber']);
  assert.equal(dungeon.active.id, cid);
  assert.ok(dungeon.players.some(player => player.character_id === cid));
  assert.ok(bytes(dungeon) < bytes(baselineDungeon));

  await db.query(`
    update online_adventure_members m
    set x=(prop->>'x')::int,y=(prop->>'y')::int+1
    from online_adventure_config c cross join jsonb_array_elements(c.data->'props') prop
    where c.id='floor1' and prop->>'id'='entry_crystal' and m.room_id=$1 and m.character_id=$2
  `, [room.id, cid]);
  const returned = await rpc('room_return');
  assert.deepEqual(returned.roomHistory, []);
  const town = await rpc('poll');
  assert.deepEqual(town.roomHistory, []);
  assert.equal(town.adventure.id, room.id);
  assert.equal(town.adventure.inside, false);
  assert.equal(town.active.id, cid);
  assert.ok(town.players.some(player => player.character_id === cid));
  await db.query('update online_presence set x=4,y=10 where user_id=$1', [uid]);
  const resumed = await rpc('room_board_resume', { floor:1 });
  assert.equal(resumed.adventure.id, room.id);
  assert.deepEqual(resumed.adventure.snapshot.keys, ['amber']);
  assert.deepEqual(resumed.roomHistory, []);
  assert.deepEqual(await history(), savedHistory);

  console.log(JSON.stringify({
    historyRows: savedHistory.length,
    historyBytesBefore: bytes(baselineTown.roomHistory),
    historyBytesAfter: bytes(town.roomHistory),
    dungeonPacketBytesBefore: bytes(baselineDungeon),
    dungeonPacketBytesAfter: bytes(dungeon),
  }));
  console.log('PASS unused room history removed from world packets; saved history and active room progress survive.');
} finally {
  await db.close();
}
