import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {existsSync} from 'node:fs';
import {tsImport} from 'tsx/esm/api';
import {makeHousingDb} from './housing-test-db.mjs';
const {WEAPON_DEFS}=await tsImport('../src/data.ts',import.meta.url);
const {gear}=await tsImport('../src/online/moonlit/gear.js',import.meta.url);
const {moonAsset}=await tsImport('../src/online/moonlit/assets.ts',import.meta.url);
const {db,login,rpc}=await makeHousingDb();
try{
 const rows=(await db.query("select * from online_catalog where category='weapon'")).rows;
 assert.equal(rows.length,133);
 assert.equal(new Set(rows.map(w=>w.weapon_type+':'+w.grade)).size,63);
 assert.equal(WEAPON_DEFS.length,rows.length);
 const user=randomUUID();
 await db.query('insert into auth.users values($1)',[user]);
 await login(user);
 const id=(await rpc('create_character',{name:'Progression',gender:'female'})).characters[0].id;
 await rpc('join',{character_id:id});
 await db.query('update online_profiles set super_account=true where user_id=$1',[user]);
 await db.query('update online_characters set catalog_unlocked=true where id=$1',[id]);
 for(const w of WEAPON_DEFS){
  const row=rows.find(r=>r.key===w.key),art=gear.weapon.find(r=>r.key===w.key);
  assert.deepEqual([row.grade,row.attack_min,row.attack_max,row.element,row.weapon_type,art.grade],
   [w.grade,w.atkMin,w.atkMax,w.element??null,w.weaponType,w.grade],w.key);
  assert.ok(row.skill);
  if(['D','C'].includes(row.grade))assert.ok(!row.element&&!w.passive);
  for(const starred of [false,true]){
   assert.ok(existsSync('public/'+moonAsset('./gear/'+(starred?art.starIcon:art.icon))),w.key);
   if(!w.key.startsWith('w_forged_'))continue;
   const key=(starred?'star_':'')+w.key;
   const item=(await rpc('claim_item',{key:w.key,starred})).active.instances.weapon.find(i=>i.key===key);
   assert.ok(item.passive);
   const equipped=await rpc('equip',{slot:'weapon',key,instanceId:item.id,equipped:true});
   assert.equal(equipped.active.gear.weapon_key,key);
  }
 }
 const loot=(await db.query(`select f,(online_weapon_reward(f,n%2=0)).grade g
  from generate_series(1,30) f cross join generate_series(1,100)n`)).rows;
 for(const {f,g} of loot)assert.ok((f<=3?['D','C','B']:f<=6?['C','B','A']:f<=10?['B','A','S']:f<=15?['A','S','SS']:f<=25?['S','SS','SSS']:['SS','SSS']).includes(g));
 console.log('PASS 133 weapons, 63 grade/type pairs, both finishes, 36 equips and 3000 floor rolls');
}finally{await db.close()}