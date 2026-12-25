import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';
import {weaponSix,families} from '../src/online/weaponSix.ts';
import {randomUUID} from 'node:crypto';
const {db,login,rpc}=await makeHousingDb({extensions:{pgcrypto:(await import('@electric-sql/pglite/contrib/pgcrypto')).pgcrypto}});
try{
 for(const f of ['towns','aquabelle','aquabelle-market','town-layouts','adventure-refresh','party-passage','villages','cooldown','village-expansion','ramil','jelly-split',...(process.env.ZERO_TEST_ORIGINAL_CLOCK?[]:['attack-motion']),'entry-rock','entry-rock-owner','combat-pace','stone-hall','entry-camp','mastery'])await db.exec(await readFile('server/'+f+'.sql','utf8'));
 const uid=randomUUID();
 await db.query('insert into auth.users values($1)',[uid]);await login(uid);
 const {characters:[{id}]}=await rpc('create_character',{name:'BookTest',gender:'male'});
 await rpc('join',{character_id:id});
 const apply=async()=>db.exec(await readFile('server/six-book.sql','utf8'));
 const give=(key,star=false)=>db.query("select online_give_equipment($1,$2,$3)",[id,key,star]);
 const active=async()=>(await rpc('poll')).active;
 const equip=w=>rpc('equip',{slot:'weapon',instanceId:w.id,equipped:true});
 const manage=(w,op,p={})=>rpc('mastery',{id:w.id,op,six:true,...p});
 const edit=(sql)=>db.query('update online_characters set '+sql+' where id=$1',[id]);
 const setXp=(index,xp)=>edit(`instances=jsonb_set(instances,'{weapon,${index},master,xp}','${xp}')`);
 await give('w_hammer_0');
 await give('w_bow_fire',true);
 const [hammer,bow]=(await active()).instances.weapon;
 await equip(hammer);
 await setXp(0,8000);
 await manage(hammer,'bind',{slot:0,skill:'second'});
 await manage(bow,'bind',{slot:1,skill:'heal'});
 await give('w_hammer_4',true);
 await setXp(2,196020);
 await edit(`instances=jsonb_set(instances,'{weapon,2,master,roll}','["nova","drain","eclipse"]')`);
 await manage((await active()).instances.weapon[2],'bind',{slot:2,skill:'ultimate'});
 const old=await active();
 await apply();
 const migrated=await active();
 assert.deepEqual(migrated.gear,old.gear);
 for(const [i,w] of migrated.instances.weapon.entries()){
  const {six,variants,...legacy}=w.master;
  assert.equal(six.length,5);
  assert.ok(Array.isArray(variants));
  assert.deepEqual({...w,master:legacy},old.instances.weapon[i]);
 }
 const [mid,low,max]=migrated.instances.weapon;
 assert.equal(mid.master.six[0],'second');
 assert.equal(max.master.six[4],'ultimate');
 assert.equal(low.master.bar[1],'heal');
 await apply();
 await db.query('select online_rebuild_instances($1)',[id]);
 assert.deepEqual((await active()).instances.weapon,migrated.instances.weapon);
 assert.deepEqual((await active()).gear,old.gear);
 console.log('PASS migration twice: gear, slots, legacy rolls, unlocks and XP preserved');

 // Compare the client catalogue against the DB, including every starred key.
 const samples=(await db.query(`select key,case when starts_with(key,'w_hammer_') then 'hammer' else weapon_type end as family,
  zero_master_six_weapon(jsonb_build_object('key',key)) as normal,
  zero_master_six_weapon(jsonb_build_object('key','star_'||key)) as starred
  from online_catalog where category='weapon'`)).rows;
 assert.deepEqual(new Set(samples.map(x=>x.family)),new Set(families));
 for(const {normal,starred,family} of samples){
  for(const {master:{six,bar,variants,autoE}} of [normal,starred]){
   const keys=['base',...six];
   assert.equal(keys.length,6);
   assert.deepEqual(new Set(keys),new Set(weaponSix[family].map(s=>s.key)));
   assert.deepEqual(bar,['base','second','heal']);
   assert.equal(autoE,true);
   assert.ok(variants.every(k=>keys.includes(k)));
  }
 }
 await db.query('select setseed(0.333)');
 const {rows:[{permutations,rare,base}]}=await db.query(`with rolls as materialized (
  select zero_master_six_weapon('{"key":"w_hammer_0"}')->'master' as m from generate_series(1,1500)
 ) select count(distinct m->'six')::int permutations,sum(jsonb_array_length(m->'variants'))::int rare,
  count(*) filter(where (m->'variants')?'base')::int as base from rolls`);
 assert.equal(permutations,120);
 assert.ok(rare>=750&&rare<=1050&&base>=100&&base<=200);
 console.log('PASS all '+samples.length+' weapon keys, 60 skills, 120 permutations, '+rare+'/9000 variant skills');

 // Check each unlock boundary with exact weapon XP. Shared and passive
 // skills cannot make a locked slot available, even with an invalid known list.
 const {rows}=await db.query(`with samples as (
  select w,skill,lvl from jsonb_array_elements($1::jsonb) w
  cross join lateral jsonb_each_text(zero_master_book(w)) s(skill,lvl)
  where skill='base' or (w#>'{master,six}')?skill
 ) select skill,lvl::int as lvl,
 zero_master_available(jsonb_set(w,'{master,xp}',to_jsonb(20*(lvl::int-1)^2)),'[]',skill) as ok,
 case when lvl::int>1 then zero_master_available(
   jsonb_set(w,'{master,xp}',to_jsonb(20*(lvl::int-1)^2-1)),jsonb_build_array(skill),skill)
   else false end as early from samples`,[JSON.stringify(samples.map(x=>x.normal))]);
 assert.deepEqual(new Set(rows.map(r=>r.lvl)),new Set([1,5,15,30,50,100]));
 assert.equal(rows.length,samples.length*6);
 for(const r of rows){assert.equal(r.ok,true);assert.equal(r.early,false)}

 await assert.rejects(manage(low,'bind',{slot:0,skill:low.master.six[0]}));
 await assert.rejects(manage(max,'bind',{slot:1,skill:'fallen_star'}));
 await assert.rejects(manage(max,'bind',{slot:3,skill:'bell_chime'}));
 await assert.rejects(manage(low,'inherit',{donor:max.id,skill:'bell_chime'}));
 await manage(low,'bind',{slot:2,skill:'eclipse'});
 await manage(max,'bind',{slot:0,skill:'bell_chime'});
 await edit("inventory=inventory||'{\"stone\":4}',gold=100000");
 await manage(low,'feed');
 await manage(low,'bind',{slot:1,skill:low.master.six[0]});
 await manage(low,'inherit',{donor:max.id,skill:'heal'});
 const afterInherit=(await active()).gear.learnedSkills;
 assert.ok(old.gear.learnedSkills.every(k=>afterInherit.includes(k)));
 assert.ok(afterInherit.every(k=>['heal','burst','line','nova','pierce','drain','surge','starfall','eclipse'].includes(k)));
 assert.equal((await active()).instances.weapon[1].master.legacy,'heal');
 console.log('PASS unlock thresholds, QER, foreign skill rejection, shared skills survive inheritance');

 const grant=(starred,maxWeapon)=>rpc('claim_item',{key:'w_hammer_0',starred,passiveCode:'C',maxWeapon});
 await assert.rejects(grant(true,true));
 await db.query('update online_profiles set super_account=true where user_id=$1',[uid]);
 await edit('catalog_unlocked=true');
 const standard=(await grant(false,false)).active.instances.weapon.at(-1);
 assert.equal(standard.master.xp,0);
 for(const star of [false,true]){
  const weapons=(await grant(star,true)).active.instances.weapon;
  const newest=weapons.at(-1);
  assert.equal(newest.key,(star?'star_':'')+'w_hammer_0');
  assert.equal(newest.plus,50);assert.equal(newest.dur,newest.max);
  assert.equal(newest.master.xp,196020);assert.equal(newest.master.wake,3);
  assert.deepEqual(new Set(newest.master.six),new Set(mid.master.six));
  assert.deepEqual(newest.passive,{code:'C',level:10});
  assert.deepEqual(weapons.find(w=>w.id===standard.id),standard);
 }
 const fresh=(await active()).instances.weapon.at(-1);
 const stored={category:'weapon',key:fresh.key,instanceId:fresh.id};
 await db.query("update online_presence set location='warehouse' where user_id=$1",[uid]);
 await rpc('warehouse_deposit',stored);
 await rpc('warehouse_withdraw',stored);
 await db.query("update online_presence set location='town' where user_id=$1",[uid]);
 await db.query('select online_rebuild_instances($1)',[id]);
 assert.deepEqual((await active()).instances.weapon.at(-1),fresh);
 console.log('PASS normal & max cheat, duplicate protection and warehouse round-trip');

 // A stale tab cannot interpret a new skill in the default bar. Its raw
 // E remains 'second'; updated clients opt into the real rolled E.
 const latest=async()=>(await active()).instances.weapon.at(-1).master;
 const knownOrder=['bell_chime','second','ultimate','thunder_maul','tectonic_crash'];
 await edit(`instances=jsonb_set(instances,'{weapon,-1,master,six}','${JSON.stringify(knownOrder)}')`);
 await manage(fresh,'bind',{slot:2,skill:'heal'});
 assert.equal((await latest()).autoE,true);
 await manage(fresh,'bind',{slot:0,skill:'bell_chime'});
 assert.deepEqual((await latest()).bar,['bell_chime','base','heal']);
 assert.equal((await latest()).autoE,undefined);
 await manage(standard,'bind',{slot:1,skill:'heal'});
 const other=(await active()).instances.weapon.find(w=>w.id===standard.id);
 assert.equal(other.master.autoE,undefined);
 assert.deepEqual(other.master.bar,['base','heal',standard.master.six[0]]);
 await manage((await active()).instances.weapon.at(-2),'bind',{slot:1,skill:'heal',six:false});
 assert.equal((await active()).instances.weapon.at(-2).master.autoE,undefined);

 await equip(fresh);
 const testMaster={...fresh.master,six:knownOrder,variants:['bell_chime']};
 await edit(`instances=jsonb_set(instances,'{weapon,-1,master}','${JSON.stringify(testMaster)}')`);
 await db.query("update online_presence set x=13,y=10 where user_id=$1",[uid]);
 await rpc('room_create',{name:'SixBook'});
 const cast=async(slot,variant,six=true)=>(await db.query(`select zero_master_cast(c,m,$2) fx
  from online_characters c join online_adventure_members m on m.character_id=c.id where c.id=$1`,
  [id,JSON.stringify({masterSlot:slot,masterId:fresh.id,variant,six})])).rows[0].fx;
 await assert.rejects(cast(1,true,false),/未解放/);
 const rareFx=await cast(1,false);
 assert.equal(rareFx.family,'hammer');
 assert.equal(rareFx.code,'bell_chime');
 assert.equal(rareFx.variant,true);
 assert.equal((await cast(0,true)).variant,false);
 await assert.rejects(cast(1,false));
 await assert.rejects(cast(3,false));
 console.log('PASS old/new E, manual swaps, authoritative cast metadata, cooldown and slot bounds');
}finally{await db.close()}
