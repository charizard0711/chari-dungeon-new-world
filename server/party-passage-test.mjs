import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {db,app,create} from './fixture.mjs';
try{
 const a=await create(1),b=await create(2);
 await a.join('public');await b.join('solo');
 const roomId=(await a.world('room_board_create')).adventure.id;
 await a.world('room_board_recruit',{floor:1,goal:'explore',vacancies:3});
 await b.world('room_board_join',{room_id:roomId});
 const session=randomUUID();let sequence=0;
 const walk=async(x,y,press,floor=1)=>{
  const payload={session,sequence:++sequence,roomId,floor,steps:[{x,y,press}]};
  for(let i=0;i<10;i++){
   const reply=await a.call('online_dungeon_walk',{payload});
   if(!reply.deferred)return reply.ack.accepted;
   await sleep(80);
  }
  throw Error('walk timeout');
 };
 await db.query('update online_adventure_members set x=case when character_id=$2 then 46 else 47 end,y=77 where room_id=$1',[roomId,a.cid]);
 await sleep(250);
 assert((await a.world('poll')).players.some(p=>p.character_id===b.cid&&p.x===47));
 assert.equal(await walk(47,77),0);
 assert.equal(await walk(47,77,'tap'),0);
 await sleep(650);
 assert.equal(await walk(47,77,'tap'),0);
 await sleep(250);
 const start=performance.now();
 assert.equal(await walk(47,77,'held'),0);
 for(let i=0;i<3;i++){await sleep(260);assert.equal(await walk(47,77,'held'),0)}
 await sleep(260);
 assert.equal(await walk(47,77,'held'),1);
 console.log('PASS 1F click, tap, release, new press and passage',Math.round(performance.now()-start),'ms');
 await db.query('update online_adventure_members set floor=2,x=35,y=case when character_id=$2 then 67 else 66 end where room_id=$1',[roomId,a.cid]);
 await sleep(250);
 assert.equal(await walk(35,66,'ice',2),0);
 await db.query('update online_adventure_members set x=36 where room_id=$1 and character_id=$2',[roomId,b.cid]);
 await sleep(250);
 assert.equal(await walk(35,66,'ice',2),1);
 console.log('PASS 2F teammate blocks until moving aside');
 await db.query('begin');
 for(let floor=1;floor<=30;floor++){
  await db.query('update online_adventure_members set floor=$2,y=77,x=case when character_id=$3 then 46 else 47 end where room_id=$1',[roomId,floor,a.cid]);
  const blocked=async x=>(await db.query("select zero_party_blocked(m,$2,77,'same') as blocked from online_adventure_members m where room_id=$1 and character_id=$3",[roomId,x,a.cid])).rows[0].blocked;
  assert(await blocked(47));assert.equal(await blocked(45),false);
  await db.query("update zero_party_hold set started=now()-interval '2 seconds' where member_id=(select id from online_adventure_members where room_id=$1 and character_id=$2)",[roomId,a.cid]);
  await db.query('update online_adventure_members set x=45 where room_id=$1 and character_id=$2',[roomId,b.cid]);
  assert(await blocked(45));assert.equal(await blocked(47),false);
 }
 await db.query('rollback');
 console.log('PASS 1–30 teammate, changed direction, vacated tile');
}finally{await app.close();await db.end()}
