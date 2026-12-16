import assert from 'node:assert/strict';
import {makeHousingDb} from './housing-test-db.mjs';
const {db,login,rpc}=await makeHousingDb();
const query=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.v;
const fields=['inventory','gear','equipment','instances','quickSlots','warehouse'];
const poll=(token,town)=>query('select online_session_poll($1,$2) v',[token,town]);
const bytes=s=>Buffer.byteLength(JSON.stringify(s));
try{
 const uid='11111111-1111-4111-8111-111111111111';
 await db.query("insert into auth.users values($1)",[uid]);await login(uid);
 const {characters:[{id}]}=await rpc('create_character',{name:'PollQA',gender:'male'});
 await rpc('join',{character_id:id});
 await db.query("update online_characters set equipment=jsonb_set(equipment,'{weapon}',$2) where id=$1",[id,JSON.stringify(Array(140).fill('w_iron_dagger'))]);
 await rpc('list');
 for(const town of [true,false]){
  if(!town){
   await db.exec("update online_presence set x=4,y=10,moved_at='epoch'");
   await rpc('room_board_create',{name:'SessionTest'});
   assert.equal((await poll(null,true)).worldChanged,true);
  }
  const full=town?await query("select online_town_metadata() v"):await rpc('poll');
  const first=await poll(null,town);
  assert(first.bagToken);
  assert.equal(first.characters,undefined);
  assert.deepEqual(first.active,full.active);
  const next=await poll(first.bagToken,town);
  assert.equal(next.bagToken,first.bagToken);
  for(const field of fields)assert(!Object.hasOwn(next.active,field));
  assert(bytes(next)<bytes(full)*.6);
  await db.query("update online_characters set inventory=jsonb_set(inventory,'{potion}',to_jsonb(coalesce((inventory->>'potion')::int,0)+1)) where id=$1",[id]);
  const changed=await poll(next.bagToken,town);
  assert.notEqual(changed.bagToken,next.bagToken);
  assert.equal(changed.active.inventory.potion,(first.active.inventory.potion??0)+1);
  assert.deepEqual((await rpc('poll')).characters[0].instances,changed.active.instances);
  assert.deepEqual((await poll('invalid',town)).active.instances,first.active.instances);
  if(!town){
   const attack=()=>query("select online_session_attack('up',$1) v",[changed.bagToken]);
   const reply=await attack();
   assert.equal(reply.active.id,id);
   assert.equal(reply.adventure.floor,1);
   assert.equal(reply.adventure.snapshot.tick>next.adventure.snapshot.tick,true);
   assert.equal(reply.bagToken,changed.bagToken);
   assert.equal(reply.active.instances,undefined);
   await assert.rejects(attack(),/少し待って/);
   await assert.rejects(query("select online_session_attack('bad',null) v"),/Invalid direction/);
  }
  console.log({town,full:bytes(full),changed:bytes(changed),unchanged:bytes(next)});
 }
 assert.equal(await query("select has_function_privilege('anon','online_session_poll(text,boolean)','execute') v"),false);
 console.log('PASS session poll snapshots, inventory invalidation and legacy clients');
}finally{await db.close()}