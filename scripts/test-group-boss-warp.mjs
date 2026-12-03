import assert from 'node:assert/strict';
import {makeHousingDb} from './housing-test-db.mjs';

const {db,login,rpc}=await makeHousingDb();
const ids=[], users=Array.from({length:7},(_,i)=>'11111111-1111-4111-8111-11111111111'+i);
const names=[null,'snow','magma','storm','dark'];
const unseen="clock_timestamp()-interval '3 minutes'";
let room,otherRoom;
const value=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.value;
const act=async(index,action,payload)=>{await login(users[index]);return rpc(action,payload);};
const warp=index=>act(index,'boss_test_warp',{floor:99,roomId:otherRoom});
const layout=name=>name?value('select online_'+name+'_plan() value'):value("select data value from online_adventure_config where id='floor1'");
const state=name=>name?value('select online_'+name+'_state($1) value',[room]):value('select snapshot value from online_adventure_rooms where id=$1',[room]);
const save=(name,s)=>name?db.query('select online_'+name+'_save($1,$2::jsonb)',[room,JSON.stringify(s)]):
 db.query('update online_adventure_rooms set snapshot=$2::jsonb where id=$1',[room,JSON.stringify(s)]);
const member=i=>value('select to_jsonb(m) value from online_adventure_members m where character_id=$1',[ids[i]]);
const rewards=()=>value("select jsonb_agg(jsonb_build_array(gold,inventory,equipment,adventure_xp) order by id) value from online_characters");
const discoveries=()=>value("select snapshot->'discovered' value from online_adventure_rooms where id=$1",[room]);
const place=(i,floor,x,y,rail=null)=>db.query('update online_adventure_members set floor=$2,x=$3,y=$4,rail_trip=$5::jsonb where character_id=$1',
 [ids[i],floor,x,y,rail&&JSON.stringify(rail)]);
const presence=(i,location,active=true)=>db.query('update online_presence set location=$2,seen_at='+(active?'clock_timestamp()':unseen)+' where user_id=$1',
 [users[i],location]);
const setMemberRoom=(i,parked=false)=>db.query(
 "insert into online_adventure_members(room_id,character_id,board_parked,finished_at) values($1,$2,$3,case when $3 then clock_timestamp() end)",
 [room,ids[i],parked]);
const session='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const replay=(floor,revision,sequence=1,rid=room)=>value('select online_dungeon_walk($1::jsonb) value',[JSON.stringify({
 roomId:rid,floor,bossWarpRevision:revision,sequence,session,steps:[{x:1,y:1}],
})]);
const roomStatus=()=>value('select status value from online_adventure_rooms where id=$1',[room]);

try{
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  const character=(await rpc('create_character',{name:'WarpMember'+i,gender:'male'})).characters[0];
  ids.push(character.id);
  await rpc('join',{character_id:character.id});
  await db.query("update online_presence set x=4,y=10 where user_id=$1",[uid]);
  if(i===0){room=(await rpc('room_create',{name:'Gathered'})).adventure.id;}
  if(i===6){otherRoom=(await rpc('room_create',{name:'Other Room'})).adventure.id;}
  if(i>0&&i<6)await setMemberRoom(i,i===3);
 }
 await db.query('update online_profiles set super_account=true where user_id=$1',[users[0]]);
 await db.query("update online_adventure_rooms set snapshot=snapshot||'{\"discovered\":[\"entry\",\"depth2\",\"depth3\",\"depth4\",\"depth5\"]}'::jsonb where id=$1",[room]);
 const priorDiscoveries=await discoveries(),priorRewards=await rewards();
 await presence(1,'dungeon');
 await presence(2,'dungeon');
 await presence(3,'dungeon');
 await presence(4,'dungeon',false);
 await presence(5,'town');

 await assert.rejects(warp(1),/スーパー/);
 await login(users[0]);
 await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:users[0],is_anonymous:true})]);
 await assert.rejects(rpc('boss_test_warp'),/スーパー/);

 for (const [index,name] of names.entries()){
  const floor=index+1;
  const cfg=await layout(name),spawn=cfg.spawn??{x:35,y:64};
  const boss=cfg.boss?.id?cfg.boss:cfg.enemies.find(e=>e.id===(floor===1?'vesper':'glacio'));
  const encounter={phase:'cleared',at:Date.now()-120000};
  const current=await state(name);
  const cleared={...current,enemies:[{...boss,hp:0}],bossEncounter:encounter,stairs:true,telegraphs:[]};
  if(floor===2){cleared.snowGateOpen=true;cleared.snowCore=true;}
  if(floor>=3){cleared[name+'GateOpen']=true;cleared[name+'MidbossDown']=true;}
  await save(name,cleared);
  if(floor===1)await db.query("update online_adventure_rooms set status='cleared' where id=$1",[room]);

  const sourceFloor=floor===1?2:1;
  const trip={started:Date.now()+60000,reverse:false,duration:20000,start:{x:35,y:68},end:{x:35,y:23}};
  await place(0,floor,spawn.x,spawn.y,floor===2?trip:null);
  await place(1,floor,spawn.x+1,spawn.y);
  await place(2,sourceFloor,49,77,trip);
  await place(3,floor,5,8);
  await place(4,floor,6,8,trip);
  await place(5,floor,7,8);
  for(const i of [0,1,2])await presence(i,'dungeon');
  const excluded=await Promise.all([3,4,5,6].map(member));
  const priorRevision=(await member(2)).boss_warp_revision;
  if(index===0)await db.query(
   'insert into online_motion_channels(character_id,session_id,sequence,reply) values($1,$2,1,$3::jsonb)',
   [ids[1],session,JSON.stringify({ack:{sequence:1,accepted:1,stopped:false,route:[{x:7,y:7}]}})],
  );
  const result=await warp(0);
  assert.equal(result.adventure.floor,floor,'caller floor chooses the boss');
  assert.equal(result.adventure.bossWarpRevision,priorRevision+1);
  const group=await Promise.all([0,1,2].map(member));
  assert(group.every(m=>m.floor===floor&&m.dir==='up'&&m.rail_trip===null&&m.boss_warp_revision===priorRevision+1));
  assert.equal(new Set(group.map(m=>m.x+','+m.y)).size,3);
  assert(group.slice(1).every(m=>Math.abs(m.x-group[0].x)+Math.abs(m.y-group[0].y)<=4));
  assert.deepEqual(await Promise.all([3,4,5,6].map(member)),excluded,'finished, parked, offline, town and other room stay untouched');
  const after=await state(name);
  assert.equal(after.bossEncounter.phase,'waiting','each defeated boss can now replay from the normal start pad');
  assert.equal(after.stairs,false);
  assert.equal(after.bossReplay,true);
  assert(!after.enemies.some(e=>e.id===boss.id&&e.hp>0),'the boss has not spawned yet');
  assert.equal(await value('select online_room_boss_cleared($1,$2) value',[room,floor]),true);
  if(floor===1)assert.equal(await roomStatus(),'active');
  assert.deepEqual(await discoveries(),priorDiscoveries);
  assert.deepEqual(await rewards(),priorRewards);

  await login(users[2]);
  const pulse=await value('select online_combat_pulse() value');
  assert.equal(pulse.floor,floor);
  assert.equal(pulse.bossWarpRevision,priorRevision+1);
  assert.deepEqual([pulse.x,pulse.y],[group[2].x,group[2].y]);
  const full=await rpc('poll');
  assert.equal(full.adventure.bossWarpRevision,priorRevision+1);
  assert(full.players.some(p=>p.character_id===ids[0]));
  assert(full.players.some(p=>p.character_id===ids[1]));
  const crossed=await replay(sourceFloor,priorRevision);
  assert.equal(crossed.floor,floor);
  assert.equal(crossed.bossWarpRevision,priorRevision+1);
  assert.deepEqual(crossed.ack,{sequence:1,accepted:0,stopped:true,route:[]});
  await assert.rejects(replay(sourceFloor,priorRevision,1,otherRoom),/エリア/);
  assert.deepEqual(await member(2),group[2]);

  await login(users[1]);
  const sameFloor=await replay(floor,priorRevision);
  assert.equal(sameFloor.floor,floor);
  assert.equal(sameFloor.ack.accepted,0);
  assert.equal(sameFloor.ack.stopped,true);
  if(index===0){
   const hit=await replay(floor,undefined);
   assert.deepEqual(hit.ack,{sequence:1,accepted:0,stopped:true,route:[]},'older receipt does not replay a pre-warp step');
  }
 }

 // An ongoing destination encounter prevents any group movement or rail cancellation.
 await place(0,3,25,30);
 const before=await Promise.all([0,1,2].map(member));
 const magma=await state('magma');
 for(const phase of ['opening','battle','returning']){
  await save('magma',{...magma,bossEncounter:{phase,at:Date.now()}});
  await assert.rejects(warp(0),/戦闘・演出/);
  assert.deepEqual(await Promise.all([0,1,2].map(member)),before);
 }
 await save('magma',{...magma,bossEncounter:{phase:'waiting',at:0},magmaGateOpen:false,stairs:false});
 const prepared=await warp(0);
 assert.equal(prepared.adventure.snapshot.magmaGateOpen,true,'unchallenged deeper floors still use normal preparation');
 assert.deepEqual(await rewards(),priorRewards);
 const rejoined=await member(1);
 const extraStep=await value(
  "select jsonb_build_object('x',x,'y',y) value from (values ($2::int-1,$3::int),($2::int+1,$3::int),($2::int,$3::int-1),($2::int,$3::int+1)) cell(x,y) " +
  "where not online_magma_blocked(online_magma_plan(),online_magma_state($1),x,y) and not online_magma_occupied($1,$4,x,y) limit 1",
  [room,rejoined.x,rejoined.y,ids[1]],
 );
 assert(extraStep);
 await login(users[1]);
 await db.query("update online_presence set moved_at='epoch' where user_id=$1",[users[1]]);
 const walk=await value('select online_dungeon_walk($1::jsonb) value',[JSON.stringify({
  roomId:room,floor:3,bossWarpRevision:rejoined.boss_warp_revision,sequence:2,session,steps:[extraStep],
 })]);
 assert.equal(walk.ack.accepted,1,'current revision accepts the next step without resetting its motion session');
 assert.equal(await value("select has_function_privilege('authenticated','public.online_group_boss_test_warp()','EXECUTE') value"),false);
 console.log('PASS all-floor SUPER group warps, cleared state and room scope, rail cancellation, and stale same/cross-floor movement');
}catch(error){
 console.error(error.message,(error.where??'').split('\n').slice(0,5).join('\n'),
  error.stack?.split('\n').find(line=>line.includes('test-group-boss-warp')));
 process.exitCode=1;
}finally{await db.close();}
