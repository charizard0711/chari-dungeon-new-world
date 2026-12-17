import assert from 'node:assert/strict';
import { makeHousingDb } from './housing-test-db.mjs';

const { db, login, rpc } = await makeHousingDb({before:'202612170004'}); // Historical imprint contract
const users = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333'];
const characters = [];
const rooms = [];
const key = (element) => 'spirit-egg-' + element;
const query = async (statement, args = []) => (await db.query(statement, args)).rows[0]?.value;
const act = async (i, action, payload) => { await login(users[i]); return rpc(action, payload); };
const state = (attr) => query('select to_jsonb(r) value from online_spirit_reservations r where element=$1', [attr]);
const testImprint = (i) => query('select spirit_imprint_test value from online_characters where id=$1',[characters[i]]);
const inventory = (i, attr) => query("select coalesce((inventory->>$2)::int,0) value from online_characters where id=$1", [characters[i], key(attr)]);
const use = (i, attr, expectedSpiritElement = null) => act(i, 'use_item', {
  kind: key(attr), confirmSpirit: true, expectedSpiritElement,
});
const place = async (i, floor, x = 33, y = 6) => {
  await db.query("update online_presence set location='dungeon',seen_at=clock_timestamp() where user_id=$1", [users[i]]);
  await db.query("update online_adventure_members set floor=$2,x=$3,y=$4 where character_id=$1", [characters[i], floor, x, y]);
};
const town = (i, x = 4, y = 10) => db.query(
  "update online_presence set location='town',x=$2,y=$3,seen_at=clock_timestamp() where user_id=$1", [users[i], x, y],
);
const roll = (value) => db.query("select set_config('test.egg_roll',$1,false)", [String(value)]);
const kill = (r, floor, bossId, boss = true, retainer = false, player = r ? 2 : 0) => db.query(
  'select online_floor_kill($1,$2,$3,$4::jsonb)',
  [rooms[r], floor, characters[player], JSON.stringify({ id: bossId, x: 33, y: 6, hp: 0, boss, retainer })],
);
const claim = (index, attr) => act(index, 'claim_item', { key: key(attr) });
const tryEgg = (r, floor, bossId) => db.query('select online_maybe_drop_spirit_egg($1,$2,$3::jsonb)',
  [rooms[r], floor, JSON.stringify({id:bossId,x:33,y:6,boss:true})]);

try {
  await db.exec("create or replace function public.online_spirit_drop_roll() returns double precision language sql volatile set search_path=public,pg_temp as $$ select current_setting('test.egg_roll')::double precision $$");
  for (const [i, uid] of users.entries()) {
    await db.query('insert into auth.users values($1)', [uid]);
    await login(uid);
    const character = (await rpc('create_character',{ name:'Spirit' + i, gender:'male' })).characters[0].id;
    characters.push(character);
    await rpc('join',{ character_id:character });
    await town(i);
    const joined = await rpc(i === 1 ? 'room_join' : 'room_create', i === 1 ? { room_id:rooms[0] } : { name:'Test Spirits ' + i });
    if (i !== 1) rooms.push(joined.adventure.id);
  }

  await roll(.001);
  await tryEgg(0, 3, 'magma_dragon');
  assert.equal(await state('fire'), undefined, 'the 0.1% cutoff excludes .001');
  await roll(.000999);
  await kill(0, 1, 'vesper');
  await kill(0, 2, 'magma_dragon');
  await kill(0, 3, 'magma_sentinel');
  await kill(0, 3, 'magma_dragon', false);
  await kill(0, 3, 'magma_dragon', true, true);
  assert.equal(await state('fire'), undefined);
  const dragon = await query("select online_magma_plan()->'boss' value");
  await place(0, 3, dragon.x, dragon.y + 1);
  await db.query('select online_magma_save($1,online_magma_state($1)||$2::jsonb)', [rooms[0], JSON.stringify({
    enemies: [{ ...dragon, hp: 1, nextMoveAt: Date.now() + 60_000, nextAttackAt: Date.now() + 60_000 }],
    bossEncounter: { phase: 'battle', at: Date.now() - 30_000, participants: characters.slice(0,2) },
    magmaGateOpen: true, magmaMidbossDown: true, telegraphs: [],
  })]);
  const defeated = await act(0,'attack',{ dir:'up' });
  assert.equal(defeated.adventure.snapshot.bossEncounter.phase,'cleared');
  assert.equal(defeated.adventure.snapshot.enemies.find(enemy=>enemy.id==='magma_dragon').hp,0);
  await tryEgg(1, 3, 'magma_dragon');
  const naturallyDropped = await state('fire');
  assert.equal(naturallyDropped.location, 'boss_chest');
  assert.equal(naturallyDropped.chest_room_id, rooms[0]);
  assert.equal(naturallyDropped.chest_floor, 3);
  assert.equal(naturallyDropped.character_id, characters[0]);
  assert.equal(naturallyDropped.source, 'boss');
  await assert.rejects(db.query(
    "insert into online_spirit_reservations(element,location,character_id) values('fire','inventory',$1)",
    [characters[2]],
  ), /duplicate key/);
  assert.equal(await query('select count(*)::int value from online_adventure_loot where kind=$1',[key('fire')]),0);
  const matches = [[2,'glacio','ice'],[4,'storm_roc','thunder'],[5,'dark_lord','dark']];
  for (const [floor, boss, attr] of matches) {
    await kill(0, floor, boss, true, false, floor===2 ? 1 : 0);
    assert.equal((await state(attr)).location, 'boss_chest');
  }
  assert.equal(await state('wind'),undefined);
  assert.equal(await state('water'),undefined);
  assert.equal(await state('light'),undefined);

  await place(1,3,dragon.x,dragon.y+2);
  const teammateChest = await act(1,'interact',{id:'magma_reward'});
  assert.ok(teammateChest.bossChestRewards.every(item=>item.kind!==key('fire')));
  assert.equal(await inventory(1,'fire'),0);
  const ownChest = await act(0,'interact',{id:'magma_reward'});
  assert.ok(ownChest.bossChestRewards.some(item=>item.kind===key('fire')));
  assert.equal(await inventory(0,'fire'),1);
  assert.equal((await state('fire')).location,'inventory');
  assert.equal((await state('fire')).chest_room_id,null);

  await place(0,3);
  await act(0,'drop_item',{kind:key('fire')});
  const firstManualDrop = await state('fire');
  await place(1, 2, 33, 6);
  await assert.rejects(act(1,'pickup_item',{ drop_id:firstManualDrop.dungeon_drop }), /落とし物/);
  await place(1, 3, 1, 1);
  await assert.rejects(act(1,'pickup_item',{ drop_id:firstManualDrop.dungeon_drop }), /落とし物/);
  await place(1, 3);
  const poll = await act(1,'poll');
  assert(poll.drops.some(drop => drop.kind === key('fire') && drop.id === firstManualDrop.dungeon_drop));
  await act(1,'pickup_item',{ drop_id:firstManualDrop.dungeon_drop });
  assert.equal(await inventory(1,'fire'),1);
  assert.equal((await state('fire')).character_id,characters[1]);
  await tryEgg(1,3,'magma_dragon');
  assert.equal((await state('fire')).location,'inventory');
  await act(1,'drop_item',{ kind:key('fire') });
  const fromDrop = await state('fire');
  assert.equal(fromDrop.location,'dungeon');
  await place(0,3);
  await act(0,'pickup_item',{ drop_id:fromDrop.dungeon_drop });
  assert.equal((await state('fire')).character_id,characters[0]);
  assert.equal(await inventory(0,'fire'),1);

  await town(0);
  await town(1,5,10);
  await act(0,'drop_item',{ kind:key('fire') });
  const townDrop = await state('fire');
  assert.equal(townDrop.location,'town');
  await act(1,'pickup_item',{ drop_id:townDrop.town_drop });
  assert.equal(await inventory(0,'fire'),0);
  assert.equal((await state('fire')).character_id,characters[1]);

  await town(1,22,4);
  await act(1,'warehouse_enter');
  const transfer = { category:'item', key:key('fire'), amount:1 };
  await act(1,'warehouse_deposit',transfer);
  assert.equal((await state('fire')).location,'warehouse');
  await assert.rejects(use(1,'fire'),/使えません/);
  await act(1,'warehouse_withdraw',transfer);
  assert.equal((await state('fire')).location,'inventory');
  await act(1,'warehouse_exit');

  await assert.rejects(act(1,'use_item',{ kind:key('fire') }),/確認/);
  await assert.rejects(use(1,'fire','dark'),/変わりました/);
  assert.equal(await inventory(1,'fire'),1);
  const imprinted = await use(1,'fire');
  assert.equal(await inventory(1,'fire'),0);
  assert.equal(imprinted.active.spiritElement,'fire');
  assert.equal(imprinted.characters.find(entry=>entry.id===characters[1]).spiritElement,'fire');
  assert.equal((await act(1,'poll')).active.spiritElement,'fire');
  assert.equal((await state('fire')).location,'imprint');
  assert.equal(await testImprint(1),false);
  await tryEgg(1,3,'magma_dragon');
  assert.equal((await state('fire')).character_id,characters[1]);

  await assert.rejects(claim(1,'wind'), /スーパー/);
  await db.query('update online_profiles set super_account=true where user_id=$1', [users[0]]);
  await db.query('update online_characters set catalog_unlocked=true where id=$1',[characters[0]]);
  await claim(0,'fire');
  assert.equal(await inventory(0,'fire'),1);
  assert.equal((await state('fire')).character_id,characters[1], 'an occupied slot stays with its original owner');
  assert.equal((await use(0,'fire')).active.spiritElement,'fire');
  assert.equal(await testImprint(0),true,'unreserved SUPER bypass is marked explicitly');
  assert.equal((await state('fire')).character_id,characters[1]);
  await claim(0,'wind');
  assert.equal((await state('wind')).character_id,characters[0], 'a free slot may be reserved for testing');
  assert.equal((await state('wind')).source,'super');
  assert.equal((await use(0,'wind','fire')).active.spiritElement,'wind');
  assert.equal(await testImprint(0),false);
  assert.equal((await state('fire')).character_id,characters[1], 'switching a test imprint never releases a natural slot');
  await claim(0,'wind');
  assert.equal(await inventory(0,'wind'),1);
  await assert.rejects(use(0,'wind','wind'),/同じ/);
  assert.equal(await inventory(0,'wind'),1);

  await db.query("select online_snow_save($1,online_snow_state($1)||'{\"stairs\":true,\"bossEncounter\":{\"phase\":\"cleared\"}}'::jsonb)",[rooms[0]]);
  await place(1,2,33,7);
  const iceChest = await act(1,'interact',{id:'snow_reward'});
  assert.ok(iceChest.bossChestRewards.some(item=>item.kind===key('ice')));
  const replaced = await use(1,'ice','fire');
  assert.equal(replaced.active.spiritElement,'ice');
  assert.equal(await state('fire'),undefined,'replacing the natural imprint frees its previous slot');
  await kill(0,3,'magma_dragon');
  assert.equal(await state('fire'),undefined,'same room cannot reroll its spent boss reward');
  await kill(1,3,'magma_dragon');
  assert.equal((await state('fire')).location,'boss_chest','the newly free element can naturally drop again');

  // Abandoning inaccessible chest loot releases it. A saved room retains its loot.
  await db.query("update online_adventure_members set finished_at=clock_timestamp(),board_parked=true where room_id=$1",[rooms[1]]);
  assert.equal((await state('fire')).location,'boss_chest');
  await db.query("update online_adventure_members set board_parked=false where room_id=$1",[rooms[1]]);
  assert.equal(await state('fire'),undefined);
  const thunder = await state('thunder');
  await db.query('delete from online_boss_chest_claims where room_id=$1 and floor=$2 and character_id=$3',
    [thunder.chest_room_id,thunder.chest_floor,thunder.character_id]);
  assert.equal(await state('thunder'),undefined,'removed chest loot releases its reservation through the foreign key');

  assert.equal(await query("select has_table_privilege('authenticated','public.online_spirit_reservations','UPDATE') value"), false);
  for (const signature of ['online_maybe_drop_spirit_egg(uuid,int,jsonb)','online_spirit_imprint(text,text,jsonb)',
    'online_reserve_boss_chest_egg(uuid,int,uuid,jsonb)','online_boss_chest_collect(uuid,text)']) {
    assert.equal(await query("select has_function_privilege('authenticated',$1,'EXECUTE') value",[signature]),false);
  }
  console.log('PASS elemental boss loot rate and uniqueness, dungeon/town/warehouse transfer, persistent replacement, SUPER bypass and release');
} finally {
  await db.close();
}
