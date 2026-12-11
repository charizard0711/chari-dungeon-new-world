import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { makeHousingDb } from './housing-test-db.mjs';

const migration = '202612110004_online_floor1_surveyor.sql';
const { db, login, rpc } = await makeHousingDb({ before: migration });
const value = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
const localJson = async path => JSON.parse(await readFile(path, 'utf8'));
const users = [randomUUID(), randomUUID()];
const characters = [];
let roomId;

async function walk(index, x, y, steps) {
  const cid = characters[index];
  await login(users[index]);
  await db.query('update online_adventure_members set x=$2,y=$3 where character_id=$1', [cid, x, y]);
  await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp() where character_id=$1", [cid]);
  const payload = { session: randomUUID(), sequence: 1, roomId, floor: 1, steps };
  return value('select online_dungeon_walk($1) value', [JSON.stringify(payload)]);
}

try {
  for (const [index, user] of users.entries()) {
    await db.query('insert into auth.users values($1)', [user]);
    await login(user);
    const created = await rpc('create_character', { name: `Survey QA ${index}`, gender: 'male' });
    characters.push(created.characters[0].id);
    await rpc('join', { character_id: characters[index] });
    await db.query('update online_presence set x=4,y=10 where user_id=$1', [user]);
    if (index === 0) roomId = (await rpc('room_create', { name: 'Survey QA' })).adventure.id;
    else await rpc('room_join', { room_id: roomId });
  }

  const readRoom = () => value('select to_jsonb(r) value from online_adventure_rooms r where id=$1', [roomId]);
  const roomBefore = await readRoom();
  await db.exec(await readFile(`supabase/migrations/${migration}`, 'utf8'));
  assert.deepEqual(await readRoom(), roomBefore, 'the map migration does not rewrite existing adventure saves');
  const config = await value("select data value from online_adventure_config where id='floor1'");
  const plan = await localJson('src/online/adventure/floor1-maze.json');
  const surveyor = config.props.find(prop => prop.id === 'surveyor');
  assert.deepEqual(config.rows, plan.rows);
  assert.deepEqual(config.materials, plan.materials);
  assert.deepEqual(surveyor, plan.props.find(prop => prop.id === 'surveyor'));
  assert.equal(surveyor.kind, 'npc');
  assert.equal(config.props.some(prop => prop.id === 'merchant'), false);
  assert.equal(config.rows[73].slice(75, 80), '#...#');
  assert.equal(config.rows[72][76], '#');
  assert.equal(config.rows[74][76], '#');

  await db.query(`update online_adventure_rooms set snapshot=snapshot||'{"enemies":[],"telegraphs":[]}' where id=$1`, [roomId]);
  const blocked = await walk(0, 77, 73, [{ x: 76, y: 73 }]);
  assert.equal(blocked.ack.accepted, 0, 'the surveyor occupies only the alcove');
  await assert.rejects(rpc('move', { x: 76, y: 73 }), /移動できません/);
  const stock = blocked.gold;
  assert.equal((await rpc('interact', { id: 'surveyor' })).active.gold, stock, 'the surveyor never sells items');

  for (const [index, x] of [77, 78].entries()) {
    const passed = await walk(index, x, 74, [{ x, y: 73 }, { x, y: 72 }, { x, y: 71 }]);
    assert.equal(passed.ack.accepted, 3, `corridor lane ${x} stays open`);
  }
  const oldCell = await walk(0, 77, 66, [{ x: 77, y: 65 }]);
  assert.equal(oldCell.ack.accepted, 1, 'the original merchant tile is reclaimed for movement');
  await assert.rejects(rpc('interact', { id: 'merchant' }), /対象の近く/);
  console.log('PASS surveyor migration on an existing room, client map parity, real multiplayer corridor movement, and removal of the old shop');
} finally {
  await db.close();
}
