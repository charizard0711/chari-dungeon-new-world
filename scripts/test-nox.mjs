import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';
import {randomUUID} from 'node:crypto';
const {db,login,rpc}=await makeHousingDb();
try{
 for(const f of ['towns','party-passage','ramil'])await db.exec(await readFile('server/'+f+'.sql','utf8'));
 const uid=randomUUID();
 await db.query('insert into auth.users values($1)',[uid]);await login(uid);
 const {characters:[{id}]}=await rpc('create_character',{name:'TestNoX',gender:'male'});
 await rpc('join',{character_id:id});
 await db.query("update online_presence set x=4,y=10 where user_id=$1",[uid]);
 const room=(await rpc('room_create',{name:'Nox'})).adventure.id;
 const set=async v=>(await db.query("update online_adventure_rooms set snapshot=snapshot||$2::jsonb where id=$1 returning snapshot",[room,JSON.stringify(v)])).rows[0].snapshot;
 await db.query('update online_adventure_members set x=49,y=17 where room_id=$1',[room]);
 const at=Date.now(),phase=phase=>({phase,at,participants:[id]});
 const enemies=[{id:'vesper',hp:480,max:480,atk:16},{id:'vesper-retainer-1',retainer:true,hp:100,max:100,atk:16},{id:'guardian',hp:80,max:80,atk:12}];
 const waiting=phase('waiting');
 await set({bossEncounter:waiting,ramil:{x:47,y:77}});
 await set({realtimeAt:at+4000});
 const w=await set({realtimeAt:at+5500});
 assert.equal(Math.abs(w.ramil.x-49)+Math.abs(w.ramil.y-17),1);
 assert.ok(!(await db.query("select zero_party_blocked(m,$1,$2,'tap') blocked from online_adventure_members m where character_id=$3",[w.ramil.x,w.ramil.y,id])).rows[0].blocked);
 await db.exec("update online_presence set moved_at='epoch',seen_at=clock_timestamp()");
 const swap=(await db.query('select online_dungeon_walk($1::jsonb) value',[JSON.stringify({roomId:room,floor:1,session:randomUUID(),sequence:1,steps:[{x:w.ramil.x,y:w.ramil.y}]})])).rows[0].value;
 assert.deepEqual([swap.snapshot.ramil.x,swap.snapshot.ramil.y],[49,17]);
 assert.deepEqual((await db.query('select x,y from online_adventure_members where room_id=$1',[room])).rows[0],{x:w.ramil.x,y:w.ramil.y});
 await db.query('update online_adventure_members set x=47,y=16 where room_id=$1',[room]);
 await db.exec("update online_presence set moved_at='epoch',seen_at=clock_timestamp()");
 await set({keys:['amber','violet'],stairs:false,enemies:[{...enemies[0],boss:true,key:'boss_vesper',hp:0,x:50,y:10}]});
 const walk=(await db.query('select online_dungeon_walk($1::jsonb) value',[JSON.stringify({roomId:room,floor:1,session:randomUUID(),sequence:1,steps:[{x:47,y:15}]})])).rows[0].value;
 assert.equal(walk.snapshot.bossEncounter.phase,'opening');
 await set({bossEncounter:{...walk.snapshot.bossEncounter,at:at-20000},realtimeAt:0});
 const live=(await db.query('select online_combat_pulse() value')).rows[0].value.snapshot;
 console.log('Combat pulse',live.bossEncounter.phase,live.bossEncounter.tutorial,live.enemies.map(e=>[e.id,e.max,e.atk]));
 assert.equal(live.enemies.find(e=>e.id==='vesper').max,240);
 assert.equal(live.enemies.filter(e=>e.retainer&&e.max===50).length,3);
 await set({bossEncounter:phase('returning')});
 await set({bossEncounter:waiting});
 for(let i=0;i<3;i++){
  if(i===2)await db.query('update online_characters set xp_bosses=array[1] where id=$1',[id]);
  const open=await set({bossEncounter:phase('opening')});
  assert.equal(!!open.bossEncounter.tutorial,i<2);
  const b=await set({bossEncounter:phase('battle'),enemies,telegraphs:[{source:'vesper',damage:22}]});
  assert.deepEqual(b.enemies.map(e=>[e.hp,e.max,e.atk]),i<2?[[240,240,8],[50,50,8],[80,80,12]]:[[480,480,16],[100,100,16],[80,80,12]]);
  const next=await set({realtimeAt:at+7000+i,telegraphs:[...b.telegraphs,{source:'vesper-retainer-1',damage:12}]});
  assert.deepEqual(next.enemies,b.enemies);
  assert.deepEqual(next.telegraphs.map(a=>a.damage),i<2?[11,6]:[22,12]);
  if(!i){
   const reset=await set({bossEncounter:phase('returning')});
   assert.equal(reset.enemies[0].max,480);
  }else{
   const end=(await set({bossEncounter:phase('cleared')})).bossEncounter;
   assert.equal(end.untilMs-at,i===1?33000:22000);
   assert.equal((await db.query('select zero_ramil_locked($1,$2,$3) v',[{bossEncounter:end},id,end.untilMs])).rows[0].v,false);
  }
  await set({bossEncounter:waiting});
 }
 console.log('PASS first visit, adjacent escort, collision, boss and guard scaling, retry, clear, veteran');
}catch(e){console.error(e.message,e.where,e.detail,e.stack.slice(0,500));process.exitCode=1}
finally{await db.close()}
