import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {tsImport} from 'tsx/esm/api';
import {makeHousingDb} from './housing-test-db.mjs';

const {db,rpc,login}=await makeHousingDb();
try{
 const uid=randomUUID();
 await db.query('insert into auth.users values($1)',[uid]);
 await login(uid);
 const id=(await rpc('create_character',{name:'Wardrobe',gender:'female'})).characters[0].id;
 await rpc('join',{character_id:id});
 await db.query('update online_profiles set super_account=true where user_id=$1',[uid]);
 await db.query('update online_characters set catalog_unlocked=true where id=$1',[id]);
 const {armorSets,activeArmorSet}=await tsImport('../src/armorSets.ts',import.meta.url);
 const {BOOTS_DEFS,GLOVES_DEFS}=await tsImport('../src/townEquipment.ts',import.meta.url);
 assert.equal(armorSets.length,37);
 const slots=['armor','boots','gloves'];
 const stats=async()=> (await db.query('select gear,hp,online_character_hp_max(id) cap, online_armor_set_rank(gear) rank,online_adventure_defence(id) def from online_characters where id=$1',[id])).rows[0];
 for(const set of armorSets){
  assert.equal(BOOTS_DEFS.find(x=>x.key===set.boots)?.grade,set.grade);
  assert.equal(GLOVES_DEFS.find(x=>x.key===set.gloves)?.grade,set.grade);
  for(let mask=0;mask<8;mask++){
   const gear={};
   for(const [i,slot] of slots.entries()){
    gear[slot]=true;
    gear[slot+'_key']=(mask&(1<<i)?'star_':'')+set[slot];
   }
   assert.equal(activeArmorSet(gear)?.name,set.name);
   const result=(await db.query('select online_armor_set_rank($1::jsonb) rank,online_equipment_hp($1::jsonb)-online_equipment_hp($1::jsonb||jsonb_build_object(\'boots_key\',replace($1::jsonb->>\'boots_key\',\'boots_\',\'boots_other_\'))) bonus',[gear])).rows[0];
   assert.equal(result.rank,set.defence,set.name);
   assert.equal(result.bonus,set.hp);
   assert.equal(activeArmorSet({...gear,gloves:false}),undefined);
  }
  if(!set.armor.startsWith('weave_'))continue;
  for(const slot of slots){
   const starred=slot==='gloves';
   const key=(starred?'star_':'')+set[slot];
   const active=(await rpc('claim_item',{key:(slot==='armor'?'armor_':'')+set[slot],starred})).active;
   const item=active.instances[slot].find(x=>x.key===key);
   assert.ok(item,key);
   await rpc('equip',{slot,key,instanceId:item.id,equipped:true});
   const s=await stats();
   if(slot!=='gloves'){assert.equal(s.rank,0);continue}
   assert.equal(s.rank,set.defence);
   assert.equal(s.def,3+2*set.defence+2*Math.ceil(set.defence/2));
   await db.query('update online_characters set hp=online_character_hp_max(id) where id=$1',[id]);
   await rpc('equip',{slot,key,instanceId:item.id,equipped:false});
   const off=await stats();
   assert.equal(off.rank,0);
   assert.equal(off.hp,off.cap);
   assert.equal(s.cap-off.cap,50+set.hp);
   assert.equal(s.def-off.def,set.defence+Math.ceil(set.defence/2));
  }
 }
 console.log('PASS 37 sets, 296 color combinations, 28 live equipment cycles, HP clamp and defence.');
} catch(e){console.error(e,e.where);process.exitCode=1} finally{await db.close()}