import assert from 'node:assert/strict';
import {WEAPON_DEFS as weapon, SHIELD_DEFS as shield} from '../src/data';
import {BOOTS_DEFS as boots, GLOVES_DEFS as gloves, NECKLACE_DEFS as necklace} from '../src/townEquipment';
import {PLAYER_ARMORS} from '../src/playerAppearance';
import {isTwoHanded} from '../src/equipmentRules';
import {moonLook} from '../src/online/moonlit/look';
const slots={weapon,shield,gloves,boots,necklace,armor:PLAYER_ARMORS.map(key=>({key}))};
let cases=0;
for(const gender of ['male','female'])for(const hair of ['black','brown','gold','blue','silver','red']){
 const base={gender,hair};
 const empty=moonLook(base);
 assert.equal(empty.unarmed,true);
 for(const slot of ['shield','boots','gloves','necklace'])assert.equal(empty[slot],null);
 for(const [slot,items] of Object.entries(slots))for(const {key} of items)for(const prefix of ['','star_']){
   const view=moonLook({...base,[slot]:prefix+key});
   const normalized=slot==='armor'?'armor_'+key:key;
   assert.equal(view[slot]?.key,normalized,slot+' '+key);
   assert.equal(view.hair,hair);assert.equal(view.gender,gender);
   assert.equal(view.star[slot],!!prefix);
   if(slot==='weapon') assert.equal(view.unarmed,false);
   cases++;
 }
 for(const w of weapon)for(const s of shield){
   const blocked=isTwoHanded(w);
   const v=moonLook({...base,shield:'star_'+s.key,weapon:w.key});
   assert.equal(v.shield?.key,blocked?undefined:s.key);
   assert.equal(v.star.shield,!blocked);
   cases++;
 }
 for(const k of ['w_dark_greatsword_a','w_dark_lance_s','w_dark_bow_s']){
   assert.equal(moonLook({...base,weapon:k,armor:'armor_arcane'}).armor.key,'armor_eclipse');
   assert.equal(moonLook({...base,weapon:k,armor:'leather'}).armor.key,'armor_shade');
   for(const key of PLAYER_ARMORS)assert.equal(moonLook({...base,weapon:k,armor:'star_'+key}).armor.key,'armor_'+key);
 }
 assert.equal(moonLook({...base,armor:'star_pumpkin_'+gender}).armor.key,'armor_pumpkin');
 assert.equal(moonLook({...base,armor:'star_armor_pumpkin_'+gender}).star.armor,true);
}
console.log('Equipment resolver OK',cases,' + signature and legacy key tests.');
