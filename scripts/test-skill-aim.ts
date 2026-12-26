import assert from 'node:assert/strict';
import {directions,footprint,heading} from '../src/online/skillAim';
import {skillNames} from '../src/online/skillNames';

const open=()=> 'open' as const;
const weapons=Object.keys(skillNames).filter(id=>id.includes('/'));
assert.equal(weapons.length,60);
for(const id of weapons){
 const [type,key]=id.split('/');
 const count=footprint(key,type,'up',open).tiles.length;
 assert.ok(count>0,id);
 for(const dir of Object.keys(directions) as (keyof typeof directions)[]){
  assert.equal(footprint(key,type,dir,open).tiles.length,count,id);
 }
}
assert.equal(heading(1,3,'up'),'down');
assert.equal(heading(-3,1,'down'),'left');
assert.equal(heading(0,0,'right'),'right');
for(const [key,n] of Object.entries({heal:1,great_heal:85,burst:100,surge:24,nova:9,line:4,pierce:7,panel:1})){
 assert.equal(footprint(key,'bow','up',open).tiles.length,n,key);
}
for(const blocker of ['ally','enemy','wall'] as const){
 const cell=(x:number)=>x===3?blocker:'open';
 assert.equal(footprint('line','bow','right',cell).tiles.length,2);
 assert.equal(footprint('pierce','bow','right',cell).tiles.length,blocker==='wall'?2:3);
}
assert.deepEqual(footprint('panel','bow','left',open).tiles,[{x:-1,y:0}]);
assert.deepEqual(footprint('panel','bow','left',()=> 'wall').tiles,[]);
console.log('PASS: 60 weapon skills, common skills, panels, direction and collision previews');
