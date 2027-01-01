// Runs against a fresh in-memory database. The deterministic rolls below never touch a live server.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto'
import {makeHousingDb} from './housing-test-db.mjs'
import {expeditionSpecialties} from './expedition-specialties.mjs'

const {db,login,rpc}=await makeHousingDb({extensions:{pgcrypto}})
const q=async (sql,params=[]) => (await db.query(sql,params)).rows
const scalar=async (...args) => Object.values((await q(...args))[0])[0]
const migrate=async name => db.exec(await readFile('server/'+name+'.sql','utf8'))
const definition=name=>scalar('select pg_get_functiondef($1::regprocedure)',[name])
const seed=['towns','aquabelle','aquabelle-market','town-layouts','adventure-refresh','party-passage','villages',
 'cooldown','village-expansion','ramil','jelly-split',...(process.env.ZERO_TEST_ORIGINAL_CLOCK?[]:['attack-motion']),
 'entry-rock','entry-rock-owner','combat-pace','stone-hall','entry-camp','mastery','six-book','six-combat','common-skills',
 'skill-books','open-skills','skill-drink','skill-aim','arc-slash','arsenal','astral-gate','floor-one-specialties',
 'nox-defense','whitepeak','arc50','arc100','arc-zero','expeditions']

// Expected bands and cumulative cutoffs, independent of the distribution generator.
function distribution(f,role){
 const boss=role==='boss'
 if(f<=6)return [['C','B','A'],[.55,boss ? .90:role==='elite' ? .94 : .98,1]]
 if(f<=10)return [['B','A','S'],[.55,boss ? .90 : .98,1]]
 if(f<=15)return [['A','S','SS'],[.55,boss ? .92 : .985,1]]
 if(f<=25)return [['S','SS','SSS'],[.65,boss ? .99 : .999,1]]
 const index=f<=50?0:f<=75?1:f<=99?2:3
 return [['SS','SSS'],[(boss?[.97,.96,.95,.94]:[.995,.99,.985,.98])[index],1]]
}
try{
 for(const file of seed)await migrate(file)
 // Production may run the game under a different owner than migrations.
 await db.exec(`
  create role expedition_game nologin;
  alter function online_floor_kill(uuid,int,uuid,jsonb) owner to expedition_game;
  grant usage on schema public to expedition_game;
  alter table online_catalog owner to expedition_game;
  grant execute on function online_area_boss_id(integer) to expedition_game;
 `)

 const uid=randomUUID()
 await q("insert into auth.users values($1)",[uid])
 await login(uid)
 const cid=(await rpc('create_character',{name:'DropTest',gender:'male'})).characters[0].id
 await rpc('join',{character_id:cid})
 const rid=(await rpc('room_create',{name:'DropTest'})).adventure.id
 const instances=()=>scalar('select instances from online_characters where id=$1',[cid])
 const give=key=>q("select online_give_equipment($1,$2,true)",[cid,key])
 // Exact same starred key already owned before patching must never acquire the badge.
 await give('w_wind_sss')
 const original=await instances()
 await migrate('expedition-specialties')
 await migrate('expedition-specialties')
 assert.deepEqual(await instances(),original)
 await db.exec('set role expedition_game')
 assert.equal(await scalar("select zero_expedition_specialty(100,'origin_guard',0,0) is not null"),true)
 assert.equal(await scalar("select (zero_expedition_boss_gear(100,c,0)).grade from online_catalog c where key='gloves_chain'"),'SS')
 await db.exec('reset role')
 const plans=await q(`select substring(id from 6)::int f,data->'enemies' mobs,data->'boss' boss,data->'minions' helpers
  from online_adventure_config where id~'^floor[0-9]+$' order by f`)
 const plan=new Map(plans.map(p=>[p.f,p]))
 const deep=plans.filter(({f})=>f>=4)
 assert.equal(deep.length,98)
 const catalog=new Map((await q('select key,grade,category,weapon_type,gacha_pool from online_catalog')).map(c=>[c.key,c]))
 const drops=await q('select floor,enemy_key,role,family,items,thresholds from zero_expedition_drops')
 const pool=new Map(drops.map(r=>[r.floor+'/'+r.enemy_key,r]))
 const display=JSON.parse(await readFile('src/online/adventure/expeditionDrops.json','utf8')).filter(d=>d.floor>=4)
 assert.equal(display.length,drops.length)
 for(const {enemyKey,...row} of display){
  const id=row.floor+'/'+enemyKey
  assert.deepEqual(pool.get(id),{...row,enemy_key:enemyKey},'client/DB mismatch '+id)
 }
 let spawns=0
 for(const {f,mobs,boss} of deep){
  const active=new Set()
  for(const e of [...mobs,boss]){
   const id=f+'/'+e.key
   const row=pool.get(id)
   assert(row,'No pool for '+id+' '+e.name)
   const role=e===boss?'boss':e.elite?'elite':'mob'
   assert.equal(row.role,role,id)
   if(e!==boss)spawns++
   if(active.has(e.key))continue
   active.add(e.key)
   assert.equal(row.family,expeditionSpecialties[f][e.key],id)
   const [grades,cutoffs]=distribution(f,role)
   assert.deepEqual(row.thresholds,cutoffs,id)
   assert.deepEqual(row.items.map(key=>{
    const item=catalog.get(key)
    assert(item?.gacha_pool,'Unavailable item '+id+' '+key)
    if(role==='boss')assert.equal(item.category,'weapon',id)
    const family=key.startsWith('w_hammer_')?'hammer':item.category==='weapon'?item.weapon_type:item.category
    assert.equal(family,row.family,id+' '+key)
    return item.grade
   }),grades,id)
  }
  assert.deepEqual(active,new Set(Object.keys(expeditionSpecialties[f])),f+'F')
 }
 assert.equal(drops.length,299)
 assert.deepEqual(drops.filter(d=>d.role==='elite').map(d=>d.enemy_key).sort(),['dark_warden','storm_conductor'])
 // Probe both sides of *every* tier boundary and the exact 95% source boundary.
 assert.deepEqual(await q(`select floor,enemy_key,n from zero_expedition_drops
  cross join lateral generate_subscripts(items,1) n
  where zero_expedition_specialty(floor,enemy_key,0,coalesce(thresholds[n-1],0)) is distinct from items[n]
     or zero_expedition_specialty(floor,enemy_key,.949999,thresholds[n]-.000001) is distinct from items[n]
     or zero_expedition_specialty(floor,enemy_key,.95,thresholds[n]-.000001) is not null`),[])
 assert.equal(await scalar("select zero_expedition_specialty(20,'unknown',0,0)"),null)
 for(const client of ['anon','authenticated']){
  assert.equal(await scalar("select has_table_privilege($1,'zero_expedition_drops','select,insert,update,delete,truncate')",[client]),false)
  for(const fn of ['zero_expedition_specialty(int,text,float8,float8)','zero_expedition_boss_gear(int,online_catalog,float8)']){
   assert.equal(await scalar("select has_function_privilege($1,$2,'execute')",[client,fn]),false)
  }
 }
 console.log('PASS migration replay, grants, client parity, 95/5, grades and equipment for',spawns,'spawns and 98 bosses')

 // The second chest item may keep an existing weapon or upgrade within its original armor slot.
 const armor=await q(`with slots as (
  select distinct on (category) c from online_catalog c where category in ('boots','gloves','armor','necklace','shield') order by category,key
 ) select f,r,(c).category source,(zero_expedition_boss_gear(f,c,r)).key as k
  from slots cross join generate_series(4,101) f cross join unnest(array[0,.58,.95,.999999]::float8[]) r`)
 assert.equal(armor.length,98*5*4)
 for(const {f,r,source,k} of armor){
  const item=catalog.get(k)
  assert(item?.gacha_pool,k)
  assert.equal(item.category,source)
  const [grades,cutoffs]=distribution(f,'boss')
  assert.equal(item.grade,grades[cutoffs.findIndex(p=>p>r)],f+'F '+source)
 }
 assert.equal(await scalar("select (zero_expedition_boss_gear(100,c,.99)).key from online_catalog c where key='w_iron_dagger'"),'w_iron_dagger')
 console.log('PASS boss bonus armor scaling across all floors and slots')
 const killSql=await definition('online_floor_kill(uuid,int,uuid,jsonb)')
 const chestSql=await definition('online_roll_boss_chest_loot(int,boolean)')
 const kill=async(f,e)=>{
  await q('delete from online_adventure_loot where room_id=$1',[rid])
  await q('select online_floor_kill($1,$2,$3,$4::jsonb)',[rid,f,cid,JSON.stringify(e)])
  return q('select kind,category from online_adventure_loot where room_id=$1',[rid])
 }
 const equipment=loot=>loot.filter(e=>e.category!=='item').map(e=>e.kind)
 const chestRoll=(f,full)=>scalar('select online_roll_boss_chest_loot($1,$2)',[f,full])
 const claim=f=>scalar('select reward_loot from online_boss_chest_claims where room_id=$1 and character_id=$2 and floor=$3',[rid,cid,f])
 const force=async(source,tier,common)=>{
  for(const sql of [killSql,chestSql]){
   const forced=sql.replace(/random\(\)\s*,\s*random\(\)/g,source+','+tier)
   assert.notEqual(forced,sql,'no specialty roll hook')
   await db.exec(forced.replaceAll('random()',String(common)))
  }
 }
 // Keep all injected rolls inside a disposable transaction. Everything else
 // (catalog lookup, tier selection, XP, ground loot and claims) is real SQL.
 await db.exec('begin')
 await force(0,0,0)
 for(const [f,key,expected] of [[1,'m_jelly','gloves_leather'],[2,'snow_wolf','boots_weave_light_c'],[3,'magma_bat','n_wine']]){
  const e=plan.get(f).mobs.find(m=>m.key===key)
  assert.deepEqual(equipment(await kill(f,e)),['star_'+expected])
 }
 const checkBadge=(loot,expected)=>{
  assert(loot.length)
  assert.equal(loot[0].trophyFloor,expected)
  assert(loot.slice(1).every(v=>!('trophyFloor' in v)),'trophy leaked into second slot or items')
 }
 assert.deepEqual(equipment(await chestRoll(3,false)),['star_w_executioner_blade'])
 for(const f of [1,2,3])for(const full of [false,true])checkBadge(await chestRoll(f,full),undefined)
 for(const {f,mobs,boss} of deep){
  for(const e of new Map(mobs.map(m=>[m.key,m])).values()){
   const loot=await kill(f,e)
   assert.deepEqual(equipment(loot),['star_'+pool.get(f+'/'+e.key).items[0]],f+'F '+e.key)
   assert(loot.some(x=>x.category==='item'))
  }
  const expected='star_'+pool.get(f+'/'+boss.key).items[0]
  const single=await chestRoll(f,false)
  checkBadge(single,f)
  assert.deepEqual(equipment(single),[expected])
  const bundle=await chestRoll(f,true)
  checkBadge(bundle,f)
  assert.equal(bundle.length,4)
  assert.equal(bundle[0].kind,expected)
  assert.equal(equipment(bundle).length,2)
  assert(equipment(bundle).every(k=>k.startsWith('star_')))
 }
 const {mobs,helpers}=plan.get(101)
 assert.deepEqual(await kill(101,helpers.find(e=>e.escort)),[])
 assert.deepEqual(equipment(await kill(101,{...mobs[0],retainer:true})),[])
 const first=pool.get('101/'+mobs[0].key).items[0]
 for(const [roll,expected] of [[.009999,['star_'+first]],[.01,[first]],[.099999,[first]],[.10,[]]]){
  await force(0,0,roll)
  assert.deepEqual(equipment(await kill(101,mobs[0])),expected,'ordinary gear and star boundaries '+roll)
 }
 await force(.949999,.999999,.5)
 for(const f of [4,5]){
  const elite=plan.get(f).mobs.find(e=>e.elite)
  assert.deepEqual(equipment(await kill(f,elite)),[pool.get(f+'/'+elite.key).items.at(-1)])
 }
 console.log('PASS actual kills for all species, elite guarantees, escorts, retainers, early floors, stars and consumables')

 const normal=plan.get(20).boss
 await kill(20,{...normal,hp:0})
 const regular=await claim(20)
 checkBadge(regular,20)
 assert.equal(regular[0].kind,pool.get('20/'+normal.key).items.at(-1))
 assert(regular.every(x=>!x.kind.startsWith('star_')))
 const f=100,boss={...plan.get(f).boss,hp:0,prismatic:true}
 const save=replay=>q('select online_element_save($1,$2,$3)',[rid,f,JSON.stringify({
  stairs:true,bossReplay:replay,bossEncounter:{phase:'cleared'},enemies:[boss]
 })])
 const collect=()=>scalar('select online_boss_chest_collect($1,online_boss_chest_id($2))',[uid,f])
 await q('update online_adventure_members set floor=$2,x=$3,y=$4 where character_id=$1',[cid,f,boss.x,boss.y+1])
 // Make the bonus slot grant exactly the same weapon as the first slot.
 // The chest now has two equal starred keys, and the character has a third.
 const trophy=pool.get('100/'+boss.key).items.at(-1)
 assert.equal(trophy,'w_wind_sss')
 await db.exec(`create or replace function online_ranked_reward(f integer,previous_item online_catalog,boss boolean)
   returns online_catalog language sql as $test$ select * from online_catalog where key='w_wind_sss' $test$`)
 await save(false)
 assert.deepEqual(await kill(f,boss),[],'boss rewards belong in the personal chest')
 const reserved=await claim(f)
 checkBadge(reserved,f)
 assert.deepEqual(equipment(reserved),['star_'+trophy,'star_'+trophy])
 assert.equal(reserved.length,3)
 assert(reserved.every(x=>x.kind.startsWith('star_')===(x.category!=='item')))
 // A duplicate attack must not change the already rolled rewards.
 await force(0,0,.5)
 await kill(f,boss)
 assert.deepEqual(await claim(f),reserved)
 // Simulate a removed copy with stale metadata before the grant. The new weapon needs its own ID.
 const stale=randomUUID()
 await q("update online_characters set instances=jsonb_set(instances,'{weapon}',(instances->'weapon')||$2::jsonb) where id=$1",
   [cid,JSON.stringify({...original.weapon.at(-1),id:stale,plus:50,trophyFloor:66})])
 assert.deepEqual((await collect()).slice(0,reserved.length),reserved)
 const received=await instances()
 const before=original.weapon.length
 assert.deepEqual(received.weapon.slice(0,before),original.weapon)
 const granted=received.weapon.slice(before)
 assert.equal(granted.length,2)
 assert.equal(granted[0].trophyFloor,100)
 assert.equal(granted[1].trophyFloor,undefined)
 assert(!received.weapon.some(w=>w.id===stale))
 const badgeId=granted[0].id
 const verifyBadge=async()=>{
  const current=await instances()
  assert.equal(new Set(current.weapon.map(w=>w.id)).size,current.weapon.length)
  assert.deepEqual(current.weapon.filter(w=>'trophyFloor' in w).map(w=>w.id),[badgeId])
  assert.deepEqual(current.weapon.slice(0,received.weapon.length),received.weapon)
 }
 await give(trophy)
 assert.equal((await instances()).weapon.length,before+3)
 await verifyBadge()
 for(let i=0;i<2;i++){
  await q('select online_rebuild_instances($1)',[cid])
  await verifyBadge()
 }
 await db.exec('savepoint duplicate_claim')
 await assert.rejects(collect(),/開封済み/)
 await db.exec('rollback to savepoint duplicate_claim')
 await save(true)
 await kill(f,boss)
 assert.deepEqual(await collect(),[],'replay must not farm another personal chest')
 await verifyBadge()
 console.log('PASS isolated trophy ID, identical old/bonus/new weapons, two rebuilds')
 console.log('PASS F20 normal and F100 prismatic boss personal chest, no reroll or replay rewards')

 // Sentinels prove the old pools are still called on a 5% roll, and never
 // replace an already-picked specialty. Give the second slot armor on every trial.
 await db.exec(`
  create or replace function online_ranked_reward(f integer,previous_item online_catalog,boss boolean)
    returns online_catalog language sql as $test$ select * from online_catalog where key='gloves_chain' and previous_item.key is not null $test$;
  create or replace function online_weapon_reward(f integer,boss boolean)
    returns online_catalog language sql as $test$ select * from online_catalog where key='w_iron_dagger' $test$;
 `)
 for(const source of [.949999,.95]){
  await force(source,0,.5)
  for(const {f,mobs,boss} of deep){
   const e={...mobs[0],elite:true}
   const expected=key=>pool.get(f+'/'+key).items[0]
   assert.deepEqual(equipment(await kill(f,e)),[source<.95?expected(e.key):'gloves_chain'])
   const bundle=await chestRoll(f,true)
   checkBadge(bundle,source<.95?f:undefined)
   assert.equal(bundle[0].kind,source<.95?expected(boss.key):'w_iron_dagger')
   assert.equal(bundle[1].category,'gloves')
   assert.equal(catalog.get(bundle[1].kind).grade,distribution(f,'boss')[0][0])
  }
 }
 await db.exec('rollback')
 console.log('PASS 5% legacy branch, boss weapon guarantee and second armor slot')
}finally{await db.close()}
