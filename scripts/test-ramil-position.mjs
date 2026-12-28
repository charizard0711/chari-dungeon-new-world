import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=await mkdtemp(join(tmpdir(),'zero-ramil-'));
try{
 const outfile=join(dir,'logic.mjs');
 await build({stdin:{contents:"export * from './src/online/adventure/ramilCues';export * from './src/online/adventure/ramilBlocking'",resolveDir:process.cwd()},outfile,platform:'node',format:'esm',bundle:true});
 const {ramilPost,ramilBlocks,healerStep,effectCues,attacks}=await import(pathToFileURL(outfile));
 const spot=ramilPost;
 assert(!ramilBlocks(47,77,1,'waiting',{x:47,y:77}));
 assert(!ramilBlocks(47,14,1,'waiting',{x:47,y:14}));
 assert(!ramilBlocks(47,19,1,'waiting',{x:47,y:14}));
 assert(!ramilBlocks(45,15,1,'waiting'));
 assert(ramilBlocks(47,19,1,'waiting'));
 for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]])assert(!ramilBlocks(spot.x+dx,spot.y+dy,1,'waiting'));
 assert(!ramilBlocks(47,19,1,'battle'));
 assert(!ramilBlocks(47,19,2,'waiting'));
 let current=spot;
 const goal={x:49,y:15},blocked=[spot,{x:47,y:17},{x:48,y:17}];
 for(let i=0;i<8;i++){
  const next=healerStep(current,goal,blocked);
  assert(Math.abs(current.x-next.x)+Math.abs(current.y-next.y)<=1);
  assert(!blocked.some(p=>p.x===next.x&&p.y===next.y));
  current=next;
 }
 assert.deepEqual(current,goal);
 for(const count of [1,2,3,4]){
  const shots=attacks(count).filter(a=>a.role==='scarlet');
  const cues=effectCues(count).filter(c=>c.fx==='phoenix');
  assert.deepEqual(cues.map(c=>c.at),shots.map(s=>s.contact-.06));
 }
 console.log('PASS waiting, evasion, cardinal detour, 1-4 player Phoenix timing');
}finally{await rm(dir,{recursive:true,force:true})}
