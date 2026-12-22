import assert from 'node:assert/strict';
import {attackPhaseAt,attackTiming,offhandDelay,skillTiming,weaponAttackSpeed,WEAPON_COOLDOWN_MS} from '../src/online/adventure/combatProfiles';
import {originalMuzzle} from '../src/motionLab/originalWeaponRig';
for(const type of Object.keys(WEAPON_COOLDOWN_MS) as (keyof typeof WEAPON_COOLDOWN_MS)[]){
 for(const interval of [1000,667,500,333,250,160]){
  const t=attackTiming(type,interval);
  assert.equal(t.impact,interval*.3);
  assert.equal(t.duration,interval*.8);
  assert(t.windup<t.impact&&t.impact<t.duration&&t.duration<t.cooldown);
  if(type==='bow'||type==='handgun'){
   assert.equal(t.contact,t.windup);
   assert.equal(t.impact,t.windup+t.flight);
  }else assert.equal(t.contact,t.impact);
  assert.equal(attackPhaseAt(t,t.contact),.51);
  assert(Math.abs(attackPhaseAt(t,t.contact+offhandDelay(t))-.668)<1e-8);
  assert.equal(attackPhaseAt(t,-1),0);
  assert.equal(attackPhaseAt(t,interval),1);
  for(let ms=1;ms<t.duration;ms++)assert(attackPhaseAt(t,ms)>attackPhaseAt(t,ms-1));
 }
}
assert(attackTiming('greatsword',500).windup>attackTiming('dagger',500).windup);
assert.deepEqual([skillTiming('bow').duration,skillTiming('greatsword').duration,skillTiming('handgun').duration],[340,380,220]);
assert(weaponAttackSpeed('handgun')>weaponAttackSpeed('bow'));
const left=originalMuzzle('handgun','left',58/268),right=originalMuzzle('handgun','right',58/268);assert.equal(left[0],-right[0]);assert.equal(left[1],right[1]);assert(right[1]<-20);
console.log('PASS shared release/impact/recovery clocks, ranged flight, weapon speed ordering and muzzle symmetry');
