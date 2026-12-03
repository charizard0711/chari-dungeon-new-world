import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeHousingDb} from './housing-test-db.mjs';

const layout=JSON.parse(readFileSync(new URL('../src/online/adventure/floor4-storm.json',import.meta.url),'utf8'));
const magma=JSON.parse(readFileSync(new URL('../src/online/adventure/floor3-magma.json',import.meta.url),'utf8'));
const migration='202612010002_online_storm_floor.sql';
const {db,login,rpc}=await makeHousingDb({before:migration});
const users=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222',
 '33333333-3333-4333-8333-333333333333'];
const sessions=['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'];
const characters=[],sequences=[0,0];
const frozen=9999999999999;
let room;

const query=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.v;
const state=()=>query('select online_storm_state($1) v',[room]);
const board=()=>query('select online_adventure_board() v');
const place=async(i,x,y)=>{
 await db.query("update online_adventure_members set x=$2,y=$3,attack_at='epoch' where character_id=$1",[characters[i],x,y]);
 await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp() where character_id=$1",[characters[i]]);
};
const atBoard=i=>db.query('update online_presence set x=4,y=10 where user_id=$1',[users[i]]);
const set=values=>db.query('select online_storm_save($1,online_storm_state($1)||$2::jsonb)',[room,JSON.stringify(values)]);
const setNow=value=>db.query("select set_config('test.storm_now',$1,false)",[String(value)]);
const act=async(i,action,payload)=>{
 await login(users[i]);
 try{return await rpc(action,payload);}catch(error){error.action=action+' '+i+' '+JSON.stringify(payload??{});throw error;}
};
const walk=async(i,steps,seq=++sequences[i])=>{
 await login(users[i]);
 return query('select online_dungeon_walk($1) v',[JSON.stringify({session:sessions[i],sequence:seq,roomId:room,floor:4,steps})]);
};
const pulse=async i=>{
 await login(users[i]);await set({realtimeAt:Date.now()-200});
 return query('select online_combat_pulse() v');
};
const pause=enemy=>({...enemy,nextMoveAt:frozen,nextAttackAt:frozen});
const rareItems=i=>query("select coalesce((inventory->>'mystery_bread')::int,0)+coalesce((inventory->>'dynamite')::int,0) v from online_characters where id=$1",[characters[i]]);
const hp=i=>query('select hp v from online_characters where id=$1',[characters[i]]);
const entry=i=>place(i,layout.spawn.x,layout.spawn.y);

try{
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  characters[i]=(await rpc('create_character',{name:'Storm'+i,gender:'male'})).characters[0].id;
  await rpc('join',{character_id:characters[i]});await atBoard(i);
 }

 const oldMagmaState={
  enemies:[...magma.enemies.map(pause),{...magma.boss,hp:0}],
  magmaGateOpen:true,magmaMidbossDown:true,stairs:true,
  bossEncounter:{phase:'cleared',at:Date.now()-10000},
  personalChests:{[characters[0]]:['magma_reward']}
 };
 const reachMagma=async index=>{
  const r=(await act(index,'room_board_create',{name:'Storm'+index,password:'sky'})).adventure.id;
  await db.query(`update online_adventure_rooms set status='cleared',
    snapshot=snapshot||'{"stairs":true,"discovered":["entry","depth2","depth3"]}'::jsonb where id=$1`,[r]);
  await db.query('update online_presence set location=\'town\' where character_id=$1',[characters[index]]);
  await atBoard(index);
  assert.equal((await act(index,'room_board_resume',{floor:3})).adventure.floor,3);
  await db.query('select online_magma_save($1,online_magma_state($1)||$2::jsonb)',[r,JSON.stringify(oldMagmaState)]);
  return r;
 };
 room=await reachMagma(0);
 assert.equal((await board()).own.completed,true,'legacy F3 save was complete before the new floor release');
 const priorRoom=await reachMagma(2);
 await act(2,'room_return');
 await atBoard(2);
 await act(2,'room_finish');
 assert.equal((await board()).own,null);
 const priorFinish=await query('select finished_at::text v from online_adventure_members where room_id=$1',[priorRoom]);

 await db.exec(readFileSync(new URL('../supabase/migrations/'+migration,import.meta.url),'utf8'));
 assert.deepEqual(await query('select online_storm_plan() v'),{...layout,
  effectPanels:layout.effectPanels.filter(p=>!['attack_up','defense_up'].includes(p.kind))},
 'initial storm layout predates the arena support panel migration');
 assert.equal(await query("select has_function_privilege('authenticated','online_storm_enter(uuid)','execute') v"),false);
 assert.equal(await query("select has_table_privilege('authenticated','online_adventure_storm','select') v"),false);
 assert.equal(await query('select finished_at::text v from online_adventure_members where room_id=$1',[priorRoom]),priorFinish);
 await login(users[2]);
 assert.equal((await board()).own,null,'an already-finished adventure remains finished');
 await login(users[0]);
 assert.equal((await board()).own.completed,false);
 assert.equal((await board()).own.maxFloor,3);
 await assert.rejects(act(0,'room_teleport',{floor:4}),/まだ到達/);
 const previousFloor=await query('select online_magma_state($1) v',[room]);
 const magmaExit=magma.props.find(prop=>prop.id==='magma_exit');
 await place(0,magmaExit.x,magmaExit.y+1);
 const entered=await act(0,'interact',{id:magmaExit.id});
 assert.equal(entered.adventure.floor,4);
 assert.equal(entered.adventure.inside,true);
 assert.deepEqual([entered.adventure.x,entered.adventure.y],[layout.spawn.x,layout.spawn.y]);
 assert.equal(entered.adventure.snapshot.enemies.length,layout.enemies.length);
 assert.equal(entered.adventure.exploration.tiles.length,Math.ceil(layout.width*layout.height/8)*2);
 assert.deepEqual(await query('select online_magma_state($1) v',[room]),previousFloor,'F3 battle and personal loot stay saved');
 assert.equal((await board()).own.maxFloor,4);

 await act(0,'room_return');
 await atBoard(0);
 await act(0,'room_board_recruit',{goal:'boss',floor:4,vacancies:1});
 await login(users[1]);
 assert.equal((await board()).listings[0].floor,4);
 const guest=await act(1,'room_board_join',{room_id:room,password:'sky'});
 const owner=await act(0,'room_board_resume',{floor:4});
 assert.equal(guest.adventure.floor,4);assert.equal(owner.adventure.floor,4);
 assert.notDeepEqual([guest.adventure.x,guest.adventure.y],[owner.adventure.x,owner.adventure.y]);
 const crystal=layout.props.find(prop=>prop.id==='entry_crystal');
 await place(0,crystal.x+1,crystal.y-1);
 await act(0,'room_teleport',{floor:3});
 assert.equal((await act(0,'room_teleport',{floor:4})).adventure.floor,4);

 const idle=layout.enemies.map(pause);
 await set({enemies:idle});
 const hazard=layout.hazards[0];
 const walkable=(x,y)=>!['#','M','R'].includes(layout.rows[y]?.[x])&&
  !layout.props.some(prop=>prop.x===x&&prop.y===y)&&!layout.hazards.some(tile=>tile.x===x&&tile.y===y);
 const approach=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>[hazard.x+dx,hazard.y+dy])
  .find(([x,y])=>walkable(x,y));
 assert(approach);
 await db.exec(`create or replace function public.online_adventure_now_ms() returns bigint
  language sql volatile security definer set search_path=public,pg_temp as $$select
  coalesce(nullif(current_setting('test.storm_now',true),'')::bigint,floor(extract(epoch from clock_timestamp())*1000)::bigint)$$`);
 const chargedAt=Math.floor(Date.now()/4400)*4400+500;
 await setNow(chargedAt);
 await place(0,...approach);
 await db.query('update online_characters set hp=60 where id=$1',[characters[0]]);
 const zap=await walk(0,[hazard]);
 assert.equal(zap.hp,56);assert.equal(zap.snapshot.stormShocks[characters[0]],chargedAt);
 assert.deepEqual((await walk(0,[hazard],sequences[0])).ack,zap.ack);
 await place(0,...approach);
 assert.equal((await walk(0,[hazard])).hp,56,'one shock during the same charge cycle');
 await setNow(chargedAt+4400);
 await place(0,...approach);
 await db.query('update online_characters set hp=2 where id=$1',[characters[0]]);
 assert.equal((await walk(0,[hazard])).hp,1,'bridge hazards are nonlethal');
 await setNow('');
 await db.query('update online_characters set hp=100 where id=$1',[characters[0]]);

 const [west,east]=layout.relays;
 await place(0,west.x,west.y+1);
 await assert.rejects(act(0,'interact',{id:west.id}),/中ボス/);
 await place(0,layout.gate.x,layout.gate.y+1);
 assert.equal((await walk(0,[{x:layout.gate.x,y:layout.gate.y}])).ack.accepted,0);
 const sentinel=idle.find(enemy=>enemy.id==='storm_conductor');
 await set({enemies:idle.map(enemy=>enemy===sentinel?{...enemy,hp:1}:enemy)});
 await place(0,sentinel.x,sentinel.y+1);
 assert.equal((await act(0,'attack',{dir:'up'})).adventure.snapshot.stormMidbossDown,true);
 const [p0,p1]=await Promise.all([rareItems(0),rareItems(1)]);
 await place(0,west.x,west.y+1);await act(0,'interact',{id:west.id});
 let snapshot=await state();
 assert(snapshot.stormRelays[west.id]-Date.now()<=35000);
 assert(snapshot.stormRelays[west.id]-Date.now()>=34000);
 await place(0,east.x,east.y+1);await act(0,'interact',{id:east.id});
 assert.equal((await state()).stormGateOpen,true,'both relays can be reached and operated solo');
 assert.equal((await state()).stormRelaysSynchronized,undefined);
 await set({stormGateOpen:false,stormRelays:{[west.id]:Date.now()-1},stormRelayOperators:{}});
 await place(1,east.x,east.y+1);await act(1,'interact',{id:east.id});
 assert.equal((await state()).stormGateOpen,false,'expired relay cannot bridge the circuit');
 await place(0,west.x,west.y+1);await act(0,'interact',{id:west.id});
 snapshot=await state();
 assert.equal(snapshot.stormGateOpen,true);assert.equal(snapshot.stormRelaysSynchronized,true);
 assert.deepEqual([await rareItems(0),await rareItems(1)],[p0+1,p1+1]);
 await act(0,'interact',{id:west.id});
 assert.deepEqual([await rareItems(0),await rareItems(1)],[p0+1,p1+1]);

 await db.query("update online_characters set inventory=inventory||'{\"warp\":1}'::jsonb where id=$1",[characters[0]]);
 const recalled=await act(0,'use_item',{kind:'warp'});
 assert.deepEqual([recalled.adventure.x,recalled.adventure.y],[layout.spawn.x,layout.spawn.y]);
 await assert.rejects(act(0,'boss_test_warp'),/スーパー/);
 await db.query('update online_profiles set super_account=true where user_id=$1',[users[0]]);
 const {bossPad}=layout;
 const warp=await act(0,'boss_test_warp');
 assert.equal(warp.adventure.floor,4);
 assert.deepEqual([warp.adventure.x,warp.adventure.y],[bossPad.x,bossPad.y+1]);
 await place(0,bossPad.x,bossPad.y+1);
 assert.equal((await walk(0,[bossPad])).snapshot.bossEncounter.phase,'opening');
 await assert.rejects(act(0,'attack',{dir:'up'}),/登場演出|ボス戦中/);
 await assert.rejects(act(0,'boss_test_warp'),/戦闘・演出/);
 await set({bossEncounter:{phase:'opening',at:Date.now()-3000}});
 const battle=(await pulse(0)).snapshot;
 const roc=battle.enemies.find(enemy=>enemy.id===layout.boss.id);
 assert(roc);assert.equal(battle.enemies.filter(enemy=>enemy.boss||enemy.retainer).length,1);
 const patterns=[];
 for(const pattern of [0,1,2]){
  await place(0,roc.x,roc.y+3);await entry(1);
  await set({telegraphs:[],enemies:[...idle,{...pause(roc),pattern,nextAttackAt:0}]});
  const warning=(await pulse(0)).snapshot.telegraphs.find(telegraph=>telegraph.source===roc.id);
  assert.equal(warning.pattern,pattern);assert.equal(warning.dir,'down');
  assert.equal(warning.kind,pattern===0?'lightning':'storm');
  patterns.push(JSON.stringify(warning.tiles));
  if(pattern===1) continue;
  assert(warning.tiles.some(tile=>tile.x===roc.x&&tile.y===roc.y+3));
  const hpBefore=await hp(0),allyBefore=await hp(1);
  await set({telegraphs:[{...warning,resolvesAt:Date.now()-1}]});await pulse(0);
  assert((await hp(0))<hpBefore);assert.equal(await hp(1),allyBefore,'players outside the arena take no damage');
 }
 assert.equal(new Set(patterns).size,3);
 await place(0,roc.x,roc.y+1);
 await set({telegraphs:[],enemies:[...idle,{...pause(roc),hp:1}]});
 const finish=await act(0,'attack',{dir:'up'});
 assert.equal(finish.adventure.snapshot.bossEncounter.phase,'cleared');
 assert.equal(finish.adventure.snapshot.stairs,true);
 assert.equal(finish.adventure.snapshot.enemies.find(enemy=>enemy.id===roc.id).hp,0);
 const reward=layout.props.find(prop=>prop.id==='storm_reward');
 await place(0,reward.x-1,reward.y);
 await act(0,'interact',{id:reward.id});
 assert.deepEqual((await state()).personalChests[characters[0]],[reward.id]);
 assert.equal((await state()).personalChests[characters[1]],undefined);
 const exit=layout.props.find(prop=>prop.id==='storm_exit');
 await place(0,exit.x,exit.y+1);
 const returned=await act(0,'interact',{id:exit.id});
 assert.equal(returned.adventure.inside,false);
 assert.equal((await board()).own.completed,true);
 assert.deepEqual(await query('select online_magma_state($1) v',[room]),previousFloor);

 console.log('PASS storm progression, eligible saves, recruitment, bridge shocks, synchronized relays, SUPER warp, distinct roc strikes, reward and return');
}catch(error){
 console.error(error.action??"",error.message,(error.where??'').split('\n').slice(0,6).join('\n'),
  error.stack?.split('\n').find(line=>line.includes('test-storm-floor')));
 process.exitCode=1;
}finally{await db.close();}
