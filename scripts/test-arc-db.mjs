import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { makeHousingDb } from './housing-test-db.mjs';

const { db, login, rpc } = await makeHousingDb({ extensions: { pgcrypto } });
try {
 for (const migration of ['towns','aquabelle','aquabelle-market','town-layouts','adventure-refresh','party-passage','villages',
  'cooldown','village-expansion','ramil','jelly-split',...(process.env.ZERO_TEST_ORIGINAL_CLOCK?[]:['attack-motion']),
  'entry-rock','entry-rock-owner','combat-pace','stone-hall','entry-camp','mastery','six-book','six-combat','common-skills','skill-books','open-skills','skill-drink','skill-aim','arc-slash','arsenal','astral-gate','floor-one-specialties','nox-defense','whitepeak']) {
  await db.exec(await readFile('server/' + migration + '.sql', 'utf8'));
 }

 await db.exec(await readFile('server/arc50.sql','utf8'))
 await db.exec(await readFile('server/arc100.sql','utf8'))
 await db.exec(await readFile('server/arc-zero.sql','utf8'))
 const q=async(s,args=[])=> (await db.query('select '+s+' as value',args)).rows[0].value
 const update=await readFile('server/expeditions.sql','utf8')
 const specialties=await readFile('server/expedition-specialties.sql','utf8')
 const expedition=JSON.parse(await readFile('src/online/adventure/expeditions.json','utf8'))
 const orig=(await db.query("select data from online_adventure_config where id ~ '^floor[0-9]+$' and substring(id from 6)::int between 3 and 101 order by substring(id from 6)::int")).rows.map(r=>r.data)
 await db.exec(update)
 await db.exec(update)
 await db.exec(specialties)
 for(const [i,v] of expedition.entries()){
  const f=i+3,kind=['magma','storm','dark','sakura'][i]??'element'
  const lookup=f<7?'online_'+kind+'_plan()':'online_element_plan('+f+')'
  const cfg=await q(lookup)
  assert.deepEqual(cfg.rows,Object.assign(orig[i].rows.slice(),v.rows))
  assert.deepEqual(cfg.props,[...orig[i].props,v.chest])
  assert.deepEqual(cfg.enemies,[...orig[i].enemies,{...orig[i].enemies[0],...v.guard}])
  assert.deepEqual(cfg.areas,[...orig[i].areas.map(a=>a.id==='entry'&&f!==4&&f!==5?{...a,...v.entry}:a),v.area])
  assert.deepEqual(cfg.decor,v.decor??orig[i].decor)
  assert.deepEqual(cfg.railway,orig[i].railway)
  const check='online_'+kind+'_blocked'
  const hits=await q("(select count(*)::int from jsonb_object_keys("+lookup+"->'courtBlocks') p where "+check+"("+lookup+",'{}',split_part(p,',',1)::int,split_part(p,',',2)::int,'{}'))")
  assert.equal(hits,11,'court '+f)
  for(const [{x,y},opened,blocked] of [[cfg.spawn,[],false],[v.guard,[],false],[v.chest,[],true],[v.chest,[v.chest.id],false]]){
   assert.equal(await q(check+"("+lookup+",'{}',$1,$2,$3)",[x,y,JSON.stringify(opened)]),blocked,'blocked '+f+' '+x+','+y)
  }
 }
 console.log('PASS server geometry, court masks, guards, cache checks and migration replay for 3–101')
 const hits={}
 for(const [i,key] of ['magma','storm','dark','sakura'].entries()){
  const {boss:{x,y}}=await q('online_'+key+'_plan()')
  hits[i+3]=await q('online_'+key+'_pattern(online_'+key+'_plan(),0,$1,$2,$1,$3'+(i===3?",\'down\'":'')+')',[x,y,y+2])
 }
 for(let f=7;f<=101;f++)hits[f]=await q("online_element_pattern(online_element_plan($1),0,35,8,35,10,'down')",[f])
 const echoWaves=await Promise.all([0,1,2].map(tone=>q("online_summit_pattern(online_element_plan(101),0,35,8,35,10,'down',$1)",[tone])))
 await writeFile('design/zero/waves.json',JSON.stringify(echoWaves)+'\n')
 await writeFile('design/arc50/hits.json',JSON.stringify(hits))
 for(let f=31;f<=101;f++){
  const cfg=await q('online_element_plan($1)',[f])
  assert.equal(cfg.floor,f)
  assert.equal(await q('online_area_boss_id($1)',[f]),cfg.boss.id)
  assert.equal(await q('online_boss_chest_id($1)',[f]),cfg.prefix+'_reward')
  assert.equal(await q('online_deep_rail_prefix($1)',[f]),cfg.prefix+'_')
  for(let p=0;p<=2;p++){
    const tiles=await q("online_element_pattern(online_element_plan($1),$2,35,8,35,12,'down')",[f,p])
    assert(tiles.length>0,'empty '+f+' pattern '+p)
    assert(tiles.every(({x,y})=>'.AHB'.includes(cfg.rows[y][x])))
  }
 }
 for(const [v,x,y] of [['magma_valve_west',65,66],['magma_valve_east',118,39]]){
  for(const open of [false,true])assert.equal(await q("online_magma_blocked(online_magma_plan(),$1,$2,$3)",[JSON.stringify({magmaValves:open?{[v]:9}:{}}),x,y]),!open)
 }
const users = Array.from({ length: 1 }, () => randomUUID());
const chars = [];
const value = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
const act = async (i, action, payload = {}) => { await login(users[i]); return rpc(action, payload); };
const board = async i => { await login(users[i]); return value('select online_adventure_board() value'); };
const adjacent = ({ x, y }) => [{ x, y: y+1 }, { x: x+1, y }, { x, y:y-1 }, { x:x-1, y }];
const xy = ({x,y}) => ({x,y});
let room, floor = 30, plan, time = Date.now();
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
const approach = point => adjacent(point).find(({x,y})=>'.AH'.includes(plan.rows[y]?.[x]));
async function land(i, point) {
  await place(i, approach(point));
  const moved = await walk(i, point);
  assert.equal(moved.ack.accepted,1, 'walk to '+JSON.stringify(point));
  return moved.snapshot;
}


  for (const [i, uid] of users.entries()) {
    await db.query('insert into auth.users values($1)', [uid]);
    await login(uid);
    chars.push((await rpc('create_character', { name: 'SummitQA'+i, gender: 'male' })).characters[0].id);
    await rpc('join', { character_id: chars[i] });
    await db.query("update online_characters set hp=100, gold=999999 where id=$1",[chars[i]]);
  }
  room = (await act(0,'room_create',{name:'ArcTest'})).adventure.id;
  await db.exec(`create or replace function public.online_adventure_now_ms() returns bigint language sql volatile security definer set search_path=public,pg_temp as $test$
  select coalesce(nullif(current_setting('test.elements_now',true),'')::bigint,floor(extract(epoch from clock_timestamp())*1000)::bigint)$test$`)
  await clock(Date.now())
  for(const key of ['n_wine','n_stag','w_royal_spear','w_bone_lance','s_flame_aegis','s_watchman_guard','armor_weave_heavy_c','armor_weave_heavy_b','w_executioner_blade','w_titan_cleaver']){
   assert(['B','C'].includes(await q('(select grade from online_catalog where key=$1)',[key])),key)
  }
  const vaults=JSON.parse(await readFile('src/online/adventure/arcAnnex.json','utf8'))
  for(const [i,{entry,chest,changes}] of vaults.entries()){
   const f=i+4
   const cfg=f<7?await q('online_'+['storm','dark','sakura'][i]+'_plan()'):await q('online_element_plan($1)',[f])
   for(const {i,row} of changes)assert.equal(cfg.rows[i],expedition[f-3].rows[i]??row)
   assert.equal(cfg.rows[entry.y][entry.x],'.')
   await place(0,entry,f)
   await act(0,'interact',{id:chest.id})
   await assert.rejects(act(0,'interact',{id:chest.id}),/開封済み|開け|開いて|取得済み/)
  }
  console.log('PASS vaults 4–30')
  for(const f of [3,4,5,6,7,20,31,57,100,101]){
   const {chest}=expedition[f-3]
   await place(0,{x:chest.x,y:chest.y+1},f)
   await act(0,'interact',{id:chest.id})
   await assert.rejects(act(0,'interact',{id:chest.id}),/開封済み|開け|開いて|取得済み/)
  }
  console.log('PASS personal waypost loot and duplicate prevention')
  // The test skips 1F and 2F. Preserve the entry discovery that room_finish requires.
  await db.query(`update online_adventure_rooms set snapshot=jsonb_set(snapshot,'{discovered}',coalesce(snapshot->'discovered','[]')||'["depth3"]'::jsonb) where id=$1`,[room])
  await place(0,{x:58,y:65},3)
  await act(0,'interact',{id:'magma_valve_west'})
  const forge=()=>value('select online_magma_state($1) value',[room])
  assert((await forge()).magmaValves.magma_valve_west)
  await place(0,{x:125,y:62},3)
  const sentinel={...(await q('online_magma_plan()')).enemies.find(e=>e.elite),x:125,y:66}
  await db.query('select online_magma_save($1,online_magma_state($1)||$2)',[room,JSON.stringify({enemies:[sentinel],telegraphs:[],realtimeAt:0})])
  await pulse(0,500)
  assert.equal((await forge()).telegraphs[0].name,'溶鉄突進')
  await pulse(0,1400)
  assert.equal((await forge()).enemies[0].def,2)
  await place(0,{x:83,y:39},3)
  await pulse(0,6200)
  assert.equal((await forge()).enemies[0].def,11)
  assert((await forge()).telegraphs.some(w=>w.source==='forge_steam'))
  await place(0,{x:127,y:38},3)
  await assert.rejects(act(0,'interact',{id:'magma_valve_east'}),/中ボス/)
  await db.query(`select online_magma_save($1,online_magma_after_kill(online_magma_state($1),'{\"id\":\"magma_sentinel\"}',1))`,[room])
  await act(0,'interact',{id:'magma_valve_east'})
  assert((await forge()).magmaGateOpen)
  floor=3
  plan=await q('online_magma_plan()')
  await place(0,{x:43,y:26},3)
  assert.equal((await walk(0,plan.bossPad)).snapshot.bossEncounter.phase,'opening')
  assert.equal((await pulse(0,2850)).snapshot.bossEncounter.phase,'battle')
  await place(0,{x:43,y:13},3)
  const dragon=(await q('online_magma_plan()')).boss
  await db.query("select online_magma_save($1,online_magma_state($1)||$2)",[room,JSON.stringify({bossEncounter:{phase:'battle',at:time-8000},enemies:[{...dragon,hp:130}],telegraphs:[],realtimeAt:0})])
  await pulse(0,250)
  const ultimate=(await forge()).telegraphs.find(w=>w.pattern===3)
  assert(ultimate&&ultimate.tiles.length>300)
  assert(!ultimate.tiles.some(p=>p.x===35&&p.y===13))
  await place(0,{x:35,y:13})
  const before=await q('(select hp from online_characters where id=$1)',[chars[0]])
  await pulse(0,3100)
  assert.equal(await q('(select hp from online_characters where id=$1)',[chars[0]]),before)
  await db.query("select online_magma_save($1,online_magma_state($1)||$2)",[room,JSON.stringify({enemies:[{...dragon,hp:1,def:0,nextMoveAt:9e12,nextAttackAt:9e12}],telegraphs:[]})])
  await place(0,{x:43,y:12})
  const win=(await act(0,'attack',{dir:'up',compactAttack:true})).compactAttack.snapshot
  assert(win.stairs)
  assert((await act(0,'interact',{id:'magma_reward'})).bossChestRewards.length)
  for(const [i,station] of plan.railway.stations.entries()){
   const dest=plan.railway.stations[1-i]
   await place(0,{x:station.gateX,y:station.gateY+(i?1:-1)})
   const opened=await act(0,'interact',{id:'magma_rail_'+station.id})
   assert(opened.adventure.railGates[station.id])
   const pad={x:station.padX,y:station.padY}
   await place(0,approach(pad))
   const boarded=await walk(0,pad)
   assert.equal(boarded.railTrip.floor,3)
   assert.equal(boarded.gold,opened.active.gold-plan.railway.fare)
   const arrived=await pulse(0,plan.railway.duration+1)
   assert.deepEqual(xy(arrived),{x:dest.padX,y:dest.padY})
  }
  await place(0,{x:43,y:9})
  assert.equal((await act(0,'interact',{id:'magma_exit'})).adventure.floor,4)
  const starterGear=await q('(select equipment from online_characters where id=$1)',[chars[0]])
  for(let f=30;f<=101;f++){
    floor=f;plan=await value('select online_element_plan($1) value',[floor])
    if(f===100){
     const own=(await board(0)).own
     assert.equal(own.completed,false)
     assert.equal(own.zeroCleared,false)
     assert.equal(own.maxFloor,100)
     const stairs=plan.props.find(p=>p.kind==='stairs')
     await place(0,{x:stairs.x,y:stairs.y+1})
     await assert.rejects(act(0,'interact',{id:'origin_exit',nextFloor:101}),/階段/)
     // A stale exit flag must not grant access before the actual 100F clear.
     await save({exitUnlocked:true})
     await assert.rejects(act(0,'interact',{id:'origin_exit',nextFloor:101}),/第100層/)
     assert.equal((await board(0)).own.maxFloor,100)
     await save({exitUnlocked:false})
    }
    if(f===101){
     const own=(await board(0)).own
     assert.equal(own.completed,true)
     assert.equal(own.zeroCleared,false)
     assert.equal(own.maxFloor,101)
     assert.equal(plan.prefix,'nullsea')
     await act(0,'room_return')
     await db.query('update online_presence set x=13,y=9 where user_id=$1',[users[0]])
     await act(0,'room_board_recruit',{goal:'boss',floor:101,vacancies:2})
     assert.equal((await board(0)).own.floor,101)
     assert.equal((await act(0,'room_board_resume',{floor:101})).adventure.floor,101)
    }
    if(f>30){
     await save({enemies:[],telegraphs:[],elementGateOpen:false,realtimeAt:0})
     const route={sequence:[1,2,3],reverse:[3,2,1],timed:[1,2],alternate:[1,2],echo:[1,2,1],still:[1,2],surge:[1,2,3],pendulum:[2,1,3],eclipse:[1,2,3],prism:[1,2,3,4,5,6,7]}[plan.event]
     for(const c of plan.crests)await land(0,c)
     assert.equal((await state()).elementGateOpen,true,'crest '+f)
     for(const [pos,order] of route.entries()){
      const need={alternate:pos===0,still:false,surge:true,eclipse:pos===1}[plan.event]
      if(need!==undefined&&!!(await state()).elementAlt!==need)await land(0,plan.crests.at(-1))
      await land(0,plan.eventPads[order-1])
     }
     assert.equal((await state()).eventDone,true,'event '+f)
     await place(0,{x:plan.bossPad.x,y:plan.bossPad.y+1})
     await clock(time+1000)
     assert.equal((await walk(0,plan.bossPad)).snapshot.bossEncounter.phase,'opening')
     const fight=await pulse(0,2950)
     assert.equal(fight.snapshot.bossEncounter.phase,'battle')
     assert.equal(fight.snapshot.enemies.length,1+plan.minions.length)
     await place(0,{x:35,y:10})
     await save({enemies:[plan.boss],telegraphs:[],realtimeAt:0})
     const combat=await pulse(0,1500)
     assert(combat.snapshot.telegraphs.some(w=>w.name===plan.skill&&w.tiles.length>0),f+' skill')
     if(f===101){
      const waves=combat.snapshot.telegraphs.filter(w=>w.source===plan.boss.id)
      assert.equal(waves.length,3)
      assert.equal(new Set(waves.map(w=>w.id)).size,3)
      assert.deepEqual(waves.map(w=>w.resolvesAt-waves[0].resolvesAt),[0,620,1240])
      for(const [i,w] of waves.entries()){
       assert.equal(w.name,'零時回帰')
       assert.equal(w.castAt+w.durationMs,w.resolvesAt)
       assert(w.tiles.length)
       for(const {x,y} of w.tiles){
        const dx=Math.abs(x-w.targetX),dy=Math.abs(y-w.targetY),r2=dx*dx+dy*dy
        assert(i===0?r2>=24&&r2<=40&&Math.abs(dx-dy)>1:
         i===1?r2>=7&&r2<=15&&dx>0&&dy>0:r2<=2)
       }
      }
      // Stay in the lane between impacts, proving each warning resolves separately.
      await place(0,{x:35,y:12})
      await pulse(0,waves[0].durationMs+1)
      assert.equal((await state()).telegraphs.filter(w=>w.source===plan.boss.id).length,2)
      await pulse(0,620)
      assert.equal((await state()).telegraphs.filter(w=>w.source===plan.boss.id).length,1)
      await pulse(0,620)
      assert.equal((await state()).telegraphs.filter(w=>w.source===plan.boss.id).length,0)
     }
    }
    if(f===30)await save({bossEncounter:{phase:'battle',at:time-9000},elementGateOpen:true})
    await save({enemies:[{...plan.boss,hp:1,def:0,nextAttackAt:9e12,nextMoveAt:9e12},...plan.minions],telegraphs:[]})
    await place(0,{x:plan.boss.x,y:plan.boss.y+1})
    await clock(time+1800)
    const end=(await act(0,'attack',{dir:'up',compactAttack:true})).compactAttack.snapshot
    assert.equal(end.bossEncounter.phase,'cleared','hit '+f)
    assert(end.stairs)
    assert(!end.enemies.some(e=>e.escort),'escorts '+f)
    assert.equal(end.bossChest.id,plan.prefix+'_reward')
    assert(await q('online_room_boss_cleared($1,$2)',[room,f]))
    // Simulate restocking between long runs. Never alter live inventory limits.
    if(f%10===0)await db.query("update online_characters set inventory='{}',equipment=$2 where id=$1",[chars[0],JSON.stringify(starterGear)])
    assert((await act(0,'interact',{id:plan.prefix+'_reward'})).bossChestRewards.length)
    await assert.rejects(act(0,'interact',{id:plan.prefix+'_reward'}),/開封済み/)
    if(f>30)for(const [i,station] of plan.railway.stations.entries()){
     const dest=plan.railway.stations[1-i]
     await place(0,{x:station.gateX,y:station.gateY+(i?1:-1)})
     const opened=await act(0,'interact',{id:plan.prefix+'_rail_'+station.id})
     assert(opened.adventure.railGates[station.id])
     const pad={x:station.padX,y:station.padY}
     await place(0,approach(pad))
     const boarded=await walk(0,pad)
     assert.equal(boarded.railTrip.floor,f)
     assert.equal(boarded.gold,opened.active.gold-plan.railway.fare)
     const arrived=await pulse(0,plan.railway.duration+1)
     assert.deepEqual(xy(arrived),{x:dest.padX,y:dest.padY})
    }
    if(f===101)break
    const exit=plan.props.find(p=>p.kind==='stairs')
    await place(0,{x:exit.x,y:exit.y+1})
    if(f===100){
     // The standard ending still ends at 100. Roll back only the test branch, then take the hidden stairs.
     const own=(await board(0)).own
     assert.equal(own.completed,true)
     assert.equal(own.zeroCleared,false)
     assert.equal(own.maxFloor,100)
     await db.exec('begin')
     try{
      assert.equal((await act(0,'interact',{id:'origin_exit'})).active.location,'town')
      await db.query('update online_presence set x=13,y=9 where user_id=$1',[users[0]])
      await act(0,'room_finish')
     }finally{await db.exec('rollback')}
    }
    const res=await act(0,'interact',{id:plan.prefix+'_exit',nextFloor:f+1})
    assert.equal(res.adventure.floor,f+1)
    assert.equal((await board(0)).own.maxFloor,f+1)
    console.log('advanced to',f+1)
  }
  assert.equal((await board(0)).own.completed,true)
 assert.equal((await board(0)).own.zeroCleared,true)
 assert.equal(await q('online_element_plan(102)'),null)
 const finalStairs=plan.props.find(p=>p.kind==='stairs')
 await place(0,{x:finalStairs.x,y:finalStairs.y+1})
 await assert.rejects(act(0,'interact',{id:plan.prefix+'_exit',nextFloor:102}),/行き先/)
 assert.equal((await act(0,'interact',{id:plan.prefix+'_exit'})).active.location,'town')
 console.log('PASS 31–100 + Zero Layer configs, IDs, access, rail, boss damage rings, rewards, board and exits')
} catch(e){console.error(e.message,e.where?.slice(0,265),e.detail,e.stack?.slice(0,380));process.exitCode=1}finally{await db.close()}
