import assert from 'node:assert/strict';
import {openingPose,walkPose,stabPose,VESPER_POSES} from '../src/online/adventure/vesperPoses';
import {applyVesperMotion,VESPER_STRIKE_MS,VESPER_SWING_MS} from '../src/online/adventure/vesperArt';
const visited=new Set<number>();
function check(frame:number){
 assert.ok(Number.isInteger(frame)&&frame>=0&&frame<47);
 visited.add(frame);
}
for(let ms=0;ms<14000;ms++)check(openingPose(ms));
assert.deepEqual([2000,2700,2750,2950,3500,4230].map(openingPose),[1,3,11,12,11,0]);
assert.equal(openingPose(9670),11);
assert.equal(openingPose(9810),12);
assert.equal(openingPose(13999),0);
const body:any={
 scene:{time:{now:3800},textures:{exists:(key:string)=>key===VESPER_POSES}},texture:{key:''},frame:{name:-1},
 setTexture(key:string,f:number){this.texture.key=key;this.frame.name=f;return this},
 setScale(x:number){this.scaleX=this.scaleY=x;return this},
 setFlipX(f:boolean){this.flipX=f;return this},
 setOrigin(x:number,y:number){this.ox=x*664;this.oy=y*464;return this},
 input:{hitArea:{setTo(x:number,y:number,w:number,h:number){Object.assign(this,{x,y,w,h})}}}
};
for(const direction of [0,1,2,3]){
 for(let ms=0;ms<=VESPER_SWING_MS;ms++){
  const stride=ms/VESPER_SWING_MS;
  check(walkPose(direction,stride));
  applyVesperMotion(body,direction,stride,ms);
  check(body.frame.name);
  const {x,y,w,h}=body.input.hitArea;
  assert.ok(Math.abs(x+w/2-body.ox)<.001&&Math.abs(y+.91*h-body.oy)<.001);
  assert.ok(Math.abs(w*body.scaleX-138)<.001&&Math.abs(h*body.scaleY-151)<.001);
  assert.equal(body.flipX,direction===2);
  assert.equal(body.texture.key,VESPER_POSES);
  if(ms===VESPER_STRIKE_MS)assert.equal(body.frame.name,[18,36,36,45][direction]);
 }
}
assert.ok(Math.abs(body.input.hitArea.w*body.scaleX-138)<.001);
assert.ok(Math.abs(body.input.hitArea.h*body.scaleY-151)<.001);
for(const d of [0,1,2,3]){
 applyVesperMotion(body,d,undefined,Infinity);
 assert.equal(body.frame.name,[0,35,35,43][d]);
}
assert.equal(openingPose(7575),18);
assert.deepEqual([-620,-35,0,65,1200,1680,1960].map(stabPose),[9,10,11,12,12,6,0]);
assert.equal(visited.size,47);
console.log('PASS Vesper opening, impact, four directions, all active frames and click area');
