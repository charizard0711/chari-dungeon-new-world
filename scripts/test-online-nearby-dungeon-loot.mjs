import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';

const migration='202612050002_online_nearby_dungeon_loot.sql';
const {db,login,rpc}=await makeHousingDb({before:migration});
const scalar=async(sql,params=[])=>(await db.query(sql,params)).rows[0].value;
const pulse=()=>scalar('select online_combat_pulse() as value');
const ids=state=>state.drops.map(drop=>drop.id).sort();
const expectDrops=(state,values)=>assert.deepEqual(ids(state),values.toSorted());
const insertDrop=(room,floor,x,y,amount)=>scalar(`
  insert into online_adventure_loot(room_id,floor,x,y,kind,category,amount)
  values($1,$2,$3,$4,'gold','item',$5) returning id as value
`,[room,floor,x,y,amount]);
const memberAt=(cid,floor,x,y)=>db.query(`update online_adventure_members
  set floor=$1,x=$2,y=$3,rail_trip=null,attack_at='epoch' where character_id=$4`,[floor,x,y,cid]);

async function createRoom(uid,name){
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  const {characters:[{id:cid}]}=await rpc('create_character',{name,gender:'male'});
  await rpc('join',{character_id:cid});
  await db.exec("update online_presence set x=4,y=10,moved_at='epoch' where user_id=auth.uid()");
  const state=await rpc('room_create',{name});
  return {cid,room:state.adventure.id,x:state.adventure.x,y:state.adventure.y};
}

try{
  const uid='11111111-1111-4111-8111-111111111111';
  const {cid,room,x,y}=await createRoom(uid,'Loot test');
  const {room:otherRoom}=await createRoom('22222222-2222-4222-8222-222222222222','Other room');
  await login(uid);
  const center=await insertDrop(room,1,x+1,y,100);
  const westEdge=await insertDrop(room,1,x-18,y+14,1);
  const eastOutside=await insertDrop(room,1,x+19,y,1);
  const southOutside=await insertDrop(room,1,x,y+15,1);
  const otherFloor=await insertDrop(room,2,x,y,1);
  const foreign=await insertDrop(otherRoom,1,x+1,y,1);
  await db.query(`insert into online_adventure_loot(room_id,floor,x,y,kind,category,amount)
      select $1,1,100,15,'gold','item',1 from generate_series(1,500)`,[room]);

  const initial=await pulse();
  assert.equal(ids(initial).length,504);
  const sql=await readFile(new URL('../supabase/migrations/'+migration,import.meta.url),'utf8');
  await db.exec(sql);
  await db.exec(sql);
  const scoped=await pulse();
  expectDrops(scoped,[center,westEdge]);
  expectDrops(await rpc('poll'),[center,westEdge]);
  assert.equal(await scalar("select has_function_privilege('authenticated','online_dungeon_drops(uuid,int,int,int,boolean)','EXECUTE') as value"),false);
  await assert.rejects(rpc('pickup_item',{drop_id:foreign}),/落とし物の近く/);
  await assert.rejects(rpc('pickup_item',{drop_id:otherFloor}),/落とし物の近く/);
  await assert.rejects(rpc('pickup_item',{drop_id:eastOutside}),/落とし物の近く/);

  await db.exec("update online_presence set moved_at='epoch' where user_id=auth.uid()");
  const walk={roomId:room,floor:1,session:randomUUID(),sequence:1,steps:[{x:x+1,y}]};
  const move=()=>scalar('select online_dungeon_walk($1) as value',[JSON.stringify(walk)]);
  const moved=await move();
  assert.equal(moved.ack.accepted,1);
  assert.equal(moved.x,x+1);
  expectDrops(moved,[center,eastOutside]);
  expectDrops(await move(),[center,eastOutside]);
  expectDrops(await pulse(),[center,eastOutside]);

  const beforePickup=await scalar('select gold as value from online_characters where id=$1',[cid]);
  const picked=await rpc('pickup_item',{drop_id:center});
  assert.equal(picked.active.gold,beforePickup+100);
  expectDrops(picked,[eastOutside]);
  const dropped=await rpc('drop_gold',{amount:5});
  assert.ok(dropped.drops.some(item=>item.amount===5&&item.x===x+1&&item.y===y));
  assert.equal(await scalar('select count(*)::int as value from online_adventure_loot where room_id=$1 and floor=1',[room]),504,'filtered drops remain in the database');

  // A genuine recall returns scope based on its landing tile, not the old location.
  await memberAt(cid,1,80,56);
  await db.query("update online_characters set inventory=inventory||'{\"warp\":1}' where id=$1",[cid]);
  expectDrops(await pulse(),[]);
  expectDrops(await rpc('use_item',{kind:'warp'}),[...ids(dropped).filter(id=>id!==eastOutside),westEdge]);

  // When the following camera moves away from its player's tile, keep the floor projection.
  await db.query(`update online_adventure_members set rail_trip=jsonb_build_object(
    'started',online_adventure_now_ms(),'duration',20000,'reverse',false) where character_id=$1`,[cid]);
  assert.equal(ids(await pulse()).length,504);
  assert.equal(ids(await rpc('poll')).length,504);

  await memberAt(cid,1,50,16);
  await db.query(`update online_adventure_rooms set snapshot=jsonb_set(snapshot,'{bossEncounter}',jsonb_build_object(
    'phase','opening','at',online_adventure_now_ms(),'participants',jsonb_build_array($2::uuid))) where id=$1`,[room,cid]);
  const introduction=await pulse();
  assert.equal(introduction.snapshot.bossEncounter.phase,'opening');
  assert.equal(ids(introduction).length,504);
  assert.equal(ids(await rpc('poll')).length,504);

  for(const sample of [{floor:2,x:35,y:67},{floor:3,x:33,y:82},{floor:4,x:33,y:80},{floor:5,x:31,y:88}]){
    await memberAt(cid,sample.floor,sample.x,sample.y);
    const nearby=await insertDrop(room,sample.floor,sample.x,sample.y,1);
    await insertDrop(room,sample.floor,0,0,1);
    const expected=sample.floor===2?[nearby,otherFloor]:[nearby];
    expectDrops(await pulse(),expected);
    expectDrops(await rpc('poll'),expected);
    const attack=await rpc('attack',{dir:'up',compactAttack:true});
    expectDrops(attack.compactAttack??attack,expected);
  }

  const size=state=>Buffer.byteLength(JSON.stringify(state));
  assert(size(initial)-size(scoped)>500*75);
  console.log(`PASS: nearby drops across movement, duplicate receipts, world/combat replies, pickup, drop, recall, rail, intro and floors 1–5. Synthetic F1 packet ${size(initial)} → ${size(scoped)} bytes.`);
}catch(error){
  console.error(error.message,error.where?.split('\n')[0]??'',error.stack?.split('\n').filter(line=>line.includes('test-online-nearby-dungeon-loot')).join('\n')??'');
  process.exitCode=1;
}finally{await db.close();}
