import assert from 'node:assert/strict';
import {db,app,create} from './fixture.mjs';
import {lagoonBlocked} from '../src/online/aquabelle.ts';
import {plazaSolid} from '../src/online/townMode.ts';
try{
 for(const mode of ['solo','public']){
 const user=await create(mode==='solo'?8:9);
 await user.join(mode);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user.uid]);
 const {rows}=await db.query('select x,y,online_town_blocked(x,y) blocked from generate_series(-1,25) x cross join generate_series(6,28) y');
 const paths=new Set();
 for(const {x,y,blocked} of rows){
  assert.equal((mode==="solo"?lagoonBlocked:plazaSolid)(x,y),blocked,'tile '+x+','+y);
  if(!blocked)paths.add(x+','+y);
 }
 const q=[[12,10]];
 paths.delete('12,10');
 for(const [x,y] of q)for(const [a,b] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]])if(paths.delete(a+','+b))q.push([a,b]);
 assert.deepEqual([...paths],[]);
 console.log('Reachable town tiles:',q.length);
 console.log(mode);
 const place=(x,y)=>db.query('update online_presence set x=$1,y=$2 where user_id=$3',[x,y,user.uid]);
 await place(5,9);
 await assert.rejects(user.world('train'),/練習樽/);
 await place(12,21);
 await user.world('train');
 const hit=await db.query('select hit_target,dir from online_training_hits where user_id=$1 order by id desc limit 1',[user.uid]);
 assert.deepEqual(hit.rows[0],{hit_target:true,dir:'up'});
 console.log('PASS barrel relocated');
 await place(3,16);
 await assert.rejects(()=>user.world('npc_talk',{id:'merchant'}));
 await place(4,15);
 await user.world('npc_talk',{id:'merchant'});
 await place(3,15);
 await user.world('npc_talk',{id:'merchant'});
 await place(22,22);
 await user.world('warehouse_enter');
 await user.world('warehouse_exit');
 const {rows:[pos]}=await db.query('select x,y,location from online_presence where user_id=$1',[user.uid]);
 assert.deepEqual(pos,{x:22,y:22,location:'town'});
 console.log('PASS merchant and warehouse');
 }
}finally{await app.close();await db.end()}
