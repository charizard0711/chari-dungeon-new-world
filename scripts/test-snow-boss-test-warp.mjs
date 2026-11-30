import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';

const migration='202611300006_online_snow_boss_test_warp.sql';
const {db,login,rpc}=await makeHousingDb({before:migration});
try{
 const users=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
 const characters=[];
 let room;
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  const c=(await rpc('create_character',{name:`WarpTest${i}`,gender:'male'})).characters[0];
  await rpc('join',{character_id:c.id});
  await db.query('update online_presence set x=4,y=10 where user_id=$1',[uid]);
  room=(await (i===0?rpc('room_create',{name:'Snow warp'}):rpc('room_join',{room_id:room}))).adventure.id;
  characters.push(c.id);
 }
 await db.query('update online_profiles set super_account=true where user_id=$1',[users[0]]);
 await db.query('update online_adventure_members set floor=2,x=35,y=23 where room_id=$1',[room]);
 await db.query('update online_adventure_members set x=35,y=67 where character_id=$1',[characters[0]]);
 await login(users[0]);
 await assert.rejects(rpc('boss_test_warp'),/まだボス部屋/);
 const sql=await readFile(new URL('../supabase/migrations/'+migration,import.meta.url),'utf8');
 await db.exec(sql);
 await db.exec(sql);
 await login(users[1]);
 await assert.rejects(rpc('boss_test_warp'),/スーパー/);
 await login(users[0]);
 const warp=await rpc('boss_test_warp');
 assert.equal(warp.adventure.floor,2);
 assert.equal(warp.adventure.snapshot.bossEncounter.phase,'waiting');
 assert.equal(warp.adventure.snapshot.snowGateOpen,true);
 assert.deepEqual([warp.adventure.x,warp.adventure.y],[34,23]);
 await db.query('update online_adventure_members set x=35,y=23 where character_id=$1',[characters[0]]);
 await db.query('update online_adventure_members set x=36 where character_id=$1',[characters[1]]);
 const start=await rpc('move',{x:35,y:22});
 assert.equal(start.adventure.snapshot.bossEncounter.phase,'opening');
 await assert.rejects(rpc('boss_test_warp'),/戦闘・演出/);
 await db.query('update online_adventure_members set floor=1,x=49,y=77 where character_id=$1',[characters[0]]);
 const floorOne=await rpc('boss_test_warp');
 assert.deepEqual([floorOne.adventure.floor,floorOne.adventure.x,floorOne.adventure.y],[1,50,20]);
 const privilege=await db.query("select has_function_privilege('authenticated','online_snow_boss_test_warp(online_adventure_members)','execute') ok");
 assert.equal(privilege.rows[0].ok,false);
 console.log('PASS SUPER-only warp on floors 1 and 2, occupied landing, start panel, battle guard, and migration retry');
}catch(error){
 console.error(error.message,(error.where??'').split('\n').slice(0,5).join('\n'),error.stack?.split('\n').find(l=>l.includes('test-snow-boss-test-warp')));
 process.exitCode=1;
}finally{await db.close();}
