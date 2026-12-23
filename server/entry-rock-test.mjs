import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {app,create,db} from './fixture.mjs';
import {setTimeout as sleep} from 'node:timers/promises';
import {RoomFrames} from '../src/online/adventure/roomFrames.ts';
const a=await create(11),b=await create(12);
try{
 const map=JSON.parse(await readFile(new URL('../src/online/adventure/floor1-maze.json',import.meta.url),'utf8'));
 const cfg=(await db.query("select data from online_adventure_config where id='floor1'")).rows[0].data;
 assert.deepEqual(cfg.props,map.props);
 assert.deepEqual(cfg.enemies,map.enemies);
 await a.join('solo');
 const clock=async()=> (await db.query('select online_character_attack_ms($1) ms',[a.cid])).rows[0].ms;
 for(const [type,ms] of Object.entries({dagger:625,twin_daggers:667,dual_sword:769,katana:833,longsword:1000,lance:1111,bow:1250,handgun:556,greatsword:1538})){
  await db.query("update online_characters set gear=jsonb_build_object('weapon',true,'weapon_key',(select key from online_catalog where weapon_type=$2 and key not in ('w_wind_sss','w_forged_dual_sword_b') order by key limit 1)) where id=$1",[a.cid,type]);
  assert.equal(await clock(),ms,type);
 }
 await db.query(`update online_characters set gear='{"weapon":true,"weapon_key":"w_soldier_blade","gloves":true,"gloves_key":"gloves_aqua"}',growth[2]=100 where id=$1`,[a.cid]);
 assert.equal(await clock(),296);
 await db.query(`update online_characters set gear='{"weapon":true,"weapon_key":"w_iron_dagger"}',growth[2]=0 where id=$1`,[a.cid]);
 console.log('PASS 9 weapon clocks, DEX and SSS gloves');
 const r=(await a.world('room_board_create')).adventure.id;
 await b.join('solo');
 await a.world('room_board_recruit',{floor:1,goal:'explore',vacancies:3});
 await b.world('room_board_join',{room_id:r});
 const frames=new RoomFrames();
 const observe=async()=>frames.restore(await b.call('online_room_frame',{known:frames.known})).snapshot.bridge;
 const at=(x,y)=>db.query("update online_adventure_members set x=$1,y=$2,attack_at='epoch' where character_id=$3",[x,y,a.cid]);
 const state=async()=> (await db.query('select snapshot from online_adventure_rooms where id=$1',[r])).rows[0].snapshot;
 const seed=async es=>db.query("update online_adventure_rooms set snapshot=jsonb_set(snapshot,'{enemies}',$2) where id=$1",[r,JSON.stringify(es)]);
 const hit=()=>a.world('attack',{dir:'right'});
 const mob={...(await state()).enemies.find(e=>e.id==='m1'),x:73,y:67,nextMoveAt:9999999999999};
 await at(82,67);await a.world('poll');assert.equal((await state()).bridge.phase,'down');
 await at(71,67);await seed([mob]);await hit();assert.equal((await state()).bridge.rock?.x??72,72);
 await seed([]);
 const blocked=async(x,y)=>(await db.query("select online_frame_blocked($1,$2,1,snapshot,data) blocked from online_adventure_rooms r cross join online_adventure_config c where r.id=$3 and c.id='floor1'",[x,y,r])).rows[0].blocked;
 assert(await blocked(72,67));
 assert(await blocked(92,65));
 assert.equal(await blocked(74,69),false);
 assert(await blocked(85,64));
 await db.query("update online_adventure_members set x=73,y=67 where character_id=$1",[b.cid]);
 await at(71,67);await hit();assert.equal((await observe()).rock?.x??72,72);
 await db.query("update online_adventure_members set x=49,y=77 where character_id=$1",[b.cid]);
 await db.query("insert into online_adventure_loot(room_id,floor,x,y,kind,category,amount) values($1,1,73,67,'gold','item',1)",[r]);
 await at(71,67);await hit();assert.equal((await state()).bridge.rock?.x??72,72);
 await db.query('delete from online_adventure_loot where room_id=$1',[r]);
 for(let x=71;x<=80;x++){
  await at(x,67);let res=await hit();assert.equal((await state()).bridge.rock?.x,x+2);assert.equal(res.adventure.snapshot.bridge.rock.x,x+2);
 }
 assert.equal((await observe()).rock.x,82);
 assert.equal(await blocked(72,67),false);
 assert(await blocked(82,67));
 assert.equal((await state()).bridge.phase,'rising');
 await sleep(1300);await a.world('poll');assert.equal((await state()).bridge.phase,'up');
 assert.equal(await blocked(85,64),false);
 await at(81,67);await hit();assert.equal((await state()).bridge.rock.x,82);
 await at(55,77);await seed([{...mob,x:56,y:77,nextMoveAt:0,target:a.cid}]);
 await assert.rejects(hit,/安全地帯/);
 await sleep(380);await a.world('poll');
 const enemy=(await state()).enemies[0];assert(enemy.x>56&&!enemy.target,JSON.stringify(enemy));
 console.log('PASS rock, bridge, loot, enemy, safe entry and retreat');
}finally{a.ws.close();b.ws.close();await app.close();await db.end()}
