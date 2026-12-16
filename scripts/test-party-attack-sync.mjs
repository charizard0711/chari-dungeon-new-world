import assert from 'node:assert/strict';
import {makeHousingDb} from './housing-test-db.mjs';
const {db,login,rpc}=await makeHousingDb();
const users=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
const ids=[];
const query=async(sql,args=[])=>(await db.query(sql,args)).rows[0].v;
const bytes=x=>Buffer.byteLength(JSON.stringify(x));
let room;
try{
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  const {characters:[{id}]}=await rpc('create_character',{name:'Sync'+i,gender:i?'female':'male'});
  ids.push(id);
  await rpc('join',{character_id:id});
  await db.query("update online_characters set equipment=jsonb_set(equipment,'{weapon}',$2) where id=$1",[id,JSON.stringify(Array(140).fill('w_iron_dagger'))]);
  await db.exec("update online_presence set x=4,y=10,moved_at='epoch'");
  room=(await rpc(i?'room_join':'room_create',i?{room_id:room}:{name:'Sync'})).adventure.id;
 }
 const reset=()=>db.exec("update online_adventure_members set attack_at='epoch'");
 for(let floor=1;floor<=30;floor++){
  await db.query("update online_adventure_members set floor=$1 where room_id=$2",[floor,room]);
  for(const [i,uid] of users.entries()){
   await login(uid);
   await reset();
   const old=await rpc('attack',{dir:'up'});
   const before=await query('select online_session_poll(null,false) v');
   await reset();
   const attack=()=>query("select online_session_attack('up',$1) v",[before.bagToken]);
   const reply=await attack();
   assert.equal(reply.active.id,ids[i]);
   assert.equal(reply.adventure.floor,floor);
   assert.equal(reply.adventure.id,room);
   assert.ok(reply.adventure.snapshot);
   assert.ok(reply.players.some(p=>p.character_id===ids[1-i]));
   assert.equal(reply.bagToken,before.bagToken);
   assert.equal(reply.active.instances,undefined);
   assert.ok(bytes(reply)<bytes(old));
   if(!i)console.log(floor,bytes(old),bytes(reply));
   if(floor===5){
    await db.query("update online_characters set inventory=jsonb_set(inventory,'{potion}','11') where id=$1",[ids[i]]);
    await reset();
    const changed=await attack();
    assert.notEqual(changed.bagToken,before.bagToken);
    assert.equal(changed.active.inventory.potion,11);
   }
  }
 }
 console.log('PASS 30 floors, two players, full vs session attack and inventory invalidation');
}finally{await db.close()}
