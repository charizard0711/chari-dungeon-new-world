import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { makeHousingDb } from './housing-test-db.mjs';

const migration = '202612060001_online_personal_boss_chest_drops.sql';
const { db, login, rpc } = await makeHousingDb({ before: migration });
const party = ['Finisher', 'Participant', 'Contributor', 'Visitor'].map(name=>({ uid:randomUUID(), name }));
const [finisher,participant,contributor,visitor] = party;
const value = async (sql,params=[]) => (await db.query(sql,params)).rows[0]?.value;
const state = (theme,room) => value(`select online_${theme}_state($1) as value`,[room]);
const save = (theme,room,snapshot) => db.query(`select online_${theme}_save($1,$2::jsonb)`,[room,JSON.stringify(snapshot)]);
const config = floor => value('select data as value from online_adventure_config where id=$1',['floor'+floor]);
const base = kind => kind.replace(/^star_/,'');
const eggKey = 'spirit-egg-dark';
const loadout = player => value(`select jsonb_build_object(
  'items',inventory,'equipment',equipment,'instances',instances,'equipmentCount',online_equipment_count(equipment)
) as value from online_characters where id=$1`,[player.cid]);
const egg = () => value(`select jsonb_build_object('holder',character_id,'location',location,'source',source,
  'room',chest_room_id,'floor',chest_floor,'ground',dungeon_drop) as value
  from online_spirit_reservations where element='dark'`);
const act = async (player,action,payload) => {
  await login(player.uid);
  return rpc(action,payload);
};
const position = async (player,floor,x,y) => {
  await db.query(`update online_adventure_members set floor=$2,x=$3,y=$4,rail_trip=null,attack_at='epoch'
    where character_id=$1 and finished_at is null`,[player.cid,floor,x,y]);
  await db.query(`update online_presence set location='dungeon',seen_at=clock_timestamp(),moved_at='epoch'
    where user_id=$1`,[player.uid]);
};
const open = (player,id) => act(player,'interact',{id});
const claim = (room,floor,player) => value(`select jsonb_build_object('rewards',reward_loot,'opened',claimed_at is not null) as value
  from online_boss_chest_claims where room_id=$1 and floor=$2 and character_id=$3`,[room,floor,player.cid]);
const countGround = (room,floor) => value('select count(*)::int as value from online_adventure_loot where room_id=$1 and floor=$2',[room,floor]);

try {
  for (const player of party) {
    await db.query('insert into auth.users values($1)',[player.uid]);
    player.cid = (await act(player,'create_character',{name:player.name,gender:'male'})).characters[0].id;
    await act(player,'join',{character_id:player.cid});
    await db.query('update online_presence set x=4,y=10 where user_id=$1',[player.uid]);
  }
  const { adventure:{ id:room } } = await act(finisher,'room_create',{name:'Boss Reward QA'});
  for (const player of party.slice(1)) await act(player,'room_join',{room_id:room});

  // A first clear from before this migration has no escrowed boss drops.
  const snowBoss = (await config(2)).boss;
  await save('snow',room,{...await state('snow',room),stairs:true,
    bossEncounter:{phase:'cleared',at:Date.now()-60_000},enemies:[{...snowBoss,hp:0}]});
  await db.query('insert into online_room_boss_clears(room_id,floor,defeat_x,defeat_y) values($1,2,$2,$3)',
    [room,snowBoss.x,snowBoss.y]);
  await db.query('insert into online_boss_chest_claims(room_id,floor,character_id) values($1,2,$2)',[room,visitor.cid]);

  await db.exec(await readFile(new URL('../supabase/migrations/'+migration,import.meta.url),'utf8'));
  assert.deepEqual(await claim(room,2,visitor),{rewards:null,opened:false});
  await position(visitor,2,snowBoss.x,snowBoss.y+1);
  const legacyBefore = await loadout(visitor);
  const legacyOpened = await open(visitor,'snow_reward');
  assert.equal(legacyOpened.adventure.snapshot.bossChest.opened,true);
  assert.deepEqual(legacyOpened.bossChestRewards.map(reward=>reward.category),['weapon']);
  assert.equal((await loadout(visitor)).equipmentCount,legacyBefore.equipmentCount+1);
  await assert.rejects(open(visitor,'snow_reward'),/開封済み/);

  // Pin reward selectors so the integration test observes two distinct gear slots and a unique egg.
  await db.exec(`
    create or replace function public.online_spirit_drop_roll() returns double precision
    language sql volatile set search_path=public,pg_temp as $$select 0::double precision$$;
    create or replace function public.online_dark_gear(weapon_only boolean) returns online_catalog
    language sql volatile set search_path=public,pg_temp as $$
      select c from online_catalog c where c.key=case when weapon_only then 'w_katana_iron' else 'armor_dawn' end
    $$;
    create or replace function public.online_floor_rare_item() returns text
    language sql volatile as $$select 'mystery_bread'::text$$;
    create or replace function public.online_floor_consumable() returns text
    language sql volatile as $$select 'potion'::text$$;
  `);
  const dark = await config(5), boss = dark.boss;
  await save('dark',room,{...await state('dark',room),stairs:false,telegraphs:[],
    darkBossPhase:3,darkEclipsesDone:3,realtimeAt:Date.now(),
    bossEncounter:{phase:'battle',at:Date.now()-3500,participants:[participant.cid],retainersSpawned:true},
    enemies:[{...boss,hp:1,contributors:{[contributor.cid]:true},nextMoveAt:9e12,nextAttackAt:9e12}],
  });
  await position(finisher,5,boss.x,boss.y+1);
  await position(participant,4,5,5);
  await position(contributor,5,dark.spawn.x,dark.spawn.y);
  await position(visitor,5,dark.spawn.x+1,dark.spawn.y);
  const beforeKill = await Promise.all(party.map(loadout));

  const defeated = await act(finisher,'attack',{dir:'up'});
  assert.equal(defeated.adventure.snapshot.enemies.find(e=>e.id===boss.id).hp,0);
  assert.deepEqual(defeated.adventure.snapshot.bossChest,{
    id:'dark_reward',x:boss.x,y:boss.y,eligible:true,opened:false,
  });
  assert.equal(defeated.bossChestRewards,undefined,'nothing is awarded before opening');
  assert.equal(await countGround(room,5),0,'true area bosses no longer scatter equipment, consumables, or eggs');
  assert.deepEqual(await Promise.all(party.map(loadout)),beforeKill,'defeat alone leaves all inventories intact');
  assert.deepEqual(await egg(),{holder:finisher.cid,location:'boss_chest',source:'boss',room,floor:5,ground:null});

  const entitled = party.slice(0,3);
  const staged = await Promise.all(entitled.map(player=>claim(room,5,player)));
  for (const receipt of staged) {
    assert.equal(receipt.opened,false);
    const [weapon,gear,rare,optional] = receipt.rewards;
    assert.deepEqual({...weapon,kind:base(weapon.kind)},{kind:'w_katana_iron',category:'weapon',amount:1});
    assert.deepEqual({...gear,kind:base(gear.kind)},{kind:'armor_dawn',category:'armor',amount:1});
    assert.deepEqual(rare,{kind:'mystery_bread',category:'item',amount:1});
    assert.ok(receipt.rewards.length===3||receipt.rewards.length===4);
    if (optional) assert.deepEqual(optional,{kind:'potion',category:'item',amount:1});
  }
  assert.equal(await claim(room,5,visitor),undefined,'a room member outside the fight has no claim');
  await position(visitor,5,boss.x,boss.y+1);
  assert.equal((await act(visitor,'poll')).adventure.snapshot.bossChest.eligible,false);
  await assert.rejects(open(visitor,'dark_reward'),/参加した人/);

  // One spare equipment slot is insufficient; the unopened bundle and egg must remain intact.
  await db.query(`update online_characters set equipment=jsonb_set(equipment,'{weapon}',(
    select jsonb_agg('w_iron_dagger'::text) from generate_series(1,149-online_equipment_count(equipment)+jsonb_array_length(equipment->'weapon'))
  )) where id=$1`,[finisher.cid]);
  assert.equal((await loadout(finisher)).equipmentCount,149);
  await assert.rejects(open(finisher,'dark_reward'),/装備がいっぱい/);
  assert.equal((await loadout(finisher)).equipmentCount,149);
  assert.deepEqual((await loadout(finisher)).items,beforeKill[0].items);
  assert.deepEqual(await claim(room,5,finisher),staged[0]);
  assert.equal((await egg()).location,'boss_chest');
  await db.query('update online_characters set equipment=$2::jsonb,instances=$3::jsonb where id=$1',
    [finisher.cid,JSON.stringify(beforeKill[0].equipment),JSON.stringify(beforeKill[0].instances)]);

  // A full consumable stack must also refuse the entire opening, including the equipment.
  await db.query("update online_characters set inventory=jsonb_set(inventory,'{mystery_bread}','30') where id=$1",[finisher.cid]);
  const full = await loadout(finisher);
  await assert.rejects(open(finisher,'dark_reward'),/消耗品がいっぱい/);
  assert.deepEqual(await loadout(finisher),full);
  assert.deepEqual(await claim(room,5,finisher),staged[0]);
  assert.equal((await egg()).location,'boss_chest');
  await db.query('update online_characters set inventory=$2::jsonb where id=$1',[finisher.cid,JSON.stringify(beforeKill[0].items)]);

  for (const [index,player] of entitled.entries()) {
    await position(player,5,boss.x,boss.y+1);
    const pending = await act(player,'poll');
    assert.equal(pending.adventure.snapshot.bossChest.opened,false,'other claims do not open your chest');
    assert.equal(pending.bossChestRewards,undefined);
    const expected = [...staged[index].rewards];
    if (player===finisher) expected.push({kind:eggKey,category:'item',amount:1});
    const opened = await open(player,'dark_reward');
    assert.equal(opened.adventure.snapshot.bossChest.opened,true);
    assert.deepEqual(opened.bossChestRewards,expected,'the RPC only returns this player’s staged grants');
    const after = await loadout(player);
    assert.equal(after.equipmentCount,beforeKill[index].equipmentCount+2);
    for (const reward of expected.filter(item=>item.category==='item')) {
      assert.equal(after.items[reward.kind],(beforeKill[index].items[reward.kind]??0)+reward.amount);
    }
    assert.equal(after.items[eggKey]??0,player===finisher?1:0);
    assert.equal((await act(player,'poll')).bossChestRewards,undefined,'reward notification is delivered once');
    await assert.rejects(open(player,'dark_reward'),/開封済み/);
    assert.deepEqual(await loadout(player),after);
    for (const other of entitled.slice(index+1)){
      assert.deepEqual(await loadout(other),beforeKill[entitled.indexOf(other)]);
    }
  }
  assert.deepEqual(await loadout(visitor),beforeKill[3]);
  assert.deepEqual(await egg(),{holder:finisher.cid,location:'inventory',source:'boss',room:null,floor:null,ground:null});

  const spent = await Promise.all(entitled.map(player=>claim(room,5,player)));
  await db.query('select online_floor_kill($1,5,$2,$3::jsonb)',[room,finisher.cid,JSON.stringify({...boss,hp:0})]);
  assert.deepEqual(await Promise.all(entitled.map(player=>claim(room,5,player))),spent,'a repeated defeat never rerolls a first-clear claim');
  assert.equal(await countGround(room,5),0);
  await db.query("select online_floor_kill($1,5,$2,'{\"id\":\"elite_qa\",\"x\":33,\"y\":40,\"elite\":true}'::jsonb)",[room,finisher.cid]);
  const normal = (await db.query('select kind,category from online_adventure_loot where room_id=$1 and floor=5',[room])).rows;
  assert.ok(normal.some(drop=>base(drop.kind)==='armor_dawn'&&drop.category==='armor'));
  assert.ok(normal.some(drop=>drop.kind==='mystery_bread'));
  assert.equal(await value("select has_table_privilege('authenticated','online_boss_chest_claims','SELECT') as value"),false);
  console.log('PASS personal boss drops: 5F defeat, eligible bundles, unique egg, atomic limits, repeat protection, old claims and ordinary drops');
} finally {
  await db.close();
}
