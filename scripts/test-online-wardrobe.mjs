import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {tsImport} from 'tsx/esm/api';
import {makeHousingDb} from './housing-test-db.mjs';
const {WOVEN_ARMORS,PLAYER_ARMOR_DEFS}=await tsImport('../src/playerAppearance.ts',import.meta.url);
const {db,rpc,login}=await makeHousingDb();
try{
 const uid=randomUUID();
 await db.query('insert into auth.users values($1)',[uid]);
 await login(uid);
 const id=(await rpc('create_character',{name:'Wardrobe',gender:'female'})).characters[0].id;
 await rpc('join',{character_id:id});
 await db.query('update online_profiles set super_account=true where user_id=$1',[uid]);
 await db.query('update online_characters set catalog_unlocked=true where id=$1',[id]);
 const groups={};
 const speeds={};
 for(const base of WOVEN_ARMORS){
  const def=PLAYER_ARMOR_DEFS[base],key='armor_'+base;
  groups[def.grade]=(groups[def.grade]??0)+1;
  const row=(await db.query("select * from online_catalog where key=$1 and category='armor' and gacha_pool",[key])).rows[0];
  assert.equal(row.grade,def.grade);
  for(const starred of [false,true]){
   const k=(starred?'star_':'')+base;
   const active=(await rpc('claim_item',{key,starred})).active;
   const instance=active.instances.armor.find(x=>x.key===k);
   assert.ok(instance,k);
   const worn=(await rpc('equip',{slot:'armor',instanceId:instance.id,key:k,equipped:true})).active;
   assert.equal(worn.gear.armor_key,k);
   const stats=(await db.query(`select online_woven_style(gear) style,online_equipment_hp(gear) hp,
    online_move_step_ms(id) move,online_character_attack_ms(id) attack from online_characters where id=$1`,[id])).rows[0];
   assert.equal(stats.style,base.split('_')[1]);
   assert.equal(stats.hp,100+def.defBonus*5+(starred?50:0));
   speeds[stats.style]=stats;
  }
 }
 assert.deepEqual(Object.values(groups),[4,4,4,4,4,4,4]);
 assert.ok(speeds.light.move<speeds.heavy.move&&speeds.light.attack<speeds.heavy.attack);
 assert.equal((await db.query("select online_woven_style('{\"armor\":false,\"armor_key\":\"weave_light_b\"}') style")).rows[0].style,null);
 console.log('PASS all 28 wardrobe items, 56 equips, both finishes, HP, speed and unequip.');
} catch(e){console.error(e.message,e.where);process.exitCode=1} finally{await db.close()}
