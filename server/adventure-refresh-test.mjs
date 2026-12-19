import assert from 'node:assert/strict';
import {db,app,create} from './fixture.mjs';
try {
 const host=await create(2),guest=await create(3);
 await host.join('public'); await guest.join('solo');
 const rid=(await host.world('room_board_create')).adventure.id;
 const other=(await guest.world('room_board_create')).adventure.id;
 const one=async(sql,...args)=>(await db.query(sql,args)).rows[0];
 const kill=async(id,room=rid)=>one("select online_floor_kill($1,1,$2,e) from online_adventure_config,jsonb_array_elements(data->'enemies')e where id='floor1' and e->>'id'=$3",room,host.cid,id);
 await db.query('begin');
 const {enemies}=await one("select data->'enemies' enemies from online_adventure_config where id='floor1'");
 for(const e of enemies){
  await one("update online_adventure_members set x=$1,y=$2 where character_id=$3 and room_id=$4",e.x,e.y,host.cid,rid);
  await kill(e.id);
 }
 const progress=()=>one('select 1+adventure_xp/20 lv,xp_progress::int xp,gold from online_characters where id=$1',host.cid);
 const first=await progress();
 assert.equal(first.lv,3);assert.equal(first.xp,360);
 await db.query("savepoint fast_forward");
 const refresh=async(time,s)=> (await one('select online_weapon_echo_tick($1::jsonb,$2,1,online_adventure_now_ms()+$3::bigint) snapshot',s,rid,time)).snapshot;
 let s=await refresh(179000,{stairs:true,enemies:[]});
 assert.equal(s.respawning.length,27);
 s=await refresh(181000,s);assert.equal(s.enemies.length,27);
 const before=await progress();
 await one('update online_adventure_members set x=$1,y=$2 where character_id=$3',enemies[0].x,enemies[0].y,host.cid);
 await kill(enemies[0].id);
 assert((await progress()).xp>before.xp);
 s=await refresh(86401000,s);
 assert(s.exitUnlocked&&s.guardianPortal&&!s.stairs);
 assert.equal(s.enemies.find(e=>e.id==='vesper').hp,0);
 assert.equal(s.bossEncounter.phase,'waiting');
 await db.query("rollback to fast_forward");
 await one("update online_adventure_rooms set snapshot=snapshot||jsonb_build_object('stairs',true,'bossEncounter',jsonb_build_object('phase','cleared','at',online_adventure_now_ms()-5000),'realtimeAt',0) where id=$1",rid);
 await db.query('commit');
 const cleared=(await host.world('poll')).adventure.snapshot;
 assert(cleared.stairs&&cleared.bossDue>0,'countdown in real snapshot');
 await one("update zero_respawn set due=0 where rid=$1",rid);
 await new Promise(resolve=>setTimeout(resolve,200));
 const revived=(await host.world('poll')).adventure.snapshot;
 assert(revived.exitUnlocked&&revived.bossEncounter.phase==='waiting'&&!revived.stairs,'daily reset in live snapshot');
 assert(revived.enemies.some(e=>e.id==='vesper'&&e.hp===0));

 // A second real room and a new transaction must not pay out twice.
 await db.query('begin');
 await one("update online_adventure_members set room_id=$1 where character_id=$2 and room_id=$3",other,host.cid,rid);
 const beforeGuest=await progress();
 await kill('vesper',other);
 assert.deepEqual(await progress(),beforeGuest);
 assert.equal(await one('select 1 from online_boss_chest_claims where character_id=$1 and room_id=$2',host.cid,other),undefined);
 await db.query('rollback');
 await db.query('begin');
 await one("update zero_daily set day=day-1 where cid=$1",host.cid);
 await one("update online_boss_chest_claims set claimed_at=now() where room_id=$1 and character_id=$2",rid,host.cid);
 const prior=await progress();
 await kill('vesper');
 assert.equal((await progress()).xp-prior.xp,1200,'second day XP without first clear bonus');
 assert((await one('select 1 from online_boss_chest_claims where room_id=$1 and character_id=$2 and claimed_at is null',rid,host.cid)));
 await db.query('rollback');
 await one("update online_adventure_members set x=50,y=7 where character_id=$1 and room_id=$2",host.cid,rid);
 assert.equal((await host.world('interact',{id:'stairs'})).adventure.floor,2,'exit before rematch');
 console.log('PASS first floor, respawn, repeat XP, unlocked exit, daily cross-room reward cap');
}finally{await db.query('rollback');await app.close();await db.end()}
