// Run with node scripts/test-online-critical.mjs. Local disposable PGlite only.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {makeHousingDb} from './housing-test-db.mjs';

const {db,login,rpc}=await makeHousingDb();
const users=[randomUUID(),randomUUID()], ids=[];
const query=(sql,...params)=>db.query(sql,params);
const value=async(sql,...params)=>(await query(sql,...params)).rows[0].value;
const act=async(i,action,payload={})=>{await login(users[i]);return rpc(action,payload)};
const chance=(key,code,level)=>value('select online_critical_chance($1,$2) value',key,code?JSON.stringify({code,level}):null);
const roll=n=>query("select set_config('test.critical_roll',$1,false)",String(n));
const rolls=()=>value("select currval('test_critical_rolls')::int value");
const normal=event=>{
 assert.ok(event);
 assert.equal(!!event.critical,false,'ordinary hits carry no critical marker');
 assert.equal(event.critical_damage??0,0,'no previous critical damage leaks');
};
const critical=(event,amount)=>{
 assert.equal(event.critical,true);
 assert.equal(event.critical_damage,amount);
};
const sword='w_rusted_greatsword',dagger='w_iron_dagger',lance='w_royal_spear';

async function equip(key,code){
 const item=(await act(0,'claim_item',{key,passiveCode:code})).active.instances.weapon.at(-1);
 await act(0,'equip',{slot:'weapon',instanceId:item.id,equipped:true});
 assert.equal(await value("select weapon_passive->>'code' value from online_characters where id=$1",ids[0]),code);
 return item.id;
}

async function barrel(action='attack',dir='up'){
 await db.exec("update online_training_hits set created_at='epoch'");
 const reply=await act(0,action,{dir,critical:true,critical_damage:9999});
 return reply.trainingHits.at(-1);
}

let room;
async function targets(floor, count=1, first={}){
 const [x,y]=floor===30?[35,75]:[49,77];
 const hold=Date.now()+120000;
 const enemies=Array.from({length:count},(_,index)=>({
  id:'target'+index,key:'m_guard',name:'Target',x,y:y-index-1,dir:'left',
  hp:10000,max:10000,atk:0,def:0,nextMoveAt:hold,nextAttackAt:hold,nextAreaAt:hold,
 }));
 Object.assign(enemies[0],first);
 const state=JSON.stringify({enemies,seq:0,events:[],telegraphs:[],realtimeAt:Date.now()});
 await query("update online_adventure_members set floor=$1,x=$2+case when character_id=$3 then 0 else 1 end,y=$4,dir='up',attack_at='epoch' where room_id=$5",floor,x,ids[0],y,room);
 if(floor===1)await query('update online_adventure_rooms set snapshot=snapshot||$2::jsonb where id=$1',room,state);
 else await query('select online_element_save($1,$2,online_element_state($1,$2)||$3::jsonb)',room,floor,state);
}

async function strike(action='attack',dir='up',compactAttack=true){
 await query("update online_adventure_members set attack_at='epoch' where character_id=$1",ids[0]);
 await query('update online_characters set skill_steps_remaining=0 where id=$1',ids[0]);
 const reply=await act(0,action,{dir,compactAttack,critical:true,critical_damage:9999});
 const data=reply.compactAttack??reply.adventure;
 const snapshot=data.snapshot;
 const event=snapshot.events.at(-1);
 assert.equal(event.character_id,ids[0]);
 assert.equal(event.action_kind,action);
 return {event, enemies:snapshot.enemies, compact:!!reply.compactAttack};
}

try {
 for(const kind of ['bow','dual_sword','lance','katana','handgun','longsword','dagger','greatsword']){
  const base=['dagger','katana'].includes(kind)?10:5;
  assert.equal(await chance(kind),base);
  assert.equal(await chance(kind,'A',10),base);
  for(let lv=1;lv<=10;lv++)assert.equal(await chance(kind,'C',lv),base+Math.round(3+5*(lv-1)/9));
  assert.equal(await value("select online_critical_damage(11,$1) value",kind),kind==='greatsword'?22:17);
 }
 for(const key of ['unarmed',null])assert.equal(await chance(key,'C',10),0);
 // Force both outcomes independently of unrelated random rolls in the combat engine.
 // Keep the real chance calculation, including the weapon and equipped passive.
 await db.exec(`alter function online_critical_chance(text,jsonb) rename to test_real_chance;
 create sequence test_critical_rolls;
 create function online_critical_chance(text,jsonb) returns int language plpgsql volatile as $$
 begin
  perform nextval('test_critical_rolls');
  return case when test_real_chance($1,$2)>current_setting('test.critical_roll')::int then 100 else 0 end;
 end
 $$;`);
 await roll(99);
 for(const [i,user] of users.entries()){
  await query('insert into auth.users values($1)',user);
  const c=(await act(i,'create_character',{name:'Critical'+i,gender:'male'})).characters[0];
  ids.push(c.id);
  await act(i,'join',{character_id:c.id});
 }
 await query('update online_profiles set super_account=true where user_id=$1',users[0]);
 await query('update online_characters set catalog_unlocked=true where id=$1',ids[0]);
 await query('update online_presence set x=case when user_id=$1 then 8 else 7 end,y=10',users[0]);
 await query('update online_catalog set attack_min=100,attack_max=100 where key in ($1,$2,$3)',sword,dagger,lance);
 const equippedSword=await equip(sword,'B');
 await roll(4);
 const initial=await barrel();
 assert.equal(initial.critical,true);
 assert.ok(initial.damage>=210&&initial.damage<=226&&initial.damage%2===0);
 await login(users[1]);
 const town=await value('select online_town_live(0,0) value');
 const observed=town.trainingHits.find(e=>e.id===initial.id);
 assert.equal(observed.critical,true);
 assert.equal(observed.damage,initial.damage);
 const miss=await barrel('attack','left');
 assert.equal(miss.damage,0);
 normal(miss);
 normal(await barrel('skill'));
 await roll(5);
 normal(await barrel('train'));
 console.log('PASS chance thresholds, rounding, barrel, live observer, miss and skill');

 await query('update online_presence set x=4,y=10 where user_id=$1',users[0]);
 room=(await act(0,'room_board_create')).adventure.id;
 await query(`update online_adventure_members set x=(prop->>'x')::int,y=(prop->>'y')::int+1
  from online_adventure_config c cross join jsonb_array_elements(c.data->'props') prop
  where c.id='floor1' and prop->>'id'='entry_crystal' and character_id=$1`,ids[0]);
 await act(0,'room_return');
 await query("update online_presence set x=4,y=10 where user_id=$1",users[0]);
 await act(0,'room_board_recruit',{goal:'boss',floor:1,vacancies:1});
 await query('update online_presence set x=4,y=10 where user_id=$1',users[1]);
 await act(1,'room_board_join',{room_id:room});
 await act(0,'room_board_resume',{floor:1});
 await targets(1);
 await roll(4);
 const first=await strike();
 critical(first.event,200);
 assert.equal(first.event.damage,200);
 assert.equal(first.enemies[0].hp,9800);
 await login(users[1]);
 const seen=(await value('select online_combat_pulse() value')).snapshot.events.at(-1);
 assert.deepEqual(seen,first.event,'other clients receive the exact same roll and damage');
 const before=await rolls();
 const empty=await strike('attack','left');
 normal(empty.event);
 assert.equal(empty.event.hit_target,false);
 normal((await strike('skill')).event);
 assert.equal(await rolls(),before,'misses and skills must skip the roll');
 await roll(5);
 const ordinary=await strike('attack','up',false);
 normal(ordinary.event);
 assert.equal(ordinary.event.damage,100);
 assert.equal(ordinary.compact,false);
 console.log('PASS greatsword, two-player replication, legacy full reply, forged payload ignored');

 await act(0,'equip',{slot:'weapon',instanceId:equippedSword,equipped:false});
 await roll(0);
 const bare=await strike();
 normal(bare.event);
 assert.equal(bare.event.hit_target,true);
 assert.ok(bare.event.damage>=3&&bare.event.damage<=6);
 await equip(dagger,'C');
 await roll(12);
 const bonus=await strike();
 critical(bonus.event,150);
 assert.equal(bonus.event.damage,150,'passive C must not multiply a successful roll twice');
 await roll(13);
 normal((await strike()).event);
 // Simulate a legacy weapon that was equipped before passives were backfilled.
 assert.equal(await value("update online_characters set weapon_passive=null where id=$1 returning weapon_passive value",ids[0]),null);
 await roll(9);
 critical((await strike()).event,150);
 await roll(10);
 normal((await strike()).event);
 console.log('PASS bare hands, dagger, additive C, weapon with no passive');

 await equip(lance,'B');
 // At two-thirds HP the first boss cannot take more damage before its next phase.
 await targets(1,2,{boss:true,hp:200,max:300});
 await roll(0);
 const limited=await strike();
 critical(limited.event,150);
 assert.deepEqual(limited.event.hit_tiles,[{x:49,y:75}]);
 assert.deepEqual(limited.enemies.map(e=>e.hp),[200,9850]);
 await targets(1,1,{boss:true,hp:250,max:300});
 const capped=await strike();
 critical(capped.event,50);
 assert.equal(capped.event.damage,50);
 console.log('PASS boss phase cap and first valid tile after an absorbed hit');

 await targets(30,2);
 await roll(0);
 const start=await rolls();
 const volley=await strike();
 assert.equal(volley.compact,true);
 assert.deepEqual(volley.event.hit_tiles,[{x:35,y:74},{x:35,y:73}]);
 critical(volley.event,150);
 assert.equal(volley.event.damage,250);
 assert.deepEqual(volley.enemies.map(e=>e.hp),[9850,9900],'only the first positive hit is critical');
 await roll(99);
 const plain=await strike();
 normal(plain.event);
 assert.equal(plain.event.damage,200);
 assert.equal(await rolls(),start+2,'one roll for each lance attack even when it misses a critical');
 console.log('PASS F30 compact event, first tile only and no stale mark on next hit');

 await equip('w_forged_twin_daggers_a','E');
 await targets(1);
 await strike();
 const echo=await value("select snapshot->'weaponEchoes' value from online_adventure_rooms where id=$1",room);
 assert.deepEqual(echo.map(v=>v.code),['second','poison','poison','poison']);
 const next=await value("select online_weapon_echo_tick(snapshot,id,1,online_adventure_now_ms()+1600) value from online_adventure_rooms where id=$1",room);
 assert.equal(next.weaponEchoHits.length,4);
 assert.equal(next.enemies[0].hp,10000-2*echo[0].damage-3*echo[1].damage);
 await equip('w_forged_greatsword_ss','E');
 await targets(30,2);
 for(let j=0;j<3;j++)await strike();
 const area=await value("select online_weapon_echo_tick(online_element_state($1,30),$1,30,online_adventure_now_ms()+300) value",room);
 assert.equal(area.weaponEchoHits.filter(h=>h.code==='shock').length,2);
 console.log('PASS dual hits, poison, third-hit shockwave across two targets');
} catch(err){
 console.error(err.message,(err.where??'').split('\n')[0],err.stack?.split('\n').find(line=>line.includes('test-online-critical.mjs')));
 process.exitCode=1;
} finally {await db.close()}
