import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {db,app,create} from './fixture.mjs';
try{
 const a=await create(1),b=await create(2);
 await a.join('solo');await b.join('solo');
 const room=(await a.world('room_board_create')).adventure.id;
 await a.world('room_board_recruit',{floor:1,goal:'explore',vacancies:3});
 await b.world('room_board_join',{room_id:room});
 const set=async fields=>(await db.query("update online_adventure_rooms set snapshot=snapshot||$2::jsonb where id=$1 returning snapshot->'bossEncounter' as boss",[room,fields])).rows[0].boss;
 const hp=async u=>(await db.query('select hp from online_characters where id=$1',[u.cid])).rows[0].hp;
 await db.query('update online_adventure_members set x=case when character_id=$2 then 49 else 52 end,y=13 where room_id=$1',[room,a.cid]);
 await db.query('update online_characters set hp=case when id=$1 then 1 else 10 end where id in ($1,$2)',[a.cid,b.cid]);
 const at=Number((await db.query('select online_adventure_now_ms() as stamp')).rows[0].stamp);
 const battle={phase:'battle',at:at-1500,participants:[a.cid,b.cid]};
 const holes=[{x:49,y:14},{x:50,y:11}];
 const broken=async()=> (await db.query("select snapshot->'brokenFloors' as holes from online_adventure_rooms where id=$1",[room])).rows[0].holes;
 for(const phase of ['returning','waiting']){
  await set({bossEncounter:{phase,at},brokenFloors:holes});
  assert.equal(await broken(),null);
 }
 const heal=(await set({bossEncounter:battle,realtimeAt:at,brokenFloors:holes})).heal;
 assert.deepEqual(await broken(),holes);
 assert.equal(heal.id,a.cid);assert.equal(await hp(a),1+heal.amount);
 assert.deepEqual((await set({bossEncounter:battle,realtimeAt:at+300})).heal,heal);
 assert.equal(await hp(b),10);
 // Land the killing blow through the same API as a player.
 await db.query(`update online_adventure_rooms set snapshot=jsonb_set(
   jsonb_set(snapshot,'{bossEncounter,smashCount}','2'),'{enemies}',
   (select jsonb_agg(case when e->>'id'='vesper' then e||'{"x":49,"y":12,"hp":1,"nextMoveAt":9999999999999,"nextAttackAt":9999999999999}'::jsonb else e end)
    from jsonb_array_elements(snapshot->'enemies') e)) where id=$1`,[room]);
 const killed=await a.world('attack',{dir:'up'});
 const end=killed.adventure.snapshot.bossEncounter;
 assert.equal(end.phase,'cleared');
 assert.equal(await broken(),null);
 assert.equal(killed.adventure.snapshot.brokenFloors?.length??0,0);
 assert.equal(end.captives.length,2);assert.equal(end.untilMs,end.at+33000);
 for(const u of [a,b]){
  const s=await u.world('poll');
  assert.deepEqual(s.adventure.snapshot.bossEncounter,end);
  assert.equal(s.adventure.snapshot.brokenFloors?.length??0,0);
  assert.equal((await u.world('attack',{dir:'up'})).adventure.snapshot.bossEncounter.untilMs,end.untilMs);
 }
 const walk=async sequence=>(await a.call('online_dungeon_walk',{payload:{roomId:room,session,sequence,floor:1,steps:[{x:49,y:14,press:'tap'}]}})).ack.accepted;
 const session=randomUUID();await sleep(380);
 assert.equal(await walk(1),0);
 assert.equal((await db.query("select zero_ramil_locked(snapshot,$2,$3) as locked from online_adventure_rooms where id=$1",[room,a.cid,end.untilMs])).rows[0].locked,false);
 await set({bossEncounter:battle,brokenFloors:holes});
 await set({bossEncounter:{phase:'cleared',at:at-34000}});
 await sleep(380);assert.equal(await walk(2),1);
 console.log('PASS floor restoration, heal priority, cooldown, synchronized scene, input lock and unlock');
}finally{await app.close();await db.end()}
