import assert from 'node:assert/strict';
import {gear} from '../src/online/moonlit/gear.js';
import {frame} from '../src/online/moonlit/renderer.js';
import {BOW_DRAW_MS, skillImpactTime, volleyPhase, VOLLEY_MOTION_MS} from '../src/skillEffects';

// Exercise the actual item measurements and landmarks without decoding images.
let count = 0;
for (const up of ['north', 'fnorth', 'coatnorth', 'mistnorth']) {
  for (const weapon of gear.weapon) {
    for (const held of [weapon.measure, weapon.starMeasure]) {
      assert(held, weapon.key);
      for (const guard of weapon.twoHanded ? [false] : [false, true]) {
        const suit = {names: {up}, female: up==='fnorth'||up==='mistnorth', hood: up==='coatnorth'||up==='mistnorth', weapon, held, guard};
        const label = [up, weapon.key, guard ? 'shield' : 'free'].join('/');
        const idle = frame(suit, 'up', 'idle', 0);
        for (const action of ['walk', 'attack', 'skill'] as const) {
          for (let i=0; i<=100; i++) {
            const p = frame(suit, 'up', action, i/100);
            // After a two-handed strike both fists can finish on the left.
            assert(p.hand[0]<0 && p.hand[0]<p.offHand[0], label+' cel '+p.cel);
            if (guard || weapon.dual) assert(p.offHand[0]>0, label+' secondary hand');
            if (action!=='walk' && (i===0 || i===100)) {
              assert.deepEqual(p.hand, idle.hand);
              assert.deepEqual(p.offHand, idle.offHand);
              assert.equal(p.angle, idle.angle);
            }
          }
          if (action==='walk') continue;
          const hit = frame(suit, 'up', action, .51);
          assert(Math.sin(hit.angle)<-.95, label+' strike direction');
          assert(Math.abs(hit.hand[0]+hit.length*Math.cos(hit.angle))<70, label+' strike column');
          if (weapon.type==='handgun'||weapon.type==='bow') assert(Math.abs(Math.cos(hit.angle))<.001);
          if (weapon.crossbow) assert(hit.length>120, label+' bolt origin');
          if (weapon.dual) {
            const second = frame(suit, 'up', action, .668);
            assert(Math.sin(second.offAngle)<-.95 && second.offHand[1]<-210, label+' second strike');
          }
        }
        count++;
      }
    }
  }
}

assert.equal(BOW_DRAW_MS+300, skillImpactTime('bow'));
for (const ms of [0,110,220,330,440]) assert.equal(volleyPhase(ms), .51);
assert.equal(volleyPhase(VOLLEY_MOTION_MS), 1);
console.log('PASS north-facing hands, shields and strike headings:', count, 'loadouts');
