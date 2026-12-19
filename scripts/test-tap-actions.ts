import assert from 'node:assert/strict';import {isPrimaryAction,startTapAction,advanceTapAction,withinTapReach} from '../src/online/tapActions';
let count=0;const scene:any={player:{x:0,y:0},hud:{overlayMode:'none'},stopClickPath(){this.destination=undefined;this.tapTarget=undefined;},blocked:()=>false,enemyAt:()=>false,occupiedByOther:()=>false,pathStep:()=> 'right',log:()=>{}};
startTapAction(scene,{x:5,y:0,reach:1,aligned:true,run:()=>count++});assert.equal(count,0);assert.ok(scene.destination);scene.player={x:4,y:0};advanceTapAction(scene);assert.equal(count,1);advanceTapAction(scene);assert.equal(count,1);
assert.equal(withinTapReach({x:1,y:1},{x:0,y:0,reach:3,aligned:true,run(){}}),false);
scene.player={x:0,y:0};startTapAction(scene,{x:5,y:0,reach:2,run:()=>count++});scene.stopClickPath();scene.player={x:4,y:0};advanceTapAction(scene);assert.equal(count,1);
scene.blocked=()=>true;scene.player={x:0,y:0};startTapAction(scene,{x:5,y:0,reach:1,run:()=>count++});assert.equal(scene.tapTarget,undefined);
console.log('PASS tap approaches before action, triggers exactly once, aligned weapon range, cancellation and unreachable target.');

assert.equal(isPrimaryAction({leftButtonDown:()=>true}),true);assert.equal(isPrimaryAction({wasTouch:true}),true);assert.equal(isPrimaryAction({leftButtonDown:()=>false,rightButtonDown:()=>true}),false);

const chest={x:3,y:14,diagonal:true,reach:1,run(){}};
for(const x of [-2,-1,0,1,2])for(const y of [-2,-1,0,1,2]){
 assert.equal(withinTapReach({x:x+3,y:y+14},chest),Math.abs(x)<=1&&Math.abs(y)<=1);
}
