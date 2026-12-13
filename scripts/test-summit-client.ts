// Run with node --import tsx scripts/test-summit-client.ts
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {elementalFloor,isElementalFloor} from '../src/online/adventure/elementalLayout';
import {deepTheme,MAX_DUNGEON_FLOOR,summitFloor} from '../src/online/adventure/deepThemes';
import {summitHint} from '../src/online/adventure/summitEvents';
import {HOUSES,houseBlocked,placementError,furnitureByKey} from '../src/online/housingCatalog';
import {fixedDecor} from '../src/online/houseDecor';

function image(path:string){
 const bytes=readFileSync('public/assets/online/'+path+'.webp');
 assert.equal(bytes.toString('ascii',8,12),'WEBP',path);
 assert.equal(bytes.readUInt32LE(4)+8,bytes.length,path);
}
assert.equal(MAX_DUNGEON_FLOOR,30);
assert.equal(isElementalFloor(31),false);
const order=[[1,2,3],[3,2,1],[1,2],[1,2],[1,2,1],[1,2],[1,2,3],[2,1,3],[1,2,3],[1,2,3,4,5,6,7]];
const required:Record<number,boolean[]>={24:[true,false],26:[false,false],27:[true,true,true],29:[false,true,false]};
for(let id=21;id<=30;id++){
 const plan=elementalFloor(id);
 assert.ok(isElementalFloor(id));
 assert.equal(plan.floor,id);
 assert.equal(plan.name,deepTheme(id)[1]);
 assert.equal(plan.prefix,deepTheme(id)[0]);
 assert.equal(plan.boss.key,summitFloor(id).boss);
 for(const key of ['prop','event','column','arena','sky','tiles'])image('deep-floor-v1/'+key+id);
 for(const path of ['adventure-board-v1','deep-rail-v1'])image(path+'/floor-'+id);
 for(const [step,next] of order[id-21].entries()){
  for(const alt of [false,true]){
   const ready=required[id]===undefined||required[id][step]===alt;
   const lit=plan.eventPads.map(p=>p.order).filter(n=>summitHint(id,n,step,alt,9).eligible);
   assert.deepEqual(lit,ready?[next]:[],id+'F step '+step);
   if(ready)assert.equal(summitHint(id,next,step,alt,9).active,false);
  }
 }
}
assert.ok(summitHint(23,1,1,false,0).eligible,'timed challenge resets');
assert.equal(summitHint(23,2,1,false,0).eligible,false);
for(const k of [...fixedDecor,...furnitureByKey.keys(),'garden'])image('housing-v3/'+k);
for(const house of HOUSES){
 const {width:w,height:h,tier,art}=house;
 image('housing-v3/house-'+art);
 for(const file of ['room-','interior-']) image('housing-v3/'+file+tier);
 for(const item of furnitureByKey.values()){
  const room={width:w,height:h,tier,furnishings:[{id:'new',key:item.key,x:null,y:null}]};
  const check=(x:number,y:number)=>placementError(room,'new',x,y,[]);
  assert.ok(check(Math.floor(w/2),h-2));
  assert.ok(check(Math.floor(w/2),h-3));
  assert.ok(check(w-3,3));
  assert.ok(check(1,1));
  let placeable=false;
  for(let y=1;y<h&&!placeable;y++)for(let x=1;x<w&&!placeable;x++){
   if(check(x,y))continue;
   assert.ok(placementError(room,'new',x,y,[{x,y}]));
   const filled={...room,furnishings:[{id:'new',key:item.key,x,y}]};
   assert.equal(houseBlocked(x,y,room),false);
   assert.equal(houseBlocked(x+item.w-1,y+item.h-1,filled),true);
   assert.equal(placementError(filled,'new',x,y,[]),'');
   placeable=true;
  }
  assert.ok(placeable,house.id+' fits '+item.key);
 }
}
console.log('PASS: floor registration, 10 bonus challenges, all 12 homes, 16 designs in every house, asset files and movement checks.');
