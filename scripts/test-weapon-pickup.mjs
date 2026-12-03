import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {makeHousingDb} from './housing-test-db.mjs';

const {db,login,rpc}=await makeHousingDb();
const users=[randomUUID(),randomUUID()];
const characters=[];
const value=async(sql,params=[])=>(await db.query(sql,params)).rows[0]?.value;
const act=async(index,action,payload)=>{await login(users[index]);return rpc(action,payload);};
const instances=i=>value("select instances->'weapon' value from online_characters where id=$1",[characters[i]]);
const townPosition=(i,x,y)=>db.query('update online_presence set x=$2,y=$3,seen_at=clock_timestamp() where character_id=$1',[characters[i],x,y]);
const dungeonPosition=(i,floor,x,y)=>db.query('update online_adventure_members set floor=$2,x=$3,y=$4 where character_id=$1',[characters[i],floor,x,y]);
const drop=async weapon=>{
 const state=await act(0,'drop_equipment',{slot:'weapon',key:weapon.key,instanceId:weapon.id});
 const ground=state.drops.find(d=>d.category==='weapon'&&d.kind===weapon.key);
 assert(ground,'the dropped weapon is returned by the normal world action');
 return ground;
};
const give=async()=>{
 await db.query("select online_give_equipment($1,'w_iron_dagger',true)",[characters[0]]);
 return (await instances(0)).at(-1);
};

try{
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  characters.push((await rpc('create_character',{name:`PickupCheck${i}`,gender:'male'})).characters[0].id);
  await rpc('join',{character_id:characters[i]});
 }
 await townPosition(0,12,14);
 await townPosition(1,12,15);
 const townWeapon=await give(),townDrop=await drop(townWeapon);
 const townPickup=await act(1,'pickup_item',{drop_id:townDrop.id});
 assert(townPickup.active.instances.weapon.some(weapon=>weapon.id===townWeapon.id&&weapon.key===townWeapon.key));
 assert(!townPickup.drops.some(d=>d.id===townDrop.id));

 await townPosition(0,4,10);
 await townPosition(1,4,10);
 const room=(await act(0,'room_create',{name:'Pickup checks'})).adventure.id;
 await act(1,'room_join',{room_id:room});

 // Keep the real reward and pickup paths. Force only the local random gear roll
 // and category so every floor has a mob-dropped weapon in this fixture.
 const original=await value("select pg_get_functiondef('public.online_floor_kill(uuid,int,uuid,jsonb)'::regprocedure) value");
 const fixed=original.replace('random()<.10','true').replace(/(_gear)\(false\)/g,'$1(true)');
 assert.notEqual(original,fixed);
 await db.exec(fixed);

 for(const [index,theme] of [null,'snow','magma','storm','dark'].entries()){
  const floor=index+1;
  const plan=theme?await value(`select online_${theme}_plan() value`):
   await value("select data value from online_adventure_config where id='floor1'");
  const {x,y}=plan.spawn;
  await dungeonPosition(0,floor,x,y);
  await dungeonPosition(1,floor,x,y+1);
  const weapon=await give(),ground=await drop(weapon);
  await dungeonPosition(1,floor,x,y+2);
  await assert.rejects(act(1,'pickup_item',{drop_id:ground.id}),/近く/);
  await dungeonPosition(0,floor,x,y+1);
  const recovered=await act(0,'pickup_item',{drop_id:ground.id});
  assert(recovered.active.instances.weapon.some(item=>item.id===weapon.id&&item.key===weapon.key));
  assert(!recovered.drops.some(item=>item.id===ground.id));

  await db.query('select online_floor_kill($1,$2,$3,$4::jsonb)',[room,floor,characters[0],JSON.stringify({id:`fixture-mob-${floor}`,x,y})]);
  await dungeonPosition(1,floor,x,y+1);
  const seen=await act(1,'poll');
  const mobDrop=seen.drops.find(item=>item.category==='weapon'&&item.x===x&&item.y===y);
  assert(mobDrop,`floor ${floor} mob weapon appears in the world packet`);
  const before=(await instances(1)).length;
  const collected=await act(1,'pickup_item',{drop_id:mobDrop.id});
  assert.equal(collected.active.instances.weapon.length,before+1);
  assert(collected.active.instances.weapon.some(item=>item.key===mobDrop.kind));
  assert(!collected.drops.some(item=>item.id===mobDrop.id));
  await assert.rejects(act(0,'pickup_item',{drop_id:mobDrop.id}),/近く/);
 }
 console.log('PASS town weapon transfer and adjacent self-dropped/monster weapon pickup across floors 1–5');
}catch(error){
 console.error(error.message,(error.where??'').split('\n').slice(0,4).join('\n'));
 process.exitCode=1;
}finally{await db.close();}
