import assert from 'node:assert/strict';
import {tsImport} from 'tsx/esm/api';
const {groundLootPose,walkoverDrop}=await tsImport('../src/online/groundLoot.ts',import.meta.url);
const {startTapAction,advanceTapAction}=await tsImport('../src/online/tapActions.ts',import.meta.url);
let minY=Infinity,maxY=-Infinity;for(const phase of [0,1.7,3.4,5.8])for(let time=0;time<10000;time+=17){const p=groundLootPose(12,14,time,phase),a=p.angle*Math.PI/180,half=15*(Math.abs(Math.sin(a))+Math.abs(Math.cos(a)));assert.ok(p.x-half>=12*48&&p.x+half<=13*48);assert.ok(p.y-half>=14*48&&p.y+half<=15*48);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);}assert.ok(maxY-minY>4.3);
const drop={id:'fresh',kind:'w_hunter_bow',category:'weapon',x:12,y:14},ignored=new Set(['fresh']);assert.equal(walkoverDrop([drop],{x:12,y:14},ignored),undefined);assert.equal(walkoverDrop([drop],{x:13,y:14},ignored),undefined);assert.equal(ignored.size,0);assert.equal(walkoverDrop([drop],{x:12,y:14},ignored),drop);ignored.add('gone');walkoverDrop([],{x:12,y:14},ignored);assert.equal(ignored.size,0);
const unselected={...drop,id:'other',x:11,y:14};
const adjacent={x:12,y:13};
assert.equal(walkoverDrop([drop,unselected],adjacent,new Set()),undefined);
const timed={...drop,id:'timed',expiresAt:3_000};
const unlimited={...drop,id:'unlimited',expiresAt:null};
assert.equal(walkoverDrop([timed,unlimited],drop,new Set(),2_999),timed);
assert.equal(walkoverDrop([timed,unlimited],drop,new Set(),3_000),unlimited);
const ignoredExpired=new Set([timed.id]);
assert.equal(walkoverDrop([timed],drop,ignoredExpired,3_000),undefined);
assert.equal(ignoredExpired.size,0);
const scene={
 player:{x:12,y:12},hud:{overlayMode:'none'},stopClickPath(){this.destination=undefined;this.tapTarget=undefined;},
 blocked:(x,y)=>x===drop.x&&y===drop.y,enemyAt:()=>false,occupiedByOther:()=>false,pathStep:()=> 'down',log:()=>{},
};
let visible=[drop,unselected];
const requests=[];
const click=()=>startTapAction(scene,{
 x:drop.x,y:drop.y,reach:1,
 valid:()=>visible.some(item=>item.id===drop.id),run:()=>requests.push(drop.id),
});
click();
assert.deepEqual(scene.destination,adjacent,'clicking an obstructed drop approaches a reachable neighbor');
assert.deepEqual(requests,[]);
scene.player=adjacent;
advanceTapAction(scene);advanceTapAction(scene);
assert.deepEqual(requests,[drop.id],'only the selected drop is picked up from the next square');
ignored.add(drop.id);
scene.player={x:drop.x,y:drop.y};
assert.equal(walkoverDrop(visible,scene.player,ignored),undefined,'no automatic return of a self-drop');
click();
assert.deepEqual(requests,[drop.id,drop.id],'explicit clicks can retrieve a self-drop without leaving the cell');
assert(ignored.has(drop.id),'an explicit click does not unlock the automatic pickup guard');
scene.player={x:12,y:12};
click();visible=[unselected];scene.player=adjacent;advanceTapAction(scene);
assert.deepEqual(requests,[drop.id,drop.id],'a taken drop cancels the selected pickup without touching another one');
console.log('PASS centered loot, tile-only walkover, adjacent explicit pickup, self-drop, expiry and disappearing target');
