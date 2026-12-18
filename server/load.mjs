import {randomUUID} from 'node:crypto';
import {app,db,run,create,received} from './fixture.mjs';
import {setTimeout as wait} from 'node:timers/promises';
const users=[];
try{
 for(const count of [1,4,20,50,100]){
  while(users.length<count){
   const i=users.length,u=await create(i);
   await u.join('public');
   await db.query('update online_presence set x=13,y=10 where user_id=$1',[u.uid]);
   u.room=i%4?users[i-i%4].room:(await u.world('room_create',{name:'Load'+run+i})).adventure.id;
   if(i%4)await u.world('room_join',{room_id:u.room});
   users.push(u);
  }
  for(const [i,u] of users.entries())await db.query("update online_adventure_members set x=$2,y=77 where character_id=$1",[u.cid,48+i%4]);
  await db.query("update online_presence set moved_at='epoch',seen_at=clock_timestamp() where user_id=any($1::uuid[])",[users.map(x=>x.uid)]);
  const samples=[],start=performance.now(),base=received();
  let deferred=0,errors=0;
  await Promise.all(users.map(async(u,i)=>{
   await wait(i%4*25);
   let y=76;
   const session=randomUUID();
   for(let j=1;j<=14;j++){
    const at=performance.now();
    try{
     if(j%3===0){
      const frame=await u.call('online_room_frame',{known:u.known??{}});
      if(frame.tokens)u.known=frame.tokens;
      if(frame.deferred)deferred++;
     }else{
      const payload={session,sequence:j-Math.floor(j/3),roomId:u.room,floor:1,steps:[{x:48+i%4,y}]};
      let r;
      do{
       r=await u.call('online_dungeon_walk',{payload});
       if(r.deferred){deferred++;await wait(80)}
      }while(r.deferred&&performance.now()-at<4000);
      if(r.ack?.accepted===1){y=153-y;samples.push(performance.now()-at)}
      else errors++;
     }
    }catch(e){if(!errors++)console.error(e.message)}
    await wait(Math.max(1,220-(performance.now()-at)));
   }
  }));
  samples.sort((a,b)=>a-b);
  if(errors||samples.length!==count*10)process.exitCode=1;
  console.log(JSON.stringify({count,walks:samples.length,errors,deferred,p50:Math.round(samples[Math.floor(samples.length*.5)]),p95:Math.round(samples[Math.floor(samples.length*.95)]),max:Math.round(samples.at(-1)),mbps:+((received()-base)*.008/(performance.now()-start)).toFixed(2)}));
 }
}finally{await app.close();await db.end()}
