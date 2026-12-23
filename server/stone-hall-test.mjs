import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {db,app,create} from './fixture.mjs';
try{
 const a=await create(1);await a.join('solo');
 const roomId=(await a.world('room_board_create')).adventure.id;
 const query=(sql,...args)=>db.query(sql,[roomId,...args]);
 const state=async()=> (await query('select snapshot from online_adventure_rooms where id=$1')).rows[0].snapshot;
 const at=(x,y)=>query('update online_adventure_members set x=$2,y=$3 where room_id=$1',x,y);
 const guardian=(await state()).enemies.find(e=>e.id==='guardian');
 const seed=data=>query("update online_adventure_rooms set snapshot=snapshot||$2::jsonb where id=$1",JSON.stringify(data));
 await at(24,21);
 await seed({enemies:[{...guardian,x:24,y:20,target:a.cid}],telegraphs:[{source:'guardian',tiles:[{x:24,y:21}],resolvesAt:Date.now()+5000}]});
 for(let i=0;i<9;i++){
  await seed({realtimeAt:Date.now()-300,enemies:[{...(await state()).enemies[0],nextMoveAt:0}]});
  await query('select online_adventure_tick($1)');
  const s=await state();
  assert.equal(s.telegraphs.length,0);
  assert.equal(s.enemies[0].y,Math.max(12,19-i));
 }
 assert(!(await state()).enemies[0].target);
 const session=randomUUID();let sequence=0;
 const walk=async(x,y)=>{
  await sleep(300);
  const payload={session,sequence:++sequence,roomId,floor:1,steps:[{x,y,press:'tap'}]};
  const r=await a.call('online_dungeon_walk',{payload});assert.equal(r.ack.accepted,1);
  return (await query('select x,y from online_adventure_members where room_id=$1')).rows[0];
 };
 await seed({enemies:[{...guardian,x:23,y:16,hp:0}],keys:['amber'],guardianPortal:{x:23,y:16}});
 await at(23,17);assert.deepEqual(await walk(23,16),{x:23,y:16});
 await at(24,13);
 const arrival=(await db.query("select data#>'{boss,arrival}' a from online_adventure_config where id='floor1'")).rows[0].a;
 assert.deepEqual(await walk(24,12),{x:arrival.x,y:arrival.y});
 console.log('PASS guardian return, warning removal, death tile and central portal');
}finally{await app.close();await db.end()}
