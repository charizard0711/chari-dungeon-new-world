import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';

const migration='202612020006_online_spirit_damage.sql';
const {db,login,rpc}=await makeHousingDb({before:migration});
const query=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.v;
const weakness={fire:'water',water:'thunder',thunder:'wind',wind:'ice',ice:'fire',light:'dark',dark:'light'};
const frozen=9999999999999;
const uid='10000000-0000-4000-8000-000000000000';

try{
 await db.exec(await readFile('supabase/migrations/'+migration,'utf8'));
 const testElements=[...Object.keys(weakness),null,'physical','unknown'];
 for(const spirit of testElements) for(const attack of testElements){
  const expected=Object.hasOwn(weakness,spirit)&&attack===spirit?2:attack===weakness[spirit]?60:20;
  assert.equal(await query('select online_spirit_damage(20,$1,$2) v',[spirit,attack]),expected,
   `${spirit} hit by ${attack}`);
 }
 assert.equal(await query("select online_spirit_damage(0,'fire','water') v"),0);
 assert.equal(await query("select online_spirit_damage(1,'fire','fire') v"),1);
 assert.equal(await query("select online_spirit_damage(15,'fire','fire') v"),2);
 assert.equal(await query("select has_function_privilege('authenticated','online_spirit_damage(int,text,text)','execute') v"),false);

 await db.query('insert into auth.users values($1)',[uid]);
 await login(uid);
 const cid=(await rpc('create_character',{name:'SpiritDamage',gender:'male'})).characters[0].id;
 await rpc('join',{character_id:cid});
 await db.query('update online_presence set x=4,y=10 where character_id=$1',[cid]);
 const rid=(await rpc('room_board_create',{name:'SpiritDamage'})).adventure.id;
 const reset=async(spirit,invulnerable=false)=>{
  await db.query(`update online_characters set hp=95,spirit_element=$2,
   invulnerable_until=case when $3 then clock_timestamp()+interval '1 minute' end where id=$1`,[cid,spirit,invulnerable]);
  await db.query("update online_presence set location='dungeon',seen_at=clock_timestamp() where character_id=$1",[cid]);
 };
 const hp=()=>query('select hp v from online_characters where id=$1',[cid]);
 const place=(floor,x,y)=>db.query('update online_adventure_members set floor=$2,x=$3,y=$4,rail_trip=null where character_id=$1',[cid,floor,x,y]);
 const floor1=await query('select snapshot v from online_adventure_rooms where id=$1',[rid]);
 const floor1Config=await query("select data v from online_adventure_config where id='floor1'");
 const base=20+await query('select online_adventure_defence($1) v',[cid]);
 const source='spirit-damage-check';
 const buildEnemy=(key,x,y,nextAttackAt=frozen)=>({id:source,key,name:key,x,y,atk:base,def:0,
  hp:50,max:50,dir:'left',nextMoveAt:frozen,nextAttackAt,nextAreaAt:frozen,attackIntervalMs:900,moveIntervalMs:450});
 const save=(name,state)=>name==='adventure'
  ?db.query("update online_adventure_rooms set status='active',snapshot=$2 where id=$1",[rid,JSON.stringify({...floor1,...state})])
  :db.query(`select online_${name}_save($1,online_${name}_state($1)||$2::jsonb)`,[rid,JSON.stringify(state)]);
 const tick=name=>db.query(`select online_${name}_tick($1)`,[rid]);

 await place(1,49,76);
 for(const [key,spirit,expected] of [['m_mush','fire',93],['m_jelly','fire',35],['boss_vesper','fire',75],['m_mush',null,75]]){
  await reset(spirit);
  const state={...floor1,enemies:[buildEnemy(key,50,76,0)],telegraphs:[]};
  await db.query('select online_enemy_step_cached($1,$2,$3,$4,$5)',
   [rid,source,cid,JSON.stringify(state),JSON.stringify(floor1Config)]);
  assert.equal(await hp(),expected,`floor 1 direct ${key} / ${spirit}`);
 }

 await place(2,42,38);
 await reset('ice');
 await save('snow',{enemies:[buildEnemy('snow_wolf',43,38,0)],telegraphs:[],
  realtimeAt:Date.now()-160,bossEncounter:{phase:'waiting'},windAt:frozen});
 await tick('snow');
 assert.equal(await hp(),93,'floor 2 direct matching affinity');

 const encounters=[
  ['adventure',49,76,'m_jelly','hit','water','fire'],
  ['snow',42,38,'snow_wolf','hit','ice','wind'],
  ['magma',33,39,'magma_bat','magma','fire','ice'],
  ['storm',33,36,'storm_wisp','lightning','thunder','water'],
  ['dark',35,44,'dark_wraith','dark','dark','light'],
 ];
 for(const [index,[name,x,y,key,kind,element,weakSpirit]] of encounters.entries()){
  await place(index+1,x,y);
  const damageCases=[[element,{},false,93],[weakSpirit,{},false,35],
   [element,{element:null},false,75],[null,{},false,75],[element,{},true,95]];
  for(const [spirit,override,invulnerable,expected] of damageCases){
   await reset(spirit,invulnerable);
   const now=Date.now();
   const warning={id:source,source,kind,damage:base,remaining:2,castAt:now-300,
    resolvesAt:now-10,tiles:[{x,y}],...override};
   await save(name,{enemies:[buildEnemy(key,x+1,y)],telegraphs:[warning],realtimeAt:now-160,
    bossEncounter:{phase:'waiting',at:now-1000}});
   await tick(name);
   assert.equal(await hp(),expected,`${name} warning / ${spirit} / ${JSON.stringify(override)} / ${invulnerable}`);
  }
 }
 await db.exec(`create or replace function public.online_adventure_now_ms() returns bigint
  language sql stable security definer set search_path=public,pg_temp as $$
  select current_setting('test.spirit_time')::bigint$$`);
 let sequence=0;
 const session='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 for(const [name,floor,period,resistant,vulnerable] of [['storm',4,4400,'thunder','water'],['dark',5,5200,'dark','light']]){
  const layout=await query(`select online_${name}_plan() v`);
  const hazard=layout.hazards[0];
  const approach=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>[hazard.x+dx,hazard.y+dy])
   .find(([x,y])=>!['#','M','R'].includes(layout.rows[y]?.[x])&&!layout.props.some(prop=>prop.x===x&&prop.y===y));
  assert(approach);
  const now=Math.floor(Date.now()/period)*period+500;
  await db.query("select set_config('test.spirit_time',$1,false)",[String(now)]);
  for(const [spirit,startHp,expected] of [[resistant,95,94],[vulnerable,2,1]]){
   await place(floor,...approach);
   await reset(spirit);
   await db.query('update online_characters set hp=$2 where id=$1',[cid,startHp]);
   await db.query("update online_presence set moved_at='epoch' where character_id=$1",[cid]);
   await save(name,{realtimeAt:now,enemies:[],[`${name}Shocks`]:{}});
   const packet=await query('select online_dungeon_walk($1) v',
    [JSON.stringify({session,sequence:++sequence,roomId:rid,floor,steps:[hazard]})]);
   assert.equal(packet.ack.accepted,1);
   assert.equal(packet.hp,expected,`${name} hazard / ${spirit}`);
  }
 }
 console.log('PASS spirit damage matrix, direct strikes, warnings and elemental hazards');
}finally{await db.close();}
