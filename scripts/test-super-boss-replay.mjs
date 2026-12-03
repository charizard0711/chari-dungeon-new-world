import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { makeHousingDb } from './housing-test-db.mjs';

const migration='202612030001_online_boss_replay.sql';
const {db,login,rpc}=await makeHousingDb({before:migration});
const uid='11111111-1111-4111-8111-111111111111';
const labels=[null,'snow','magma','storm','dark'];
const bossIds=['vesper','glacio','magma_dragon','storm_roc','dark_lord'];
let cid,room;
const value=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.value;
const layout=name=>name?value('select online_'+name+'_plan() value'):value("select data value from online_adventure_config where id='floor1'");
const state=name=>name?value('select online_'+name+'_state($1) value',[room]):value('select snapshot value from online_adventure_rooms where id=$1',[room]);
const save=(name,s)=>name?db.query('select online_'+name+'_save($1,$2::jsonb)',[room,JSON.stringify(s)]):
 db.query('update online_adventure_rooms set snapshot=$2::jsonb where id=$1',[room,JSON.stringify(s)]);
const place=async(floor,x,y)=>{
 await db.query("update online_adventure_members set floor=$2,x=$3,y=$4,attack_at='epoch',dir='up' where character_id=$1",[cid,floor,x,y]);
 await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp() where user_id=$1",[uid]);
};
const board=()=>value('select online_adventure_board() value');
const payout=()=>value("select jsonb_build_array(c.gold,c.inventory,c.equipment,c.adventure_xp) value from online_characters c where id=$1",[cid]);
const drops=()=>value("select coalesce(jsonb_agg(to_jsonb(d) order by id),'[]') value from online_adventure_loot d where room_id=$1",[room]);

try{
 await db.query('insert into auth.users values($1)',[uid]);
 await login(uid);
 cid=(await rpc('create_character',{name:'Replay Test',gender:'male'})).characters[0].id;
 await rpc('join',{character_id:cid});
 await db.query("update online_presence set x=4,y=10 where user_id=$1",[uid]);
 room=(await rpc('room_board_create',{name:'Old Completed Room'})).adventure.id;
 await db.query("update online_profiles set super_account=true where user_id=$1",[uid]);
 const allDepths=['entry','depth2','depth3','depth4','depth5','boss'];
 const clearedAt=Date.now()-60_000;
 const previous=[];
 for(const [index,name] of labels.entries()){
  const cfg=await layout(name),boss=cfg.boss?.id?cfg.boss:cfg.enemies.find(e=>e.id===bossIds[index]);
  assert.equal(boss.id,bossIds[index]);
  const body={...boss,hp:0};
  const saved={...(await state(name)),stairs:true,bossEncounter:{phase:'cleared',at:clearedAt},enemies:[body],telegraphs:[],
   personalChests:{[cid]:[name?name+'_reward':'treasury']}};
  if(!name){saved.discovered=allDepths;saved.brokenFloors=[{x:50,y:11}];}
  if(name==='snow'){saved.snowGateOpen=true;saved.snowCore=true;}
  if(index>=2){saved[name+'GateOpen']=true;saved[name+'MidbossDown']=true;}
  if(name==='dark'){saved.darkBossPhase=3;saved.darkEclipsesDone=3;saved.darkBraziers={east:clearedAt};}
  await save(name,saved);
  previous.push({cfg,boss,saved});
 }
 await db.query("update online_adventure_rooms set status='cleared' where id=$1",[room]);
 await db.query("insert into online_adventure_loot(room_id,floor,x,y,kind,category) values($1,3,33,6,'potion','item')",[room]);
 await db.exec(await readFile('supabase/migrations/'+migration,'utf8'));
 assert.deepEqual(await value('select jsonb_agg(floor order by floor) value from online_room_boss_clears where room_id=$1',[room]),[1,2,3,4,5]);
 const freshDark=await value('select online_dark_state(gen_random_uuid()) value');
 await db.exec("create or replace function public.online_spirit_drop_roll() returns double precision language sql volatile as $$ select 0::double precision $$");

 const originalItems=await drops(),originalPayout=await payout();
 for(const [index,name] of labels.entries()){
  const floor=index+1,{cfg,boss,saved}=previous[index];
  const spawn=cfg.spawn??{x:35,y:64};
  const untouched=await Promise.all(labels.filter(other=>other!==name).map(state));
  await place(floor,spawn.x,spawn.y);
  const moved=await rpc('boss_test_warp');
  const waiting=moved.adventure.snapshot;
  assert.equal(waiting.bossEncounter.phase,'waiting');
  assert.equal(waiting.bossReplay,true);
  assert.equal(waiting.stairs,false);
  assert(!waiting.enemies.some(e=>e.id===boss.id&&e.hp>0));
  assert.deepEqual(waiting.personalChests,saved.personalChests,'opened personal chests persist');
  if(name==='dark'){
   assert.equal((await board()).own.completed,true,'board remains completed while final boss is reset');
   assert.equal(waiting.darkBossPhase,freshDark.darkBossPhase);
   assert.equal(waiting.darkEclipsesDone,freshDark.darkEclipsesDone);
   assert.deepEqual(waiting.darkBraziers,freshDark.darkBraziers);
  }

  const pad=floor===1?cfg.boss.pads[0]:floor===2?{x:35,y:22}:cfg.bossPad;
  assert(pad);
  await place(floor,pad.x,pad.y+1);
  const stepped=await value('select online_dungeon_walk($1::jsonb) value',[JSON.stringify({
   roomId:room,floor,session:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa'+floor,sequence:1,
   bossWarpRevision:moved.adventure.bossWarpRevision,steps:[pad],
  })]);
  assert.equal(stepped.ack.accepted,1,'player steps onto the regular start panel at floor '+floor);
  assert.equal(stepped.snapshot.bossEncounter.phase,'opening','regular opening starts at floor '+floor);
  if(name==='dark'){
   assert.equal(stepped.snapshot.darkBossPhase,freshDark.darkBossPhase);
   assert.equal(stepped.snapshot.darkEclipsesDone,freshDark.darkEclipsesDone);
  }
  let changed=await state(name);
  changed={...changed,realtimeAt:Date.now()-5000,
   bossEncounter:{...changed.bossEncounter,at:Date.now()-20_000}};
  await save(name,changed);
  const spawned=await value('select online_combat_pulse() value');
  assert.equal(spawned.snapshot.bossEncounter.phase,'battle','opening advances to the regular battle start at floor '+floor);
  const enemy=spawned.snapshot.enemies.find(e=>e.id===boss.id);
  assert.equal(enemy?.hp,boss.max,'spawn starts at full boss HP');
  if(name==='dark'){
   assert.equal(spawned.snapshot.darkBossPhase,freshDark.darkBossPhase);
   assert.equal(spawned.snapshot.darkEclipsesDone,freshDark.darkEclipsesDone);
   assert(!spawned.snapshot.telegraphs.some(warning=>warning.kind==='eclipse'));
   assert.equal(await value('select online_dark_damage_limit($1::jsonb,$2::jsonb,$3) value',
    [JSON.stringify(spawned.snapshot),JSON.stringify(enemy),enemy.hp]),enemy.hp-Math.ceil(enemy.max*2/3));
  }
  if(floor<=2){
   const retainer=spawned.snapshot.enemies.find(e=>e.retainer);
   assert(retainer,'replay uses the normal retainer encounter');
   await db.query('select online_floor_kill($1,$2,$3,$4::jsonb)',[room,floor,cid,JSON.stringify({...retainer,hp:0})]);
   assert.deepEqual(await payout(),originalPayout,'freshly spawned replay retainers cannot pay again');
   assert.deepEqual(await drops(),originalItems);
  }

  const fought={...spawned.snapshot,telegraphs:[],
   enemies:spawned.snapshot.enemies.map(e=>e.id===boss.id?{...e,hp:1,nextAttackAt:Date.now()+60_000,nextMoveAt:Date.now()+60_000}:e),
   bossEncounter:{phase:'battle',at:Date.now()-5000,participants:[cid],smashCount:2}};
  if(name==='dark'){fought.darkBossPhase=3;fought.darkEclipsesDone=3;}
  await save(name,fought);
  await place(floor,enemy.x,enemy.y+1);
  const killed=await rpc('attack',{dir:'up'});
  assert.equal(killed.adventure.snapshot.enemies.find(e=>e.id===boss.id)?.hp,0,'normal attack kills replayed boss at floor '+floor);
  assert.equal(killed.adventure.snapshot.stairs,true);
  assert.equal(killed.adventure.snapshot.bossEncounter.phase,'cleared');
  assert.deepEqual(await payout(),originalPayout,'a replay awards no gold, items or XP');
  assert.deepEqual(await drops(),originalItems,'existing ground drops stay available, no new loot from replay');
  assert.deepEqual(await Promise.all(labels.filter(other=>other!==name).map(state)),untouched,
   'other floors and their bosses are not changed');
 }
 assert.equal(await value('select count(*)::int value from online_spirit_reservations'),0,'even a winning roll is not performed on replay');
 assert.deepEqual((await state(null)).discovered,allDepths);
 assert.equal(await value("select has_function_privilege('authenticated','public.online_rearm_boss_for_test(uuid,int,jsonb)','execute') value"),false);
 console.log('PASS pre-existing saved clears on floors 1–5 restart from the normal panels without resetting progress or paying rewards');
}catch(error){
 console.error(error.message,(error.where??'').split('\n').slice(0,5).join('\n'),
  error.stack?.split('\n').find(line=>line.includes('test-super-boss-replay')));
 process.exitCode=1;
}finally{await db.close();}
