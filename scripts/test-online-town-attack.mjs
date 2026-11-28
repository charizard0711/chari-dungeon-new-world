import assert from 'node:assert/strict';
import {makeHousingDb} from './housing-test-db.mjs';

const {db,login,rpc}=await makeHousingDb();
try {
 const user='10000000-0000-4000-8000-000000000010';
 await db.query('insert into auth.users values($1)',[user]);
 await login(user);
 const id=(await rpc('create_character',{name:'BarrelProbe',gender:'male'})).characters[0].id;
 await rpc('join',{character_id:id});
 await db.query('update online_presence set x=8,y=10 where character_id=$1',[id]);
 const before=(await rpc('poll')).active;
 assert.equal(before.gear.weapon,true);
 assert.equal(before.instances.weapon[0].max,0);

 let previousHit=0;
 for(const [action,payload] of [['attack',{dir:'up'}],['train',{}],['skill',{dir:'up'}]]){
  await db.exec("update online_training_hits set created_at='epoch'");
  const state=await rpc(action,payload);
  const hit=state.trainingHits.find(hit=>hit.character_id===id&&Number(hit.id)>previousHit&&hit.action_kind===(action==='skill'?'skill':'attack'));
  assert(hit,action+' must produce an event');
  previousHit=Number(hit.id);
  if(action!=='skill')assert(hit.damage>0,action+' should damage the barrel');
  assert.deepEqual(state.active.instances.weapon,before.instances.weapon);
  assert.equal(state.active.gear.weapon,true);
 }
 console.log('PASS town attack, training barrel and skills with durability-free gear');
} finally {
 await db.close();
}
