import assert from 'node:assert/strict';
import {attacks,paths,walkPath,rescueHit} from '../src/online/adventure/ramilBlocking';
for(let n=1;n<=4;n++){
 const cues=attacks(n);
 assert.deepEqual(cues.filter(c=>c.index>=0).map(c=>c.index).sort(),Array.from({length:n},(_,i)=>i));
 for(const c of cues){
  const [x,y]=c.target;
  assert.equal(c.index<0,c.hit===rescueHit);
  assert(c.index<0||c.hit<rescueHit-3);
  assert(c.dir==='left'?c.y===y&&c.x>x:c.dir==='right'&&c.y===y&&c.x<x);
  assert(Math.hypot(c.x-x,c.y-y)<=(c.role==='onyx'?2:7));
  for(let t=c.contact-.36;t<=c.contact+.32;t+=.01){
   const frame=walkPath(t,paths[c.role],'down');
   assert(!frame.moving&&frame.x===c.x&&frame.y===c.y);
  }
 }
}
console.log('PASS 1–4 participants: cardinal attacks, stationary aim, range');
