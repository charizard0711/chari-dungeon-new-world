import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';

const entry='202612030005_online_deep_rail_and_maze.sql';
const {db,login,rpc}=await makeHousingDb({before:entry});
const users=Array.from({length:4},randomUUID),people=[];
const themes=[null,null,'snow','magma','storm','dark'];
let room,stage='seed';
const query=async(sql,params=[])=>(await db.query(sql,params)).rows[0]?.value;
const act=async(i,action,payload)=>{await login(users[i]);return rpc(action,payload);};
const cfgOf=floor=>query(`select online_${themes[floor]}_plan() value`);
const state=floor=>query(`select online_${themes[floor]}_state($1) value`,[room]);
const save=(floor,s)=>db.query(`select online_${themes[floor]}_save($1,$2::jsonb)`,[room,JSON.stringify(s)]);
const put=async(i,floor,{x,y})=>{
 await db.query("update online_adventure_members set floor=$2,x=$3,y=$4,rail_trip=null,attack_at='epoch' where character_id=$1",[people[i],floor,x,y]);
 await db.query("update online_presence set seen_at=clock_timestamp(),moved_at='epoch' where user_id=$1",[users[i]]);
};
const walk=async(i,floor,steps,session=randomUUID(),sequence=1)=>{
 await login(users[i]);
 await db.query("update online_presence set moved_at='epoch' where user_id=$1",[users[i]]);
 return query('select online_dungeon_walk($1::jsonb) value',[JSON.stringify({session,sequence,roomId:room,floor,steps})]);
};
const pulse=async i=>{await login(users[i]);return query('select online_combat_pulse() value');};
const gold=i=>query('select gold value from online_characters where id=$1',[people[i]]);
const setGold=(i,gold)=>db.query('update online_characters set gold=$2 where id=$1',[people[i],gold]);
const permit=async(i,floor)=>query('select exists(select 1 from online_room_rail_unlocks where room_id=$1 and floor=$2 and character_id=$3) value',[room,floor,people[i]]);
const ageTrip=(i,ms)=>db.query("update online_adventure_members set rail_trip=jsonb_set(rail_trip,'{started}',to_jsonb(online_adventure_now_ms()-$2::bigint)) where character_id=$1",[people[i],ms]);
const around=({x,y})=>[{x:x-1,y},{x:x+1,y},{x,y:y+1},{x,y:y-1}];
const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const inArea=(p,a)=>p.x>=a.x&&p.x<a.x+a.w&&p.y>=a.y&&p.y<a.y+a.h;
const xy=p=>({x:p.x,y:p.y});
function approachPath(cfg,from,to,occupied){
 const queue=[[from,[]]],visited=new Set([`${from.x},${from.y}`]);
 for(const [tile,path] of queue){
  if(dist(tile,to)===0)return path;
  for(const next of around(tile)){
   const key=`${next.x},${next.y}`;
   if(visited.has(key)||dist(next,occupied)===0||inArea(next,cfg.arena)||
      ['#','M','T',undefined].includes(cfg.rows[next.y]?.[next.x]))continue;
   visited.add(key);
   queue.push([next,[...path,next]]);
  }
 }
}
const armBattle=async(i,floor,pad)=>{
 await put(i,floor,{x:pad.x,y:pad.y+1});
 const started=await walk(i,floor,[pad]);
 assert.equal(started.snapshot.bossEncounter.phase,'opening');
 await save(floor,{...started.snapshot,realtimeAt:0,bossEncounter:{...started.snapshot.bossEncounter,at:Date.now()-5000}});
 assert.equal((await pulse(i)).snapshot.bossEncounter.phase,'battle');
};
const discovery=async(floor)=>query("select encode(tiles,'hex') value from online_adventure_maps where room_id=$1 and floor=$2",[room,floor]);

try{
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);await login(uid);
  people.push((await rpc('create_character',{name:`RailLocal${i}`,gender:'male'})).characters[0].id);
  await rpc('join',{character_id:people[i]});
  await db.query('update online_presence set x=4,y=10 where user_id=$1',[uid]);
  if(i===0) room=(await rpc('room_create',{name:'Rail travel rehearsal'})).adventure.id;
  else await rpc('room_join',{room_id:room});
 }
 await db.query(`update online_adventure_rooms set snapshot=jsonb_set(snapshot,'{discovered}',
  '["entry","depth2","depth3","depth4","depth5"]'::jsonb) where id=$1`,[room]);
 const saved={};
 for(const floor of [3,4,5]){
  const cfg=await cfgOf(floor);
  await db.query('select online_explore_step($1,$2,$3,$4,$5::jsonb)',[room,floor,cfg.spawn.x,cfg.spawn.y,JSON.stringify(cfg)]);
  saved[floor]=await discovery(floor);
  assert(saved[floor]&&/[1-9a-f]/.test(saved[floor]));
 }
 stage='apply '+entry;
 await db.exec(await readFile('supabase/migrations/'+entry,'utf8'));
 for(const floor of [2,3,4,5]){
  const plan=await cfgOf(floor);
  const client=JSON.parse(await readFile(new URL(`../src/online/adventure/floor${floor}-${themes[floor]}.json`,import.meta.url),'utf8'));
  // The king's name changes in a later migration; the railway layout predates it.
  if(floor===5)client.boss.name='ダークロード';
  assert.deepEqual(plan,client,`floor ${floor} server and client plans match`);
 }

 for(const floor of [3,4,5]){
  stage=`floor ${floor}`;
  const theme=themes[floor],cfg=await cfgOf(floor),plan=cfg.railway;
  const entry=plan.stations.find(s=>s.id==='entry'),boss=plan.stations.find(s=>s.id==='boss');
  const entryPad={x:entry.padX,y:entry.padY},bossPad={x:boss.padX,y:boss.padY};
  const gate={x:entry.gateX,y:entry.gateY-1};
  const neighbor=around(entryPad).find(p=>cfg.rows[p.y]?.[p.x]!==undefined&&!['#','M','T'].includes(cfg.rows[p.y][p.x]));
  assert(neighbor);
  assert.equal(plan.fare,500);
  assert((await discovery(floor)).startsWith(saved[floor]),'migration preserves bitset prefix');
  const s=await state(floor);
  await save(floor,{...s,[theme+'GateOpen']:true,realtimeAt:Date.now(),enemies:s.enemies.map(e=>({...e,hp:0})),telegraphs:[]});
  await put(1,floor,{x:cfg.bossPad.x+1,y:cfg.bossPad.y});
  await put(2,floor,gate);
  await put(3,1,cfg.bossPad);
  await put(0,floor,gate);
  await assert.rejects(act(0,'interact',{id:`${theme}_rail_entry`}),/ボス|解放/);
  await armBattle(0,floor,cfg.bossPad);
  assert.equal(await permit(0,floor),true);
  assert.equal(await permit(1,floor),true,'arena group members participate');
  assert.equal(await permit(2,floor),false,'same-floor nonparticipant stays locked');
  assert.equal(await permit(3,floor),false,'different-floor player stays locked even on identical coordinates');

  await put(0,floor,gate);
  await put(1,floor,gate);
  const init=await state(floor);
  await save(floor,{...init,realtimeAt:0});
  assert.equal((await pulse(0)).snapshot.bossEncounter.phase,'waiting');
  const explored=Buffer.from(await discovery(floor),'hex');
  assert(Buffer.from(saved[floor],'hex').every((byte,i)=>(explored[i]&byte)===byte),'old exploration bits preserved after ordinary steps');
  await setGold(0,500);
  assert.equal((await act(0,'interact',{id:`${theme}_rail_entry`})).adventure.railGates.entry,true);
  await armBattle(2,floor,cfg.bossPad);

  await setGold(0,499);
  await put(0,floor,entryPad);
  await assert.rejects(act(0,'interact',{id:`${theme}_board_entry`}),/500G|乗車/);
  assert.equal(await gold(0),499);
  await put(0,floor,neighbor);
  await setGold(0,500);
  const session=randomUUID();
  const onTrain=await walk(0,floor,[entryPad],session);
  assert.equal(onTrain.ack.accepted,1);
  assert(onTrain.railTrip);
  assert.deepEqual([onTrain.railTrip.floor,onTrain.railTrip.reverse],[floor,false]);
  assert.equal(await gold(0),0);
  await walk(0,floor,[entryPad],session);
  assert.equal(await gold(0),0,'duplicate step cannot double-charge');
  await assert.rejects(act(0,'attack',{dir:'up'}),/乗車中/);
  assert((await act(1,'poll')).players.find(p=>p.character_id===people[0]).railTrip);
  await ageTrip(0,onTrain.railTrip.duration+500);
  await put(1,floor,bossPad);
  const arrived=await pulse(0);
  assert.equal(arrived.railTrip,null);
  assert.equal(arrived.floor,floor);
  assert.equal(arrived.snapshot.bossEncounter.phase,'battle');
  assert.notDeepEqual(xy(arrived),bossPad);
  assert(dist(arrived,bossPad)<=2);
  assert(!inArea(arrived,cfg.arena),'train arrives outside the sealed arena');
  const rear=cfg.railway.rear;
  const path=approachPath(cfg,xy(arrived),{x:rear.x+1,y:rear.y},bossPad);
  assert(path,'the train platform must connect to the rear approach while the arena is sealed');
  for(const tile of path)assert.equal((await walk(0,floor,[tile])).ack.accepted,1,'the actual path from the train platform is walkable');
  assert.equal((await walk(0,floor,[xy(rear)])).ack.accepted,0,'active battle seals the rear entrance');
  await put(0,floor,xy(rear));
  assert.equal((await walk(0,floor,[{x:rear.x-1,y:rear.y}])).ack.accepted,0,'late outsider cannot cross the arena boundary');
  const clear=await state(floor);
  await save(floor,{...clear,realtimeAt:0,telegraphs:[],bossEncounter:{phase:'cleared',at:Date.now()}});
  assert.equal((await walk(0,floor,[{x:rear.x-1,y:rear.y}])).ack.accepted,1,'rear passage reopens after clear');
  await put(0,floor,bossPad);
  await setGold(0,500);
  const returnTrip=await act(0,'interact',{id:`${theme}_board_boss`});
  assert.equal(returnTrip.adventure.railTrip.reverse,true);
  assert.equal(await gold(0),0);
  await ageTrip(0,returnTrip.adventure.railTrip.duration+500);
  assert(dist(await pulse(0),entryPad)<=2,'reverse trip returns to the same floor entrance');
  await put(0,floor,bossPad);
  await db.query("update online_characters set inventory=jsonb_set(inventory,'{warp}','1'::jsonb) where id=$1",[people[0]]);
  const recalled=await act(0,'use_item',{kind:'warp'});
  assert(dist(recalled.adventure,cfg.spawn)<=3,'recall lands near the new entry');
  await put(0,floor,cfg.spawn);
  assert.equal((await act(0,'room_return')).adventure.inside,false,'room return reads the moved entry crystal');
  await db.query('update online_presence set x=4,y=10 where user_id=$1',[users[0]]);
  const entered=await act(0,'room_enter',{floor});
  assert.equal(entered.adventure.floor,floor);
  assert(dist(entered.adventure,cfg.spawn)<=3,'re-entry lands near the new entry');
  console.log('PASS deep rail floor',floor);
 }
}catch(error){
 console.error(stage,error.message,(error.where??'').split('\n').slice(0,4).join('\n'),error.stack?.split('\n').find(line=>line.includes('test-deep-railway')));
 process.exitCode=1;
}finally{await db.close();}
