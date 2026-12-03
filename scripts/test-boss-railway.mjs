import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {makeHousingDb} from './housing-test-db.mjs';

const {db,login,rpc}=await makeHousingDb();
const users=[randomUUID(),randomUUID(),randomUUID()];
const characters=[];
const data=async(sql,params=[])=>(await db.query(sql,params)).rows[0]?.value;
const act=async(index,action,payload)=>{await login(users[index]);return rpc(action,payload);};
const actorPosition=packet=>({x:packet.adventure.x,y:packet.adventure.y});
const boardTile=station=>({x:station.padX,y:station.padY});
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const introductionMs=14_000;
let room;
const place=async(index,{x,y})=>{
 await db.query("update online_adventure_members set x=$1,y=$2,attack_at='epoch' where character_id=$3",[x,y,characters[index]]);
 await db.query("update online_presence set seen_at=clock_timestamp(),moved_at='epoch',location='dungeon' where user_id=$1",[users[index]]);
};
const walk=async(index,tile)=>{
 await db.query("update online_presence set moved_at='epoch' where user_id=$1",[users[index]]);
 return act(index,'move',tile);
};
const ageEncounter=ms=>db.query("update online_adventure_rooms set snapshot=jsonb_set(snapshot,'{bossEncounter,at}',to_jsonb(online_adventure_now_ms()-$2::bigint)) where id=$1",[room,ms]);
const ageTrip=ms=>db.query("update online_adventure_members set rail_trip=jsonb_set(rail_trip,'{started}',to_jsonb(online_adventure_now_ms()-$2::bigint)) where character_id=$1",[characters[0],ms]);

try{
 for(const [index,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  characters.push((await rpc('create_character',{name:`RailCheck${index}`,gender:'male'})).characters[0].id);
  await rpc('join',{character_id:characters[index]});
  await db.query('update online_presence set x=4,y=10 where user_id=$1',[uid]);
  if(index===0) room=(await rpc('room_create',{name:'Railway checks'})).adventure.id;
  else await rpc('room_join',{room_id:room});
 }
 const cfg=await data("select data value from online_adventure_config where id='floor1'");
 const {route,stations,northConnector}=cfg.railway;
 const entry=stations.find(station=>station.id==='entry');
 const boss=stations.find(station=>station.id==='boss');
 const entryPad=boardTile(entry),bossPad=boardTile(boss),startPad=cfg.boss.pads[0];
 const entryGate={x:entry.gateX,y:entry.gateY};
 const entryPlatform={x:entry.gateX,y:entry.y};
 const startBattle=async index=>{
  await place(index,{x:startPad.x,y:startPad.y+1});
  const opening=await act(index,'move',startPad);
  assert.equal(opening.adventure.snapshot.bossEncounter.phase,'opening');
  assert.equal(opening.adventure.railUnlocked,false,'the cinematic alone does not grant train access');
  await ageEncounter(introductionMs+100);
  const battle=await act(index,'poll');
  assert.equal(battle.adventure.snapshot.bossEncounter.phase,'battle');
  assert.equal(battle.adventure.railUnlocked,true);
 };

 await place(0,entryGate);
 await assert.rejects(act(0,'interact',{id:'rail_entry'}),/ボス/);
 await startBattle(0);
 await place(0,entryGate);
 await db.query('update online_characters set gold=2000 where id=$1',[characters[0]]);
 await assert.rejects(walk(0,entryPlatform),/改札/);
 let packet=await act(0,'interact',{id:'rail_entry'});
 assert.equal(packet.adventure.railGates.entry,true);
 assert.equal(packet.active.gold,2000,'opening the gate is free');
 assert.deepEqual(actorPosition(packet),entryGate);
 await assert.rejects(act(0,'interact',{id:'rail_board_entry'}),/そば/);
 assert.deepEqual(actorPosition(await walk(0,entryPlatform)),entryPlatform);
 await place(0,{x:entryPad.x-1,y:entryPad.y});
 packet=await act(0,'move',entryPad);
 const duration=packet.adventure.railTrip?.duration;
 assert(duration,'stepping onto the boarding tile starts the train');
 assert.equal(packet.active.gold,1500);
 assert.deepEqual(actorPosition(packet),route[0]);
 assert.equal((await act(0,'interact',{id:'rail_board_entry'})).active.gold,1500,'retry does not charge again');
 await assert.rejects(act(0,'move',{x:entryPad.x,y:entryPad.y-1}),/乗車中/);
 await assert.rejects(act(0,'attack',{dir:'up'}),/乗車中/);
 await ageTrip(duration/2);
 packet=await act(0,'poll');
 const middle=Math.floor((route.length-1)/2);
 assert(route.slice(middle-2,middle+3).some(tile=>distance(tile,actorPosition(packet))===0),'the mid-trip position comes from the server route');
 assert(packet.players.find(player=>player.character_id===characters[0]).railTrip);

 // Let the first attempt reset. Player 0 retains train access, while the
 // second attempt is started by player 1 alone and excludes the passenger.
 assert.equal(packet.adventure.snapshot.bossEncounter.phase,'returning');
 await ageEncounter(2_000);
 assert.equal((await act(0,'poll')).adventure.snapshot.bossEncounter.phase,'waiting');
 await startBattle(1);
 await place(2,bossPad);
 await ageTrip(duration+1_000);
 packet=await act(0,'poll');
 assert.equal(packet.adventure.railTrip,null);
 assert.notDeepEqual(actorPosition(packet),bossPad,'arrival does not overlap the occupied platform tile');
 assert(distance(actorPosition(packet),bossPad)<=2);
 assert.deepEqual(packet.adventure.snapshot.bossEncounter.participants,[characters[1]]);
 assert.equal(packet.adventure.snapshot.bossEncounter.phase,'battle');

 // Walk from the actual arrival tile to the rear connector. Its last tile
 // lies just outside the arena and must stay blocked for an arriving guest.
 const arrived=actorPosition(packet);
 const approach={x:northConnector.x+1,y:northConnector.y+northConnector.h-2};
 const sealed={x:approach.x,y:approach.y+1};
 const walkable=new Set((await db.query(`select x,y from generate_series($2::int-2,$2::int+2) gx(x)
  cross join generate_series($3::int-2,$4::int) gy(y) join online_adventure_rooms r on r.id=$1
  where not online_adventure_blocked(x,y,1,r.snapshot)`,[room,approach.x,arrived.y,approach.y])).rows.map(tile=>`${tile.x},${tile.y}`));
 walkable.delete(`${bossPad.x},${bossPad.y}`);
 const queue=[[arrived,[]]],visited=new Set([`${arrived.x},${arrived.y}`]);
 let path;
 while(queue.length){
  const [tile,steps]=queue.shift();
  if(distance(tile,approach)===0){path=steps;break;}
  for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]]){
   const next={x:tile.x+dx,y:tile.y+dy},key=`${next.x},${next.y}`;
   if(walkable.has(key)&&!visited.has(key)){
    visited.add(key);queue.push([next,[...steps,next]]);
   }
  }
 }
 assert(path,'the north platform leads to the boss approach');
 for(const tile of path) assert.deepEqual(actorPosition(await walk(0,tile)),tile);
 await assert.rejects(walk(0,sealed),/移動できません/);
 assert.deepEqual(actorPosition(await act(0,'poll')),approach,'an arriving outsider cannot pass the rear seal mid-battle');
 await place(0,sealed);
 await assert.rejects(walk(0,{x:sealed.x,y:sealed.y+1}),/終わるまで入場/,'an outsider already at the rear seal cannot step into the arena');

 await place(0,bossPad);
 packet=await act(0,'interact',{id:'rail_board_boss'});
 assert.equal(packet.active.gold,1000);
 assert.equal(packet.adventure.railTrip.reverse,true);
 await ageTrip(duration+1_000);
 packet=await act(0,'poll');
 assert.deepEqual(actorPosition(packet),entryPad);
 assert.equal(packet.adventure.railTrip,null);
 await db.query('update online_characters set gold=499 where id=$1',[characters[0]]);
 await assert.rejects(act(0,'interact',{id:'rail_board_entry'}),/500G/);
 packet=await act(0,'poll');
 assert.equal(packet.active.gold,499);
 assert.equal(packet.adventure.railTrip,null);
 assert.equal((await act(2,'poll')).adventure.railUnlocked,false,'unlock is character-specific');
 await db.exec('set role authenticated');
 await assert.rejects(db.query('insert into online_room_rail_unlocks(room_id,character_id,floor) values($1,$2,1)',[room,characters[2]]),/permission denied/);
 await db.exec('reset role');
 console.log('PASS current station gates, solo boss unlock, fare, boarding, rail locks, collision-free arrival, north arena seal, return trip and permissions');
}catch(error){
 console.error(error.message,error.where??'',error.stack?.split('\n').find(line=>line.includes('test-boss-railway')));
 process.exitCode=1;
}finally{await db.close();}
