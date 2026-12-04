import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';

const migration='202612040001_online_boss_diamond_chests.sql';
const {db,login,rpc}=await makeHousingDb({before:migration});
const users=Array.from({length:4},randomUUID),people=[];
const phases=[null,'snow','magma','storm','dark'];
const bossIds=['vesper','glacio','magma_dragon','storm_roc','dark_lord'];
const chestIds=['vesper_reward','snow_reward','magma_reward','storm_reward','dark_reward'];
const loot=async i=>(await value("select jsonb_array_length(instances->'weapon') value from online_characters where id=$1",[people[i]]));
let room,stage='seed';
const value=async(sql,params=[])=>(await db.query(sql,params)).rows[0]?.value;
const act=async(i,action,payload)=>{await login(users[i]);return rpc(action,payload);};
const snapshot=theme=>theme?value(`select online_${theme}_state($1) value`,[room]):value('select snapshot value from online_adventure_rooms where id=$1',[room]);
const save=(theme,s)=>theme?db.query(`select online_${theme}_save($1,$2::jsonb)`,[room,JSON.stringify(s)]):db.query('update online_adventure_rooms set snapshot=$2::jsonb where id=$1',[room,JSON.stringify(s)]);
const config=floor=>value('select data value from online_adventure_config where id=$1',[`floor${floor}`]);
const put=async(i,floor,x,y)=>{
 await db.query("update online_adventure_members set floor=$2,x=$3,y=$4,rail_trip=null,attack_at='epoch' where character_id=$1 and finished_at is null",[people[i],floor,x,y]);
 await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp(),location='dungeon' where user_id=$1",[users[i]]);
};
const counted=()=>value('select count(*)::int value from online_boss_chest_claims where room_id=$1',[room]);
const beginRoom=async(name)=>{
 await db.query("update online_presence set location='town',x=4,y=10 where user_id=any($1)",[users]);
 room=(await act(0,'room_create',{name})).adventure.id;
 for(let i=1;i<users.length;i++)await act(i,'room_join',{room_id:room});
};
const open=(i,id)=>act(i,'interact',{id});
const bossIn=(cfg,floor)=>floor===1?cfg.enemies.find(e=>e.id==='vesper'):cfg.boss;
const setFight=async(theme,boss,contributors={})=>{
 const s=await snapshot(theme);
 if(theme===null)await db.query("update online_adventure_rooms set status='active' where id=$1",[room]);
 await save(theme,{...s,stairs:false,telegraphs:[],realtimeAt:Date.now(),brokenFloors:[],
  bossEncounter:{phase:'battle',at:Date.now()-3500,participants:[people[0]],retainersSpawned:true,smashCount:2},
  darkBossPhase:3,darkEclipsesDone:3,
  enemies:[{...boss,hp:1,contributors,nextMoveAt:9e12,nextAttackAt:9e12}],
 });
};

try{
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);await login(uid);
  people.push((await rpc('create_character',{name:`Diamond${i}`,gender:'male'})).characters[0].id);
  await rpc('join',{character_id:people[i]});
 }
 await beginRoom('Prior cleared adventure');
 const legacyRoom=room;
 for(const [index,theme] of phases.entries()){
  const floor=index+1,cfg=await config(floor),boss=bossIn(cfg,floor);
  await db.query('insert into online_room_boss_clears(room_id,floor) values($1,$2)',[room,floor]);
  await save(theme,{...await snapshot(theme),stairs:true,bossEncounter:{phase:'cleared',at:Date.now()-60_000},
   bossReplay:floor===2,enemies:[{...boss,hp:0,contributors:{[people[0]]:true}}],
   personalChests:floor===3?{[people[1]]:['magma_reward']}:{} });
 }
 await db.exec(await readFile('supabase/migrations/'+migration,'utf8'));
 stage='prior clears';
 assert.equal(await counted(),5,'four proven old contributors and one previously opened chest');
 await put(1,3,35,8);
 const old=(await act(1,'poll')).adventure.snapshot.bossChest;
 assert.deepEqual(old,{id:'magma_reward',x:35,y:7,eligible:true,opened:true});
 await assert.rejects(open(1,'magma_reward'),/開封済み/);
 await put(0,2,39,16);
 const replay=(await act(0,'poll')).adventure.snapshot.bossChest;
 assert.equal(replay.eligible,false,'unverified old replay contributors do not become entitled');
 await put(0,1,53,9);
 assert.equal((await open(0,'vesper_reward')).adventure.snapshot.bossChest.opened,true);

 await db.query('update online_adventure_members set finished_at=now() where room_id=$1',[legacyRoom]);
 await beginRoom('Real area boss kills');
 for(const [index,theme] of phases.entries()){
  const floor=index+1,cfg=await config(floor),boss=bossIn(cfg,floor),id=chestIds[index];
  stage=`floor ${floor} natural clear`;
  const loc=await value('select online_boss_chest_prop($1) value',[floor]);
  assert.equal(loc.id,id);
  await put(0,floor,loc.x,loc.y+1);
  await assert.rejects(open(0,id),/倒すと|倒してください/);
  await setFight(theme,boss,{[people[2]]:true});
  await put(0,floor,boss.x,boss.y+1);
  await put(1,floor,loc.x,loc.y+1);
  await put(2,floor===1?2:1,5,5);
  await put(3,floor,cfg.spawn.x,cfg.spawn.y);
  const killed=await act(0,'attack',{dir:'up'});
  assert.equal(killed.adventure.snapshot.enemies.find(e=>e.id===bossIds[index]).hp,0);
  assert.deepEqual(killed.adventure.snapshot.bossChest,{...loc,eligible:true,opened:false});
  assert.equal(await counted(),3*floor);
  await login(users[0]);
  assert.deepEqual((await value('select online_combat_pulse() value')).snapshot.bossChest,killed.adventure.snapshot.bossChest);

  await put(3,floor,loc.x,loc.y+1);
  assert.equal((await act(3,'poll')).adventure.snapshot.bossChest.eligible,false);
  await assert.rejects(open(3,id),/参加した人/);
  await put(0,floor,loc.x,loc.y+3);
  await assert.rejects(open(0,id),/近づ/);
  await put(0,floor,loc.x,loc.y+2);
  const before=await loot(0);
  const opened=(await open(0,id)).adventure.snapshot;
  assert.equal(opened.bossChest.opened,true);
  assert(opened.personalChests[people[0]].includes(id),'older clients also receive the individual opened state');
  assert.equal(await loot(0),before+1);
  await assert.rejects(open(0,id),/開封済み/);
  assert.equal(await loot(0),before+1);
  assert.equal((await act(1,'poll')).adventure.snapshot.bossChest.opened,false,'other player can still claim');
  assert.equal((await open(1,id)).adventure.snapshot.bossChest.opened,true);
  await put(2,floor,loc.x,loc.y+1);
  assert.equal((await open(2,id)).adventure.snapshot.bossChest.opened,true,'proven contributor can return to claim');
 }

 stage='SUPER replay';
 await db.query('update online_profiles set super_account=true where user_id=$1',[users[0]]);
 const winnerPosition=bossIn(await config(5),5);
 await put(0,5,winnerPosition.x,winnerPosition.y+1);
 const prepared=await act(0,'boss_test_warp');
 assert.equal(prepared.adventure.snapshot.bossChest,undefined);
 await setFight('dark',winnerPosition);
 await put(3,5,winnerPosition.x,winnerPosition.y+1);
 const replayKill=await act(3,'attack',{dir:'up'});
 assert.equal(replayKill.adventure.snapshot.bossChest.eligible,false);
 assert.equal(await counted(),15);
 const last=await value('select online_boss_chest_prop(5) value');
 await put(0,5,last.x,last.y+1);
 await assert.rejects(open(0,last.id),/開封済み/);

 stage='ordinary dead-end chests';
 const ordinaryIds=['maze_chest_36','snow_new_maze_chest_1','magma_new_maze_chest_1','storm_new_maze_chest_1','dark_new_maze_chest_1'];
 for(const [index,id] of ordinaryIds.entries()){
  const floor=index+1,cfg=await config(floor);
  const {x,y}=cfg.props.find(prop=>prop.id===id);
  await put(0,floor,x,y-3);
  await assert.rejects(open(0,id),/近く/);
  for(const actor of [0,1]){
   await put(actor,floor,x,y-2);
   const result=await open(actor,id);
   assert(result.adventure.snapshot.personalChests[people[actor]].includes(id));
   await assert.rejects(open(actor,id),/開封済み/);
  }
 }

 stage='ordinary rare and cooperative snowy chests';
 await db.query(`update online_adventure_config set data=jsonb_set(data,'{props}',(
  select jsonb_agg(case when prop->>'id'='snow_chest_1' then prop||'{"chestType":"rare"}'::jsonb else prop end)
  from jsonb_array_elements(data->'props') prop)) where id='floor2'`);
 await put(0,2,24,42);
 const normalRare=await open(0,'snow_chest_1');
 assert(normalRare.adventure.snapshot.personalChests[people[0]].includes('snow_chest_1'));
 await put(0,2,69,29);
 await assert.rejects(open(0,'snow_chest_6'),/協力橋/);
 await put(0,2,66,29);
 assert((await open(0,'snow_chest_6')).adventure.snapshot.personalChests[people[0]].includes('snow_chest_6'));
 assert.equal(await value("select has_table_privilege('authenticated','public.online_boss_chest_claims','select,insert,update') value"),false);
 assert.equal(await value("select has_function_privilege('authenticated','public.online_boss_chest_open(uuid,text)','execute') value"),false);
 console.log('PASS real boss defeats, personal claims, prior saves, replay protection and ordinary chest access across all five floors');
}catch(error){
 console.error(stage,error.message,(error.where??'').split('\n').slice(0,5).join('\n'),error.stack?.split('\n').find(line=>line.includes('test-boss-diamond-chests')));
 process.exitCode=1;
}finally{await db.close();}
