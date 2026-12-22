import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';

const {db,login,rpc}=await makeHousingDb();
const users=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
const ids=[];
try{
 for(const file of ['towns','cooldown','attack-motion','attack-motion']){
  await db.exec(await readFile('server/'+file+'.sql','utf8'));
 }
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  const {characters:[{id}]}=await rpc('create_character',{name:'Motion'+i,gender:'male'});
  ids.push(id);
  await rpc('join',{character_id:id});
 }
 await login(users[0]);
 const attackMs=async()=> (await db.query('select online_character_attack_ms($1) ms',[ids[0]])).rows[0].ms;
 const bare=await attackMs();
 await db.query('update online_presence set x=8,y=10 where character_id=$1',[ids[0]]);
 const first=(await rpc('train',{attack_ms:1})).trainingHits.at(-1);
 assert(first.damage>0);
 assert.equal(first.attack_ms,bare);
 await assert.rejects(rpc('attack',{dir:'up'}),/攻撃の間隔|少し待/);
 await db.query(`update online_characters set gear=gear||'{"gloves":true,"gloves_key":"gloves_aqua"}' where id=$1`,[ids[0]]);
 const fast=await attackMs();
 assert(fast<bare);
 const live=async()=> (await db.query('select online_town_live(0,0) s')).rows[0].s;
 assert.equal((await live()).trainingHits.at(-1).attack_ms,bare);
 await login(users[1]);
 assert.equal((await live()).trainingHits.length,0);
 await db.exec("update online_presence set x=4,y=10,moved_at='epoch'");
 await login(users[0]);
 const room=(await rpc('room_create',{name:'Motion'})).adventure.id;
 await login(users[1]);
 await rpc('room_join',{room_id:room});
 await login(users[0]);
 const result=await rpc('attack',{dir:'up',attack_ms:1,compactAttack:true});
 assert.equal((result.trainingHits??result.snapshot?.events).at(-1).attack_ms,fast);
 await assert.rejects(rpc('attack',{dir:'up'}),/少し待|攻撃/);
 await login(users[1]);
 const ally=(await db.query('select online_combat_pulse() s')).rows[0].s.snapshot.events.at(-1);
 assert.equal(ally.character_id,ids[0]);
 assert.equal(ally.attack_ms,fast);
 console.log('PASS town, gear swap, cooldown enforcement and party attack clocks', {bare,fast});
}catch(e){
 console.error(e.message,e.where??'',e.stack?.slice(0,470));process.exitCode=1;
}finally{await db.close()}
