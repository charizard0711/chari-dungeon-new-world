import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';

const migration='202611300005_online_sync_performance.sql';
const {db,login,rpc}=await makeHousingDb({before:migration});
const userId=i=>`11111111-1111-4111-8111-${String(i+1).padStart(12,'0')}`;
const query=async(sql,params=[])=>(await db.query(sql,params)).rows[0]?.value;
const place=(x,y,age)=>{
 return db.query("update online_presence set x=$1,y=$2,moved_at=clock_timestamp()-make_interval(secs=>$3::double precision/1000),seen_at=clock_timestamp() where user_id=auth.uid()",[x,y,age]);
};
const route={steps:[{x:10,y:11},{x:10,y:10},{x:10,y:9}]};
const walk=(payload,message=0,hit=0)=>query('select online_town_walk($1,$2,$3) value',[JSON.stringify(payload),message,hit]);
const live=(message=0,hit=0)=>query('select online_town_live($1,$2) value',[message,hit]);
const measure=async(run,prepare=()=>{})=>{
 for(let i=0;i<5;i++){await prepare();await run();}
 const times=[];
 let value;
 for(let i=0;i<30;i++){
  await prepare();
  const start=performance.now();
  value=await run();
  times.push(performance.now()-start);
 }
 times.sort((a,b)=>a-b);
 return {medianMs:Number(times[15].toFixed(2)),bytes:Buffer.byteLength(JSON.stringify(value))};
};

try{
 const ids=[];
 for(let i=0;i<8;i++){
  const uid=userId(i);
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  const character=(await rpc('create_character',{name:`Bench${i}`,gender:'male'})).characters[0];
  ids.push(character.id);
  await rpc('join',{character_id:character.id});
  await place(14+i,16,10000);
 }
 await login(userId(0));
 const cid=ids[0];
 await place(10,12,10000);
 await db.query('update online_characters set hp=20,move_step_ms=304 where id=$1',[cid]);
 const baseline=await measure(()=>rpc('poll'));
 const baselineWalk=await measure(()=>rpc('walk_batch',route),()=>place(10,12,10000));
 const sql=await readFile(new URL('../supabase/migrations/'+migration,import.meta.url),'utf8');
 await db.exec(sql);
 await db.exec(sql);
 await place(10,12,145);
 await assert.rejects(walk(route),/少し待って/);
 await place(10,12,470);
 let state=await walk(route);
 assert.deepEqual(state.walkBatch,{accepted:1,stopped:false});
 await db.query('update online_characters set hp=20,skill_steps_remaining=2 where id=$1',[cid]);
 await place(10,12,10000);
 state=await walk(route);
 assert.deepEqual(state.walkBatch,{accepted:3,stopped:false});
 assert.equal(state.progress.hp,await query('select online_character_hp_max($1) value',[cid]));
 assert.equal(state.progress.skillStepsRemaining,0);
 assert.equal(state.players.find(player=>player.character_id===cid).y,9);
 assert(Number(state.townHeal)>0);
 assert.equal(state.townHeal,(await rpc('poll')).townHeal);
 await place(10,12,10000);
 state=await walk({steps:[{x:10,y:11},{x:11,y:10}]});
 assert.deepEqual(state.walkBatch,{accepted:1,stopped:true});
 await db.query('update online_characters set move_step_ms=110 where id=$1',[cid]);
 await place(10,12,295);
 state=await walk(route);
 assert.equal(state.walkBatch.accepted,2);

 await login(userId(1));
 await rpc('chat',{message:'Bench message'});
 await login(userId(0));
 const full=await rpc('poll');
 const lastMessage=full.messages.at(-1).id;
 const lastHit=full.trainingHits?.at(-1)?.id??0;
 const firstLive=await live();
 assert.equal(firstLive.characterId,cid);
 assert.deepEqual(firstLive.players.map(p=>p.character_id).sort(),full.players.map(p=>p.character_id).sort());
 assert.deepEqual(firstLive.messages,full.messages);
 assert.deepEqual((await live(lastMessage,lastHit)).messages,[]);
 assert.deepEqual((await live(lastMessage,lastHit)).trainingHits,[]);
 assert.equal(await query("select has_function_privilege('anon','online_town_live(bigint,bigint)','execute') value"),false);
 assert.equal(await query("select has_function_privilege('authenticated','online_town_live(bigint,bigint)','execute') value"),true);
 const compact=await measure(()=>live(lastMessage,lastHit));
 const compactWalk=await measure(()=>walk(route,lastMessage,lastHit),()=>place(10,12,10000));

 await place(4,10,10000);
 const room=(await rpc('room_create',{name:'Snow idle benchmark'})).adventure.id;
 await db.query('update online_adventure_members set floor=2,x=7,y=71 where character_id=$1',[cid]);
 assert.deepEqual(await live(),{deferred:true});
 assert.deepEqual(await walk(route),{deferred:true});
 await db.query(`select online_snow_save($1,online_snow_state($1)||'{"realtimeAt":0,"enemies":[],"telegraphs":[]}'::jsonb)`,[room]);
 await db.exec(`create temp table snow_writes(n int);
  create function test_snow_write() returns trigger language plpgsql as $$begin
   insert into snow_writes values(1); return new; end$$;
  create trigger count_snow_write after insert or update on online_adventure_snow for each row execute function test_snow_write();`);
 for(let i=0;i<8;i++) await db.query('select online_snow_tick($1)',[room]);
 assert.equal(await query('select count(*)::int value from snow_writes'),0);
 console.log(JSON.stringify({townFull:baseline,townLive:compact,walkFull:baselineWalk,walkCompact:compactWalk,snowIdleWrites:0}));
 console.log('PASS server movement credits, partial collision, fountain healing, town event cursors, permissions and idle snow writes');
}catch(error){
 console.error(error.message,error.where??'',error.stack?.split('\n').slice(1,3).join('\n'));
 process.exitCode=1;
}finally{await db.close();}
