import assert from 'node:assert/strict';
import {effectCues} from '../src/online/adventure/ramilCues';
import {ramilBlocks,attacks,paths,walkPath,rescueHit} from '../src/online/adventure/ramilBlocking';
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
import {ambushTime,dialogue,floorLines} from '../src/online/adventure/firstFloorLines';
import {voices} from '../src/online/adventure/noxScript';
assert(!ramilBlocks(48,16,1,'waiting',{x:48,y:16}));
assert(!ramilBlocks(45,15,1,'waiting',{x:48,y:16}));
for(const [i,[name,at]] of dialogue.entries()){
 assert(at+voices[name][1]*1000<(dialogue[i+1]?.[1]??33000));
}
assert(ambushTime(15020)<22.18);
assert(ambushTime(23200)>rescueHit);
assert.equal(ambushTime(33000),39);
const said:string[]=[];
const guide=floorLines(key=>said.push(key));
for(let ms=0;ms<145000;ms+=200){
 const at=ms-ms%6000;
 guide({bossEncounter:{phase:'waiting',at:0},ramil:{heal:{at,amount:40}},enemies:[]} as any,ms,62,70,false);
}
assert.deepEqual(said,['healA','healB','healC']);
console.log('PASS voice timing, healing cooldown, 1–4 participants and cardinal attacks');
