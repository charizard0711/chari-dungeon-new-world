import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {db,app,create} from './fixture.mjs';
import {RoomFrames} from '../src/online/adventure/roomFrames.ts';

try{
 const a=await create(1),b=await create(2);
 await a.join('solo');await b.join('solo');
 const room=(await a.world('room_board_create')).adventure.id;
 await a.world('room_board_recruit',{floor:1,goal:'explore',vacancies:3});
 await b.world('room_board_join',{room_id:room});
 const parent={id:'m1',key:'m_jelly',name:'Jelly',x:59,y:77,hp:1,max:24,atk:4,def:0,dir:'left',
  attackBeat:5,turnNo:14,stunnedUntil:9999999999999,nextMoveAt:9999999999999,nextAttackAt:9999999999999};
 const set=async enemies=>{
  await db.query("update online_adventure_members set x=case when character_id=$2 then 58 else 56 end,y=77,attack_at='epoch' where room_id=$1",[room,a.cid]);
  await db.query("update online_adventure_rooms set snapshot=jsonb_set(snapshot,'{enemies}',$2) where id=$1",[room,JSON.stringify(enemies)]);
 };
 const hit=async()=>(await a.world('attack',{dir:'right'})).adventure.snapshot.enemies;
 await set([parent]);
 const first=await hit(),children=first.filter(e=>e.fragment);
 assert.equal(children.length,2);
 for(const e of children){
  assert.equal(e.parentId,parent.id);
  assert.equal(e.attackBeat,0);
  assert.equal(e.hp,8);
  assert(!e.contributors&&!e.stunnedUntil&&!e.target&&!e.hitTurn);
  assert.equal(Math.abs(e.x-parent.x)+Math.abs(e.y-parent.y),1);
  assert(e.nextMoveAt<e.nextAttackAt&&e.nextAttackAt<Date.now()+2000);
 }
 const frames=[new RoomFrames(),new RoomFrames()];
 const read=async(user,i)=>frames[i].restore(await user.call('online_room_frame',{known:frames[i].known})).snapshot.enemies.filter(e=>e.fragment);
 const ids=children.map(e=>e.id);
 const last=new Map(children.map(e=>[e.id,e]));
 const moved=new Set(),attacked=new Set();
 for(let i=0;i<18;i++){
  await sleep(120);
  const [one,two]=await Promise.all([read(a,0),read(b,1)]);
  for(const group of [one,two]){
   assert.deepEqual(group.map(e=>e.id),ids);
   assert.equal(new Set(group.map(e=>e.x+','+e.y)).size,2);
   assert(!group.some(e=>[58,56].includes(e.x)&&e.y===77));
  }
  for(const e of one){
   const old=last.get(e.id);
   if(e.x!==old.x||e.y!==old.y)moved.add(e.id);
   if(e.attackBeat>old.attackBeat){
    assert.equal(Math.abs(e.x-(e.target===a.cid?58:56))+Math.abs(e.y-77),1);
    attacked.add(e.id);
   }
   last.set(e.id,e);
  }
  if(attacked.size===2)break;
 }
 assert.equal(moved.size,2);
 assert.equal(attacked.size,2);
 const dead={...children[0],hp:0};
 await db.query('select online_floor_kill($1,1,$2,$3)',[room,a.cid,dead]);
 const timers=await db.query('select eid from zero_respawn where rid=$1',[room]);
 assert.deepEqual(timers.rows,[{eid:'m1'}]);
 const other={...children[0],id:'maze_mob_0:mini:1',parentId:'maze_mob_0',x:72,y:49};
 const state={enemies:[first.find(e=>e.id==='m1'),dead,children[1],other]};
 const next=(await db.query('select zero_refresh($1,$2,1,online_adventure_now_ms()+190000) s',[state,room])).rows[0].s;
 assert.deepEqual(next.enemies.map(e=>e.id).sort(),['m1',other.id]);
 assert.equal((await db.query('select 1 from online_adventure_xp_awards where room_id=$1 and enemy_id=$2',[room,dead.id])).rowCount,0);
 await set([...next.enemies.filter(e=>e.fragment),parent]);
 const again=await hit();
 assert.equal(again.length,4);
 assert.equal(new Set(again.map(e=>e.id)).size,4);
 console.log('PASS two clients, split, pursuit, cardinal hits, family respawn, XP reset and repeat split');
}finally{await app.close();await db.end()}
