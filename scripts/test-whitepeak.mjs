import {readFileSync} from 'node:fs';
const layout=JSON.parse(readFileSync('src/online/adventure/floor2-snow.json','utf8'));
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { makeHousingDb } from './housing-test-db.mjs';

function explore(wallBroken,gateOpen){
 const seen=new Set(),queue=[layout.spawn];
 while(queue.length){
  const {x,y}=queue.pop(),key=x+','+y;
  if(seen.has(key)||'#DR'.includes(layout.rows[y]?.[x]??'#'))continue;
  if(!wallBroken&&x===75&&y>=68&&y<=70||!gateOpen&&layout.gateTiles.some(p=>p.x===x&&p.y===y))continue;
  if(layout.props.some(p=>p.x===x&&p.y===y&&!['reset','start'].includes(p.kind)))continue;
  seen.add(key);queue.push({x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1});
 }
 return (x,y)=>seen.has(x+','+y);
}
const start=explore(false,false),pastWall=explore(true,false),pastBear=explore(true,true);
assert(start(58,69)&&start(65,90)&&!start(106,69));
assert(pastWall(106,44)&&!pastWall(26,23));
assert(pastBear(65,18)&&pastBear(26,23)&&pastBear(26,10));
for(const m of layout.enemies)assert(pastBear(m.x,m.y),'unreachable: '+m.id);
for(let x=58;x<=74;x++)assert(start(x,69));
const { db, login, rpc } = await makeHousingDb({ extensions: { pgcrypto } });
try {
 for (const migration of ['towns','aquabelle','aquabelle-market','town-layouts','adventure-refresh','party-passage','villages',
  'cooldown','village-expansion','ramil','jelly-split',...(process.env.ZERO_TEST_ORIGINAL_CLOCK?[]:['attack-motion']),
  'entry-rock','entry-rock-owner','combat-pace','stone-hall','entry-camp','mastery','six-book','six-combat','common-skills','skill-books','open-skills','skill-drink','skill-aim','arc-slash','arsenal','astral-gate','floor-one-specialties','nox-defense']) {
  await db.exec(await readFile('server/' + migration + '.sql', 'utf8'));
 }
 const users=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
 const ids=[],sessions=['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'];
 const sequences=[0,0];
 let rid;
 const query=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.v;
 const state=()=>query('select online_snow_state($1) v',[rid]);
 const place=async(i,x,y)=>{await db.query('update online_adventure_members set x=$2,y=$3 where character_id=$1',[ids[i],x,y]);await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp() where character_id=$1",[ids[i]]);};
 const walk=async(i,steps)=>{
  await login(users[i]);
  return query('select online_dungeon_walk($1) v',[JSON.stringify({session:sessions[i],sequence:++sequences[i],roomId:rid,floor:2,steps})]);
 };
 const pulse=async()=>{await set({realtimeAt:Date.now()-160});return query('select online_combat_pulse() v');};

 const set=async(data)=>db.query('select online_snow_save($1,online_snow_state($1)||$2::jsonb)',[rid,JSON.stringify(data)]);
 const frozen=9999999999999;

 const upgrade=await readFile('server/whitepeak.sql','utf8');
 const initialPlan=await query('select online_snow_plan() v');
 assert.equal(initialPlan.width,72);
 for(let i=0;i<2;i++){
  await db.query('insert into auth.users values($1)',[users[i]]);
  await login(users[i]);
  const c=await rpc('create_character',{name:'Snow'+i,gender:'male'});
  ids.push(c.characters[0].id);
  await rpc('join',{character_id:ids[i]});

  const room=await rpc(i?'room_join':'room_create',i?{room_id:rid}:{name:'Snow'});
  rid=room.adventure.id;
 }


 await db.query("update online_adventure_rooms set status='cleared',snapshot=snapshot||'{\"stairs\":true,\"bossEncounter\":{\"phase\":\"cleared\",\"at\":0}}'::jsonb where id=$1",[rid]);
 await db.query("update online_adventure_rooms set snapshot=jsonb_set(snapshot,'{discovered}',snapshot->'discovered'||'[\"depth2\"]'::jsonb) where id=$1",[rid]);
 // Exercise live migration with a partially explored, uncleared room.
 for(let i=0;i<2;i++){
  await place(i,49,75);await login(users[i]);await rpc('room_teleport',{floor:2})
 }
 await set({personalChests:{[ids[0]]:['snow_chest_1']}})
 await db.exec(upgrade)
 const migrated=await db.query("select x,y from online_adventure_members where room_id=$1 and floor=2",[rid])
 assert.equal(new Set(migrated.rows.map(m=>m.x+','+m.y)).size,2)
 for(const m of migrated.rows)assert.equal(layout.rows[m.y][m.x],'p')
 assert.equal((await state()).wallBroken,false)
 assert.deepEqual((await state()).personalChests[ids[0]],['snow_chest_1'])
 assert.equal(await query('select octet_length(tiles) v from online_adventure_maps where room_id=$1 and floor=2',[rid]),2016)
 await db.exec(upgrade)
 assert.deepEqual(await query('select online_snow_plan() v'),layout,'client and server use identical tiles and objects');
 await db.query("update online_adventure_members set floor=1 where room_id=$1",[rid])
 for(let i=0;i<2;i++){
  await place(i,49,75);await login(users[i]);const a=(await rpc('room_teleport',{floor:2})).adventure;
  assert.equal(a.floor,2);assert.equal(a.x,26);assert.equal(a.y,94-i)
 }
 const idle=layout.enemies.map(e=>({...e,nextMoveAt:frozen,nextAreaAt:frozen,nextAttackAt:frozen}));
 const attack=async(i,dir)=>{await login(users[i]);await db.query("update online_adventure_members set attack_at='epoch' where character_id=$1",[ids[i]]);return rpc('attack',{dir})};
 const blocked=(x,y)=>query('select online_snow_blocked_at($2,$3,online_snow_state($1)) v',[rid,x,y])
 await set({enemies:idle})
 assert(await blocked(75,69));assert(await blocked(94,43))
 await place(0,58,69);await attack(0,'right')
 assert.equal((await state()).snowball.x,63)
 await rpc('interact',{id:'snow_reset'});assert(!(await state()).snowball)
 await attack(0,'right')
 await set({snowball:{...(await state()).snowball,at:Date.now()-10200}})
 await pulse()
 assert(!(await state()).snowball,'idle ball returns to the pedestal')
 for(let i=0;i<4;i++){
   await place(i%2,58+4*i,69);await attack(i%2,'right')
   const s=await state()
   if(i<3){
    assert.equal(s.snowball.distance,(i+1)*4)
    assert(await blocked(75,69))
    await set({snowball:{...s.snowball,at:Date.now()-700}})
   }
 }
 assert.equal((await state()).wallBroken,true);assert(!await blocked(75,69))
 await place(0,65,44);await place(1,65,45);await login(users[0]);
 const warning=(source,kind,x,y)=>({source,kind,tiles:[{x,y}],damage:1,resolvesAt:Date.now()-1})
 const resolve=async w=>{await set({telegraphs:[w]});await pulse();return state()}
 for(let i=1;i<=3;i++){
  const s=await resolve(warning('snow-golem-12','chill',65,44))
  assert.equal(s.cold[ids[0]].count,i%3)
 }
 assert.equal((await walk(0,[{x:64,y:44}])).ack.accepted,0)
 const onIce=await pulse()
 assert(onIce.snapshot.cold[ids[0]].until>Date.now())
 await place(1,65,45)
 await attack(1,'up')
 assert(!(await state()).cold[ids[0]].until)
 await login(users[0]);await resolve(warning('snow-golem-12','chill',65,44))
 assert.equal((await state()).cold[ids[0]].count,0)
 await place(0,60,40);await set({cold:{[ids[0]]:{count:2}}});await pulse()
 assert(!(await state()).cold[ids[0]])
 await place(0,65,44);assert.equal((await walk(0,[{x:64,y:44}])).ack.route.length,3)
 const bear=idle.find(e=>e.id==='snow-bear')
 await place(0,105,45)
 const b=await resolve({...warning('snow-bear','rush',106,41),originX:106,originY:43,tiles:[105,104,103,102].map(x=>({x,y:40})),originY:40})
 assert(!b.enemies.find(e=>e.id===bear.id).stunnedUntil)
 await set({enemies:idle.map(e=>e.id===bear.id?{...bear,y:40,nextAreaAt:0,nextAttackAt:0}:e)})
 await place(0,103,40);await pulse()
 const charge=(await state()).telegraphs.find(w=>w.kind==='rush');assert(charge)
 await place(0,103,41);await resolve({...charge,resolvesAt:0})
 assert((await state()).enemies.find(e=>e.id===bear.id).stunnedUntil>Date.now())
 await set({enemies:idle.map(e=>e.id===bear.id?{...e,hp:1}:e)})
 await place(0,106,44);await attack(0,'up')
 assert.equal((await state()).snowGateOpen,true);assert(!await blocked(94,43))
 await place(0,65,18);await rpc('interact',{id:'snow_chest_6'})
 await assert.rejects(rpc('interact',{id:'snow_chest_6'}),/開封済み/)
 await place(0,26,24);await walk(0,[{x:26,y:23}]);assert.equal((await state()).bossEncounter.phase,'opening')
 await set({bossEncounter:{phase:'opening',at:Date.now()-3000}});await pulse()
 assert.equal((await state()).bossEncounter.phase,'battle');assert(await blocked(26,26))
 assert.equal(await query('select count(*)::int v from online_room_rail_unlocks where room_id=$1 and floor=2',[rid]),1)
 const boss={...layout.boss,areaPattern:2,nextAttackAt:0,nextAreaAt:0}
 await set({enemies:[...idle,boss]});await place(0,26,18);await place(1,21,18);await pulse()
 const cast=(await state()).telegraphs.find(w=>w.kind==='requiem');assert(cast)
 const hp=i=>query('select hp v from online_characters where id=$1',[ids[i]])
 const startHP=[await hp(0),await hp(1)]
 await resolve({...cast,resolvesAt:0})
 assert((await hp(0))<startHP[0]);assert.equal(await hp(1),startHP[1])
 assert((await state()).enemies.find(e=>e.id==='glacio').crackedUntil>Date.now())
 await set({enemies:[...idle,{...boss,hp:1,nextMoveAt:frozen,nextAttackAt:frozen,nextAreaAt:frozen}]})
 await place(0,26,15);await attack(0,'up');assert.equal((await state()).stairs,true)
 const pools={snow_wolf:['boots_weave_light_c','boots_weave_light_b'],snow_hare:['gloves_weave_light_c','gloves_weave_light_b'],snow_raven:['w_composite_bow','w_blackwood_bow'],snow_golem:['s_steel_bastion','s_frost_aegis'],snow_bear:['w_hammer_1','w_hammer_2']}
 const killSource=await query("select pg_get_functiondef('online_floor_kill(uuid,int,uuid,jsonb)'::regprocedure) v")
 // Force the branch only in this disposable test DB so that the loot records are deterministic.
 await db.exec(killSource.replace('zero_f2_specialty(enemy,random(),random())','zero_f2_specialty(enemy,0,0)'))
 for(const [key,[C,B]] of Object.entries(pools)){
   const pick=(a,b)=>query('select zero_f2_specialty($1,$2,$3) v',[JSON.stringify({key}),a,b])
   assert.equal(await pick(.949,.89),C);assert.equal(await pick(.949,.9),B);assert.equal(await pick(.95,0),null)
   const mob={...layout.enemies.find(e=>e.key===key),elite:true}
   await db.query("select online_floor_kill($1,2,$2,$3)",[rid,ids[0],JSON.stringify(mob)])
   assert(await query("select exists(select from online_adventure_loot where room_id=$1 and floor=2 and x=$2 and y=$3 and kind in ($4,'star_'||$4)) v",[rid,mob.x,mob.y,C]),key)
 }
 await db.exec(killSource)
 await place(0,31,95);await rpc('interact',{id:'snow_rail_entry'})
 await place(0,31,96);await db.exec("update online_adventure_members set attack_at='epoch'")
 const ride=await walk(0,[{x:31,y:97}]);assert.equal(ride.railTrip.duration,20000)
 await db.exec("update online_adventure_members set rail_trip=jsonb_set(rail_trip,'{started}','0') where rail_trip is not null")
 const arrived=await pulse();assert.equal(arrived.x,45);assert.equal(arrived.y,11)
 await place(0,26,10);assert.equal((await rpc('room_stairs')).adventure.floor,3)

 console.log('Whitepeak OK');
}finally{await db.close()}
