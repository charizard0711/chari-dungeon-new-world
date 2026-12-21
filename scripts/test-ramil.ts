import assert from 'node:assert/strict';
import {effectCues} from '../src/online/adventure/ramilCues';
import {waitingSpot,attacks,paths,walkPath,rescueHit} from '../src/online/adventure/ramilBlocking';
for(let n=1;n<=4;n++){
 const cues=attacks(n);
 const sound=effectCues(n);
 assert.equal(sound.filter(s=>s.fx==='portal').length,2);
 assert.equal(sound.filter(s=>s.fx==='impact').length,n+1);
 assert.equal(sound.filter(s=>s.fx==='seal').length,n);
 for(const hit of cues){
  assert(sound.some(s=>s.fx==='impact'&&s.at===hit.hit));
  if(hit.index>=0)assert(sound.some(s=>s.fx==='seal'&&s.at===hit.hit+.085));
 }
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
const group=[{x:46,y:15},{x:47,y:15},{x:45,y:15},{x:47,y:13}];
let spot=waitingSpot([]);
for(let i=0;i<20;i++){
 spot=waitingSpot(group,spot);
 assert(group.every(p=>Math.hypot(spot.x-p.x,spot.y-p.y)>1.4));
 assert(Math.hypot(spot.x-47,spot.y-15)>=2);
 group.shift();group.push(spot);
}
console.log('PASS staggered sound cues, avoiding players and panel');
console.log('PASS 1–4 participants: cardinal attacks, stationary aim, range');
