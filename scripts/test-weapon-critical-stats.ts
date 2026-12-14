import assert from 'node:assert/strict';
import {weaponCriticalStats,weaponPassiveDetails,WEAPON_PASSIVES} from '../src/online/weaponPassives';
import type {WeaponType} from '../src/types';
import {onlineEquipmentDescription} from '../src/online/equipmentDefence';

const describe=(description:string)=>onlineEquipmentDescription({category:'weapon',description});
assert.equal(describe('弓\n深海の照準：会心率+4%\n水属性'),'弓\n水属性');
assert.equal(describe('銃\n早撃ち：2マス先へ射撃・会心率+8%'),'銃\n早撃ち：2マス先へ射撃');
const types:WeaponType[]=['dagger','greatsword','longsword','lance','bow','handgun','katana','dual_sword','twin_daggers'];
const bonuses=[3,4,4,5,5,6,6,7,7,8];
for(const type of types){
 const base=['dagger','katana'].includes(type)?10:5;
 const multiplier=type==='greatsword'?2:1.5;
 assert.deepEqual(weaponCriticalStats(type),{chance:base,multiplier});
 for(const {code} of WEAPON_PASSIVES){
  for(const [index,bonus] of bonuses.entries()){
   const passive={code,level:index+1};
   const chance=base+(code==='C'?bonus:0);
   assert.deepEqual(weaponCriticalStats(type,passive),{chance,multiplier});
   if(code==='C'){
    const description=weaponPassiveDetails(passive)!.description;
    assert.ok(description.includes('会心率 +'+bonus+'%'));
    assert.doesNotMatch(description,/倍/);
   }
  }
 }
}
assert.equal(weaponCriticalStats('dagger',{code:'C',level:0}).chance,13);
assert.equal(weaponCriticalStats('greatsword',{code:'C',level:11}).chance,13);
console.log('PASS: normal attack critical stats for all weapon types, passive levels and non-crit passives.');
