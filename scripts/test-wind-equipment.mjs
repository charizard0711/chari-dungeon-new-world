import assert from 'node:assert/strict';
import {makeHousingDb} from './housing-test-db.mjs';

const {db,login,rpc}=await makeHousingDb();
const query=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.v;
const uid='acceddee-1000-4000-8000-111111111111';
const frozen=9999999999999;
const source='wind-gear-test-mob';

try{
 const catalog=(await db.query("select category,grade,gacha_pool from online_catalog where element='wind' order by grade")).rows;
 assert.equal(catalog.length,14);
 for(const slot of ['weapon','shield']){
  assert.deepEqual(new Set(catalog.filter(item=>item.category===slot&&item.gacha_pool).map(item=>item.grade)),new Set(slot==='weapon'?['B','A','S','SS','SSS']:['D','C','B','A','S','SS','SSS']));
 }
 await db.query('insert into auth.users values($1)',[uid]);
 await login(uid);
 const cid=(await rpc('create_character',{name:'Wind Gear',gender:'male'})).characters[0].id;
 await rpc('join',{character_id:cid});
 await assert.rejects(rpc('claim_item',{key:'w_wind_b'}));
 await db.query('update online_profiles set super_account=true where user_id=$1',[uid]);
 await rpc('redeem_code',{code:'19960711'});
 const equip=async(slot,key,starred=false)=>{
  const claimed=await rpc('claim_item',{key,starred,...(slot==='weapon'?{passiveCode:'E'}:{})});
  const item=claimed.active.instances[slot].find(entry=>entry.key===(starred?'star_':'')+key);
  assert(item);
  const equipped=await rpc('equip',{slot,key:item.key,instanceId:item.id,equipped:true});
  assert.equal(equipped.active.gear[slot+'_key'],item.key);
 };
 await db.exec("create or replace function online_critical_chance(weapon_type text,passive jsonb) returns integer language sql as 'select 0'");
 await equip('weapon','w_wind_b');
 await equip('shield','s_wind_b',true);
 // Fix the selected grade and leave the ordinary reward and purchase path intact.
 const gacha=await query("select pg_get_functiondef('public.online_world_equipment(text,jsonb)'::regprocedure) v");
 const gradeRoll=/rolled_grade:=case when roll<35.*?else 'SSS' end;/;
 assert.match(gacha,gradeRoll);
 await db.exec(gacha.replace(gradeRoll,"rolled_grade:=current_setting('test.wind_grade');"));
 await db.exec("update online_catalog set gacha_pool=coalesce(element='wind',false)");
 await db.query('update online_profiles set super_account=false where user_id=$1',[uid]);
 await db.query('update online_characters set gold=15000 where id=$1',[cid]);
 await db.query('update online_presence set x=2,y=13,seen_at=now() where character_id=$1',[cid]);
 for(const grade of ['D','C','B','A','S','SS','SSS']){
  await db.query("select set_config('test.wind_grade',$1,false)",[grade]);
  const awarded=await rpc('gacha');
  const slot=awarded.reward.startsWith('w_')?'weapon':'shield';
  assert.equal(await query("select grade v from online_catalog where key=$1 and element='wind'",[awarded.reward]),grade);
  assert(awarded.active.instances[slot].some(item=>item.key.replace(/^star_/,'')===awarded.reward));
 }
 await db.query("update online_presence set x=4,y=10 where character_id=$1",[cid]);
 const rid=(await rpc('room_board_create',{name:'Wind Gear'})).adventure.id;
 const place=(floor,x,y)=>db.query("update online_adventure_members set floor=$2,x=$3,y=$4,attack_at='epoch',rail_trip=null where character_id=$1",[cid,floor,x,y]);
 const reset=async()=>{
  await db.query('update online_characters set hp=95 where id=$1',[cid]);
  await db.query("update online_presence set location='dungeon',seen_at=clock_timestamp() where character_id=$1",[cid]);
 };
 const floor1=await query('select snapshot v from online_adventure_rooms where id=$1',[rid]);
 const floor1Config=await query("select data v from online_adventure_config where id='floor1'");
 const enemyDamage=20+await query('select online_adventure_defence($1) v',[cid]);
 const enemy=(element,x,y,nextAttackAt=frozen)=>({id:source,key:'m_jelly',name:'Wind Test',x,y,hp:1000,max:1000,def:0,
  atk:enemyDamage,dir:'left',element,nextMoveAt:frozen,nextAttackAt,nextAreaAt:frozen,attackIntervalMs:900,moveIntervalMs:450});
 const save=(name,state)=>name==='adventure'
  ?db.query("update online_adventure_rooms set status='active',snapshot=$2 where id=$1",[rid,JSON.stringify({...floor1,...state})])
  :db.query(`select online_${name}_save($1,online_${name}_state($1)||$2::jsonb)`,[rid,JSON.stringify(state)]);
 const hp=()=>query('select hp v from online_characters where id=$1',[cid]);

 await db.exec("update online_catalog set attack_min=20,attack_max=20 where key='w_wind_b'");
 for(const [element,expected] of [['thunder',30],['wind',15],['fire',20],[null,20]]){
  await place(4,33,36);
  await reset();
  await save('storm',{enemies:[enemy(element,34,36)],telegraphs:[],stormGateOpen:true,bossEncounter:{phase:'waiting'}});
  await rpc('attack',{dir:'right',compactAttack:true});
  const updated=await query("select online_storm_state($1)->'enemies'->0 v",[rid]);
  assert.equal(updated.hp,1000-expected,`wind weapon vs ${element}`);
 }

 await rpc('equip',{slot:'weapon',equipped:false,instanceId:await query("select gear->>'weapon_instance_id' v from online_characters where id=$1",[cid])});
 await place(1,49,76);
 for(const [element,expected] of [['wind',80],['ice',65],['fire',75],[null,75]]){
  await reset();
  await db.query('select online_enemy_step_cached($1,$2,$3,$4,$5)',
   [rid,source,cid,JSON.stringify({...floor1,enemies:[enemy(element,50,76,0)],telegraphs:[]}),JSON.stringify(floor1Config)]);
  assert.equal(await hp(),expected,`wind shield vs direct ${element}`);
 }
 for(const [floor,name,x,y] of [[1,'adventure',49,76],[2,'snow',42,38],[3,'magma',33,39],[4,'storm',33,36],[5,'dark',35,44]]){
  await place(floor,x,y);
  for(const [element,expected] of [['wind',80],['ice',65],[null,75]]){
   await reset();
   const now=Date.now();
   const warning={id:source,source,kind:'hit',element,damage:enemyDamage,remaining:2,castAt:now-300,resolvesAt:now-10,tiles:[{x,y}]};
   await save(name,{enemies:[enemy('fire',x+1,y)],telegraphs:[warning],realtimeAt:now-160,bossEncounter:{phase:'waiting',at:now-1000}});
   await db.query(`select online_${name}_tick($1)`,[rid]);
   assert.equal(await hp(),expected,`wind shield on ${name} warning ${element}`);
  }
 }
 console.log('PASS 14 wind items, SUPER/equipment, outgoing wind and incoming warnings on floors 1–5');
}catch(error){console.error(error.stack??error.message);process.exitCode=1;}
finally{await db.close();}
