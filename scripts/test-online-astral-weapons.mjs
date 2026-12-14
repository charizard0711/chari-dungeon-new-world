import assert from 'node:assert/strict';
import {makeHousingDb} from './housing-test-db.mjs';
import {tsImport} from 'tsx/esm/api';
const {WEAPON_DEFS}=await tsImport('../src/data.ts',import.meta.url);
const {db,login,rpc}=await makeHousingDb();
try{
 const all=WEAPON_DEFS.filter(w=>w.grade==='SSS');
 const rows=(await db.query("select * from public.online_catalog where category='weapon' and grade='SSS'")).rows;
 assert.equal(new Set(rows.map(row=>row.weapon_type)).size,9);
 const uid='acceddee-1000-4000-8000-111111111111';
 await db.query('insert into auth.users values($1)',[uid]);
 await login(uid);
 const cid=(await rpc('create_character',{name:'Astral Test',gender:'female'})).characters[0].id;
 await rpc('join',{character_id:cid});
 await db.query('update online_profiles set super_account=true where user_id=$1',[uid]);
 await rpc('redeem_code',{code:'19960711'});
 for(const w of all){
  const row=rows.find(r=>r.key===w.key);
  assert.equal(row.weapon_type,w.weaponType);
  if(w.key.startsWith('w_astral_')){
   assert.ok(row.gacha_pool&&row.skill);
   assert.deepEqual([row.attack_min,row.attack_max],[w.atkMin,w.atkMax]);
  }
  for(const starred of [false,true]){
   const key=(starred?'star_':'')+w.key;
   const claimed=await rpc('claim_item',{key:w.key,starred});
   const item=claimed.active.instances.weapon.find(i=>i.key===key);
   assert.ok(item,key);
   const equipped=await rpc('equip',{slot:'weapon',key,instanceId:item.id,equipped:true});
   assert.equal(equipped.active.gear.weapon_key,key);
  }
 }
 console.log('PASS',all.length,'SSS weapons in both finishes, 9 types.');
}finally{await db.close()}
