import assert from 'node:assert/strict';
import {makeHousingDb} from './housing-test-db.mjs';

const {db, login, rpc} = await makeHousingDb();
const users = [
  '11111111-1111-4111-8111-111111111111',
  '22222222-2222-4222-8222-222222222222',
  '33333333-3333-4333-8333-333333333333',
];
const value = async (sql, params = []) => (await db.query(sql, params)).rows[0]?.value;
const metadata = () => value('select online_town_metadata() value');
const byId = rows => [...rows].sort((a, b) => a.id.localeCompare(b.id));

try {
  const characters = [];
  for (const [i, user] of users.entries()) {
    await db.query('insert into auth.users values ($1)', [user]);
    await login(user);
    const created = await rpc('create_character', {name: `TownSync${i}`, gender: 'male'});
    characters.push(created.characters[0].id);
    await rpc('join', {character_id: characters[i]});
  }
  const [host, neighbor, other] = characters;
  await login(users[0]);
  await rpc('create_character', {name: 'TownSyncAlt', gender: 'female'});
  await db.query('update online_presence set x=4,y=10 where user_id=auth.uid()');
  const room = (await rpc('room_board_create')).adventure.id;
  assert.deepEqual(await metadata(), {worldChanged: true});
  await db.query(`update online_adventure_members as member set x=crystal.x, y=crystal.y+1
   from (select (prop->>'x')::int x, (prop->>'y')::int y
     from online_adventure_config config cross join jsonb_array_elements(config.data->'props') prop
     where config.id='floor1' and prop->>'id'='entry_crystal') crystal
   where member.character_id=$1`, [host]);
  await rpc('room_return');
  await db.query('update online_presence set x=4,y=10 where user_id=auth.uid()');
  await db.query(`update online_adventure_rooms set snapshot=snapshot || jsonb_build_object('privateFixture', repeat('x', 40000))
   where id=$1`, [room]);
  await db.query(`update online_presence set location='warehouse' where user_id=auth.uid()`);
  assert.deepEqual(await metadata(), {worldChanged: true});
  await db.query(`update online_presence set location='town',fountain_heal_seq=12 where user_id=auth.uid()`);
  await db.query(`update online_presence set seen_at=now() where character_id=$1`, [neighbor]);
  await db.query(`update online_presence set location='dungeon' where character_id=$1`, [other]);
  await db.query(`update online_characters set hp=71,gold=1234,adventure_xp=43,xp_progress=3,
   inventory=inventory || '{"potion":3}',character_skill_ready='{"panel":700}' where id=$1`, [host]);
  await db.query(`insert into online_friendships(requester,recipient) values ($1,$2),($1,$3)`,
    [users[1], users[0], users[2]]);
  const guild = await value(`insert into online_guilds(name,owner_character_id,flag) values ('Town Guild',$1,5)
   returning id value`, [host]);
  await db.query('insert into online_guild_members(character_id,guild_id) values ($1,$3),($2,$3)', [host, neighbor, guild]);
  await db.query(`insert into online_guild_requests(guild_id,character_id,kind) values ($1,$2,'join')`, [guild, other]);
  await db.query(`insert into online_channel_messages(channel,group_id,character_id,name,message,created_at)
   values ('guild',$1,$2,'TownSync1','before membership',now()-interval '1 day'),
     ('guild',$1,$2,'TownSync1','guild message',now())`, [guild, neighbor]);
  await rpc('chat', {message: 'town message'});
  await db.query(`update online_npc_state set dir='up',talked_at=clock_timestamp() where id='guide'`);
  await db.query(`insert into online_ground_items(kind,x,y,dropped_by,expires_at)
   values ('potion',4,10,$1,now()+interval '2 minutes'),('potion',5,10,$1,now()-interval '1 second')`, [users[0]]);
  await db.exec(`update online_ground_loot_cleanup set next_run_at=now()+interval '10 minutes'`);
  const saved = await value('select snapshot value from online_adventure_rooms where id=$1', [room]);
  const full = await rpc('poll', {allow_deferred: true});
  assert.equal(full.adventure.id, room);
  assert.equal(full.adventure.inside, false);

  await db.exec('begin');
  const lightweight = await metadata();
  const adventureLocks = await value(`select coalesce(jsonb_agg(relation::regclass::text),'[]') value from pg_locks
   where pid=pg_backend_pid() and relation in ('online_adventure_rooms'::regclass, 'online_adventure_members'::regclass,
    'online_adventure_snow'::regclass, 'online_adventure_magma'::regclass,
    'online_adventure_storm'::regclass, 'online_adventure_dark'::regclass)`);
  assert.deepEqual(adventureLocks, [], 'town metadata does not access adventure tables');
  assert.equal(await value(`select count(*)::int value from pg_locks where pid=pg_backend_pid() and locktype='advisory'`),
    1, 'only the signed-in user lock is taken');
  await db.exec('commit');
  assert.equal(lightweight.adventure, null);
  const fullBytes = Buffer.byteLength(JSON.stringify(full));
  const townBytes = Buffer.byteLength(JSON.stringify(lightweight));
  assert(townBytes < fullBytes - 40_000, 'the saved room snapshot is absent from the town response');
  assert.deepEqual(lightweight.rooms, []);
  assert.deepEqual(lightweight.mapPins, []);
  assert.deepEqual(lightweight.active, full.active);
  assert.deepEqual(lightweight.characters, full.characters);
  assert.equal(lightweight.active.gold, 1234);
  assert.equal(lightweight.active.hp, 71);
  assert.equal(lightweight.active.panelSkillReadyAt, 700);
  assert.equal(lightweight.active.level, 3);
  assert.equal(lightweight.active.exp, 3);
  for (const field of ['friends', 'guild', 'guildRequests', 'channelMessages', 'messages', 'trainingHits', 'drops', 'shopCatalog', 'townHeal']) {
    assert.deepEqual(lightweight[field], full[field], field);
  }
  assert.deepEqual(byId(lightweight.houses), byId(full.houses));
  assert.deepEqual(lightweight.players.map(p => p.character_id).sort(), [host, neighbor].sort());
  assert.deepEqual(lightweight.players.find(p => p.character_id === host), full.players.find(p => p.character_id === host));
  assert.equal(lightweight.friends.length, 1, 'only own friendships are returned');
  assert.equal(lightweight.guildRequests[0].incoming, true);
  assert.deepEqual(lightweight.channelMessages.map(m => m.message), ['guild message']);
  assert(lightweight.npcs.some(npc => npc.id === 'guide' && npc.dir === 'up'));
  assert.equal(lightweight.drops.length, 1, 'expired drops are hidden even between cleanup windows');

  await db.exec(`update online_ground_loot_cleanup set next_run_at='-infinity'`);
  await metadata();
  assert.equal(await value(`select count(*)::int value from online_ground_items where expires_at<=now()`), 0);
  assert.deepEqual(await value('select snapshot value from online_adventure_rooms where id=$1', [room]), saved);
  assert.equal((await value('select online_adventure_board() value')).own.id, room);
  const resumed = await rpc('room_board_resume', {floor: 1});
  assert.equal(resumed.adventure.id, room);
  assert.equal(resumed.adventure.inside, true);
  assert.equal(resumed.adventure.snapshot.privateFixture, saved.privateFixture);
  assert.deepEqual(await metadata(), {worldChanged: true});
  assert.equal(await value(`select has_function_privilege('anon','online_town_metadata()','execute') value`), false);
  assert.equal(await value(`select has_function_privilege('authenticated','online_town_metadata()','execute') value`), true);
  await db.exec(`set request.jwt.claims='{ "is_anonymous": true }'`);
  await assert.rejects(metadata, /ログインしてください/);
  console.log(`PASS town metadata: ${fullBytes} → ${townBytes} bytes with a 40 KB saved-room fixture; room access, state parity, cleanup and resume checked`);
} finally {
  await db.close();
}
