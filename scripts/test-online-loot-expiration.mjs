import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { makeHousingDb } from './housing-test-db.mjs';

const migration = '202612050004_online_ground_loot_expiration.sql';
const { db, login, rpc } = await makeHousingDb({ before: migration });
const townLoot = 'online_ground_items';
const dungeonLoot = 'online_adventure_loot';
const value = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
const clock = () => value('select (extract(epoch from clock_timestamp()) * 1000)::float8 as value');
const pulse = () => value('select online_combat_pulse() as value');
const townLive = () => value('select online_town_live(0,0) as value');
const expiry = (table, id) => value(`select (extract(epoch from expires_at) * 1000)::float8 as value from ${table} where id=$1`, [id]);
const expire = (table, id) => db.query(`update ${table} set expires_at=clock_timestamp()-interval '1 second' where id=$1`, [id]);
const removeTownCooldown = uid => db.query(`update ${townLoot} set created_at=clock_timestamp()-interval '1 second' where dropped_by=$1`, [uid]);
const sweepAt = timestamp => db.query('update online_ground_loot_cleanup set next_run_at=$1::timestamptz where singleton', [timestamp]);
const timeout = /時間切れ/;
const tester = { uid: randomUUID(), name: 'ExpiryTest' };
const teammate = { uid: randomUUID(), name: 'ExpiryMate' };

async function act(player, action, payload) {
  await login(player.uid);
  return rpc(action, payload);
}

async function town(player, x = 4) {
  await db.query("update online_presence set location='town',x=$2,y=10,moved_at='epoch',seen_at=clock_timestamp() where user_id=$1", [player.uid, x]);
}

async function dungeon(player, floor, x, y) {
  await db.query("update online_presence set location='dungeon',moved_at='epoch',seen_at=clock_timestamp() where user_id=$1", [player.uid]);
  await db.query("update online_adventure_members set floor=$2,x=$3,y=$4,rail_trip=null,attack_at='epoch' where character_id=$1", [player.cid,floor,x,y]);
}

async function observeLifetime(drop, table, start, minutes) {
  assert.ok(drop, `expected a drop with a ${minutes}-minute lifetime`);
  const stored = await expiry(table, drop.id);
  assert.equal(typeof drop.expiresAt, 'number');
  assert.ok(Math.abs(drop.expiresAt - stored) < 2, 'wire deadline matches database');
  assert.ok(stored >= start + minutes * 60_000 - 2);
  assert.ok(stored <= (await clock()) + minutes * 60_000 + 2);
}

function hasDrop(state, id, expected = true) {
  assert.equal(state.drops.some(drop => drop.id === id), expected, id);
}

async function dropExtraWeapon(player) {
  await db.query("select online_give_equipment($1,'w_hunter_bow',false)", [player.cid]);
  const key = 'w_hunter_bow';
  const instanceId = await value("select (instances->'weapon'->-1)->>'id' as value from online_characters where id=$1", [player.cid]);
  return act(player, 'drop_equipment', { slot:'weapon', key, instanceId });
}

try {
  for (const player of [tester,teammate]) {
    await db.query('insert into auth.users values($1)', [player.uid]);
    player.cid = (await act(player, 'create_character', {name: player.name, gender:'male'})).characters[0].id;
    await act(player, 'join', {character_id: player.cid});
    await town(player);
  }
  const { adventure: initial } = await act(tester, 'room_create', {name:'Expiry test'});
  const { id: room, x, y } = initial;
  await act(teammate, 'room_join', {room_id:room});
  const legacyTown = await value(`insert into ${townLoot}(kind,category,x,y,dropped_by,created_at)
    values('potion','item',4,10,$1,clock_timestamp()-interval '1 day') returning id as value`, [tester.uid]);
  const legacyDungeon = await value(`insert into ${dungeonLoot}(room_id,floor,x,y,kind,category)
    values($1,1,$2,$3,'potion','item') returning id as value`, [room,x,y]);
  await db.exec(`create or replace function public.online_spirit_drop_roll() returns double precision
    language sql volatile set search_path=public,pg_temp as $$ select 0::double precision $$`);
  await db.query(`select online_maybe_drop_spirit_egg($1,3,'{"id":"magma_dragon","x":33,"y":6,"boss":true}'::jsonb)`, [room]);
  const bossEgg = await value("select dungeon_drop as value from online_spirit_reservations where element='fire'");
  assert.ok(bossEgg);

  const townDefinition = await value("select pg_get_functiondef('public.online_town_live(bigint,bigint)'::regprocedure) as value");
  const reindentedTown = townDefinition.replace('order by created_at,id) from online_ground_items',
    'order by created_at,id)\n     from online_ground_items');
  assert.notEqual(reindentedTown, townDefinition);
  await db.exec(reindentedTown);

  const migrationStart = await clock();
  const sql = await readFile(new URL('../supabase/migrations/'+migration, import.meta.url), 'utf8');
  await db.exec(sql);
  const grace = await expiry(dungeonLoot, legacyDungeon);
  await db.exec(sql);
  assert.equal(await expiry(dungeonLoot, legacyDungeon), grace, 'migration reapply does not reset deadlines');
  for (const [table,id] of [[townLoot,legacyTown],[dungeonLoot,legacyDungeon]]) {
    const deadline = await expiry(table,id);
    assert.ok(deadline >= migrationStart+599_998 && deadline <= (await clock())+600_002, 'existing loot gets a ten-minute grace period');
  }
  assert.equal(await expiry(dungeonLoot,bossEgg),null);
  await sweepAt('infinity');

  // Town item, equipment, and gold all get the same deadline. Full and compact
  // world replies agree, and the two pickup routes reject stale clients.
  await town(tester);
  await town(teammate,5);
  let start = await clock();
  const townPotion = (await act(tester,'drop_item',{kind:'potion'})).drops.find(drop=>drop.kind==='potion' && drop.id!==legacyTown);
  await observeLifetime(townPotion,townLoot,start,10);
  await removeTownCooldown(tester.uid);
  start = await clock();
  const townWeapon = (await dropExtraWeapon(tester)).drops.find(drop=>drop.kind==='w_hunter_bow');
  await observeLifetime(townWeapon,townLoot,start,10);
  await removeTownCooldown(tester.uid);
  start = await clock();
  const townGold = (await act(tester,'drop_gold',{amount:3})).drops.find(drop=>drop.kind==='gold' && drop.amount===3);
  await observeLifetime(townGold,townLoot,start,10);
  await login(teammate.uid);
  const live = await townLive();
  for (const drop of [townPotion,townWeapon,townGold]) {
    assert.equal(live.drops.find(candidate=>candidate.id===drop.id)?.expiresAt,drop.expiresAt);
  }
  const before = (await act(teammate,'poll')).active.gold;
  const received = await act(teammate,'pickup_item',{drop_id:townGold.id});
  assert.equal(received.active.gold,before+3);
  hasDrop(received,townGold.id,false);
  await expire(townLoot,townPotion.id);
  await expire(townLoot,townWeapon.id);
  for (const drop of [townPotion,townWeapon]) {
    hasDrop(await townLive(),drop.id,false);
    hasDrop(await act(teammate,'poll'),drop.id,false);
    await assert.rejects(act(teammate,'pickup_item',{drop_id:drop.id}),timeout);
    assert.notEqual(await expiry(townLoot,drop.id),undefined,'pickup is rejected before physical cleanup');
  }
  await removeTownCooldown(tester.uid);
  const staleGold = (await act(tester,'drop_gold',{amount:1})).drops.find(drop=>drop.kind==='gold' && drop.amount===1);
  await expire(townLoot,staleGold.id);
  await assert.rejects(act(teammate,'pickup_item',{drop_id:staleGold.id}),timeout);

  await dungeon(tester,1,x,y);
  await dungeon(teammate,1,x+1,y);
  start = await clock();
  const dungeonPotion = (await act(tester,'drop_item',{kind:'potion'})).drops.find(drop=>drop.kind==='potion' && drop.id!==legacyDungeon);
  await observeLifetime(dungeonPotion,dungeonLoot,start,10);
  start = await clock();
  const dungeonWeapon = (await dropExtraWeapon(tester)).drops.find(drop=>drop.kind==='w_hunter_bow');
  await observeLifetime(dungeonWeapon,dungeonLoot,start,10);
  start = await clock();
  const dungeonGold = (await act(tester,'drop_gold',{amount:3})).drops.find(drop=>drop.kind==='gold' && drop.amount===3);
  await observeLifetime(dungeonGold,dungeonLoot,start,10);
  start = await clock();
  await db.query('select online_floor_kill($1,1,$2,$3::jsonb)', [room,tester.cid,JSON.stringify({id:'expiry-test-elite',x,y,hp:0,elite:true})]);
  const priorDrops = [legacyDungeon,dungeonPotion.id,dungeonWeapon.id,dungeonGold.id];
  const enemyDrops = (await act(tester,'poll')).drops.filter(drop=>!priorDrops.includes(drop.id));
  assert.ok(enemyDrops.some(drop=>drop.category!=='item'),'elite dropped equipment through the normal reward function');
  for (const drop of enemyDrops) await observeLifetime(drop,dungeonLoot,start,5);
  const expired = [dungeonPotion,...enemyDrops];
  for (const drop of expired) await expire(dungeonLoot,drop.id);
  const dungeonFull = await act(teammate,'poll');
  const dungeonCompact = await pulse();
  for (const drop of expired) {
    hasDrop(dungeonFull,drop.id,false);
    hasDrop(dungeonCompact,drop.id,false);
    await assert.rejects(act(teammate,'pickup_item',{drop_id:drop.id}),timeout);
  }
  assert.equal(dungeonCompact.drops.find(drop=>drop.id===dungeonWeapon.id)?.expiresAt,dungeonWeapon.expiresAt);
  assert.equal((await act(teammate,'pickup_item',{drop_id:dungeonGold.id})).active.gold,dungeonFull.active.gold+3);

  // A real resident egg moves between both ground tables with no deadline.
  await dungeon(tester,3,33,6);
  await act(tester,'pickup_item',{drop_id:bossEgg});
  const droppedEgg = (await act(tester,'drop_item',{kind:'spirit-egg-fire'})).drops.find(drop=>drop.kind==='spirit-egg-fire');
  assert.equal(droppedEgg.expiresAt??null,null);
  assert.equal(await expiry(dungeonLoot,droppedEgg.id),null);
  await dungeon(teammate,3,34,6);
  await act(teammate,'pickup_item',{drop_id:droppedEgg.id});
  await town(teammate);
  const townEgg = (await act(teammate,'drop_item',{kind:'spirit-egg-fire'})).drops.find(drop=>drop.kind==='spirit-egg-fire');
  assert.equal(townEgg.expiresAt??null,null);
  assert.equal(await expiry(townLoot,townEgg.id),null);

  const countExpired = table => value(`select count(*)::int as value from ${table} where expires_at<=clock_timestamp()`);
  await db.query(`insert into ${townLoot}(kind,category,x,y,dropped_by,expires_at)
    select 'potion','item',4,10,$1,clock_timestamp()-interval '1 day' from generate_series(1,260)`, [tester.uid]);
  await db.query(`insert into ${dungeonLoot}(room_id,floor,x,y,kind,category,expires_at)
    select $1,3,33,6,'potion','item',clock_timestamp()-interval '1 day' from generate_series(1,260)`, [room]);
  await db.query('insert into online_room_boss_clears(room_id,floor) values($1,1)', [room]);
  await db.query('insert into online_boss_chest_claims(room_id,floor,character_id) values($1,1,$2),($1,1,$3)', [room,tester.cid,teammate.cid]);
  await db.query(`update online_adventure_rooms set snapshot=snapshot||jsonb_build_object(
    'stairs',true,'bossEncounter',jsonb_build_object('phase','cleared','at',online_adventure_now_ms()-86400000)) where id=$1`, [room]);
  await town(tester,5);
  await removeTownCooldown(tester.uid);
  assert.ok((await act(tester,'drop_gold',{amount:2})).drops.some(drop=>drop.kind==='gold' && drop.amount===2),
    'expired rows awaiting cleanup do not count toward the town drop limit');
  const pending = [await countExpired(townLoot),await countExpired(dungeonLoot)];
  await sweepAt('-infinity');
  await login(teammate.uid);
  await db.exec('set role authenticated');
  try { await rpc('poll'); } finally { await db.exec('reset role'); }
  const after = [await countExpired(townLoot),await countExpired(dungeonLoot)];
  assert.deepEqual(after,pending.map(count=>count-256),'a normal poll prunes a bounded batch');
  await act(teammate,'poll');
  assert.deepEqual([await countExpired(townLoot),await countExpired(dungeonLoot)],after,'the prune gate is shared across polls');
  await sweepAt('-infinity');
  await act(tester,'poll');
  assert.deepEqual([await countExpired(townLoot),await countExpired(dungeonLoot)],[0,0]);
  await assert.rejects(act(teammate,'pickup_item',{drop_id:staleGold.id}),/落とし物|見つかりません|近く/);
  assert.equal(await expiry(townLoot,townEgg.id),null);
  assert.equal(await expiry(townLoot,legacyTown)>await clock(),true);
  assert.equal(await expiry(dungeonLoot,legacyDungeon),grace);
  assert.equal(await value("select count(*)::int as value from online_spirit_reservations where town_drop=$1",[townEgg.id]),1);

  const chest = await value('select online_boss_chest_position($1,1) as value',[room]);
  await dungeon(tester,1,chest.x,chest.y+1);
  assert.equal((await act(tester,'poll')).adventure.snapshot.bossChest.opened,false);
  assert.equal((await act(tester,'interact',{id:chest.id})).adventure.snapshot.bossChest.opened,true);
  await dungeon(teammate,1,chest.x,chest.y+2);
  assert.equal((await act(teammate,'poll')).adventure.snapshot.bossChest.opened,false);
  assert.equal(await value("select has_function_privilege('authenticated','online_prune_expired_ground_loot()','execute') as value"),false);
  console.log('PASS online loot expiration: town and dungeon deadlines, stale pickups, bounded cleanup, spirit eggs, and independent diamond chests');
} finally {
  await db.close();
}
