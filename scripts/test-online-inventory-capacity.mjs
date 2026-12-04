import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { makeHousingDb } from './housing-test-db.mjs';

const migration = '202612040008_online_inventory_capacity.sql';
const { db, login, rpc } = await makeHousingDb({ before: migration });
const users = [randomUUID(), randomUUID()];
const ids = [];
const character = async i => (await db.query(
  'select inventory,equipment,instances,warehouse,gold,gear from online_characters where id=$1', [ids[i]],
)).rows[0];
const place = (i, x, y) => db.query(
  "update online_presence set location='town',x=$2,y=$3,moved_at='epoch',seen_at=now() where user_id=$1",
  [users[i], x, y],
);
async function act(i, action, payload) {
  await login(users[i]);
  return rpc(action, payload);
}
async function market(i, action, payload) {
  await login(users[i]);
  return (await db.query('select online_town_commerce($1,$2) as s', [
    action, JSON.stringify({ ...payload, requestId: randomUUID() }),
  ])).rows[0].s;
}
const grant = (i, key) => db.query('select online_give_equipment($1,$2,false)', [ids[i], key]);
const count = pieces => Object.values(pieces).reduce((total, list) => total + list.length, 0);
const dagger = 'w_iron_dagger';
const full = /所持上限/;
const pending = async i => (await db.query(
  'select item_key,amount from online_pending_cooperation_rewards where character_id=$1 order by item_key',
  [ids[i]],
)).rows;

try {
  for (const [i, user] of users.entries()) {
    await db.query('insert into auth.users values($1)', [user]);
    await login(user);
    const created = await rpc('create_character', { name: `BagTest${i}`, gender: 'male' });
    ids.push(created.characters[0].id);
    await rpc('join', { character_id: ids[i] });
  }

  const carryKeys = { weapon: Array(100).fill(dagger), armor: Array(51).fill('leather') };
  const storedKeys = Array(299).fill(dagger);
  const storedInstances = storedKeys.map(key => ({ id: randomUUID(), key, dur: 0, max: 0 }));
  await db.query(
    `update online_characters set equipment=equipment||$2::jsonb,
      inventory=inventory||'{"potion":310,"invis":99,"mystery_bread":30,"dynamite":30}',gold=1000,
      warehouse=jsonb_set(jsonb_set(jsonb_set(warehouse,'{equipment,weapon}',$3),'{instances,weapon}',$4),
        '{inventory,potion}','989') where id=$1`,
    [ids[0], JSON.stringify(carryKeys), JSON.stringify(storedKeys), JSON.stringify(storedInstances)],
  );
  await db.query('select online_sync_instances($1)', [ids[0]]);
  const beforeMigration = await character(0);
  await db.exec(await readFile(new URL(`../supabase/migrations/${migration}`, import.meta.url), 'utf8'));
  assert.deepEqual(await character(0), beforeMigration, 'existing overflow and equipment IDs stay intact');
  await assert.rejects(grant(0, dagger), full, 'total equipment cap includes all categories');
  await assert.rejects(grant(0, 'potion'), full);
  await assert.rejects(grant(0, 'invis'), full);
  await assert.rejects(grant(0, 'dynamite'), full);

  await place(0, 22, 4);
  await act(0, 'warehouse_enter');
  const item = { category: 'item', key: 'potion' };
  await assert.rejects(act(0, 'warehouse_deposit', { ...item, amount: 11 }), /倉庫の消耗品/);
  assert.equal((await character(0)).inventory.potion, 310);
  await act(0, 'warehouse_deposit', { ...item, amount: 10 });
  assert.equal((await character(0)).inventory.potion, 300);
  assert.equal((await character(0)).warehouse.inventory.potion, 999);
  await assert.rejects(act(0, 'warehouse_withdraw', { ...item, amount: 1 }), full);

  const weapon = (await character(0)).instances.weapon.at(-1);
  const otherWeapon = (await character(0)).instances.weapon.at(-2);
  await act(0, 'warehouse_deposit', { category: 'weapon', key: weapon.key, instanceId: weapon.id });
  const atCap = await character(0);
  assert.equal(count(atCap.equipment), 150);
  assert.equal(count(atCap.warehouse.equipment), 300);
  assert.equal(atCap.warehouse.instances.weapon.at(-1).id, weapon.id);
  await assert.rejects(
    act(0, 'warehouse_deposit', { category: 'weapon', key: otherWeapon.key, instanceId: otherWeapon.id }),
    /倉庫の装備上限は300個/,
  );
  await assert.rejects(
    act(0, 'warehouse_withdraw', { category: 'weapon', key: weapon.key, instanceId: weapon.id }),
    full,
  );
  await act(0, 'warehouse_exit');
  await place(0, 2, 13);
  await assert.rejects(act(0, 'gacha'), full);
  assert.equal((await character(0)).gold, 1000, 'gacha at capacity does not charge');

  const { rows: [drop] } = await db.query(
    "insert into online_ground_items(kind,category,x,y,dropped_by) values('potion','item',2,13,$1) returning id",
    [users[1]],
  );
  await assert.rejects(act(0, 'pickup_item', { drop_id: drop.id }), full);
  assert.equal((await db.query('select 1 from online_ground_items where id=$1', [drop.id])).rows.length, 1);

  await place(0, 22, 7);
  await place(1, 22, 7);
  await grant(1, 'potion');
  const listed = await market(1, 'market_sell', { category: 'item', key: 'potion', price: 15 });
  await assert.rejects(market(0, 'market_buy', { listingId: listed.listingId }), full);
  assert.equal((await character(0)).gold, 1000, 'failed market purchase leaves buyer gold intact');
  assert.equal((await db.query('select status from online_market_listings where id=$1', [listed.listingId])).rows[0].status, 'active');

  await place(0, 4, 10);
  await place(1, 4, 10);
  const { adventure: { id: room } } = await act(0, 'room_create', { name: 'Bag capacity' });
  await act(1, 'room_join', { room_id: room });
  const { rows: [floor] } = await db.query("select snapshot from online_adventure_rooms where id=$1", [room]);
  await db.query("insert into online_room_boss_clears(room_id,floor,defeat_x,defeat_y) values($1,1,53,8)", [room]);
  await db.query("insert into online_boss_chest_claims(room_id,floor,character_id) values($1,1,$2)", [room, ids[0]]);
  await db.query('update online_adventure_rooms set snapshot=$2 where id=$1', [room, JSON.stringify({
    ...floor.snapshot, stairs: true, bossEncounter: { phase: 'cleared', at: Date.now() - 60_000 },
  })]);
  await db.query('update online_adventure_members set x=53,y=9 where character_id=$1', [ids[0]]);
  await assert.rejects(act(0, 'interact', { id: 'vesper_reward' }), /ダイヤの宝箱/);
  assert.equal((await act(0, 'poll')).adventure.snapshot.bossChest.opened, false);
  assert.equal((await db.query(
    'select claimed_at from online_boss_chest_claims where room_id=$1 and floor=1 and character_id=$2',
    [room, ids[0]],
  )).rows[0].claimed_at, null);
  await act(0, 'drop_equipment', { slot: 'weapon', key: otherWeapon.key, instanceId: otherWeapon.id });
  assert.equal((await act(0, 'interact', { id: 'vesper_reward' })).adventure.snapshot.bossChest.opened, true);
  assert.equal(count((await character(0)).equipment), 150);

  const { rows: [magma] } = await db.query("select data from online_adventure_config where id='floor3'");
  const valves = magma.data.valves;
  assert(valves.length > 1);
  const finalValve = valves.at(-1);
  const firstValves = valves.slice(0, -1);
  const { rows: [magmaState] } = await db.query('select online_magma_state($1) as state', [room]);
  await db.query('select online_magma_save($1,$2)', [room, JSON.stringify({
    ...magmaState.state, magmaMidbossDown: true, magmaGateOpen: false,
    magmaValves: Object.fromEntries(firstValves.map(valve => [valve.id, Date.now() + 45_000])),
    magmaValveOperators: Object.fromEntries(firstValves.map(valve => [valve.id, ids[0]])),
  })]);
  await db.query('update online_adventure_members set floor=3,x=$2,y=$3 where character_id=any($1)',
    [ids, finalValve.x, finalValve.y + 1]);
  const gate = await act(1, 'interact', { id: finalValve.id });
  assert.equal(gate.adventure.snapshot.magmaGateOpen, true, 'a fully packed teammate cannot block the gate');
  const [reward] = await pending(0);
  assert.equal(reward.amount, 1, 'full teammate keeps their cooperation reward');
  assert.deepEqual(await pending(1), []);
  const teammate = (await character(1)).inventory;
  assert.equal((teammate.dynamite ?? 0) + (teammate.mystery_bread ?? 0), 1);
  await act(0, 'drop_item', { kind: reward.item_key });
  assert.equal((await character(0)).inventory[reward.item_key], 30, 'free space receives the pending bonus');
  assert.deepEqual(await pending(0), []);
  assert.equal((await db.query(
    "select has_table_privilege('authenticated','online_pending_cooperation_rewards','select,insert,update') as allowed",
  )).rows[0].allowed, false);
  console.log('PASS: equipment and stacks, preserved overflow, atomic warehouse/market/gacha/pickup, boss and co-op rewards.');
} finally {
  await db.close();
}
