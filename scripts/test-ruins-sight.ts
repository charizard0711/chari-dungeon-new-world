import assert from 'node:assert/strict';
import {ruinsLineOfSight,partyCanSee} from '../src/online/adventure/visibility';

for(const sx of [-1,1])for(const sy of [-1,1]){
 const corner=(x:number,y:number)=>x===sx&&y===0;
 const player=[{x:0,y:0}];
 assert(!partyCanSee(sx,sy,player,Infinity,corner));
 assert(partyCanSee(sx,sy,player,Infinity,corner,{},ruinsLineOfSight));
 assert(!ruinsLineOfSight(0,0,sx,sy,(x,y)=>corner(x,y)||x===0&&y===sy));
 assert(!ruinsLineOfSight(0,0,2*sx,0,corner));
 for(let i=-10;i<=10;i++){
  assert(!ruinsLineOfSight(0,0,5*sx,i,x=>x===2*sx));
  assert(!ruinsLineOfSight(0,0,i,5*sy,(_,y)=>y===2*sy));
  assert(ruinsLineOfSight(0,0,i,5*sy,()=>false));
 }
}
console.log('PASS ruins partial sight, enclosed corners and opaque walls');
