import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { makeHousingDb } from './housing-test-db.mjs';

const mechanics = '202612130003_online_summit.sql';
const layouts = '202612130004_online_summit_layouts.sql';
// Upgrade a room that already cleared F20 before the expansion.
const { db, login, rpc } = await makeHousingDb({ before: mechanics });
const users = Array.from({ length: 3 }, () => randomUUID());
const chars = [];
const value = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
const act = async (i, action, payload = {}) => { await login(users[i]); return rpc(action, payload); };
const board = async i => { await login(users[i]); return value('select online_adventure_board() value'); };
const atBoard = i => db.query('update online_presence set x=4,y=10 where user_id=$1', [users[i]]);
const adjacent = ({ x, y }) => [{ x, y: y+1 }, { x: x+1, y }, { x, y:y-1 }, { x:x-1, y }];
const xy = ({x,y}) => ({x,y});
let room, floor = 20, plan, time = Date.now();
const clock = async stamp => {
  time = stamp;
  await db.query("select set_config('test.elements_now',$1,false)", [String(stamp)]);
};
const pulse = async (i, add = 500) => {
  await login(users[i]);
  await clock(time + add);
  return value('select online_combat_pulse() value');
};
async function place(i, { x, y }, f = floor) {
  await db.query("update online_adventure_members set floor=$2,x=$3,y=$4,attack_at='epoch' where character_id=$1", [chars[i], f, x, y]);
  await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp() where user_id=$1", [users[i]]);
}
async function walk(i, point) {
  await login(users[i]);
  return value('select online_dungeon_walk($1) value', [JSON.stringify({
    session: randomUUID(), sequence: 1, floor, roomId: room, steps: [xy(point)],
  })]);
}
const save = patch => db.query('select online_element_save($1,$2,online_element_state($1,$2)||$3::jsonb)', [room, floor, JSON.stringify(patch)]);
const state = () => value('select online_element_state($1,$2) value', [room, floor]);
const setHealth = (i, hp) => db.query('update online_characters set hp=$2 where id=$1', [chars[i], hp]);
const approach = point => adjacent(point).find(({x,y})=>'.AH'.includes(plan.rows[y]?.[x]));
async function land(i, point) {
  await place(i, approach(point));
  const moved = await walk(i, point);
  assert.equal(moved.ack.accepted,1, 'walk to '+JSON.stringify(point));
  return moved.snapshot;
}

try {
  for (const [i, uid] of users.entries()) {
    await db.query('insert into auth.users values($1)', [uid]);
    await login(uid);
    chars.push((await rpc('create_character', { name: 'SummitQA'+i, gender: 'male' })).characters[0].id);
    await rpc('join', { character_id: chars[i] });
    await atBoard(i);
  }
  room = (await act(0,'room_board_create')).adventure.id;
  await db.query(`update online_adventure_rooms set snapshot=snapshot||'{"discovered":["entry","depth2","depth3","depth4","depth5","depth6","depth7","depth8","depth9","depth10","depth11","depth12","depth13","depth14","depth15","depth16","depth17","depth18","depth19","depth20"]}' where id=$1`,[room]);
  await db.query(`select online_element_save($1,20,online_element_state($1,20)||'{"stairs":true,"enemies":[],"bossEncounter":{"phase":"cleared","at":1}}')`, [room]);
  await db.query('insert into online_room_boss_clears(room_id,floor) values($1,20)', [room]);
  const scales = await state();
  const exit = (await value('select online_element_plan(20) value')).props.find(p=>p.kind==='stairs');
  await place(0,{x:exit.x,y:exit.y+1});
  assert.equal((await board(0)).own.completed,true);
  const shape20=await value("select online_element_pattern(online_element_plan(20),0,35,8,35,9,'down') value");
  await db.exec((await readFile('supabase/migrations/'+mechanics,'utf8')).replace(/\r?\n/g,'\r\n'));
  assert.deepEqual(await value("select online_element_pattern(online_element_plan(20),0,35,8,35,9,'down') value"),shape20);
  assert.equal(await value("select online_element_plan(31) value"),null);
  assert.equal(await value("select has_function_privilege('authenticated','online_summit_pattern(jsonb,int,int,int,int,int,text,int)','execute') value"),false);
  assert.equal((await board(0)).own.completed,true);
  await db.exec(await readFile('supabase/migrations/'+layouts,'utf8'));
  assert.equal(await value("select has_function_privilege('authenticated','online_element_enter(uuid,int)','execute') value"),false);
  assert.equal((await board(0)).own.completed,false);
  await db.exec(`create or replace function public.online_adventure_now_ms() returns bigint
    language sql volatile security definer set search_path=public,pg_temp as $$
    select coalesce(nullif(current_setting('test.elements_now',true),'')::bigint,floor(extract(epoch from clock_timestamp())*1000)::bigint)$$`);
  await clock(Date.now());
  // Avoid random reservations while verifying normal chests. Each floor
  // separately forces the rare drop inside a rolled-back transaction.
  await db.exec("create or replace function public.online_spirit_drop_roll() returns double precision language sql as $$select 1::float8$$");
  await db.query('update online_characters set gold=50000');
  const manifest=JSON.parse(await readFile('src/online/adventure/summitSpecs.json','utf8'));
  const names=manifest.map(entry=>entry.prefix);
  const spirits=['fire','ice','thunder','wind','water','dark','light'];
  const observedPatterns=new Set();
  for(const [idx,prefix] of names.entries()){
    floor=21+idx;
    // Reset consumable slots only. Loot and currency otherwise persist.
    await db.query(`update online_characters set inventory='{"warp":1,"dynamite":3}'`);
    plan=JSON.parse(await readFile('src/online/adventure/floor'+floor+'-'+prefix+'.json','utf8'));
    assert.deepEqual(await value('select online_element_plan($1) value',[floor]),plan);
    const previous=idx===0?'scales':names[idx-1];
    const entered=await act(0,'interact',{id:previous+'_exit',nextFloor:floor});
    assert.equal(entered.adventure.floor,floor);
    assert.deepEqual(xy(entered.adventure),plan.spawn);
    assert.equal(entered.adventure.exploration.tiles.length, Math.ceil(plan.width*plan.height/8)*2);
    assert.equal((await board(0)).own.maxFloor,floor);
    assert.deepEqual(await value('select online_element_state($1,20) value',[room]),scales);
    assert.equal(await value('select online_area_boss_id($1) value',[floor]),plan.boss.id);
    assert.equal(await value('select online_deep_rail_prefix($1) value',[floor]),prefix+'_');
    assert.equal(await value('select online_boss_chest_id($1) value',[floor]),prefix+'_reward');
    await assert.rejects(act(0,'interact',{id:prefix+'_exit',nextFloor:floor+1}), /近づいて|近く|行き先/);
    await act(0,'room_return');
    await atBoard(0);
    if(floor<30)await assert.rejects(act(0,'room_board_resume',{floor:floor+1}),/まだ到達/);
    await assert.rejects(act(0,'room_finish'),/第30層/);
    if(floor===21){
      await act(0,'room_board_recruit',{goal:'boss',floor,vacancies:2});
      for(const i of [1,2]){
        assert.equal((await board(i)).listings.find(l=>l.id===room).floor,floor);
        assert.equal((await act(i,'room_board_join',{room_id:room})).adventure.floor,floor);
      }
    }
    assert.equal((await act(0,'room_board_resume',{floor})).adventure.floor,floor);
    assert.equal((await act(0,'poll')).adventure.snapshot.elementGateOpen,false);
    assert.equal((await pulse(0)).railUnlocked,false);
    await assert.rejects(act(0,'interact',{id:prefix+'_rail_entry'}),/ボス戦に参加/);
    const training={x:35,y:74};
    // Use a clear test square to exercise all four directions for both species.
    assert.ok(adjacent(training).every(p=>plan.rows[p.y][p.x]==='.'));
    for(const key of new Set(plan.enemies.map(e=>e.key))){
      const mob={...plan.enemies.find(e=>e.key===key),...training};
      for (const [idx,dir] of ['down','right','up','left'].entries()){
        const pos=adjacent(mob)[idx];

        await save({enemies:[mob],telegraphs:[],realtimeAt:0});
        await place(0,pos);
        const packet=await pulse(0);
        assert.equal(packet.snapshot.telegraphs.find(w=>w.source===mob.id)?.dir,dir);
        assert.equal(packet.snapshot.enemies[0].dir,dir);
        assert.equal(await value('select online_enemy_attack_element($1) value',[JSON.stringify(mob)]),mob.element);
      }
    }
    await place(0,{x:training.x,y:training.y+1});
    await db.query("update online_adventure_members set dir='up' where character_id=$1",[chars[0]]);
    await db.query("update online_characters set spirit_element='water',spirit_imprint_test=true,spirit_skill_steps_remaining=0 where id=$1",[chars[0]]);
    await save({enemies:[{...plan.enemies[0],...training,def:0}],telegraphs:[]});
    const attack=await act(0,'cast_character_skill',{key:'spirit'});
    assert.ok(attack.adventure.snapshot.enemies[0].hp<plan.enemies[0].hp);
    await db.query("update online_characters set spirit_element=null,spirit_imprint_test=false where id=$1",[chars[0]]);
    await save({enemies:[{...plan.enemies[1],...training}],telegraphs:[]});
    const blast=await act(0,'use_item',{kind:'dynamite'});
    assert.equal(blast.adventure.snapshot.enemies[0].hp,0);
    assert.equal(blast.adventure.snapshot.blasts[0].floor,floor);
    await save({enemies:[],telegraphs:[]});
    const gate={x:plan.gate.x+1,y:plan.gate.y},outside={...gate,y:gate.y+1};
    await place(0,outside);
    assert.equal((await walk(0,gate)).ack.accepted,0);
    const chest=plan.props.find(p=>p.event);
    await place(0,approach(chest));
    await assert.rejects(act(0,'interact',{id:chest.id}),/寄り道/);
    const bridge=char=>{
      const y=plan.rows.findIndex(row=>row.includes(char));
      return {x:plan.rows[y].indexOf(char),y};
    };
    // An active ally on a bridge prevents it from retracting beneath them.
    const yBridge=bridge('Y');
    await place(1,yBridge);
    if(plan.order)assert.deepEqual((await land(0,plan.crests[1])).elementCrests,[]);
    const firstIndex=plan.order?0:plan.crests.length-1;
    const prevented=await land(0,plan.crests[firstIndex]);
    assert.equal(prevented.elementAlt,false);
    await place(1,plan.spawn);
    await place(0,adjacent(bridge('X'))[0]);
    assert.equal((await walk(0,bridge('X'))).ack.accepted,0);
    const order=plan.order?plan.crests:[...plan.crests].reverse();
    for(const [j,crest] of order.entries()){
      const s=await land(j%2,crest);
      assert.deepEqual(s.elementCrests,order.slice(0,j+1).map(c=>c.id));
      assert.equal(s.elementGateOpen,j===plan.crests.length-1);
      assert.equal(s.elementAlt,j%2===0);
    }
    await place(0,outside);
    assert.equal((await walk(0,gate)).ack.accepted,1);
    await place(2,bridge(plan.crests.length%2===1?'Y':'X'));
    const fallback=await walk(2,plan.spawn);
    assert.equal(fallback.ack.accepted,0);
    assert.equal(fallback.ack.stopped,true);
    assert.deepEqual(xy(fallback),plan.spawn);
    await place(2,outside);
    // Enter the route by walking real dungeon tiles, alternating two players.
    const routes={
      sequence:[1,2,3],reverse:[3,2,1],timed:[1,2],alternate:[1,2],echo:[1,2,1],
      still:[1,2],surge:[1,2,3],pendulum:[2,1,3],eclipse:[1,2,3],prism:[1,2,3,4,5,6,7],
    };
    const route=routes[plan.event].map(n=>plan.eventPads[n-1]);
    const states={alternate:[true,false],still:[false,false],surge:[true,true,true],eclipse:[false,true,false]};
    await place(1,plan.spawn);
    assert.deepEqual((await land(0,route[1])).eventSteps,[]);
    if(plan.event==='timed'){
      await land(0,route[0]);
      await clock(time+12001);
      assert.deepEqual((await land(1,route[1])).eventSteps,[]);
    }
    for(const [j,pad] of route.entries()){
      if(states[plan.event]){
        const desired=states[plan.event][j];
        if((await state()).elementAlt===desired)await land(j%2,plan.crests[0]);
        assert.deepEqual((await land(j%2,pad)).eventSteps,route.slice(0,j).map(item=>item.id));
        assert.equal((await land(j%2,plan.crests[0])).elementAlt,desired);
      }
      const s=await land(j%2,pad);
      assert.deepEqual(s.eventSteps,route.slice(0,j+1).map(item=>item.id));
      assert.equal(s.eventDone,j===route.length-1);
    }
    await place(1,plan.spawn);
    assert.equal((await state()).eventDone,true);
    for (const i of [0,1]) {
      await place(i,approach(chest));
      assert.equal((await walk(i,chest)).ack.accepted,0);
      const loot=await act(i,'interact',{id:chest.id});
      assert.ok(loot.adventure.snapshot.personalChests[chars[i]].includes(chest.id));
      await assert.rejects(act(i,'interact',{id:chest.id}),/開封済み/);
      await place(i,approach(chest));
      assert.equal((await walk(i,chest)).ack.accepted,1);
      await place(i,i===0?outside:plan.crests[0]);
    }
    const recalled=await act(0,'use_item',{kind:'warp'});
    assert.deepEqual(xy(recalled.adventure),plan.spawn);
    const entrySpeed=plan.effectPanels.find(p=>p.kind==='speed_up'&&!p.bossPanel);
    await land(0,entrySpeed);
    await login(users[0]);
    const panel=await value("select online_place_panel('heal') value");
    assert.ok((await state()).effectPanels.some(item=>item.id===panel.id));
    await place(0,outside);
    await setHealth(1,5);
    await land(1,panel);
    assert.ok((await pulse(1)).hp>5);
    console.log('PASS F'+floor+' entry, rescue, attacks, locked gate, puzzle, side event, individual loot, recall and ally panels');

    const start=plan.bossPad,nearStart={...start,y:start.y+1};
    await place(1,{x:start.x+1,y:start.y});
    await place(2,outside);
    await place(0,nearStart);
    const opening=await walk(0,start);
    assert.equal(opening.snapshot.bossEncounter.phase,'opening');
    assert.equal((await walk(2,gate)).ack.accepted,0);
    await assert.rejects(act(0,'attack',{dir:'up'}),/ボス戦中|登場演出/);
    const fight=await pulse(0,2850);
    assert.equal(fight.snapshot.bossEncounter.phase,'battle');
    assert.equal(fight.railUnlocked,true);
    assert.equal((await pulse(1,10)).railUnlocked,true);
    assert.equal((await pulse(2,10)).railUnlocked,false);
    assert.equal((await walk(2,gate)).ack.accepted,0);
    await assert.rejects(act(0,'use_item',{kind:'warp'}),/ボス戦中/);
    const buff=plan.effectPanels.find(p=>p.kind==='attack_up'&&p.bossPanel);
    await land(0,buff);
    assert.ok(Number(await value("select online_panel_rate($1,'attack') value",[chars[0]]))>1);
    const boss=fight.snapshot.enemies.find(e=>e.id===plan.boss.id);
    const close={x:boss.x,y:boss.y+1};
    const escorts=fight.snapshot.enemies.filter(e=>e.escort);
    assert.equal(escorts.length,manifest[idx].minions);
    assert.equal(new Set([...escorts,boss].map(e=>e.x+','+e.y)).size,escorts.length+1);
    assert.ok(escorts.every(e=>!e.boss && plan.rows[e.y][e.x]==='A'));
    if(escorts.length){
      const moved=await pulse(0,425);
      assert.ok(moved.snapshot.enemies.some(e=>e.escort&&e.movedAt));
      await place(0,close);
      const escort={...escorts[0],x:close.x,y:close.y+1,nextMoveAt:0,nextAttackAt:0};
      const waiting={...boss,nextMoveAt:9e12,nextAttackAt:9e12};
      await save({enemies:[waiting,escort],telegraphs:[],realtimeAt:0});
      const attack=await pulse(0);
      const hit=attack.snapshot.telegraphs.find(w=>w.source===escort.id);
      assert.equal(hit.escort,true);
      assert.equal(hit.element,escort.element);
      assert.equal(hit.kind,'hit');
      await setHealth(0,100);
      assert.ok((await pulse(0,hit.durationMs+1)).hp<100);
      const blast=await act(0,'use_item',{kind:'dynamite'});
      const damaged=blast.adventure.snapshot.enemies;
      assert.equal(damaged[0].hp,boss.max-Math.ceil(.1*boss.max));
      assert.equal(damaged[1].hp,escort.max-Math.ceil(.3*escort.max));
      await save({enemies:[waiting,{...escort,hp:1,elite:true}],telegraphs:[]});
      const loot=()=>value('select count(*) value from online_adventure_loot where room_id=$1 and floor=$2',[room,floor]);
      const count=await loot();
      const gold=()=>value('select gold value from online_characters where id=$1',[chars[0]]);
      const wallet=await gold();
      const defeated=await act(0,'use_item',{kind:'dynamite'});
      assert.equal(defeated.adventure.snapshot.enemies[1].hp,0);
      assert.equal(defeated.adventure.snapshot.bossEncounter.phase,'battle');
      assert.equal(await loot(),count);
      assert.equal(await gold(),wallet);
      await save({enemies:[waiting,...escorts],telegraphs:[{...hit,resolvesAt:9e12}]});
      await place(0,plan.spawn);
      await place(1,outside);
      const wipe=await pulse(0);
      assert.equal(wipe.snapshot.bossEncounter.phase,'waiting');
      assert.ok(!wipe.snapshot.enemies.some(e=>e.escort||e.boss));
      assert.ok(!wipe.snapshot.telegraphs.some(w=>w.escort));
      await place(1,{x:start.x+1,y:start.y});
      await land(0,start);
      const retried=await pulse(0,2850);
      assert.equal(retried.snapshot.enemies.filter(e=>e.escort).length,escorts.length);
    }
    for(const [pattern,move] of ['special','sweep','burst'].entries()){
      await save({enemies:[{...boss,pattern,nextAttackAt:0,nextMoveAt:0}],telegraphs:[],realtimeAt:0});
      await place(0,close);
      await place(1,{x:boss.x+5,y:boss.y+3});
      const cast=await pulse(0);
      const warning=cast.snapshot.telegraphs.find(w=>w.source===boss.id);
      assert.equal(warning?.kind,prefix+'_'+move);
      assert.ok(warning.tiles.length<150);
      assert.equal(new Set(warning.tiles.map(p=>p.x+','+p.y)).size, warning.tiles.length);
      if(pattern===0)observedPatterns.add(JSON.stringify(warning.tiles));
      assert.equal(warning.originX,boss.x);
      assert.equal(warning.targetY,close.y);
      assert.ok(warning.tiles.length>2);
      assert.ok(warning.tiles.every(p=>plan.rows[p.y][p.x]==='A'));
      assert.equal(warning.durationMs,warning.resolvesAt-warning.castAt);
      if(pattern===0){
        assert.ok(warning.tiles.every(t=>plan.shelters.every(s=>Math.abs(s.x-t.x)+Math.abs(s.y-t.y)>1)));
        await place(0,plan.shelters[0]);
      }
      for(const i of [0,1])await setHealth(i,100);
      const after=await pulse(0,warning.durationMs+1);
      assert.equal(after.snapshot.telegraphs.some(w=>w.id===warning.id),false);
      if(pattern===0)assert.equal(after.hp,100);
      else assert.ok(after.hp<100);
    }

    if(floor===30){
      // Drive a complete seven-breath cycle plus its wrap. Resistance verifies
      // the damage type too, rather than relying only on the tell's colour.
      const shapes=new Set();
      let dragon=boss;
      for (const [i,element] of [...spirits,spirits[0]].entries()){
        await place(0,close);
        await place(1,{x:boss.x+10,y:boss.y+5});
        await db.query('update online_characters set spirit_element=$1,spirit_imprint_test=true where id=$2',[element,chars[0]]);
        await save({enemies:[{...dragon,nextMoveAt:9e12,nextAttackAt:0}],telegraphs:[],realtimeAt:0});
        const packet=await pulse(0);
        const cast=packet.snapshot.telegraphs[0];
        dragon=packet.snapshot.enemies[0];
        assert.equal(cast.element,element);
        assert.equal(dragon.tone,(i+1)%7);
        assert.ok(cast.tiles.some(t=>t.x===close.x&&t.y===close.y));
        if(i<7)shapes.add(JSON.stringify(cast.tiles));
        await setHealth(0,100);
        const hp=(await pulse(0,cast.durationMs+1)).hp;
        assert.ok(hp>80&&hp<100,element+' hp '+hp);
      }
      assert.equal(shapes.size,7);
      await db.query('update online_characters set spirit_element=null,spirit_imprint_test=false');
    } else {
      const base=plan.element;
      const cells=[{x:boss.x-1,y:boss.y+1},{x:boss.x+1,y:boss.y+1}];
      await db.query('update online_characters set spirit_element=$1,spirit_imprint_test=true where id=$2 or id=$3',[base,chars[0],chars[1]]);
      for(const reversed of [false,true]){
        for(const i of [0,1]){await place(i,cells[i]);await setHealth(i,100);}
        const warning={id:'verify',source:boss.id,originX:boss.x,originY:boss.y,kind:prefix+'_special',tiles:cells,resolvesAt:time+250,castAt:time,damage:25,dir:'down',reversed};
        await save({enemies:[{...boss,nextAttackAt:9e12,nextMoveAt:9e12}],telegraphs:[warning],realtimeAt:0});
        const hp=[(await pulse(0)).hp,(await pulse(1,1)).hp];
        assert.ok(hp[reversed?1:0]>hp[reversed?0:1],JSON.stringify(hp));
      }
      await db.query('update online_characters set spirit_element=null,spirit_imprint_test=false');
    }
    const dormant={...boss,hp:Math.floor(boss.max/2)+1,def:0,nextAttackAt:9e12,nextMoveAt:9e12};
    await save({enemies:[dormant],telegraphs:[],elementRage:false});
    await place(0,close);
    const enraged=(await act(0,'attack',{dir:'up',compactAttack:true})).compactAttack;
    assert.ok(enraged.snapshot.elementRage);
    assert.ok(enraged.snapshot.elementRageAt);
    await save({enemies:[{...dormant,hp:1},...escorts],telegraphs:escorts.map(e=>({
      id:'retain-'+e.id,source:e.id,escort:true,kind:'hit',resolvesAt:9e12,tiles:[close],
    }))});
    await place(0,close);
    const clear=(await act(0,'attack',{dir:'up',compactAttack:true})).compactAttack;
    assert.equal(clear.snapshot.bossEncounter.phase,'cleared');
    assert.ok(!clear.snapshot.enemies.some(e=>e.escort));
    assert.ok(!clear.snapshot.telegraphs.some(e=>e.escort));
    assert.equal(clear.snapshot.bossChest.id,prefix+'_reward');
    assert.deepEqual(xy(clear.snapshot.bossChest),xy(boss));
    await db.exec("begin;create or replace function public.online_spirit_drop_roll() returns double precision language sql as $$select 0::float8$$");
    await db.query("select online_reserve_boss_chest_egg($1,$2,$3,$4)",[room,floor,chars[0],JSON.stringify(boss)]);
    const egg=await value("select element value from online_spirit_reservations where chest_room_id=$1 and chest_floor=$2 and character_id=$3 and location='boss_chest'",[room,floor,chars[0]]);
    assert.ok((floor===30?spirits:[plan.element,plan.secondary]).includes(egg),String(egg));
    await db.exec('rollback');
    assert.ok((await act(0,'interact',{id:prefix+'_reward'})).bossChestRewards.length);
    await assert.rejects(act(0,'interact',{id:prefix+'_reward'}),/開封済み/);
    await place(1,{x:boss.x+1,y:boss.y});
    assert.ok((await act(1,'interact',{id:prefix+'_reward'})).bossChestRewards.length);
    await place(2,{x:boss.x-1,y:boss.y});
    await assert.rejects(act(2,'interact',{id:prefix+'_reward'}),/参加した人/);
    assert.equal((await board(0)).own.completed,floor===30);

    for(const [side,destination] of [['entry','boss'],['boss','entry']]){
      const station=plan.railway.stations.find(s=>s.id===side);
      const other=plan.railway.stations.find(s=>s.id===destination);
      const gateCell={x:station.gateX,y:station.gateY};
      const front={x:gateCell.x,y:gateCell.y+(side==='entry'?-1:1)};
      await place(0,front);
      assert.equal((await walk(0,gateCell)).ack.accepted,side==='entry'?0:1);
      const allowed=await act(0,'interact',{id:prefix+'_rail_'+side});
      assert.ok(allowed.adventure.railGates[side]);
      const pad={x:station.padX,y:station.padY};
      await place(0,approach(pad));
      const boarded=await walk(0,pad);
      assert.equal(boarded.railTrip.floor,floor);
      assert.equal(boarded.railTrip.reverse,side==='boss');
      assert.equal(boarded.gold,allowed.active.gold-plan.railway.fare);
      const arrived=await pulse(0,plan.railway.duration+1);
      assert.equal(arrived.railTrip,null);
      assert.deepEqual(xy(arrived),{x:other.padX,y:other.padY});
    }
    console.log('PASS F'+floor+' boss mechanics, rage, room lock, shared claims, both trains and fare');
    if(floor===30){
      await place(0,approach(plan.props.find(p=>p.kind==='stairs')));
      await assert.rejects(act(0,'interact',{id:'prism_exit',nextFloor:31}),/行き先/);
      // The client does not send a nextFloor for the final staircase.
      await db.exec('begin');
      try {
        const town=await act(0,'interact',{id:'prism_exit'});
        assert.equal(town.adventure.inside,false);
        assert.equal(town.active.location,'town');
      } finally {await db.exec('rollback');}
      await assert.rejects(act(0,'boss_test_warp'),/スーパー|権限|専用/);
      await db.query('update online_profiles set super_account=true where user_id=$1',[users[0]]);
      await place(1,plan.spawn,7);
      const replay=await act(0,'boss_test_warp');
      assert.equal(replay.adventure.snapshot.bossEncounter.phase,'waiting');
      assert.equal(replay.adventure.snapshot.elementGateOpen,true);
      assert.equal(replay.adventure.snapshot.elementRage,false);
      assert.equal((await pulse(1)).floor,30);
      assert.equal((await pulse(2)).floor,30);
    }
    const stairs=plan.props.find(p=>p.kind==='stairs');
    await place(0,approach(stairs));
  }
  assert.equal(observedPatterns.size,10);
  await place(0,plan.spawn);
  await act(0,'room_return');
  await atBoard(0);
  await act(0,'room_finish');
  assert.equal((await board(0)).own,null);
  console.log('PASS cross-floor SUPER replay, preserve F20, finish F30');
} catch (error) {
  console.error('F'+floor,error.message, (error.where ?? '').split('\n').slice(0,8).join('\n'),
    error.stack?.split('\n').filter(line=>line.includes('test-summit-server')).join('\n'),error.internalQuery?.slice(0,450));
  process.exitCode=1;
} finally {
  await db.close();
}
