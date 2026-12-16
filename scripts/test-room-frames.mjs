// node --import tsx scripts/test-room-frames.mjs
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {makeHousingDb} from './housing-test-db.mjs';
import {RoomFrames} from '../src/online/adventure/roomFrames.ts';

const {db,login,rpc}=await makeHousingDb();
const read=async(sql,...params)=>(await db.query('select '+sql+' as value',params)).rows[0].value;
const users=Array.from({length:4},()=>randomUUID());
const ids=[];
let rid;
try{
 for(const [i,user] of users.entries()){
  await db.query('insert into auth.users values($1)',[user]);await login(user);
  const id=(await rpc('create_character',{name:'Frame'+i,gender:'male'})).characters[0].id;
  ids.push(id);await rpc('join',{character_id:id});
  await db.query("update online_presence set x=4,y=10 where user_id=$1",[user]);
  if(i===0)rid=(await rpc('room_create',{name:'FrameQA'})).adventure.id;
  else await rpc('room_join',{room_id:rid});
 }
 await login(users[0]);
 assert.equal(await read("has_function_privilege('anon','online_room_frame(jsonb)','execute')"),false);
 assert.equal(await read("has_function_privilege('authenticated','online_committed_frame()','execute')"),false);
 const meta=await read('online_room_metadata(null)');
 assert.equal((await read('online_room_metadata_retry($1)',meta.bagToken)).bagToken,meta.bagToken);
 assert.equal(await read("has_function_privilege('anon','online_room_metadata_retry(text)','execute')"),false);
 const cache=new RoomFrames();
 const get=()=>read('online_room_frame($1)',JSON.stringify(cache.known));
 const first=await get();
 const initial=cache.restore(first);
 const full=await read('online_motion_state($1)',ids[0]);
 assert.deepEqual(initial.snapshot,full.snapshot);
 assert.deepEqual(initial.exploration,full.exploration);
 initial.snapshot.enemies[0].hp=-1;
 const next=await get();
 assert(!next.chunks.e0);
 assert(!next.chunks.map);
 assert.deepEqual(cache.restore(next).snapshot.enemies,full.snapshot.enemies);
 assert.equal(new RoomFrames().restore(next),undefined);
 const other=new RoomFrames();
 assert.deepEqual(other.restore(first).snapshot,full.snapshot);
 const attack=await rpc('attack',{dir:'up',compactAttack:true,roomFrame:true});
 const current=await read('online_motion_state($1)',ids[0]);
 assert.deepEqual(attack.compactAttack.snapshot,current.snapshot);
 assert.equal(attack.compactAttack.hp,current.hp);
 assert(current.snapshot.tick>initial.snapshot.tick);
 await assert.rejects(rpc('attack',{dir:'up',compactAttack:true,roomFrame:true}),/少し待って/);
 await db.exec("update online_adventure_rooms set snapshot=jsonb_set(snapshot,'{enemies}',jsonb_build_array(snapshot->'enemies'->0))");
 assert.equal(cache.restore(await get()).snapshot.enemies.length,1);
 assert(!('e1' in cache.known));
 await db.exec("update online_adventure_rooms set snapshot=jsonb_set(snapshot,'{enemies}','[]')");
 assert.equal(cache.restore(await get()).snapshot.enemies.length,0);
 for(const f of [3,4,6,7,10,15,20,21,29,30]){
  const kind=({3:'magma',4:'storm',6:'sakura'})[f]??'element';
  const args=kind==='element'?'$1,'+f:'$1';
  const state=await read('online_'+kind+'_state('+args+')',rid);
  const mob={...state.enemies[0],nextAttackAt:Date.now()+60000,nextMoveAt:Date.now()+60000};
  const tiles=ids.map((_,i)=>({x:10+i,y:20}));
  await db.exec("update online_presence set seen_at=clock_timestamp();update online_characters set hp=100,invulnerable_until='epoch'");
  for(const [i,id] of ids.entries())await db.query('update online_adventure_members set floor=$2,x=$3,y=20 where character_id=$1',[id,f,10+i]);
  await db.query("update online_characters set invulnerable_until=clock_timestamp()+interval '1 minute' where id=$1",[ids[2]]);
  const now=await read('online_adventure_now_ms()');
  const w={source:mob.id,kind:f===10?'twin_breath':'qa',damage:20,originX:11,dir:'down',reversed:false,tiles:tiles.slice(0,3),resolvesAt:now-5};
  await read('online_'+kind+'_save('+args+',$2)',rid,JSON.stringify({...state,enemies:[mob],telegraphs:[w],realtimeAt:now-200}));
  const frame=cache.restore(await get());
  assert.equal(frame.floor,f);
  const hp=await Promise.all(ids.map(id=>read('(select hp from online_characters where id=$1)',id)));
  assert(hp[0]<100&&hp[1]<100,'both targets on '+f+' '+hp);
  assert.deepEqual(hp.slice(2),[100,100],'immune and outside');
  await login(users[1]);await get();await login(users[0]);
  assert.equal(await read('(select hp from online_characters where id=$1)',ids[0]),hp[0],'no double hit');
 }
 for(const [f,left,right] of [[10,'fire','ice'],[15,'wind','thunder'],[20,'light','dark'],[21,'ice','water']]){
  for(const reversed of [false,true])for(const x of [9,11]){
   const w={kind:'twin_breath',source:'boss',originX:10,dir:'down',reversed};
   const cfg={boss:{id:'boss'},element:'ice',secondary:'water'};
   assert.equal(await read("online_impact_warning($1,$2,$3,$4,0)->>'element'",f,JSON.stringify(cfg),JSON.stringify(w),x),(x<10)!==reversed?left:right);
  }
 }
 console.log('PASS four heroes, delta restoration, attack turns, ordered area hits, immunity and elemental sides');
}finally{await db.close()}
