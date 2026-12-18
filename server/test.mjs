import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {db,app,run,create} from './fixture.mjs';
const users=[];
try{
 for(let i=0;i<5;i++)users.push(await create(i));
 const [a,b,c,d,e]=users;
 assert.equal((await a.join('invite')).active.location,'town');const {code}=await a.call('zero_lobby',{mode:'current'});assert(code);
 assert(!(await b.call('zero_lobby',{mode:'list'})).some(x=>x.host==='Z'+run+'0'));
 await assert.rejects(b.join('code','BAD'),/見つかりません/);
 await b.join('code',code);await c.join('code',code);
 const race=await Promise.allSettled([d.join('code',code),e.join('code',code)]);
 assert.equal(race.filter(x=>x.status==='fulfilled').length,1);
 const outsider=race[0].status==='fulfilled'?e:d;
 const last=outsider===e?d:e;
 assert.equal((await outsider.join('solo')).players.length,1);
 assert.equal((await a.world('poll')).players.length,4);
 const live=await outsider.call('online_town_live',{after_message:0,after_hit:0});assert.equal(live.players.length,1);
 await db.query('insert into online_messages(user_id,character_id,name,message,zero_room) values($1,$2,$3,$4,zero_here($1))',[a.uid,a.cid,'Test','scope'+run]);
 assert(!(await outsider.world('poll')).messages.some(m=>m.message==='scope'+run));
 assert((await b.world('poll')).messages.some(m=>m.message==='scope'+run));
 await db.query('update online_presence set x=22,y=8 where user_id=any($1::uuid[])',[[a.uid,b.uid,outsider.uid]]);
 await a.world('drop_item',{kind:'potion'});
 const drop_id=(await db.query('select id from online_ground_items where dropped_by=$1',[a.uid])).rows[0].id;
 await assert.rejects(outsider.world('pickup_item',{drop_id}),/すでに拾われ|近くまで移動/);
 await b.world('pickup_item',{drop_id});
 const {listingId}=await a.call('online_town_commerce',{action:'market_sell',payload:{requestId:randomUUID(),price:10,key:'potion',category:'item'}});
 assert(listingId);
 const purchase={action:'market_buy',payload:{requestId:randomUUID(),listingId}};
 const receipt=await outsider.call('online_town_commerce',purchase);
 assert.deepEqual(await outsider.call('online_town_commerce',purchase),receipt);
 console.log('PASS scoped pickup, global market, duplicate purchase receipt');
 await a.join('public');const list=await b.call('zero_lobby',{mode:'list'});const r=list.find(x=>x.host==='Z'+run+'0');assert(r);
 await b.join('join',r.id);
 console.log('PASS public, private, invalid invite, simultaneous 4th/5th, solo, chat isolation');
 const party=[a,b,c,last];
 for(const u of party.slice(2))await u.join('join',r.id);
 await db.query('update online_presence set x=4,y=10 where user_id=any($1::uuid[])',[party.map(x=>x.uid)]);
 const room=(await a.world('room_create',{name:'QA'+run})).adventure.id;
 for(const u of party.slice(1))await u.world('room_join',{room_id:room});
 const timing=[],busy=[];
 await db.query('update online_adventure_members set y=77 where room_id=$1',[room]);
 for(const [i,u] of party.entries())await db.query('update online_adventure_members set x=$2 where character_id=$1',[u.cid,48+i]);
 await db.query("update online_presence set moved_at='epoch' where user_id=any($1::uuid[])",[party.map(x=>x.uid)]);
 await Promise.all(party.map(async(u,i)=>{
  const session=randomUUID();
  for(let j=0;j<12;j++){
   const start=performance.now();
   const payload={session,sequence:j+1,roomId:room,floor:1,steps:[{x:48+i,y:j%2?77:76}]};
   let result;
   do{
    result=await u.call('online_dungeon_walk',{payload});
    if(result.deferred){busy.push(1);await new Promise(r=>setTimeout(r,80))}
    if(performance.now()-start>4000)throw Error('timed out');
   }while(result.deferred);
   assert.equal(result.ack.accepted,1);
   timing.push(performance.now()-start);
   await u.call('online_room_frame',{known:{}});
   await new Promise(r=>setTimeout(r,230));
  }
 }));
 const attacks=await Promise.all(party.map(u=>u.call('online_session_attack',{direction:'up',known:null})));
 assert(attacks.every(x=>x?.active&&x?.adventure?.inside));
 console.log('PASS concurrent dungeon attack replies');
 await db.query('update online_profiles set super_account=true where user_id=$1',[a.uid]);
 await db.query('update online_adventure_members set floor=2,x=35,y=64 where room_id=$1',[room]);
 await db.query("update online_presence set seen_at=now()-interval '2 minutes' where user_id=any($1::uuid[])",[party.slice(1).map(u=>u.uid)]);
 await a.world('boss_test_warp');
 const arrivals=await Promise.all(party.map(u=>u.world('poll')));
 assert(arrivals.every(s=>s.adventure.floor===2&&s.adventure.bossWarpRevision===1));
 assert.equal(new Set(arrivals.map(s=>s.players.find(p=>p.character_id===s.active.id)).map(p=>p.x+','+p.y)).size,4);
 console.log('PASS floor 2 group warp with three connected idle guests');
 timing.sort((a,b)=>a-b);console.log('walks',timing.length,'deferred',busy.length,'p95 ms',Math.round(timing[Math.floor(timing.length*.95)]),'max',Math.round(timing.at(-1)));
}finally{await app.close();await db.end()}
