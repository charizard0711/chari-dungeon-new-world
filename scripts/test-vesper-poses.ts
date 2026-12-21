import assert from 'node:assert/strict';
import {openingPose,walkPose,VESPER_POSES} from '../src/online/adventure/vesperPoses';
import {applyVesperMotion,VESPER_STRIKE_MS,VESPER_SWING_MS} from '../src/online/adventure/vesperArt';
const visited=new Set<number>();
function check(frame:number){
 assert.ok(Number.isInteger(frame)&&frame>=0&&frame<54);
 visited.add(frame);
}
for(let ms=0;ms<14000;ms++)check(openingPose(ms));
assert.deepEqual([2000,2700,2750,2950,3500,4230].map(openingPose),[14,12,16,17,22,0]);
assert.equal(openingPose(9670),16);
assert.equal(openingPose(9810),23);
assert.equal(openingPose(13999),0);
const body:any={
 scene:{textures:{exists:(key:string)=>key===VESPER_POSES}},texture:{key:''},frame:{name:-1},
 setTexture(key:string,f:number){this.texture.key=key;this.frame.name=f;return this},
 setScale(x:number){this.scaleX=this.scaleY=x;return this},
 setFlipX(f:boolean){this.flipX=f;return this},
 setOrigin(){return this},
 input:{hitArea:{setTo(x:number,y:number,w:number,h:number){Object.assign(this,{x,y,w,h})}}}
};
for(const direction of [0,1,2,3]){
 for(let ms=0;ms<=VESPER_SWING_MS;ms++){
  const stride=ms/VESPER_SWING_MS;
  check(walkPose(direction,stride));
  applyVesperMotion(body,direction,stride,ms);
  check(body.frame.name);
  assert.equal(body.flipX,direction===2);
  assert.equal(body.texture.key,VESPER_POSES);
  if(ms===VESPER_STRIKE_MS)assert.equal(body.frame.name,[27,45,45,52][direction]);
 }
}
assert.ok(Math.abs(body.input.hitArea.w*body.scaleX-138)<.001);
assert.ok(Math.abs(body.input.hitArea.h*body.scaleY-151)<.001);
// Alternate lift drawings stay outside the approved timeline.
assert.deepEqual(Array.from({length:54},(_,i)=>i).filter(i=>!visited.has(i)),[10,19,20,21]);
console.log('PASS Vesper opening, impact, four directions, all active frames and click area');
