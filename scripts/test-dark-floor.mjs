import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeHousingDb} from './housing-test-db.mjs';

const loadFloor=name=>JSON.parse(readFileSync(new URL('../src/online/adventure/'+name+'.json',import.meta.url),'utf8'));
const layout=loadFloor('floor5-dark');
const storm=loadFloor('floor4-storm');
const migration='202612020001_online_dark_floor.sql';
const {db,login,rpc}=await makeHousingDb({before:migration});
const users=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222',
 '33333333-3333-4333-8333-333333333333'];
const players=[];
const session='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const dormant=9999999999999;
let room,sequence=0;

const query=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.v;
const state=()=>query('select online_dark_state($1) v',[room]);
const board=()=>query('select online_adventure_board() v');
const set=values=>db.query('select online_dark_save($1,online_dark_state($1)||$2::jsonb)',[room,JSON.stringify(values)]);
const act=async(i,action,payload)=>{
 await login(users[i]);
 try{return await rpc(action,payload);}catch(error){error.action=action+' '+i;throw error;}
};
const place=async(i,x,y)=>{
 await db.query("update online_adventure_members set x=$2,y=$3,attack_at='epoch' where character_id=$1",[players[i],x,y]);
 await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp() where character_id=$1",[players[i]]);
};
const atBoard=i=>db.query('update online_presence set x=4,y=10 where user_id=$1',[users[i]]);
const walk=async(steps,seq=++sequence)=>{
 await login(users[0]);
 return query('select online_dungeon_walk($1) v',[JSON.stringify({session,sequence:seq,roomId:room,floor:5,steps})]);
};
const pulse=async()=>{
 await login(users[0]);await set({realtimeAt:Date.now()-220});
 return (await query('select online_combat_pulse() v')).snapshot;
};
const idle=enemy=>({...enemy,nextMoveAt:dormant,nextAttackAt:dormant});
const health=i=>query('select hp v from online_characters where id=$1',[players[i]]);
const setHealth=(i,hp)=>db.query('update online_characters set hp=$2 where id=$1',[players[i],hp]);
const rare=i=>query("select coalesce((inventory->>'mystery_bread')::int,0)+coalesce((inventory->>'dynamite')::int,0) v from online_characters where id=$1",[players[i]]);
const warning=snapshot=>snapshot.telegraphs.find(cast=>cast.source===layout.boss.id);
const boss=snapshot=>snapshot.enemies.find(enemy=>enemy.id===layout.boss.id);
const nearby=(points,x,y,distance)=>points.some(p=>Math.abs(x-p.x)+Math.abs(y-p.y)<=distance);
const steps=[[0,1],[1,0],[-1,0],[0,-1]];
const obstacles=new Set(layout.props.filter(prop=>['portal','seal','chest','hearth','brazier'].includes(prop.kind))
 .map(prop=>prop.x+','+prop.y));
const open=(x,y)=>Boolean(layout.rows[y]?.[x])&&!['#','M','R'].includes(layout.rows[y][x])&&!obstacles.has(x+','+y);
const approach=prop=>steps.map(([dx,dy])=>[prop.x+dx,prop.y+dy]).find(([x,y])=>open(x,y));
const distancesFrom=(origins,walkable)=>{
 const queue=[...origins],distances=new Map(queue.map(point=>[point.join(','),0]));
 for(let j=0;j<queue.length;j++){
  const [x,y]=queue[j];
  for(const [dx,dy] of steps){
   const nx=x+dx,ny=y+dy,key=nx+','+ny;
   if(walkable(nx,ny)&&!distances.has(key)){
    distances.set(key,distances.get(x+','+y)+1);queue.push([nx,ny]);
   }
  }
 }
 return distances;
};

try{
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  players[i]=(await rpc('create_character',{name:'Dark'+i,gender:'male'})).characters[0].id;
  await rpc('join',{character_id:players[i]});await atBoard(i);
 }

 const clearStorm=async i=>{
  const r=(await act(i,'room_board_create',{name:'Old Storm '+i,password:'night'})).adventure.id;
  await db.query(`update online_adventure_rooms set status='cleared',
   snapshot=snapshot||'{"stairs":true,"discovered":["entry","depth2","depth3","depth4"]}'::jsonb where id=$1`,[r]);
  await db.query("update online_presence set location='town' where user_id=$1",[users[i]]);
  await atBoard(i);
  assert.equal((await act(i,'room_board_resume',{floor:4})).adventure.floor,4);
  await db.query('select online_storm_save($1,online_storm_state($1)||$2::jsonb)',[r,JSON.stringify({
   stairs:true,stormGateOpen:true,stormMidbossDown:true,bossEncounter:{phase:'cleared',at:Date.now()-10000},
   enemies:[...storm.enemies.map(idle),{...storm.boss,hp:0}],
   personalChests:{[players[i]]:['storm_reward']}
  })]);
  return r;
 };
 room=await clearStorm(0);
 assert.equal((await board()).own.completed,true);
 const closedRoom=await clearStorm(2);
 await act(2,'room_return');await atBoard(2);await act(2,'room_finish');
 const finishedAt=await query('select finished_at::text v from online_adventure_members where room_id=$1',[closedRoom]);
 assert(finishedAt);

 // Match the production-style predecessor as well as its migration's canonical formatting.
 const prior=await query("select pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure) v");
 const styled=prior.replace(/if member[.]floor=4 then\n[ \t]+s:=online_storm_state/,'if member.floor=4 then\n s:=online_storm_state');
 assert.notEqual(prior,styled);
 await db.exec(styled);
 await db.exec(readFileSync('supabase/migrations/'+migration,'utf8'));
 assert.deepEqual(await query('select online_dark_plan() v'),{...layout,
  effectPanels:layout.effectPanels.filter(p=>!['attack_up','defense_up'].includes(p.kind))},
 'initial dark layout predates the arena support panel migration');
 assert.equal(await query("select has_function_privilege('authenticated','online_dark_enter(uuid)','execute') v"),false);
 assert.equal(await query("select has_table_privilege('authenticated','online_adventure_dark','select') v"),false);
 assert.equal(await query('select finished_at::text v from online_adventure_members where room_id=$1',[closedRoom]),finishedAt);
 assert.equal((await board()).own,null,'completed prior adventures stay closed');
 await login(users[0]);
 assert.equal((await board()).own.maxFloor,4);
 await assert.rejects(act(0,'room_teleport',{floor:5}),/まだ到達/);

 const previousStorm=await query('select online_storm_state($1) v',[room]);
 const stormExit=storm.props.find(prop=>prop.id==='storm_exit');
 await place(0,stormExit.x,stormExit.y+1);
 const oldClient=await act(0,'interact',{id:stormExit.id});
 assert.equal(oldClient.adventure.inside,false,'the old client still returns to town');
 assert.equal(oldClient.adventure.floor,4);
 assert.equal((await board()).own.maxFloor,4,'the old client does not discover content it cannot draw');
 await atBoard(0);
 await act(0,'room_board_resume',{floor:4});
 await assert.rejects(act(0,'interact',{id:stormExit.id,nextFloor:5}),/近く/);
 await place(0,stormExit.x,stormExit.y+1);
 const entered=await act(0,'interact',{id:stormExit.id,nextFloor:5});
 assert.equal(entered.adventure.floor,5);
 assert.deepEqual([entered.adventure.x,entered.adventure.y],[layout.spawn.x,layout.spawn.y]);
 assert.equal(entered.adventure.exploration.tiles.length,Math.ceil(layout.width*layout.height/8)*2);
 assert.equal((await board()).own.maxFloor,5);
 assert.deepEqual(await query('select online_storm_state($1) v',[room]),previousStorm);
 await act(0,'room_return');await atBoard(0);
 await act(0,'room_board_recruit',{goal:'boss',floor:5,vacancies:2});
 for(const i of [1,2]){
  await login(users[i]);
  assert.equal((await board()).listings.find(listing=>listing.id===room).floor,5);
  assert.equal((await act(i,'room_board_join',{room_id:room,password:'night'})).adventure.floor,5);
 }
 const resumed=await act(0,'room_board_resume',{floor:5});
 assert.equal(resumed.adventure.floor,5);
 const entrance=layout.props.find(prop=>prop.id==='entry_crystal');
 await place(0,entrance.x+1,entrance.y-1);
 assert.equal((await act(0,'room_teleport',{floor:4})).adventure.floor,4);
 assert.equal((await act(0,'room_teleport',{floor:5})).adventure.floor,5);

 const mobs=layout.enemies.map(idle);
 const warden=mobs.find(mob=>mob.id==='dark_warden');
 await set({enemies:mobs.map(mob=>mob===warden?{...mob,hp:1}:mob)});
 const [west,east,north]=layout.seals;
 const westToNorth=distancesFrom([approach(west)],open).get(approach(north).join(','));
 const northToEast=distancesFrom([approach(north)],open).get(approach(east).join(','));
 assert((westToNorth+northToEast)*400<43000,'solo route fits within the timer even at the slowest allowed movement speed');

 await db.exec(`create or replace function public.online_adventure_now_ms() returns bigint
  language sql volatile security definer set search_path=public,pg_temp as $$select
  coalesce(nullif(current_setting('test.dark_now',true),'')::bigint,floor(extract(epoch from clock_timestamp())*1000)::bigint)$$`);
 const shadow=layout.hazards[0],chargedAt=Math.floor(Date.now()/5200)*5200+500;
 await db.query("select set_config('test.dark_now',$1,false)",[String(chargedAt)]);
 await place(0,...approach(shadow));await setHealth(0,4);
 const touched=await walk([shadow]);
 assert.equal(touched.hp,1);assert.equal(touched.snapshot.darkShocks[players[0]],chargedAt);
 assert.deepEqual((await walk([shadow],sequence)).ack,touched.ack);
 await db.query("select set_config('test.dark_now','',false)");
 await setHealth(0,100);
 await place(0,...approach(west));
 await assert.rejects(act(0,'interact',{id:west.id}),/黒廟の番人/);
 await place(0,layout.gate.x,layout.gate.y+1);
 assert.equal((await walk([{x:layout.gate.x,y:layout.gate.y}])).ack.accepted,0);
 await place(0,warden.x,warden.y+1);
 assert.equal((await act(0,'attack',{dir:'up'})).adventure.snapshot.darkMidbossDown,true);
 for(const seal of layout.seals){
  await place(0,...approach(seal));await act(0,'interact',{id:seal.id});
 }
 assert.equal((await state()).darkGateOpen,true,'solo can operate all three seals');
 assert.equal((await state()).darkSealsSynchronized,undefined);
 await set({darkGateOpen:false,darkSeals:{[west.id]:Date.now()-1},darkSealOperators:{}});
 const bonuses=await Promise.all(players.map((_,i)=>rare(i)));
 for(const [i,seal] of [[1,east],[2,north]]){
  await place(i,...approach(seal));await act(i,'interact',{id:seal.id});
 }
 assert.equal((await state()).darkGateOpen,false,'an expired seal never counts toward three');
 await place(0,...approach(west));await act(0,'interact',{id:west.id});
 let snapshot=await state();
 assert.equal(snapshot.darkGateOpen,true);assert.equal(snapshot.darkSealsSynchronized,true);
 assert.deepEqual(await Promise.all(players.map((_,i)=>rare(i))),bonuses.map(n=>n+1));

 const {arena,bossPad}=layout;
 const walkable=(x,y)=>x>=arena.x&&x<arena.x+arena.w&&y>=arena.y&&y<arena.y+arena.h&&
  open(x,y)&&(x!==layout.boss.x||y!==layout.boss.y);
 const safeGround=[];
 for(let y=arena.y;y<arena.y+arena.h;y++)for(let x=arena.x;x<arena.x+arena.w;x++){
  if(walkable(x,y)&&nearby(layout.braziers,x,y,2))safeGround.push([x,y]);
 }
 const distances=distancesFrom(safeGround,walkable);
 const movementMs=await query('select online_move_step_ms($1) v',[players[0]]);
 const safeSteps=Math.floor((3100-250)/movementMs);
 for(let y=arena.y;y<arena.y+arena.h;y++)for(let x=arena.x;x<arena.x+arena.w;x++){
  if(walkable(x,y)&&nearby([layout.boss],x,y,7))
   assert(distances.get(x+','+y)<=safeSteps,`brazier reachable under basic speed from ${x},${y}`);
 }

 await assert.rejects(act(0,'boss_test_warp'),/スーパー/);
 await db.query('update online_profiles set super_account=true where user_id=$1',[users[0]]);
 const warp=await act(0,'boss_test_warp');
 assert.deepEqual([warp.adventure.x,warp.adventure.y],[bossPad.x,bossPad.y+1]);
 const start=async()=>{
  await place(0,bossPad.x,bossPad.y+1);
  assert.equal((await walk([bossPad])).snapshot.bossEncounter.phase,'opening');
  await assert.rejects(act(0,'attack',{dir:'up'}),/登場演出|ボス戦中/);
  await set({bossEncounter:{phase:'opening',at:Date.now()-3000}});
  const active=await pulse();
  assert.equal(active.bossEncounter.phase,'battle');assert(boss(active));
  return boss(active);
 };
 const lord=await start();
 const foe=(data={})=>({...idle(lord),...data});
 const setFoe=(data={},rest={})=>set({telegraphs:[],enemies:[...mobs,foe(data)],...rest});
 const resolve=async cast=>{
  await set({telegraphs:[{...cast,resolvesAt:Date.now()-1}]});
  return pulse();
 };
 const strike=async()=>{
  await place(0,lord.x,lord.y+1);
  return (await act(0,'attack',{dir:'up'})).adventure.snapshot;
 };
 const readyAt=async hp=>{
  await place(0,lord.x,lord.y+1);
  await setFoe({hp});
  return strike();
 };
 const thresholds=[Math.ceil(lord.max*2/3),Math.ceil(lord.max/3)];
 const patterns=[];
 for(const pattern of [0,1,2]){
  await place(0,lord.x,lord.y+3);
  await setFoe({pattern,nextAttackAt:0});
  const cast=warning(await pulse());assert.equal(cast.kind,'dark');assert.equal(cast.pattern,pattern);
  patterns.push(JSON.stringify(cast.tiles));
 }
 assert.equal(new Set(patterns).size,3);

 snapshot=await readyAt(thresholds[0]+1);
 assert.equal(boss(snapshot).hp,thresholds[0]);assert.equal(snapshot.darkBossPhase,2);
 let eclipse=warning(await pulse());assert.equal(eclipse.kind,'eclipse');assert.equal(eclipse.bossPhase,2);
 assert.equal(eclipse.arenaWide,true);assert.deepEqual(eclipse.tiles,[]);assert.deepEqual(eclipse.safeTiles,[]);
 assert.equal(boss(await strike()).hp,thresholds[0],'a second hit cannot skip the first eclipse');
 await place(1,lord.x+2,lord.y);await setHealth(0,1);await setHealth(1,1);
 const outsideHp=await health(2);
 snapshot=await resolve(eclipse);
 assert.equal(snapshot.bossEncounter.phase,'waiting','wiped parties can engage the boss again');
 assert.equal(snapshot.darkBossPhase,1);assert.equal(snapshot.darkEclipsesDone,1);assert.equal(boss(snapshot),undefined);
 assert.deepEqual(snapshot.darkBraziers,{});assert.equal(snapshot.darkGateOpen,true);
 assert.equal(snapshot.deaths[players[0]],1);assert.equal(snapshot.deaths[players[1]],1);
 assert.equal(await health(2),outsideHp,'arena-wide attack spares a player on the same floor outside the arena');
 await start();

 await setHealth(0,100);await setHealth(1,100);
 snapshot=await readyAt(thresholds[0]+1);
 assert.equal(snapshot.darkBossPhase,2);
 eclipse=warning(await pulse());
 const brazier=layout.braziers.find(prop=>prop.id==='dark_brazier_nw');
 await place(1,brazier.x+1,brazier.y);
 const lit=(await act(1,'interact',{id:brazier.id})).adventure.snapshot;
 assert(lit.darkBraziers[brazier.id]>Date.now()+16000);
 eclipse=warning(lit);
 assert(nearby(eclipse.safeTiles,brazier.x+1,brazier.y,0),'lighting during the warning creates an active safe circle');
 const safeHp=await health(1);
 snapshot=await resolve(eclipse);
 assert.equal(snapshot.darkEclipsesDone,2);
 assert.equal(await health(1),safeHp);assert((await health(0))<100);

 await setHealth(0,100);
 await set({darkBraziers:{[brazier.id]:Date.now()+1000}});
 snapshot=await readyAt(thresholds[1]+1);
 assert.equal(boss(snapshot).hp,thresholds[1]);assert.equal(snapshot.darkBossPhase,3);
 eclipse=warning(await pulse());assert.equal(eclipse.bossPhase,3);
 assert.deepEqual(eclipse.safeTiles,[],'a brazier that will go out during the cast is unsafe');
 assert.equal(boss(await strike()).hp,thresholds[1],'the final health band remains protected until the second eclipse');
 const westSafe=layout.braziers.find(prop=>prop.id==='dark_brazier_sw');
 await place(0,westSafe.x+1,westSafe.y);
 eclipse=warning((await act(0,'interact',{id:westSafe.id})).adventure.snapshot);
 await set({telegraphs:[{...eclipse,resolvesAt:Date.now()-1}]});
 await place(1,brazier.x+1,brazier.y);
 snapshot=(await act(1,'interact',{id:brazier.id})).adventure.snapshot;
 assert.equal(snapshot.darkEclipsesDone,3);assert.equal(await health(0),100);
 assert((await health(1))<safeHp,'lighting after the impact timestamp cannot protect that cast');
 snapshot=await readyAt(1);
 assert.equal(snapshot.bossEncounter.phase,'cleared');assert.equal(snapshot.stairs,true);assert.equal(boss(snapshot).hp,0);

 const reward=layout.props.find(prop=>prop.id==='dark_reward');
 await place(0,reward.x-1,reward.y);await act(0,'interact',{id:reward.id});
 assert.deepEqual((await state()).personalChests[players[0]],[reward.id]);
 assert.equal((await state()).personalChests[players[1]],undefined);
 await assert.rejects(act(0,'boss_test_warp'),/討伐済/);
 const exit=layout.props.find(prop=>prop.id==='dark_exit');
 await place(0,exit.x,exit.y+1);
 assert.equal((await act(0,'interact',{id:exit.id})).adventure.inside,false);
 assert.equal((await board()).own.completed,true);
 assert.deepEqual(await query('select online_storm_state($1) v',[room]),previousStorm);

 console.log('PASS dark floor progression, concurrent seals, safe-route distances, eclipse protection, full wipe retry, phase caps and final reward');
}catch(error){
 console.error(error.action??'',error.message,(error.where??'').split('\n').slice(0,6).join('\n'),
  error.stack?.split('\n').find(line=>line.includes('test-dark-floor')));
 process.exitCode=1;
}finally{await db.close();}
