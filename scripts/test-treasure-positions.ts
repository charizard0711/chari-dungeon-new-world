import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {adventureBlocked} from '../src/online/adventure/layout';
import {BOSS_CHEST_IDS} from '../src/online/adventure/chests';
import {townPath} from '../src/online/gridPath';
import {makeHousingDb} from './housing-test-db.mjs';

const migration='202612040004_online_treasure_positions.sql';
const {db,login,rpc}=await makeHousingDb({before:migration});
const users=Array.from({length:2},randomUUID),players:string[]=[];
const themes=['','snow','magma','storm','dark'];
const value=async(sql:string,params:unknown[]=[])=>((await db.query(sql,params)).rows[0] as any)?.value;
const config=(floor:number)=>value('select data value from online_adventure_config where id=$1',[`floor${floor}`]);
const snapshot=(room:string,floor:number)=>value('select online_boss_chest_floor_state($1,$2) value',[room,floor]);
const save=(room:string,floor:number,state:unknown)=>db.query(floor===1?
 'update online_adventure_rooms set snapshot=$2 where id=$1':`select online_${themes[floor-1]}_save($1,$2)`,[room,JSON.stringify(state)]);
const act=async(i:number,action:string,payload:object={})=>{await login(users[i]);return rpc(action,payload);};
const create=async(name:string)=>{
 await db.query("update online_presence set location='town',x=4,y=10 where user_id=any($1)",[users]);
 const room=(await act(0,'room_create',{name})).adventure.id;
 await act(1,'room_join',{room_id:room});
 return room as string;
};
const position=async(i:number,floor:number,x:number,y:number)=>{
 await db.query("update online_adventure_members set floor=$2,x=$3,y=$4,rail_trip=null,attack_at='epoch' where character_id=$1 and finished_at is null",[players[i],floor,x,y]);
 await db.query("update online_presence set moved_at='epoch',seen_at=now(),location='dungeon' where user_id=$1",[users[i]]);
};
const walk=async(i:number,room:string,floor:number,steps:{x:number;y:number}[])=>{
 await login(users[i]);
 await db.query("update online_presence set moved_at='epoch' where user_id=$1",[users[i]]);
 return value('select online_dungeon_walk($1) value',[JSON.stringify({roomId:room,floor,session:randomUUID(),sequence:1,steps})]);
};

try{
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  players.push((await act(i,'create_character',{name:`Treasure${i}`,gender:'male'})).characters[0].id);
  await act(i,'join',{character_id:players[i]});
 }
 const legacy=await create('Saved first kill');
 const oldBoss={...(await config(5)).boss,x:38,y:10,hp:0};
 await db.query('insert into online_room_boss_clears(room_id,floor) values($1,5),($1,2)',[legacy]);
 await db.query('insert into online_boss_chest_claims values($1,5,$2,now())',[legacy,players[0]]);
 await save(legacy,5,{...await snapshot(legacy,5),stairs:true,enemies:[oldBoss],
  bossEncounter:{phase:'cleared',at:Date.now()-60_000}});
 await db.exec(await readFile('supabase/migrations/'+migration,'utf8'));
 assert.deepEqual(await value('select online_boss_chest_position($1,5) value',[legacy]),{id:'dark_reward',x:38,y:10});
 assert.deepEqual(await value('select online_boss_chest_position($1,2) value',[legacy]),{id:'snow_reward',x:39,y:15});
 assert.equal(await value('select claimed_at is not null value from online_boss_chest_claims where room_id=$1 and floor=5',[legacy]),true);
 await db.query('update online_adventure_members set finished_at=now() where room_id=$1',[legacy]);

 const room=await create('Kill location and passage');
 for(let floor=1;floor<=5;floor++){
  const cfg=await config(floor);
  const boss=floor===1?cfg.enemies.find((e:any)=>e.id==='vesper'):cfg.boss;
  const death={x:boss.x+1,y:boss.y+2};
  const chestId=await value('select online_boss_chest_id($1) value',[floor]);
  const initial=await snapshot(room,floor)??{};
  await save(room,floor,{...initial,keys:['amber','violet'],stairs:false,telegraphs:[],brokenFloors:[],realtimeAt:Date.now(),
   snowGateOpen:true,magmaGateOpen:true,stormGateOpen:true,darkGateOpen:true,
   darkBossPhase:3,darkEclipsesDone:3,
   bossEncounter:{phase:'battle',at:Date.now()-3500,participants:players,retainersSpawned:true,smashCount:2},
   enemies:[{...boss,...death,hp:1,nextMoveAt:9e12,nextAttackAt:9e12,nextAreaAt:9e12}]});
  await position(0,floor,death.x,death.y+1);
  await position(1,floor,death.x-1,death.y);
  const killed=(await act(0,'attack',{dir:'up'})).adventure.snapshot;
  assert.equal(killed.enemies.find((e:any)=>e.id===boss.id).hp,0,`floor ${floor} defeat`);
  assert.deepEqual(killed.bossChest,{id:chestId,...death,eligible:true,opened:false},`floor ${floor} death location`);
  const before=await walk(0,room,floor,[death]);
  assert.equal(before.ack.accepted,0,`floor ${floor} unclaimed chest blocks walking`);
  assert.deepEqual(before.snapshot.bossChest,killed.bossChest);
  assert(adventureBlocked(death.x,death.y,{...killed,floor}),`floor ${floor} client unclaimed chest blocks`);
  const opened=(await act(0,'interact',{id:chestId})).adventure.snapshot;
  assert.equal(opened.bossChest.opened,true);
  assert.equal(adventureBlocked(death.x,death.y,{...opened,floor}),false);
  const through=await walk(0,room,floor,[death,{x:death.x,y:death.y-1}]);
  assert.equal(through.ack.accepted,2,`floor ${floor} passes through claimed chest`);
  assert.equal((await walk(1,room,floor,[death])).ack.accepted,0,`floor ${floor} other player's chest still blocks`);
  assert.equal((await act(1,'interact',{id:chestId})).adventure.snapshot.bossChest.opened,true);
  await assert.rejects(act(0,'interact',{id:chestId}),/開封済み/);

  // Check that both the key-driven walk RPC and click path can traverse a
  // chest square to the far side of its corridor once this actor opened it.
  const mapState={...opened,floor};
  const horizontal=[[-1,0],[1,0]],vertical=[[0,-1],[0,1]];
  const corridor=cfg.props.filter((p:any)=>p.kind==='chest'&&!BOSS_CHEST_IDS.has(p.id))
   .flatMap((p:any)=>[horizontal,vertical].map(axis=>({p,axis})))
   .find(({p,axis}:any)=>axis.every(([dx,dy]:number[])=>!adventureBlocked(p.x+dx,p.y+dy,mapState))&&
    !adventureBlocked(p.x,p.y,mapState,[p.id]));
  assert(corridor,`floor ${floor} traversable chest checkpoint exists`);
  const {p,axis}=corridor;
  const [entry,exit]=axis.map(([dx,dy]:number[])=>({x:p.x+dx,y:p.y+dy}));
  await position(0,floor,entry.x,entry.y);
  await position(1,floor,exit.x,exit.y);
  assert.equal((await walk(0,room,floor,[p])).ack.accepted,0,`floor ${floor} unopened normal chest blocks`);
  const chest=(await act(0,'interact',{id:p.id})).adventure.snapshot;
  const owned=chest.personalChests[players[0]];
  assert(owned.includes(p.id));
  assert.deepEqual(townPath(entry,exit,[],(x,y)=>adventureBlocked(x,y,{...chest,floor},owned)),[{x:p.x,y:p.y},exit]);
  assert.equal((await walk(1,room,floor,[p])).ack.accepted,0,`floor ${floor} normal chest belongs to each player`);
  await position(1,floor,cfg.spawn.x,cfg.spawn.y);
  assert.equal((await walk(0,room,floor,[p,exit])).ack.accepted,2,`floor ${floor} opened corridor is passable`);
 }

 const before=await value('select online_boss_chest_position($1,5) value',[room]);
 const live=await snapshot(room,5);
 await db.query('select online_rearm_boss_for_test($1,5,$2)',[room,JSON.stringify(live)]);
 await db.query('select online_floor_kill($1,5,$2,$3)',[room,players[0],JSON.stringify({...live.enemies.find((e:any)=>e.boss),x:40,y:11})]);
 assert.deepEqual(await value('select online_boss_chest_position($1,5) value',[room]),before);
 console.log('PASS all five death tiles, per-player claim collisions and click paths, existing claims and replay positions');
}finally{await db.close();}
