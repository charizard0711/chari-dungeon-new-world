import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { makeHousingDb } from './housing-test-db.mjs';

const { db, login, rpc } = await makeHousingDb({ extensions: { pgcrypto } });
try {
 for (const migration of ['towns','aquabelle','aquabelle-market','town-layouts','adventure-refresh','party-passage','villages',
  'cooldown','village-expansion','ramil','jelly-split',...(process.env.ZERO_TEST_ORIGINAL_CLOCK?[]:['attack-motion']),
  'entry-rock','entry-rock-owner','combat-pace','stone-hall','entry-camp','mastery','six-book','six-combat','common-skills','skill-books','open-skills','skill-drink','skill-aim','arc-slash','arsenal','astral-gate','floor-one-specialties','floor-one-specialties']) {
  await db.exec(await readFile('server/' + migration + '.sql', 'utf8'));
 }

 const q = async (sql,params=[]) => (await db.query(sql,params)).rows;
 const scalar = async (...args) => Object.values((await q(...args))[0])[0];
 const uid=randomUUID();await q("insert into auth.users values($1)",[uid]);await login(uid);
 const id=(await rpc('create_character',{name:'GearTest',gender:'male'})).characters[0].id;
 await rpc('join',{character_id:id});
 const room=(await rpc('room_create',{name:'GearTest'})).adventure.id;
 const enemies=await scalar("select snapshot->'enemies' from online_adventure_rooms where id=$1",[room]);
 const pools=new Map([
  ['洞窟ゼリー',['gloves_leather','gloves_chain']],
  ['遺跡コウモリ',['boots_weave_light_d','boots_weave_light_c']],
  ['苔の騎士',['armor_weave_heavy_d','armor_weave_heavy_c']],
  ['泉の亡霊',['n_ash','n_jade']],
  ['宝物庫の衛兵',['s_iron_round','s_mirror_silver']],
  ['紅蓮のウィスプ',['w_katana_iron','w_katana_mist','w_katana_fire']],
  ['結晶コウモリ',['w_hunter_bow','w_composite_bow','w_blackwood_bow']],
  ['ランタンマッシュ',['w_iron_dagger','w_shadow_stiletto','w_sawtooth_dirk']],
  ['ミニゼリー',['gloves_weave_light_d','gloves_weave_light_c']],
  ['琥珀鍵の石守',['w_hammer_0','w_hammer_1','w_hammer_2']],
 ]);
 const regular=enemies.filter(e=>!e.boss);
 assert.equal(regular.length,28);
 const mini={...regular.find(e=>e.key==='m_jelly'),id:'m1:mini:1',fragment:true,name:'ミニゼリー'};
 const pick=(e,s,g)=>scalar('select zero_f1_specialty($1::jsonb,$2,$3)',[JSON.stringify(e),s,g]);
 for(const e of [...regular,mini]){
  const pool=pools.get(e.name);
  assert(pool,e.name);
  for(const roll of [0,.59999,.60,.89999,.90,.97999,.98,.99999]){
   const idx=pool.length===2?Number(roll>=.9):Number(roll>=.60)+Number(roll>=.98);
   assert.equal(await pick(e,.94999,roll),pool[idx]);
   assert.equal(await pick(e,.95,roll),null);
  }
 }
 for(const e of [{key:'m_unknown'},{key:'m_bat',name:'other'},...['retainer','boss','escort'].map(k=>({...mini,[k]:true}))])
  assert.equal(await pick(e,0,0),null);

 // Force only the test database's roll inputs. Exercise real kill, star and consumable paths.
 const fn=await scalar("select pg_get_functiondef('online_floor_kill(uuid,int,uuid,jsonb)'::regprocedure)");
 const kill=async(e,floor=1)=>{
  await q('delete from online_adventure_loot where room_id=$1',[room]);
  await q('select online_floor_kill($1,$2,$3,$4::jsonb)',[room,floor,id,JSON.stringify(e)]);
  return q('select kind,category from online_adventure_loot where room_id=$1',[room]);
 };
 const gear=loot=>loot.filter(a=>a.category!=='item').map(a=>a.kind);
 const force=(source,tier,common)=>db.exec(fn
  .replace('zero_f1_specialty(enemy,random(),random())','zero_f1_specialty(enemy,'+source+','+tier+')')
  .replaceAll('random()',String(common)));
 await force(0,.999,0);
 for(const e of [...regular,mini]){
  const loot=await kill(e);
  assert.deepEqual(gear(loot),['star_'+pools.get(e.name).at(-1)]);
  assert(loot.some(a=>a.category==='item'));
 }
 assert.deepEqual(gear(await kill({...mini,retainer:true})),[]);
 await force(0,0,.5);
 assert.deepEqual(gear(await kill(mini)),[]);
 const guardian=regular.find(e=>e.elite);
 assert.deepEqual(gear(await kill(guardian)),['w_hammer_0']);
 assert.equal(gear(await kill(guardian,2)).length,1);
 // A deterministic sentinel for the original ranked reward proves legacy hits
 // take both steps, and a guaranteed weapon specialty bypasses rerolling.
 await db.exec("create or replace function online_ranked_reward(f integer,previous_item online_catalog,boss boolean) returns online_catalog language sql as $$select * from online_catalog where key='gloves_chain' and previous_item.key is not null$$");
 assert.deepEqual(gear(await kill(guardian)),['w_hammer_0']);
 assert.deepEqual(gear(await kill(guardian,2)),['gloves_chain']);
 await force(.95,0,.5);
 assert.deepEqual(gear(await kill(guardian)),['gloves_chain']);
 console.log('PASS: 28 spawns + fragment, all 24 items, 95/5 and tier boundaries, actual kills, stars, consumables, retainers, legacy reroll, second floor and reapply');
}finally{await db.close()}
