import assert from 'node:assert/strict';
import {app,create,db} from './fixture.mjs';
import {RoomFrames} from '../src/online/adventure/roomFrames.ts';
try{
 const v=await create(9); await v.join('public');
 const r=(await v.world('room_board_create')).adventure.id;
 await db.query('update online_adventure_members set x=49,y=76 where character_id=$1',[v.cid]);
 await v.world('room_return');
 await v.world('room_board_resume',{floor:1});
 await db.query('update online_adventure_members set x=68,y=77 where character_id=$1',[v.cid]);
 const frames=new RoomFrames();
 let moved=false,attacked=false;
 for(let i=0;i<14;i++){
  await new Promise(ok=>setTimeout(ok,165));
  const frame=await v.call('online_room_frame',{known:frames.known});
  const pulse=frames.restore(frame);
  const enemy=pulse?.snapshot?.enemies.find(e=>e.id==='m3');
  if(enemy?.x<72)moved=true;
  if(enemy?.attackBeat>0&&enemy.x===69){attacked=true;break;}
 }
 v.ws.close();
 assert(moved&&attacked,'moss knight must approach and attack a stationary player after resume');
 console.log('PASS saved room, websocket enemy pursuit and attack');
}finally{await app.close();await db.end()}
