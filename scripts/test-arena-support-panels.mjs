import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';

const migration='202612030003_online_arena_support_panels.sql';
const {db,login,rpc}=await makeHousingDb({before:migration});
const users=[randomUUID(),randomUUID()];
const characters=[];
const themes=['magma','storm','dark'];
const value=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.value;
let room;
const fresh=theme=>value(`select online_${theme}_state(gen_random_uuid()) value`);
const saved=theme=>value(`select online_${theme}_state($1) value`,[room]);
const save=(theme,state)=>db.query(`select online_${theme}_save($1,$2::jsonb)`,[room,JSON.stringify(state)]);
const step=async(index,floor,panel)=>{
 const id=characters[index];
 await login(users[index]);
 await db.query("update online_adventure_members set floor=$2,x=$3,y=$4,dir='up' where character_id=$1",
  [id,floor,panel.x,panel.y+1]);
 await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp() where character_id=$1",[id]);
 const result=await value('select online_dungeon_walk($1::jsonb) value',[JSON.stringify({
  roomId:room,floor,session:randomUUID(),sequence:1,steps:[{x:panel.x,y:panel.y}],
 })]);
 assert.equal(result.ack.accepted,1,'can walk onto '+panel.id);
 return result.snapshot;
};
const rate=(id,stat)=>value('select online_panel_rate($1,$2)::float value',[id,stat]);

try{
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  characters.push((await rpc('create_character',{name:'Support'+i,gender:'male'})).characters[0].id);
  await rpc('join',{character_id:characters[i]});
  await db.query('update online_presence set x=4,y=10 where user_id=$1',[uid]);
  if(i===0)room=(await rpc('room_create',{name:'Support Panels'})).adventure.id;
  else await rpc('room_join',{room_id:room});
 }
 const original=Object.fromEntries(await Promise.all(themes.map(async theme=>[theme,{
  ...await fresh(theme),[theme+'GateOpen']:true,[theme+'MidbossDown']:true,
  personalChests:{[characters[0]]:[theme+'_reward']},
 }])));
 for(const theme of themes)await save(theme,original[theme]);
 await db.exec(await readFile('supabase/migrations/'+migration,'utf8'));

 for(const [index,theme] of themes.entries()){
  const floor=index+3;
  const client=JSON.parse(await readFile(`src/online/adventure/floor${floor}-${theme}.json`,'utf8'));
  const plan=await value(`select online_${theme}_plan() value`);
  assert.deepEqual(plan.effectPanels,client.effectPanels,'server and client panel layouts match');
  const ready=await saved(theme);
  assert.deepEqual(ready,{...original[theme],effectPanels:plan.effectPanels},'backfill only adds panels');
  assert.deepEqual((await fresh(theme)).effectPanels,plan.effectPanels);
  const [heal,attack,defense]=['heal','attack','defense'].map(kind=>
   plan.effectPanels.find(p=>p.id===`${theme}_panel_arena_${kind}`));
  for(const panel of [heal,attack,defense]){
   assert.equal(plan.rows[panel.y][panel.x],'A');
   assert.notDeepEqual({x:panel.x,y:panel.y},plan.bossPad);
  }
  const boss={...plan.boss,nextMoveAt:9999999999999,nextAttackAt:9999999999999};
  await save(theme,{...ready,bossEncounter:{phase:'battle',at:Date.now()-3000},enemies:[boss]});
  await db.query('update online_characters set hp=50 where id=$1',[characters[0]]);
  let state=await step(0,floor,heal);
  assert.equal(await value('select hp value from online_characters where id=$1',[characters[0]]),75);
  assert.deepEqual(state.panelHealUsed[characters[0]],[heal.id]);
  state=await step(0,floor,attack);
  assert.equal(state.panelBuffs[characters[0]].attack_up.rate,1.2);
  assert.equal(await rate(characters[0],'attack'),1.2);
  state=await step(0,floor,attack);
  assert.deepEqual(state.panelBuffUsed[characters[0]],[attack.id],'cannot stack or consume an effect twice');
  state=await step(0,floor,defense);
  assert.equal(await rate(characters[0],'defense'),1.2);
  await step(0,floor,heal); // Free the attack tile for the other character.
  state=await step(1,floor,attack);
  assert.deepEqual(state.panelBuffUsed[characters[1]],[attack.id],'another player can take the same panel');
  assert.equal(await rate(characters[1],'defense'),1);

  const defeated=await value(`select online_${theme}_after_kill($1::jsonb,$2::jsonb,$3::bigint) value`,
   [JSON.stringify(state),JSON.stringify({...boss,hp:0}),Date.now()]);
  assert.equal(defeated.panelBuffs,undefined);
  assert.deepEqual(defeated.panelBuffUsed,state.panelBuffUsed);
  await save(theme,defeated);
  assert.equal(await rate(characters[0],'attack'),1);
 }
 console.log('PASS arena recovery, attack and defence panels, per-player use, clear expiry, and unchanged saved state on floors 3–5');
}catch(error){
 console.error(error.message,(error.where??'').split('\n').slice(0,5).join('\n'),
  error.stack?.split('\n').find(line=>line.includes('test-arena-support-panels')));
 process.exitCode=1;
}finally{await db.close();}
