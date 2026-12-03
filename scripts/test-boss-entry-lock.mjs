import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {makeHousingDb} from './housing-test-db.mjs';

const {db,login,rpc}=await makeHousingDb();
const users=[randomUUID(),randomUUID(),randomUUID()];
const party=[];
const themes=[null,'snow','magma','storm','dark'];
let room;
const value=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.value;
const act=async(i,action,payload)=>{await login(users[i]);return rpc(action,payload);};
const layout=theme=>theme?value(`select online_${theme}_plan() value`):
 value("select data value from online_adventure_config where id='floor1'");
const state=theme=>theme?value(`select online_${theme}_state($1) value`,[room]):
 value('select snapshot value from online_adventure_rooms where id=$1',[room]);
const save=(theme,s)=>theme?db.query(`select online_${theme}_save($1,$2::jsonb)`,[room,JSON.stringify(s)]):
 db.query('update online_adventure_rooms set snapshot=$2::jsonb where id=$1',[room,JSON.stringify(s)]);
const coords=i=>value('select jsonb_build_object(\'x\',x,\'y\',y) value from online_adventure_members where character_id=$1',[party[i]]);
const setPosition=async(i,floor,{x,y})=>{
 await db.query("update online_adventure_members set floor=$2,x=$3,y=$4,attack_at='epoch',rail_trip=null where character_id=$1",[party[i],floor,x,y]);
 await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp(),location='dungeon' where user_id=$1",[users[i]]);
};
const walk=async(i,floor,...steps)=>{
 await login(users[i]);
 return value('select online_dungeon_walk($1::jsonb) value',[JSON.stringify({roomId:room,floor,session:randomUUID(),sequence:1,steps})]);
};
const prepare=async(theme,overrides)=>save(theme,{...await state(theme),...overrides});

try{
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  party.push((await rpc('create_character',{name:'ArenaEntry'+i,gender:'male'})).characters[0].id);
  await rpc('join',{character_id:party[i]});
  await db.query('update online_presence set x=4,y=10 where user_id=$1',[uid]);
  if(i===0) room=(await rpc('room_create',{name:'Arena Entry'})).adventure.id;
  if(i===1) await rpc('room_join',{room_id:room});
 }

 for(const [index,theme] of themes.entries()){
  const floor=index+1,cfg=await layout(theme);
  const pad=floor===1?cfg.boss.pads[0]:floor===2?{x:35,y:22}:cfg.bossPad;
  const approach={x:pad.x,y:pad.y+1};
  const [outside,boundary]=floor===1?[{x:49,y:23},{x:49,y:22}]:
   floor===2?[{x:35,y:25},{x:35,y:24}]:
   [{x:cfg.gate.x+1,y:cfg.gate.y},{x:cfg.gate.x+1,y:cfg.gate.y-1}];
  const updated=Date.now();
  const boss=floor===1?cfg.enemies.find(enemy=>enemy.boss):cfg.boss;
  const dormantBoss={...boss,hp:0};
  const flags=theme?{[theme+'GateOpen']:true}:{keys:['amber','violet'],discovered:['entry','boss','depth2','depth3','depth4','depth5']};
  await prepare(theme,{...flags,bossEncounter:{phase:'waiting',at:updated},enemies:floor===2?[]:[dormantBoss],telegraphs:[],stairs:false,realtimeAt:updated});
  await setPosition(0,floor,pad);
  await setPosition(1,floor,outside);
  const waiting=await act(0,'poll');
  assert.equal(waiting.adventure.snapshot.bossEncounter.phase,'waiting',`standing on the F${floor} panel cannot start the boss`);
  const id=cfg.props.find(prop=>prop.x===pad.x&&prop.y===pad.y)?.id;
  if(id){
   await act(0,'interact',{id});
   assert.equal((await state(theme)).bossEncounter.phase,'waiting',`interacting with the F${floor} panel does not start the boss`);
  }
  await setPosition(0,floor,approach);
  assert.equal((await walk(0,floor,{x:pad.x,y:pad.y-1})).ack.accepted,0,'rejected movement is not stepping');
  assert.equal((await state(theme)).bossEncounter.phase,'waiting');
  const opening=await walk(0,floor,pad,{x:pad.x,y:pad.y-1});
  assert.equal(opening.snapshot.bossEncounter.phase,'opening',`one player starts the F${floor} encounter`);
  assert.equal(opening.ack.accepted,1);
  assert.equal(opening.ack.stopped,true);
  if(floor===1) assert.deepEqual(opening.snapshot.bossEncounter.participants,[party[0]]);

  assert.equal((await walk(1,floor,boundary)).ack.accepted,0,`F${floor} fast entry rejects an outsider during opening`);
  assert.deepEqual(await coords(1),outside);
  if(floor===1){
   await assert.rejects(act(1,'move',boundary),/終わるまで入場/);
   await assert.rejects(act(2,'room_join',{room_id:room,area:'boss'}),/終わるまで入場/);
   const joined=await act(2,'room_join',{room_id:room});
   assert.equal(joined.adventure.inside,true,'joining the adventure at its entrance is still allowed');
  }else{
   const refused=await act(1,'move',boundary);
   assert.deepEqual({x:refused.adventure.x,y:refused.adventure.y},outside);
   const batched=await act(1,'walk_batch',{steps:[boundary]});
   assert.equal(batched.walkBatch.accepted,0,`F${floor} legacy batch cannot jump the arena boundary`);
  }
  const rejoined=await act(0,'join',{character_id:party[0]});
  assert.equal(rejoined.adventure.inside,true);
  assert.deepEqual(await coords(0),pad,'in-arena reconnect preserves the saved tile');

  // Complete the normal intro by advancing the authoritative server time.
  let current=await state(theme);
  await prepare(theme,{bossEncounter:{...current.bossEncounter,at:Date.now()-20_000},realtimeAt:0});
  await login(users[0]);
  assert.equal((await value('select online_combat_pulse() value')).snapshot.bossEncounter.phase,'battle');
  assert.equal((await walk(1,floor,boundary)).ack.accepted,0,`F${floor} stays sealed during battle`);
  await setPosition(0,floor,pad);
  assert.equal((await walk(0,floor,approach)).ack.accepted,1,`F${floor} participants can still move during combat`);

  // Simulate a full party wipe without waiting for the actual revive delay.
  await db.query("update online_presence set seen_at=clock_timestamp()-interval '1 minute' where user_id=$1",[users[0]]);
  await prepare(theme,{realtimeAt:0});
  await login(users[1]);
  let reset=(await value('select online_combat_pulse() value')).snapshot;
  if(reset.bossEncounter.phase==='returning'){
   await prepare(theme,{bossEncounter:{...reset.bossEncounter,at:Date.now()-3000},realtimeAt:0});
   reset=(await value('select online_combat_pulse() value')).snapshot;
  }
  assert.equal(reset.bossEncounter.phase,'waiting',`F${floor} failed battle resets`);
  await setPosition(1,floor,outside);
  assert.equal((await walk(1,floor,boundary)).ack.accepted,1,`F${floor} accepts late member after reset`);

  await setPosition(0,floor,approach);
  const startedAgain=await act(0,floor===1?'move':'walk_batch',floor===1?pad:{steps:[pad,{x:pad.x,y:pad.y-1}]});
  assert.equal(startedAgain.adventure.snapshot.bossEncounter.phase,'opening','legacy steps also start the regular encounter');
  if(floor!==1) assert.equal(startedAgain.walkBatch.accepted,1);
  current=await state(theme);
  await prepare(theme,{realtimeAt:0,telegraphs:[],enemies:[dormantBoss],bossEncounter:{...current.bossEncounter,phase:'cleared'}});
  await setPosition(1,floor,outside);
  assert.equal((await walk(1,floor,boundary)).ack.accepted,1,`F${floor} accepts entry after clear`);
 }
 assert.equal(await value("select has_function_privilege('authenticated','online_floor1_boss_step(jsonb,uuid,uuid,int,int,bigint)','execute') value"),false);
 console.log('PASS boss start requires a step, first player starts, arenas seal during opening/battle, reconnect persists, and routes reopen on fail or clear across F1–5');
}catch(error){
 console.error(error.message,(error.where??'').split('\n').slice(0,4).join('\n'),error.stack?.split('\n').find(line=>line.includes('test-boss-entry-lock')));
 process.exitCode=1;
}finally{await db.close();}
