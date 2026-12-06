import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {npcIdlePose,NPC_DIRECTION_FRAME} from '../src/online/npcPresentation';import {drawSmallGlints} from '../src/online/smallGlints';
assert.deepEqual(Object.values(NPC_DIRECTION_FRAME),[0,1,2,3]);
assert.notEqual(npcIdlePose(0,0).y,npcIdlePose(850,0).y);
assert.notDeepEqual(npcIdlePose(850,0),npcIdlePose(850,2));
for(const seed of [0,2,4]){
 for(let time=0;time<9000;time+=40){
  const pose=npcIdlePose(time,seed);
  assert.ok(pose.y>=-.45&&pose.y<=0);
  assert.ok(pose.scaleY>=1&&pose.scaleY<=1.025);
  assert.ok(Math.abs(pose.angle)<=.9);
 }
}
const sizes:number[]=[];let rectangles=0;const g={fillStyle(){return this;},fillRect(_x:number,_y:number,w:number,h:number){sizes.push(w,h);rectangles++;return this;}};drawSmallGlints(g as any,0,0,1000,0,9,18,.8);assert.equal(rectangles,18);assert.ok(Math.max(...sizes)<=1.6);
await fs.access('public/assets/online/item-icons-v3/star_w_blackpowder_handgun.webp');await fs.access('public/assets/online/warehouse-v1/npcs.webp');await fs.access('public/assets/online/warehouse-v1/friends.webp');
console.log('PASS: subtle bounded NPC idle poses, four facing frames, nine tiny glints, and separate inventory/drop variant artwork.');
