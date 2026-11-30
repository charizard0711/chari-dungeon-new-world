import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';

const migration='202611300008_online_maze_and_station.sql';
const floor = async n => JSON.parse(await fs.readFile(
 new URL(n===1?'../src/online/adventure/floor1-maze.json':'../src/online/adventure/floor2-snow.json',import.meta.url)
));
const [floor1,snow]=await Promise.all([floor(1),floor(2)]);
const {db,login,rpc}=await makeHousingDb({before:migration});
const users=['15111111-1111-4111-8111-111111111111','25222222-2222-4222-8222-222222222222'];
const ids=[];
const value=async(sql,args=[])=>(await db.query(sql,args)).rows[0].v;
let roomId;
const place=(i,x,y)=>db.query('update online_adventure_members set x=$2,y=$3 where character_id=$1',[ids[i],x,y]);
const member=i=>value('select to_jsonb(m) v from online_adventure_members m where character_id=$1',[ids[i]]);
const expire=()=>db.query(
 "update online_adventure_members set rail_trip=jsonb_set(rail_trip,'{started}',to_jsonb(online_adventure_now_ms()-25000)) where room_id=$1 and rail_trip is not null",[roomId]
);
try {
 for(const [i,user] of users.entries()){
  await db.query('insert into auth.users values($1)',[user]);await login(user);
  const created=await rpc('create_character',{name:'Maze'+i,gender:'male'});
  ids.push(created.characters[0].id);
  await rpc('join',{character_id:ids[i]});
  await db.query("update online_presence set x=4,y=10,moved_at='epoch' where user_id=$1",[user]);
  const room=await rpc(i?'room_join':'room_create',i?{room_id:roomId}:{name:'Maze and railway'});
  roomId=room.adventure.id;
 }
 await db.query('update online_profiles set super_account=true where user_id=$1',[users[0]]);
 await db.query("update online_adventure_rooms set status='cleared',snapshot=snapshot||'{\"stairs\":true,\"bossEncounter\":{\"phase\":\"cleared\",\"at\":0}}' where id=$1",[roomId]);
 for(const [i,user] of users.entries()){
  await login(user);await place(i,i?49:50,i?75:7);
  const second=await rpc(i?'room_teleport':'room_stairs',i?{floor:2}:{});
  assert.equal(second.adventure.floor,2);
 }
 await place(1,38,75);
 const before=await value('select online_snow_state($1) v',[roomId]);
 await db.exec(await fs.readFile('supabase/migrations/'+migration,'utf8'));
 const relocated=await member(1);
 assert.equal(relocated.floor,2);
 assert.notDeepEqual([relocated.x,relocated.y],[38,75]);
 assert.equal(await value('select online_snow_blocked_at($1,$2,online_snow_state($3)) v',[relocated.x,relocated.y,roomId]),false);
 assert.deepEqual(await value('select online_snow_state($1) v',[roomId]),before,'a saved room retains its encounters and progress');
 assert.deepEqual(await value('select online_snow_plan() v'),snow);
 assert.deepEqual(await value("select data#>'{railway,route}' v from online_adventure_config where id='floor1'"),floor1.railway.route);

 for(const {railway:{route}} of [floor1,snow]){
  assert.equal(route[0].y,route[1].y,'departure is horizontal');
  assert.equal(route.at(-1).y,route.at(-2).y,'return departure is horizontal');
  for(const [i,tile] of route.slice(1).entries()){
   assert.equal(Math.abs(tile.x-route[i].x)+Math.abs(tile.y-route[i].y),1,'rails are continuous');
  }
 }

 const cardinal=({x,y})=>[{x:x-1,y},{x:x+1,y},{x,y:y-1},{x,y:y+1}];
 const walkable=({x,y})=>snow.rows[y]?.[x]==='.'&&!snow.props.some(p=>p.x===x&&p.y===y&&p.kind==='chest');
 const cell=({x,y})=>x+','+y;
 const queue=[{x:34,y:60}],visited=new Set(queue.map(cell));
 for(let i=0;i<queue.length;i++)for(const p of cardinal(queue[i])){
  if(walkable(p)&&!visited.has(cell(p))){visited.add(cell(p));queue.push(p);}
 }
 const chests=snow.props.filter(prop=>prop.id.startsWith('snow_maze_chest_'));
 assert.equal(chests.length,3);
 for(const chest of chests){
  const neighbors=cardinal(chest).filter(walkable);
  assert.equal(neighbors.length,1,'chest sits at an actual dead end');
  assert(visited.has(cell(neighbors[0])),'chest is reachable from the entry');
  await place(0,neighbors[0].x,neighbors[0].y);await login(users[0]);
  await rpc('interact',{id:chest.id});
 }
 await login(users[1]);await assert.rejects(rpc('boss_test_warp'),/スーパー/);
 await login(users[0]);await place(1,35,23);
 const warp=await rpc('boss_test_warp');
 assert.equal(warp.adventure.floor,2);
 assert.equal(warp.adventure.snapshot.snowGateOpen,true);
 assert.equal(warp.adventure.snapshot.bossEncounter.phase,'waiting');
 assert(warp.adventure.snapshot.personalChests[ids[0]].includes(chests[0].id));
 assert.notDeepEqual([warp.adventure.x,warp.adventure.y],[35,23],'occupied landing is skipped');
 await place(0,35,23);await place(1,34,23);
 const opening=await rpc('move',{x:35,y:22});
 assert.equal(opening.adventure.snapshot.bossEncounter.phase,'opening');
 await assert.rejects(rpc('boss_test_warp'),/戦闘・演出/);

 await db.query("insert into online_room_rail_unlocks select $1,id,2 from online_characters where id=any($2::uuid[]) on conflict do nothing",[roomId,ids]);
 await db.query("update online_characters set gold=1500 where id=any($1::uuid[])",[ids]);
 await db.query("update online_adventure_members set rail_gates=rail_gates||'{\"snow_entry\":true,\"snow_boss\":true}' where room_id=$1",[roomId]);
 const [entry,rear]=snow.railway.stations;
 const boarding=[{x:entry.padX-1,y:entry.padY}, {x:entry.padX,y:entry.padY-1}];
 for(const [i,user] of users.entries()){
  await login(user);await place(i,boarding[i].x,boarding[i].y);
  await db.query("update online_presence set moved_at='epoch' where user_id=$1",[user]);
  const departure=await rpc('move',{x:entry.padX,y:entry.padY});
  assert(departure.adventure.railTrip,'each traveler can start their own trip');
  assert.equal(departure.active.gold,1000);
 }
 await expire();await login(users[0]);
 await db.query("select online_snow_save($1,online_snow_state($1)||jsonb_build_object('realtimeAt',0))",[roomId]);
 await value('select online_combat_pulse() v');
 const arrivals=await Promise.all([member(0),member(1)]);
 for(const arrival of arrivals){
  assert.equal(arrival.rail_trip,null);
  assert(Math.abs(arrival.x-rear.padX)+Math.abs(arrival.y-rear.padY)<=1);
 }
 assert.notEqual(cell(arrivals[0]),cell(arrivals[1]),'simultaneous arrivals do not overlap');
 await db.query("update online_adventure_members set floor=1,x=49,y=77 where character_id=$1",[ids[0]]);
 const original=await rpc('boss_test_warp');
 assert.equal(original.adventure.floor,1);
 assert.deepEqual([original.adventure.x,original.adventure.y],[50,20]);
 assert.equal(original.adventure.snapshot.bossEncounter.phase,'waiting');
 console.log('PASS maze dead ends and loot, saved station migration, SUPER warp on both floors and independent snowy train boarding/arrival');
} catch(error) { console.error(error.message, error.where??"", error.stack?.split("\n").find(line=>line.includes("test-snow-maze-station"))??"");process.exitCode=1; } finally { await db.close(); }
