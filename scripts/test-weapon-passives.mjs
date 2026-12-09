import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';

const migration='202612090001_online_weapon_passives.sql';
const {db,login,rpc}=await makeHousingDb({before:migration});
const uid='11111111-1111-4111-8111-111111111111';
const other='22222222-2222-4222-8222-222222222222';
const weapon='w_iron_dagger';
const query=async(sql,args=[]) => (await db.query(sql,args)).rows[0]?.value;
const apply=async name=>db.exec(await readFile(new URL('../supabase/migrations/'+name,import.meta.url),'utf8'));
const instances=(id)=>query("select instances->'weapon' value from online_characters where id=$1",[id]);
const sword=(code)=>rpc('claim_item',{key:weapon,starred:false,passiveCode:code});

try{
 await db.query('insert into auth.users values($1),($2)',[uid,other]);
 async function start(user,name){
  await login(user);
  const id=(await rpc('create_character',{name,gender:'male'})).characters[0].id;
  await rpc('join',{character_id:id});return id;
 }
 const id=await start(uid,'鍛冶テスト'),guest=await start(other,'武器テスト');
 await login(uid);
 await db.query("update online_profiles set super_account=true where user_id=$1",[uid]);
 await db.query("update online_characters set catalog_unlocked=true where id=$1",[id]);
 const topWeapon=await query("select key value from online_catalog where category='weapon' and grade='SSS' order by key limit 1");
 assert.ok(topWeapon);
 await rpc('claim_item',{key:weapon});
 await rpc('claim_item',{key:topWeapon,starred:true});
 const old=await instances(id);
 await db.query("insert into online_ground_items(kind,category,x,y,dropped_by) values($1,'weapon',12,14,$2)",[weapon,uid]);
 await db.query("insert into online_ground_items(kind,category,x,y,dropped_by) values($1,'weapon',13,14,$2)",['star_'+topWeapon,uid]);

 await apply(migration);
 await apply('202612090002_online_weapon_passive_combat.sql');
 await apply('202612090003_online_weapon_passive_fusion.sql');
 assert.equal((await instances(id)).length,old.length);
 const backfilled=await instances(id);
 assert.deepEqual(backfilled.map(w=>w.id),old.map(w=>w.id));
 for(const item of backfilled)assert.match(item.passive.code,/^[A-Z]$/);
 assert.match(backfilled.find(item=>item.key==='star_'+topWeapon).passive.code,/^[V-Z]$/);
 assert.equal(await query("select equipment_state#>>'{passive,level}' value from online_ground_items where dropped_by=$1",[uid]),'1');
 assert.match(await query("select equipment_state#>>'{passive,code}' value from online_ground_items where kind=$1",['star_'+topWeapon]),/^[V-Z]$/);
 const weights=await query("select jsonb_object_agg(code,num) value from (select online_roll_weapon_passive(n)->>'code' code,count(*)::int num from generate_series(0,9999)n group by 1) counted");
 assert.equal(Object.keys(weights).length,26);
 assert.equal(weights.A,4000);
 assert.equal(weights.Z,8);
 assert.equal(Object.values(weights).reduce((a,b)=>a+b,0),10000);
 const odds=await query(`select jsonb_object_agg(grade,odds) value from (
  select grade,jsonb_object_agg(code,amount) odds from (
   select grade,online_roll_weapon_passive(n,grade)->>'code' code,count(*)::int amount
   from unnest(array['D','C','B','A','S','SS','SSS']) grade cross join generate_series(0,9999) n
   group by 1,2
  ) counted group by grade
 ) grouped`);
 for(const [grade,minimum] of Object.entries({D:'A',C:'A',B:'E',A:'E',S:'K',SS:'P',SSS:'V'})){
  const expected=Array.from({length:91-minimum.charCodeAt(0)},(_,index)=>String.fromCharCode(minimum.charCodeAt(0)+index));
  assert.deepEqual(Object.keys(odds[grade]).sort(),expected);
  assert.equal(Object.values(odds[grade]).reduce((a,b)=>a+b,0),10000);
 }
 assert.deepEqual(odds.D,weights);
 assert.deepEqual(odds.C,weights);
 assert.deepEqual(odds.SSS,{V:5500,W:2500,X:1500,Y:400,Z:100});
 const forced=(await rpc('claim_item',{key:topWeapon,passiveCode:'A'})).active.instances.weapon.at(-1);
 assert.deepEqual(forced.passive,{code:'A',level:1},'SUPER can specify an effect below the normal grade cutoff');
 await db.query('select online_rebuild_instances($1)',[id]);
 assert.deepEqual((await instances(id)).find(item=>item.id===forced.id).passive,forced.passive);
 await assert.rejects(sword('AA'),/パッシブ/);
 await assert.rejects(rpc('claim_item',{key:'potion',passiveCode:'Z'}),/パッシブ/);
 await login(other);
 await assert.rejects(sword('Z'),/スーパー/);
 await login(uid);
 let selected=(await sword('Z')).active.instances.weapon.at(-1);
 assert.deepEqual(selected.passive,{code:'Z',level:1});
 await rpc('equip',{slot:'weapon',instanceId:selected.id,equipped:true});
 assert.equal(await query("select weapon_passive->>'code' value from online_characters where id=$1",[id]),'Z');
 await db.query("update online_presence set x=12,y=14 where user_id in ($1,$2)",[uid,other]);
 await db.query("delete from online_ground_items where dropped_by=$1",[uid]);
 const dropped=await rpc('drop_equipment',{slot:'weapon',instanceId:selected.id,key:weapon});
 const ground=dropped.drops.find(d=>d.category==='weapon');
 assert.ok(ground);
 await login(other);
 const picked=(await rpc('pickup_item',{drop_id:ground.id})).active.instances.weapon.find(w=>w.id===selected.id);
 assert.deepEqual(picked.passive,selected.passive);
 await db.query('select online_rebuild_instances($1)',[guest]);
 assert.deepEqual((await instances(guest)).find(w=>w.id===selected.id).passive,selected.passive);

 await login(uid);
 selected=(await sword('A')).active.instances.weapon.at(-1);
 const material=(await sword('B')).active.instances.weapon.at(-1);
 const donor=(await sword('A')).active.instances.weapon.at(-1);
 const salvaged=await rpc('weapon_salvage',{instanceId:material.id});
 assert.equal(salvaged.active.weaponPassiveMaterials,1);
 await assert.rejects(rpc('weapon_fuse',{instanceId:selected.id}),/合成素材/);
 const fused=await rpc('weapon_fuse',{instanceId:selected.id,donorId:donor.id});
 assert.equal(fused.active.weaponPassiveMaterials,0);
 assert.equal(fused.active.instances.weapon.find(w=>w.id===selected.id).passive.level,2);
 assert.ok(!fused.active.instances.weapon.some(w=>w.id===donor.id));
 await rpc('equip',{slot:'weapon',instanceId:selected.id,equipped:true});
 await db.query("update online_presence set x=4,y=10 where user_id=$1",[uid]);
 const rid=(await rpc('room_board_create')).adventure.id;
 await db.query("update online_catalog set attack_min=100,attack_max=100 where key=$1",[weapon]);
 const hold=Date.now()+60000;
 const dummy=(x,y)=>({id:'dummy',key:'m_guard',name:'練習用',x,y,hp:1000,max:1000,def:0,atk:0,dir:'down',nextMoveAt:hold,nextAttackAt:hold,nextAreaAt:hold});
 const names=['maze','snow','magma','storm','dark'];
 const sites=[[49,77],[35,65],[33,45],[34,48],[35,52]];
 for(let floor=1;floor<=5;floor++){
  const [x,y]=sites[floor-1],name=names[floor-1];
  const state={enemies:[dummy(x,y-1)],realtimeAt:Date.now(),seq:0,telegraphs:[],events:[]};
  await db.query("update online_adventure_members set floor=$2,x=$3,y=$4,attack_at='epoch' where character_id=$1",[id,floor,x,y]);
  if(floor===1)await db.query('update online_adventure_rooms set snapshot=snapshot||$2::jsonb where id=$1',[rid,JSON.stringify(state)]);
  else await db.query(`select online_${name}_save($1,online_${name}_state($1)||$2::jsonb)`,[rid,JSON.stringify(state)]);
  const result=await rpc('attack',{dir:'up',compactAttack:true});
  const snapshot=result.compactAttack?.snapshot??result.adventure.snapshot;
  assert.equal(snapshot.enemies[0].hp,949,`floor ${floor} applies A to the real attack`);
 }

 const newWeapon=(await sword('U')).active.instances.weapon.at(-1);
 await rpc('equip',{slot:'weapon',instanceId:newWeapon.id,equipped:true});
 for(let i=0;i<4;i++){
  await db.query("update online_adventure_members set attack_at='epoch' where character_id=$1",[id]);
  await rpc('attack',{dir:'up',compactAttack:true});
 }
 let dark=await query('select online_dark_state($1) value',[rid]);
 assert.equal(dark.weaponEchoes.length,1);
 assert.equal(dark.weaponEchoes[0].damage,18);
 await db.query("select online_dark_save($1,jsonb_set(jsonb_set(online_dark_state($1),'{weaponEchoes,0,due}',to_jsonb(online_adventure_now_ms()-150)),'{realtimeAt}','0'))",[rid]);
 await db.query('select online_dark_tick($1)',[rid]);
 const after=await query('select online_dark_state($1) value',[rid]);
 assert.equal(after.enemies[0].hp,dark.enemies[0].hp-18);
 assert.equal(after.weaponEchoHits[0].code,'U');
 assert.equal(after.weaponEchoes,undefined);
 await db.query('select online_dark_tick($1)',[rid]);
 dark=await query('select online_dark_state($1) value',[rid]);
 assert.equal(dark.enemies[0].hp,after.enemies[0].hp,'the echo resolves only once');

 const dual=(await sword('W')).active.instances.weapon.at(-1);
 await rpc('equip',{slot:'weapon',instanceId:dual.id,equipped:true});
 await db.query("update online_characters set skill_steps_remaining=0 where id=$1",[id]);
 await db.query("update online_adventure_members set attack_at='epoch' where character_id=$1",[id]);
 await rpc('skill',{dir:'up',compactAttack:true});
 dark=await query('select online_dark_state($1) value',[rid]);
 const [x,y]=sites[4];
 const echo=dark.weaponEchoes[0];
 assert.equal(echo.code,'W');
 echo.due=Date.now()-100;
 dark.realtimeAt=0;
 dark.enemies[0].x=x+1;
 dark.enemies.push({...dummy(x,y-1),id:'entered-late'});
 await db.query('select online_dark_save($1,$2::jsonb)',[rid,JSON.stringify(dark)]);
 await db.query('select online_dark_tick($1)',[rid]);
 const echoed=await query('select online_dark_state($1) value',[rid]);
 assert.equal(echoed.enemies[0].hp,dark.enemies[0].hp);
 assert.equal(echoed.enemies[1].hp,1000-echo.damage,'W re-hits the original area even after a different enemy enters');

 const survival=(await sword('Y')).active.instances.weapon.at(-1);
 await rpc('equip',{slot:'weapon',instanceId:survival.id,equipped:true});
 const lethal="update online_characters set hp=0 where id=$1 returning hp value";
 assert.ok(await query(lethal,[id])>0,'Y survives lethal damage');
 assert.equal(await query(lethal,[id]),0,'Y cannot trigger again during its cooldown');
 const beforePause=await instances(id);
 await apply('202612090004_online_defensive_equipment.sql');
 assert.deepEqual(await instances(id),beforePause,'suspending fusion preserves individual levels');
 await db.query("update online_presence set location='town' where user_id=$1",[uid]);
 await assert.rejects(rpc('weapon_fuse',{instanceId:selected.id}),/休止中/);
 await assert.rejects(rpc('weapon_salvage',{instanceId:selected.id}),/休止中/);
 assert.deepEqual(await instances(id),beforePause,'paused actions do not consume equipment');

 const gearQuery="select online_adventure_defence_pre_maze($1) value";
 const setGear=gear=>db.query('update online_characters set gear=$2::jsonb where id=$1',[id,JSON.stringify(gear)]);
 await setGear({});
 assert.equal(await query(gearQuery,[id]),3);
 for(const [category,key,highKey,low,high] of [
  ['armor','leather','crimson',1,7],['shield','s_iron_round','s_arcadia_guard',2,16],
  ['boots','boots_leather','boots_crimson',1,4],['gloves','gloves_leather','gloves_crimson',1,4],
  ['necklace','n_amber','n_celestial',1,4],
 ]){
  await setGear({[category]:true,[category+'_key']:key});
  assert.equal(await query(gearQuery,[id]),3+low,category+' low grade');
  await setGear({[category]:true,[category+'_key']:'star_'+highKey});
  assert.equal(await query(gearQuery,[id]),3+high,category+' high grade color variant');
 }
 await setGear({armor:true,armor_key:'leather',shield:true,shield_key:'s_iron_round',boots:true,boots_key:'boots_leather',
  gloves:true,gloves_key:'gloves_leather',necklace:true,necklace_key:'n_amber'});
 assert.equal(await query('select online_adventure_defence($1) value',[id]),9,'combat sums all armour slots');
 assert.equal(await query('select online_character_hp_max($1) value',[id]),105,'armor retains its HP bonus');
 console.log('PASS weapon passive migration, grade odds, SUPER selection, combat, preserved levels while fusion is paused, and defence from all five equipment slots');
}catch(error){
 console.error(error.message,error.where??'',error.stack?.split('\n').find(line=>line.includes('test-weapon-passives')));
 process.exitCode=1;
}finally{await db.close();}
