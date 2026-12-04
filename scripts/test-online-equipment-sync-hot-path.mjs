import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { makeHousingDb } from './housing-test-db.mjs';

const directory = new URL('../supabase/migrations/', import.meta.url);
const capacity = '202612040008_online_inventory_capacity.sql';
const hotPath = '202612040010_online_equipment_sync_hot_path.sql';
const { db, login, rpc } = await makeHousingDb({ before: capacity });
const user = randomUUID();

async function install(name) {
  await db.exec(await readFile(new URL(name, directory), 'utf8'));
}

async function numberOfSyncs(sampleCount, repetitions) {
  await db.exec("set track_functions='all'; select pg_stat_reset();");
  const times = [];
  for (let sample = 0; sample < sampleCount; sample++) {
    await db.exec(`do $$ declare started timestamptz:=clock_timestamp(); begin
      for run in 1..${repetitions} loop perform online_world('poll','{}'); end loop;
      perform set_config('test.poll_ms',
        (1000*extract(epoch from clock_timestamp()-started)/${repetitions})::text,false);
    end$$`);
    const { rows: [time] } = await db.query("select current_setting('test.poll_ms') as ms");
    times.push(Number(time.ms));
  }
  await db.exec('select pg_stat_force_next_flush(); select pg_stat_clear_snapshot();');
  const { rows: [stats] } = await db.query(`select coalesce(sum(calls),0)::int as calls
    from pg_stat_user_functions where funcname='online_sync_instances'`);
  await db.exec("set track_functions='none';");
  return { calls: stats.calls, medianMs: times.sort((a,b) => a-b)[Math.floor(times.length/2)] };
}

try {
  await db.query('insert into auth.users values($1)', [user]);
  await login(user);
  for (const name of ['Veteran', 'Spare']) await rpc('create_character', { name, gender: 'male' });
  const { characters: [first, second] } = await rpc('list');
  const variant = 'star_w_iron_dagger';
  for (const character of [first, second]) {
    const weapons = Array(150).fill('w_iron_dagger').concat(variant);
    await db.query(`update online_characters set equipment=jsonb_set(equipment,'{weapon}',$2),
      inventory=jsonb_set(inventory,'{potion}','310') where id=$1`, [character.id, JSON.stringify(weapons)]);
  }
  // Preserve already-issued instance IDs when loading characters saved before the limits.
  const { characters: [normalized] } = await rpc('list');
  const weapon = normalized.instances.weapon.at(-1);
  assert.equal(weapon.key, variant);
  await rpc('join', { character_id: first.id });
  await rpc('equip', { slot: 'weapon', instanceId: weapon.id, key: variant });
  await rpc('set_quick_slot', { index: 0, ref: { category: 'weapon', key: variant, instanceId: weapon.id } });
  await rpc('set_quick_slot', { index: 1, ref: { category: 'item', key: 'potion' } });

  for (const name of (await readdir(directory)).sort()) {
    if (name >= capacity && name < hotPath && name.includes('_online_')) await install(name);
  }
  const before = await rpc('poll');
  const benchmark = process.argv.includes('--benchmark');
  const samples = benchmark ? 5 : 1;
  const repetitions = benchmark ? 24 : 3;
  const prior = await numberOfSyncs(samples, repetitions);
  assert.equal(prior.calls, 2*samples*repetitions, 'legacy poll runs one equipment sweep for each character');

  await install(hotPath);
  const after = await rpc('poll');
  assert.deepEqual(after.active, before.active);
  assert.deepEqual(after.characters, before.characters);
  assert.equal(after.active.instances.weapon.length, 151);
  assert.equal(after.active.inventory.potion, 310);
  assert.equal(after.active.gear.weapon_instance_id, weapon.id);
  assert.equal(after.active.quickSlots[0].instanceId, weapon.id);
  const current = await numberOfSyncs(samples, repetitions);
  assert.equal(current.calls, 0, 'clean heartbeats skip instance reconciliation');

  // Dungeon recall, spirit imprint and similar wrappers may consume an item and request a poll.
  await db.query("update online_characters set inventory=jsonb_set(inventory,'{potion}','0') where id=$1", [first.id]);
  const spent = await rpc('poll');
  assert.equal(spent.active.quickSlots[1], null);
  assert.equal(spent.active.quickSlots[0].instanceId, weapon.id);

  // Character selection still repairs a legacy save missing its equipment metadata.
  await db.query("update online_characters set instances=jsonb_set(instances,'{weapon}','[]') where id=$1", [second.id]);
  const selected = await rpc('join', { character_id: second.id });
  assert.equal(selected.active.instances.weapon.length, 151);
  assert.equal(selected.active.instances.weapon.at(-1).key, variant);
  assert.equal(selected.active.inventory.potion, 310);
  if (benchmark) console.log(JSON.stringify({ prior, current, samples, repetitions }));
  console.log('PASS: clean heartbeats, saved variants and overflow, depleted item shortcuts, and legacy character selection.');
} finally {
  await db.close();
}
