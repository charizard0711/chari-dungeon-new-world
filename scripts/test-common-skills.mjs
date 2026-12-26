import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { makeHousingDb } from './housing-test-db.mjs';

const { db, login, rpc } = await makeHousingDb({ extensions: { pgcrypto } });
try {
 for (const migration of ['towns','aquabelle','aquabelle-market','town-layouts','adventure-refresh','party-passage','villages',
  'cooldown','village-expansion','ramil','jelly-split',...(process.env.ZERO_TEST_ORIGINAL_CLOCK?[]:['attack-motion']),
  'entry-rock','entry-rock-owner','combat-pace','stone-hall','entry-camp','mastery','six-book','six-combat','common-skills','common-skills']) {
  await db.exec(await readFile('server/' + migration + '.sql', 'utf8'));
 }
 console.log('PASS six-combat migration repeated');
 const q = async (sql, params=[]) => (await db.query(sql,params)).rows;
 const scalar = async (...args) => Object.values((await q(...args))[0])[0];
 assert.equal(await scalar("select count(*)::int from pg_proc where starts_with(proname,'zero_six_') and (has_function_privilege('anon',oid,'execute') or has_function_privilege('authenticated',oid,'execute'))"),0);
 const uid=randomUUID();
 await q('insert into auth.users values($1)',[uid]); await login(uid);
 const {characters:[{id}]}=await rpc('create_character',{name:'SixFight',gender:'male'});
 await rpc('join',{character_id:id});
 const weapons=await q("select distinct on (family) case when starts_with(key,'w_hammer_') then 'hammer' else weapon_type end family,key from online_catalog where weapon_type is not null and skill is not null order by family,key");
 assert.equal(weapons.length,10);
 for (const w of weapons) await q("select online_give_equipment($1,$2,false)",[id,w.key]);
 await q("update online_catalog set attack_min=100,attack_max=100 where weapon_type is not null");
 await q("update online_presence set x=13,y=10 where user_id=$1",[uid]);
 const before=await scalar("select instances->'weapon' from online_characters where id=$1",[id]);
 const sword=before.find(a=>a.key===weapons.find(b=>b.family==='longsword').key);
 const si=before.indexOf(sword);
 await q("update online_characters set instances=jsonb_set(instances,array['weapon',$2::text,'plus'],'9') where id=$1",[id,String(si)]);
 const oldUser=randomUUID();await q('insert into auth.users values($1)',[oldUser]);await login(oldUser);
 const oldId=(await rpc('create_character',{name:'Veteran',gender:'female'})).characters[0].id;
 await rpc('join',{character_id:oldId});
 await q("select online_give_equipment($1,'w_hammer_0',false)",[oldId]);
 await q("update online_characters set instances=jsonb_set(jsonb_set(instances,'{weapon,-1,plus}','30'),'{weapon,-1,master,xp}','196020') where id=$1",[oldId]);
 await login(uid);
 const migration=await readFile('server/skill-books.sql','utf8');
 await db.exec(migration);
 const veteran=await scalar('select gear from online_characters where id=$1',[oldId]);
 assert.equal(Object.keys(veteran.weaponSkills).filter(k=>k.startsWith('hammer/')).length,5);
 assert.equal(Object.entries(veteran.weaponSkills).filter(([k])=>k.startsWith('hammer/')).reduce((n,[_,v])=>n+v,0),8);
 assert.ok(veteran.learnedSkills.includes('great_heal'));
 const readSword=()=>scalar("select instances->'weapon'->$2::int from online_characters where id=$1",[id,si]);
 const ranks=()=>scalar('select weapon_skills from online_characters where id=$1',[id]);
 assert.equal((await readSword()).master.xp,undefined);
 assert.deepEqual((await readSword()).master.draws,[]);
 assert.deepEqual(await ranks(),{});
 await q("update online_presence set x=3,y=14 where user_id=$1",[uid]);
 await q("update online_characters set gold=25000,inventory=inventory||jsonb_build_object('stone',41) where id=$1",[id]);
 await rpc('equip',{slot:'weapon',instanceId:sword.id,equipped:true});
 const inv=()=>scalar('select inventory from online_characters where id=$1',[id]);
 await assert.rejects(()=>rpc('mastery',{op:'read',skill:'heal'}));
 await assert.rejects(()=>rpc('mastery',{op:'feed',id:sword.id}));
 await assert.rejects(()=>rpc('mastery',{op:'bind',slot:1,skill:'ultimate',id:sword.id}));
 const open=process.env.ZERO_TEST_OPEN==='1';
 const access=await readFile('server/open-skills.sql','utf8');
 if(open){
  const gear=()=>scalar('select gear from online_characters where id=$1',[id]);
  const start=await gear();
  await rpc('buy',{key:'book_heal'});
  await db.exec(access);
  await db.exec(access);
  const unlocked=(await rpc('poll',{})).active.gear;
  assert.equal(unlocked.skillsOpen,true);
  assert.equal(unlocked.forgeAtk,start.forgeAtk+4);
  assert.equal(unlocked.forgeDef,start.forgeDef+5);
  assert.deepEqual(unlocked.weaponSkills,{});
  assert.deepEqual(unlocked.learnedSkills,[]);
  assert.equal(await scalar("select has_function_privilege('authenticated','zero_skills_open()','execute')"),false);
  await assert.rejects(()=>rpc('buy',{key:'book_heal'}));
  await assert.rejects(()=>rpc('mastery',{op:'read',skill:'heal'}));
  await q('select zero_book_reward($1,1)',[id]);
  assert.equal((await inv()).book_heal,1);
  const bind=skill=>rpc('mastery',{op:'bind',skill,slot:1,id:sword.id,six:true});
  for(const k of ['heal','line','pierce','burst','surge','nova','great_heal','second','ultimate','mirror_tide','flash_point','dawn_blade']){
   await bind(k);
   assert.equal((await readSword()).master.bar[1],k);
  }
  for(const k of ['guard','frost_bloom','invalid',''])await assert.rejects(()=>bind(k));
  assert.deepEqual(await ranks(),{});
  assert.deepEqual((await gear()).learnedSkills,[]);
  await bind('heal');
  await rpc('forge_scroll',{slot:'weapon',instanceId:sword.id,level:9,count:41});
  assert.equal((await readSword()).master.bar[1],'heal');
  const earned=await ranks();
  assert.equal(Object.keys(earned).length,1);
  await db.exec(access.replace('select true','select false'));
  assert.equal((await gear()).skillsOpen,false);
  assert.deepEqual(await ranks(),earned);
  assert.equal((await gear()).forgeDef,start.forgeDef);
  await assert.rejects(()=>bind(earned['longsword/ultimate']?'second':'ultimate'));
  await assert.rejects(()=>bind('heal'));
  await q("update online_characters set inventory=inventory-'book_heal' where id=$1",[id]);
  console.log('PASS temporary skills, passives, binding limits, book preservation and rollback');
 }
 for(let lv=open?10:9;lv<50;lv++){
  await rpc('forge_scroll',{slot:'weapon',instanceId:sword.id,level:lv,count:50-lv});
  const w=await readSword();
  assert.equal(w.master.draws.length,Math.floor((lv+1)/10));
  assert.equal(w.master.xp,undefined);
 }
 const drawn=(await readSword()).master.draws;
 const counts={};
 for(const k of drawn){
  assert.ok(['second','ultimate','mirror_tide','flash_point','dawn_blade'].includes(k));
  const key='longsword/'+k;counts[key]=(counts[key]??0)+1;
 }
 assert.deepEqual(await ranks(),counts);
 await rpc('mastery',{op:'bind',slot:1,skill:drawn[0],id:sword.id,six:true});
 await db.exec(migration);
 assert.deepEqual(await ranks(),counts);
 await q("update online_characters set instances=instances where id=$1",[id]);
 assert.deepEqual((await readSword()).master.draws,drawn);
 for(const code of ['heal','great_heal','burst','pierce','line','surge','nova']){
  const item='book_'+code;
  await rpc('buy',{key:item});
  assert.equal((await inv())[item],1);
  const state=await rpc('mastery',{op:'read',skill:code});
  assert.ok(state.active.gear.learnedSkills.includes(code));assert.ok(!(await inv())[item]);
 }
 await q('update online_profiles set super_account=true where user_id=$1',[uid]);
 await q('update online_characters set catalog_unlocked=true where id=$1',[id]);
 const granted=(await rpc('claim_item',{key:'w_hammer_0',starred:true,passiveCode:'C',maxWeapon:true})).active.instances.weapon.at(-1);
 assert.equal(granted.master.draws.length,5);assert.equal(granted.master.xp,undefined);assert.equal(granted.master.wake,3);
 const scale=async level=>Number(await scalar("select zero_six_scale(jsonb_build_object('code','ultimate','skillLevel',$1::int),'{}',1,0,1)",[level]));
 assert.equal(await scale(3),3.52);
 await rpc('buy',{key:'book_heal'});
 await assert.rejects(()=>rpc('mastery',{op:'read',skill:'heal'}));
 assert.equal((await inv()).book_heal,1);
 await q("update online_presence set x=13,y=10 where user_id=$1",[uid]);
 console.log('PASS skill books, five scroll milestones, no rerolls',drawn);
 const drinkSql=await readFile('server/skill-drink.sql','utf8');
 await db.exec(drinkSql);
 await db.exec(drinkSql);
 const aimSql=await readFile('server/skill-aim.sql','utf8');
 await db.exec(aimSql);
 await db.exec(aimSql);
 const drink=async()=> (await rpc('use_item',{kind:'skill_drink'})).active;
 const checkDrink=async()=>{
  const count=(await inv()).skill_drink;
  const active=await drink();
  assert.equal(active.inventory.skill_drink,count-1);
  for(const c of [active,(await rpc('poll')).active]){
   assert.equal(c.skillStepsRemaining,0);
   assert.deepEqual(c.masteryReady,{});
   assert.equal(c.panelSkillReadyAt,0);
  }
  await assert.rejects(drink,/スキルは使用可能/);
  assert.equal((await inv()).skill_drink,count-1);
 };
 await q("update online_characters set inventory=inventory||jsonb_build_object('skill_drink',6),weapon_ready_at=clock_timestamp()+interval '15 seconds' where id=$1",[id]);
 await checkDrink();
 await q("update online_characters set mastery_ready=jsonb_build_object('ultimate',online_adventure_now_ms()+10000) where id=$1",[id]);
 await checkDrink();
 await q("update online_characters set mastery_ready=jsonb_build_object('line',online_adventure_now_ms()-1) where id=$1",[id]);
 await assert.rejects(drink,/スキルは使用可能/);
 assert.equal((await inv()).skill_drink,4);
 console.log('PASS town drink for base or ultimate only, expired timers and no waste');
 const room=(await rpc('room_create',{name:'SixCombat'})).adventure.id;
 const allyUser=randomUUID();
 await q('insert into auth.users values($1)',[allyUser]);await login(allyUser);
 const ally=(await rpc('create_character',{name:'SixAlly',gender:'female'})).characters[0].id;
 await rpc('join',{character_id:ally});
 await q("update online_presence set x=13,y=10 where user_id=$1",[allyUser]);
 await rpc('room_join',{room_id:room});
 await login(uid);
 await q("select setseed(.314)");
 for(let i=0;i<60;i++){
  await q("select online_floor_chest($1,true)",[ally]);
  const items=await scalar("select inventory from online_characters where id=$1",[ally]);
  if(Object.keys(items).some(k=>k.startsWith('book_')))break;
 }
 assert.equal(Object.keys(await scalar('select inventory from online_characters where id=$1',[ally])).filter(k=>k.startsWith('book_')).length,1);
 const spot=(await q(`select x,y from online_adventure_rooms r,generate_series(65,83) x,generate_series(62,73) y
 where id=$1 and not exists(select from generate_series(0,7) a,generate_series(-1,1) b where online_adventure_blocked(x+a,y+b,1,snapshot))
 limit 1`,[room]))[0];
 assert.ok(spot);
 await q('update online_adventure_members set x=$2,y=$3 where character_id=$1',[id,spot.x,spot.y]);
 await q('update online_adventure_members set x=$2,y=$3 where character_id=$1',[ally,spot.x+1,spot.y+1]);
 const instances=await scalar("select instances->'weapon' from online_characters where id=$1",[id]);
 const mob=(i,x,y)=>({id:'qa-'+i,key:'slime',hp:10000,max:10000,def:0,atk:100,x:spot.x+x,y:spot.y+y,turnNo:0,dir:'down'});
 const w=instances.find(a=>a.key===weapons.find(b=>b.family==='longsword').key);
 const index=instances.indexOf(w);

 if(open){
  await q("update online_characters set learned_skills='[]',weapon_skills='{}',adventure_xp=0,gear=gear where id=$1",[id]);
  await assert.rejects(()=>rpc('cast_panel_skill',{kind:'defense_up'}));
  await db.exec(access);
  await assert.rejects(()=>rpc('cast_panel_skill',{kind:'defense_up',dir:'nowhere'}));
  const panel=(await rpc('cast_panel_skill',{kind:'defense_up',dir:'right'})).placedPanel;
  assert.equal(panel.x,spot.x+1);assert.equal(panel.y,spot.y);
  await assert.rejects(()=>rpc('cast_panel_skill',{kind:'attack_up'}));
  await checkDrink();
  await rpc('cast_panel_skill',{kind:'attack_up'});
  console.log('PASS level 1 panel, drink and immediate panel reuse');
 }
 // Isolate skill healing from Ramil's automatic party heal.
 await q("update online_adventure_rooms set snapshot=jsonb_set(snapshot,'{ramil}','{\"done\":true}') where id=$1",[room]);
 const cast=async (code,targets=[],allyX=1,allyY=1)=>{
  const master={...w.master,bar:[code,'base','']};
  await q("update online_characters set hp=10,weapon_ready_at=null,mastery_ready='{}',instances=jsonb_set(instances,array['weapon',$2::text,'master'],$3::jsonb) where id=$1",[id,String(index),JSON.stringify(master)]);
  await q('update online_adventure_members set x=$2,y=$3,attack_at=clock_timestamp()-interval \'1 minute\' where character_id=$1',[id,spot.x,spot.y]);
  await q('update online_adventure_members set x=$2,y=$3 where character_id=$1',[ally,spot.x+allyX,spot.y+allyY]);
  await q('update online_characters set hp=5 where id=$1',[ally]);
  await q('update online_presence set seen_at=clock_timestamp() where character_id in ($1,$2)',[ally,id]);
  await q("update online_adventure_rooms set snapshot=snapshot||jsonb_build_object('enemies',$2::jsonb,'realtimeAt',online_adventure_now_ms()+5000) where id=$1",[room,JSON.stringify(targets)]);
  const result=await rpc('skill',{dir:'right',masterSlot:0,masterId:w.id,code:'ultimate'});
  const event=result.trainingHits.at(-1);
  assert.equal(event.mastery.code,code);
  console.log('cast',code,event.mastery.distance??event.mastery.heals?.length??event.mastery.marked?.length??event.damage);
  return {fx:event.mastery,enemies:result.adventure.snapshot.enemies};
 };
 const hp=who=>scalar('select hp from online_characters where id=$1',[who]);
 assert.equal((await cast('heal')).fx.heals.length,1);
 assert.equal(await hp(ally),5);assert.ok(await hp(id)>10);
 if(open){
  await q("update online_characters set weapon_ready_at=clock_timestamp()+interval '15 seconds',mastery_ready=mastery_ready||jsonb_build_object('ultimate',online_adventure_now_ms()+9000) where id=$1",[id]);
  const mixed=(await rpc('poll')).active;
  assert.ok(mixed.skillStepsRemaining>0&&mixed.masteryReady.heal>0&&mixed.masteryReady.ultimate>0&&mixed.panelSkillReadyAt>0);
  await checkDrink();
  await q("update online_adventure_members set attack_at=clock_timestamp()-interval '1 minute' where character_id=$1",[id]);
  await q('update online_characters set hp=5 where id=$1',[id]);
  const healed=await rpc('skill',{dir:'right',masterSlot:0,masterId:w.id});
  assert.ok(healed.active.masteryReady.heal>0);
  await checkDrink();
  console.log('PASS dungeon drink resets all cooldowns and also works with only heal on cooldown');
 }
 assert.equal((await cast('great_heal',[],6,0)).fx.heals.length,2);
 assert.ok(await hp(ally)>5);
 assert.equal((await cast('great_heal',[],7,0)).fx.heals.length,1);
 assert.equal(await hp(ally),5);
 const a=await cast('burst',[mob(1,2,0),mob(2,4,4),mob(3,5,1),mob(4,-5,-5),mob(5,-6,0)]);
 assert.equal(a.fx.marked.length,3);
 assert.equal(a.enemies[0].target,id);
 assert.equal(a.enemies[0].hp,10000);
 const target=e=>scalar("select online_turn_target($1,$2::jsonb)",[room,JSON.stringify(e)]);
 assert.equal(await target(a.enemies[3]),id);
 await q('update online_adventure_members set x=$2 where character_id=$1',[ally,spot.x+2]);
 assert.equal(await target(a.enemies[0]),id);
 assert.equal(await target({...a.enemies[0],hateUntil:0}),ally);
 assert.equal((await cast('line')).fx.distance,4);
 assert.equal(await scalar('select x from online_adventure_members where character_id=$1',[id]),spot.x+4);
 assert.equal((await cast('line',[mob(1,3,0)])).fx.distance,2);
 assert.equal((await cast('line',[],2,0)).fx.distance,1);
 const b=await cast('pierce',[mob(1,6,0),mob(2,3,0)]);
 assert.equal(b.enemies[0].x,spot.x+6);assert.equal(b.enemies[1].x,spot.x+1);
 assert.equal(b.enemies[1].hp,10000);
 const miss=await cast('pierce');
 assert.equal(miss.fx.miss,true);
 assert.equal(miss.fx.distance,7);
 assert.ok((await rpc('poll')).active.masteryReady.pierce>0);
 const pull=await cast('pierce',[mob(1,6,0)],4,0);
 assert.equal(pull.fx.ally,ally);
 assert.equal(pull.enemies[0].x,spot.x+6);
 assert.equal(await scalar('select x from online_adventure_members where character_id=$1',[ally]),spot.x+1);
 assert.equal(await hp(ally),5);
 const blockedPull=await cast('pierce',[{...mob(1,3,0),boss:true}],5,0);
 assert.equal(blockedPull.fx.miss,true);
 assert.equal(blockedPull.fx.distance,3);
 assert.equal(await scalar('select x from online_adventure_members where character_id=$1',[ally]),spot.x+5);
 console.log('PASS chain miss, cooldown, ally pull, boss blocking');
 const fire=await cast('surge',[mob(1,1,0),mob(2,2,1),mob(3,3,0)]);
 assert.ok(fire.enemies[0].hp<10000&&fire.enemies[1].hp<10000);
 assert.equal(fire.enemies[2].hp,10000);
 await cast('nova');
 const strike=()=>q("select online_enemy_step_cached($1,'qa-1',$2,jsonb_build_object('enemies',$3::jsonb),(select data from online_adventure_config where id='floor1'))",[room,id,JSON.stringify([mob(1,1,0)])]);
 await strike();
 assert.equal(await hp(id),10);
 const dmg=who=>scalar('select zero_six_guard($1,$2,99)',[room,who]);
 assert.equal(await dmg(id),0);assert.equal(await dmg(ally),0);
 await q('update online_adventure_members set x=x+2 where character_id=$1',[id]);assert.equal(await dmg(id),99);
 await q('update online_adventure_members set nova_until=online_adventure_now_ms()-1 where character_id=$1',[id]);
 assert.equal(await dmg(ally),99);
 assert.equal(await scalar("select has_function_privilege('authenticated','zero_common_cast(online_adventure_members,jsonb,jsonb,text,jsonb)','execute')"),false);
 console.log('PASS shared skills');
} catch(e){console.error(e.message,e.where?.slice(0,380),e.stack?.split('\n').slice(0,5));process.exitCode=1}
finally{await db.close()}
