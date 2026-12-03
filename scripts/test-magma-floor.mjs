import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeHousingDb} from './housing-test-db.mjs';

const layout=JSON.parse(readFileSync(new URL('../src/online/adventure/floor3-magma.json',import.meta.url),'utf8'));
const migration='202612010001_online_magma_floor.sql';
const {db,login,rpc}=await makeHousingDb({before:migration});
const users=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
const sessions=['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'];
const characters=[],sequences=[0,0];
const frozen=9999999999999;
let room;

const query=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.v;
const state=()=>query('select online_magma_state($1) v',[room]);
const board=()=>query('select online_adventure_board() v');
const place=async(i,x,y)=>{
 await db.query("update online_adventure_members set x=$2,y=$3,attack_at='epoch' where character_id=$1",[characters[i],x,y]);
 await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp() where character_id=$1",[characters[i]]);
};
const set=values=>db.query('select online_magma_save($1,online_magma_state($1)||$2::jsonb)',[room,JSON.stringify(values)]);
const act=async(i,action,payload)=>{await login(users[i]);return rpc(action,payload);};
const walk=async(i,steps,seq=++sequences[i])=>{
 await login(users[i]);
 return query('select online_dungeon_walk($1) v',[JSON.stringify({session:sessions[i],sequence:seq,roomId:room,floor:3,steps})]);
};
const pulse=async(i)=>{
 await login(users[i]);await set({realtimeAt:Date.now()-200});
 return query('select online_combat_pulse() v');
};
const pause=enemy=>({...enemy,nextMoveAt:frozen,nextAttackAt:frozen});
const rareItems=i=>query("select coalesce((inventory->>'mystery_bread')::int,0)+coalesce((inventory->>'dynamite')::int,0) v from online_characters where id=$1",[characters[i]]);

try{
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  characters[i]=(await rpc('create_character',{name:'Magma'+i,gender:'male'})).characters[0].id;
  await rpc('join',{character_id:characters[i]});
  await db.query('update online_presence set x=4,y=10 where user_id=$1',[uid]);
 }
 room=(await act(0,'room_board_create',{name:'Magma',password:'fire'})).adventure.id;
 await db.query(`update online_adventure_members set x=(a->>'x')::int,y=(a->>'y')::int+1
  from online_adventure_config cross join jsonb_array_elements(data->'props') a
  where online_adventure_config.id='floor1' and a->>'id'='entry_crystal' and room_id=$1`,[room]);
 await assert.rejects(act(0,'room_teleport',{floor:3}),/到達|解放/);
 await db.query(`update online_adventure_rooms set status='cleared',
  snapshot=snapshot||'{"stairs":true,"discovered":["entry","depth2","depth3"]}'::jsonb where id=$1`,[room]);
 const first=await query('select snapshot v from online_adventure_rooms where id=$1',[room]);
 await db.query('update online_adventure_members set floor=3,x=5,y=8 where room_id=$1',[room]);
 await db.query("insert into online_adventure_maps(room_id,floor,tiles) values($1,3,decode('01'||repeat('00',17),'hex'))",[room]);
 await db.exec(readFileSync(new URL('../supabase/migrations/'+migration,import.meta.url),'utf8'));
 assert.deepEqual(await query('select online_magma_plan() v'),{...layout,
  effectPanels:layout.effectPanels.filter(p=>!['attack_up','defense_up'].includes(p.kind))},
 'initial magma layout predates the arena support panel migration');
 assert.equal(await query('select has_function_privilege(\'authenticated\',\'online_magma_enter(uuid)\',\'execute\') v'),false);

 const resumed=await act(0,'poll');
 assert.equal(resumed.adventure.floor,3);
 assert.deepEqual([resumed.adventure.x,resumed.adventure.y],[layout.spawn.x,layout.spawn.y]);
 assert.equal(resumed.adventure.snapshot.enemies.length,layout.enemies.length);
 assert.equal(resumed.adventure.snapshot.magmaGateOpen,false);
 const migratedMap=(await db.query("select encode(legacy_preview_tiles,'hex') as legacy,encode(tiles,'hex') as current from online_adventure_maps where room_id=$1 and floor=3",[room])).rows[0];
 assert.equal(migratedMap.legacy,'01'+'00'.repeat(17),'legacy preview bitmap is preserved');
 assert.equal(migratedMap.current,'00'.repeat(Math.ceil(layout.width*layout.height/8)),'new maze starts unexplored');

 await act(0,'room_return');
 await db.query('update online_presence set x=4,y=10 where user_id=$1',[users[0]]);
 assert.equal((await board()).own.completed,false);
 await act(0,'room_board_recruit',{goal:'boss',floor:3,vacancies:1});
 const listing=await act(1,'room_board_join',{room_id:room,password:'fire'});
 assert.equal(listing.adventure.floor,3);
 const owner=await act(0,'room_board_resume',{floor:3});
 assert.equal(owner.adventure.floor,3);
 assert.notDeepEqual([owner.adventure.x,owner.adventure.y],[listing.adventure.x,listing.adventure.y]);
 assert.equal(owner.adventure.exploration.tiles.length,Math.ceil(layout.width*layout.height/8)*2);

 const speedPanel=layout.effectPanels.find(panel=>panel.kind==='speed_up');
 await place(0,speedPanel.x,speedPanel.y+1);
 await place(1,speedPanel.x-1,speedPanel.y);
 assert.equal((await walk(0,[speedPanel])).ack.accepted,1);
 const race=await walk(1,[speedPanel]);
 assert.equal(race.ack.accepted,0,'a player cannot move onto an occupied tile');
 assert((await state()).speedPanelUntil[characters[0]]>Date.now());
 assert.equal((await state()).speedPanelUntil[characters[1]],undefined);
 const foundryPanel=layout.effectPanels.find(panel=>panel.id==='magma_panel_foundry_heal');
 await place(0,foundryPanel.x,foundryPanel.y+1);
 await db.query('update online_characters set hp=50 where id=$1',[characters[0]]);
 assert.equal((await walk(0,[foundryPanel])).hp,75);
 await place(0,foundryPanel.x,foundryPanel.y+1);
 assert.equal((await walk(0,[foundryPanel])).hp,75,'consumed heal panels stay spent for that player');

 const [west,east]=layout.valves;
 await place(0,layout.gate.x,layout.gate.y+1);
 assert.equal((await walk(0,[{x:layout.gate.x,y:layout.gate.y}])).ack.accepted,0);
 await place(0,west.x-1,west.y);
 await assert.rejects(act(0,'interact',{id:west.id}),/中ボス/);
 const idle=layout.enemies.map(pause);
 const sentinel=idle.find(enemy=>enemy.id==='magma_sentinel');
 await set({enemies:idle.map(enemy=>enemy===sentinel?{...enemy,hp:1}:enemy)});
 await place(0,sentinel.x,sentinel.y+1);
 const killed=await act(0,'attack',{dir:'up'});
 assert.equal(killed.adventure.snapshot.magmaMidbossDown,true);
 assert.equal((await state()).enemies.find(enemy=>enemy.id===sentinel.id).hp,0);
 await place(0,west.x,west.y+1);
 await act(0,'interact',{id:west.id});
 await place(0,east.x,east.y+1);
 await act(0,'interact',{id:east.id});
 assert.equal((await state()).magmaGateOpen,true,'solo adventurers can operate both valves');
 assert.equal((await state()).magmaValvesSynchronized,undefined,'solo operation does not grant a cooperation bonus');
 await set({magmaGateOpen:false,magmaValves:{},magmaValveOperators:{}});
 for(const [i,valve] of layout.valves.entries()) await place(i,valve.x,valve.y+1);
 const rareBefore=await Promise.all(users.map((_,i)=>rareItems(i)));
 await act(0,'interact',{id:west.id});
 assert.equal((await state()).magmaGateOpen,false);
 await set({magmaValves:{[west.id]:Date.now()-1}});
 await act(1,'interact',{id:east.id});
 assert.equal((await state()).magmaGateOpen,false,'an expired valve cannot open the gate');
 await act(0,'interact',{id:west.id});
 let snapshot=await state();
 assert.equal(snapshot.magmaGateOpen,true);
 assert.equal(snapshot.magmaValvesSynchronized,true);
 assert.deepEqual(await Promise.all(users.map((_,i)=>rareItems(i))),rareBefore.map(n=>n+1));
 await act(0,'interact',{id:west.id});
 assert.deepEqual(await Promise.all(users.map((_,i)=>rareItems(i))),rareBefore.map(n=>n+1),'bonus can only be granted once');

 const hearth=layout.props.find(prop=>prop.kind==='hearth');
 await place(0,hearth.x+1,hearth.y);
 await db.query('update online_characters set hp=12 where id=$1',[characters[0]]);
 assert((await act(0,'interact',{id:hearth.id})).active.hp>12);
 await assert.rejects(act(0,'interact',{id:hearth.id}),/使用済/);
 const chest=layout.props.find(prop=>prop.id==='magma_chest_west_end');
 await place(0,chest.x,chest.y+1);
 await act(0,'interact',{id:chest.id});
 assert.deepEqual((await state()).personalChests[characters[0]],[chest.id]);
 assert.equal((await state()).personalChests[characters[1]],undefined);
 await assert.rejects(act(0,'interact',{id:chest.id}),/開封済/);

 const {bossPad}=layout;
 await assert.rejects(act(0,'boss_test_warp'),/スーパー/);
 await db.query('update online_profiles set super_account=true where user_id=$1',[users[0]]);
 const bossWarp=await act(0,'boss_test_warp');
 assert.deepEqual([bossWarp.adventure.x,bossWarp.adventure.y],[bossPad.x,bossPad.y+1]);
 assert.equal(bossWarp.adventure.snapshot.bossEncounter.phase,'waiting');
 await place(0,bossPad.x,bossPad.y+1);
 const opening=await walk(0,[bossPad]);
 assert.equal(opening.ack.accepted,1);
 assert.equal(opening.snapshot.bossEncounter.phase,'opening');
 assert.deepEqual((await walk(0,[bossPad],sequences[0])).ack,opening.ack);
 assert.equal((await walk(0,[{x:bossPad.x,y:bossPad.y-1}])).ack.accepted,0);
 await assert.rejects(act(0,'attack',{dir:'up'}),/登場演出|ボス戦中/);
 await set({bossEncounter:{phase:'opening',at:Date.now()-3000}});
 const battle=await pulse(0);
 await assert.rejects(act(0,'room_finish'),/ボス戦中/);
 await assert.rejects(act(0,'boss_test_warp'),/戦闘・演出/);
 assert.equal(battle.snapshot.bossEncounter.phase,'battle');
 const dragon=battle.snapshot.enemies.find(enemy=>enemy.id===layout.boss.id);
 assert.equal(battle.snapshot.enemies.filter(enemy=>enemy.boss||enemy.retainer).length,1);
 const patterns=[];
 for(const pattern of [0,1,2]){
  await place(0,dragon.x,dragon.y+2);
  await place(1,dragon.x+4,dragon.y);
  await set({telegraphs:[],enemies:[...idle,{...pause(dragon),pattern,nextAttackAt:0}]});
  const attack=(await pulse(0)).snapshot.telegraphs.find(telegraph=>telegraph.source===dragon.id);
  assert.equal(attack.pattern,pattern);
  assert.equal(attack.dir,'down');
  assert.equal(attack.kind,pattern===0?'fire':'magma');
  patterns.push(JSON.stringify(attack.tiles));
  if(pattern!==0) continue;
  const hp=await query('select hp v from online_characters where id=$1',[characters[0]]);
  const allyHp=await query('select hp v from online_characters where id=$1',[characters[1]]);
  await set({telegraphs:[{...attack,resolvesAt:Date.now()-1}]});
  await pulse(0);
  assert((await query('select hp v from online_characters where id=$1',[characters[0]]))<hp);
  assert.equal(await query('select hp v from online_characters where id=$1',[characters[1]]),allyHp);
 }
 assert.equal(new Set(patterns).size,3);
 await place(0,33,46);
 await place(1,34,46);
 assert.equal((await pulse(0)).snapshot.bossEncounter.phase,'waiting','an empty arena can be fought again');
 await place(0,bossPad.x,bossPad.y+1);
 await walk(0,[bossPad]);
 await set({bossEncounter:{phase:'opening',at:Date.now()-3000}});
 await pulse(0);

 await place(0,dragon.x,dragon.y+1);
 await set({telegraphs:[],enemies:[...idle,{...pause(dragon),hp:1}]});
 const finished=await act(0,'attack',{dir:'up'});
 assert.equal(finished.adventure.snapshot.bossEncounter.phase,'cleared');
 assert.equal(finished.adventure.snapshot.stairs,true);
 assert.equal(finished.adventure.snapshot.enemies.find(enemy=>enemy.id===dragon.id).hp,0);
 await assert.rejects(act(0,'boss_test_warp'),/討伐済/);
 const reward=layout.props.find(prop=>prop.id==='magma_reward');
 await place(0,reward.x-1,reward.y);
 await act(0,'interact',{id:reward.id});
 const exit=layout.props.find(prop=>prop.id==='magma_exit');
 await place(0,exit.x,exit.y+1);
 const returned=await act(0,'interact',{id:exit.id});
 assert.equal(returned.adventure.inside,false);
 assert.equal((await board()).own.completed,true);
 const previousFloor=await query('select snapshot v from online_adventure_rooms where id=$1',[room]);
 assert.deepEqual(previousFloor.enemies,first.enemies);
 assert.deepEqual(previousFloor.discovered,first.discovered);
 console.log('PASS magma floor migration, saved rooms, two-client valves, independent loot, dragon patterns and reward');
}catch(error){
 console.error(error.message,(error.where??'').split('\n').slice(0,6).join('\n'),
  error.stack?.split('\n').find(line=>line.includes('test-magma-floor')));
 process.exitCode=1;
}finally{await db.close();}
