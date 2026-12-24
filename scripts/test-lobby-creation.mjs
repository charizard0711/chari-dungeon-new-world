import assert from 'node:assert/strict';
import {makeHousingDb} from './housing-test-db.mjs';
import {createFromLobby} from '../src/online/lobbyCreation.ts';
const active=()=>true;
const payload={name:'11',gender:'male',hair_color:'black',race:'shade'};
const {db,login,rpc}=await makeHousingDb();
try{
 const uid='11111111-1111-4111-8111-111111111111';
 await db.query('insert into auth.users values($1)',[uid]);
 await login(uid);
 const {characters:[{id}]}=await createFromLobby(rpc,{name:'HeroA',gender:'male'},active);
 await rpc('join',{character_id:id});
 await db.query('update online_presence set x=4,y=10 where user_id=$1',[uid]);
 await rpc('room_create',{name:'First'});
 const saved=async()=> (await db.query('select room_id,x,y,floor from online_adventure_members where character_id=$1 and finished_at is null',[id])).rows;
 const before=await saved();
 assert.equal(before.length,1);
 await assert.rejects(rpc('create_character',payload),/町へ戻って操作してください/);
 const calls=[];
 const state=await createFromLobby((a,p)=>{calls.push(a);return rpc(a,p)},payload,active);
 assert.deepEqual(calls,['create_character','leave','create_character']);
 assert.equal(state.characters.length,2);
 assert.equal(state.characters.find(c=>c.id!==id).name,'11');
 assert.deepEqual(await saved(),before);
 for(const [reason,n] of [['timeout',1],['町へ戻って操作してください。',3]]){
  let count=0;
  await assert.rejects(createFromLobby(async a=>{count++;if(a!=='leave')throw Error(reason)},payload,active));
  assert.equal(count,n);
 }
 console.log('PASS: dungeon guard, second character, saved position, bounded retry');
}finally{await db.close()}
