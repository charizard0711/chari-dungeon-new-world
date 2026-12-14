import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {makeHousingDb} from './housing-test-db.mjs';
const {db,login,rpc}=await makeHousingDb({before:'202612140006'});
const q=async(s,...p)=>(await db.query(s,p)).rows;
const one=async(...args)=>(await q(...args))[0];
const players=[];
let room;
try {
 for(let i=0;i<2;i++){
  const uid=randomUUID();
  await q('insert into auth.users values($1)',uid);
  await login(uid);
  const id=(await rpc('create_character',{name:'LevelTest'+i,gender:'male'})).characters[0].id;
  players.push(id);
  await rpc('join',{character_id:id});
  await q('update online_presence set x=4,y=10 where character_id=$1',id);
  room=(await rpc(i?'room_join':'room_create',i?{room_id:room}:{name:'Exp Testing'})).adventure.id;
 }
 const [a,b]=players;
 await q('update online_characters set adventure_xp=1456 where id=$1',b);
 await db.exec(await readFile('supabase/migrations/202612140006_online_xp.sql','utf8'));
 const status=id=>one('select 1+adventure_xp/20 lv,xp_progress::int xp,xp_peak peak from online_characters where id=$1',id);
 const before=await status(b);
 assert.deepEqual(before,{lv:73,xp:660,peak:1});
 const ui=(await rpc('poll')).active;
 assert.equal(ui.level,73);assert.equal(ui.exp,660);
 await q('update online_characters set adventure_xp=0,xp_progress=0');
 await q("update online_presence set location='dungeon',seen_at=now()");
 await q('update online_adventure_members set x=10,y=10');
 const kill=(id,f=1,extra={})=>q('select online_floor_kill($1,$2,$3,$4)',room,f,a,JSON.stringify({id,key:'m_jelly',x:10,y:10,hp:0,...extra}));
 await q('update online_adventure_members set x=22 where character_id=$1',b);
 await kill('test1');
 await kill('test1');
 assert.equal((await status(a)).xp,6);
 assert.equal((await status(b)).xp,6);
 await q('update online_adventure_members set x=23 where character_id=$1',b);
 await kill('test2');
 assert.equal((await status(a)).xp,14);
 assert.equal((await status(b)).xp,6);
 await q("update online_adventure_members set x=10 where character_id=$1",b);
 await q("update online_adventure_members set xp_action_at=now()-interval '61 seconds' where character_id=$1",b);
 await kill('test3');
 assert.deepEqual(await status(a),{lv:2,xp:2,peak:1});
 assert.equal((await status(b)).xp,6);
 await q('update online_adventure_members set floor=2 where character_id=$1',a);
 await kill('test1',2);
 assert.deepEqual(await status(a),{lv:2,xp:14,peak:2});
 assert.equal((await status(b)).xp,6);
 await q('update online_adventure_members set floor=2 where character_id=$1',b);
 await q('update online_characters set adventure_xp=0,xp_progress=0');
 const boss={boss:true,contributors:{[b]:1}};
 await kill('glacio',2,boss);
 assert.deepEqual(await status(a),await status(b));
 const total=async id=>Number((await one('select xp_progress+(select coalesce(sum(online_xp_needed(i)),0) from generate_series(1,c.adventure_xp/20) as i) as total from online_characters c where id=$1',id)).total);
 assert.equal(await total(a),360);
 await kill('glacio',2,boss);
 assert.equal(await total(a),360);
 // Simulate a new room's empty award ledger, retaining the character's first-clear record.
 await q('delete from online_adventure_xp_awards');await q('delete from online_boss_chest_claims');await q('delete from online_room_boss_clears');
 await kill('glacio',2,boss);
 assert.equal(await total(a),540);
 const config=await q(`select n,online_area_boss_id(n) boss, data->'enemies' enemies,
   online_xp_weight(n,jsonb_build_object('id',online_area_boss_id(n))) w
   from generate_series(1,30) n join online_adventure_config on id='floor'||n order by n`);
 assert.equal(config.length,30);
 for(const {n,w,boss} of config){assert.ok(boss);assert.equal(w,n===30?5000:n%5===0?2500:1500)}
 const rates=await q('select online_xp_rate(g,false) r,online_xp_rate(g,true) p from unnest(array[-50,-30,-20,-10,0,10,20]) g');
 assert.deepEqual(rates.map(x=>x.r),[20,40,60,80,100,115,130]);
 assert.ok(rates.every(x=>x.p>=100));
 await q('update online_characters set adventure_xp=0,xp_progress=0,xp_bosses=ARRAY[]::int[],xp_peak=1');
 await q('update online_adventure_members set floor=1 where character_id=$1',b);
 await q("update online_presence set location='town' where character_id=$1",b);
 await q('delete from online_adventure_xp_awards');await q('delete from online_boss_chest_claims');await q('delete from online_room_boss_clears');
 const levels=[];
 for(const {n,boss,enemies} of config){
  await q('update online_adventure_members set floor=$1 where character_id=$2',n,a);
  await q('update online_presence set seen_at=now() where character_id=$1',a);
  for(const e of enemies.filter(e=>e.id!==boss)) await q('select online_distribute_xp($1,$2,$3,$4)',room,n,a,JSON.stringify({...e,x:10,y:10}));
  await kill(boss,n,{boss:true});
  levels.push((await status(a)).lv);
 }
 console.log('Full clear levels',levels.join(','));
 assert.ok(levels.at(-1)>=120&&levels.at(-1)<=150);
 // Exercise the real attack route, including pulse serialization.
 await q("update online_presence set location='dungeon',seen_at=now()");
 await q("update online_adventure_members set floor=1,x=49,y=77,attack_at='epoch' where character_id=$1",b);
 const dummy={id:'xp-dummy',key:'m_jelly',name:'Dummy',x:50,y:77,hp:1,max:12,atk:1,def:0,dir:'left',nextMoveAt:1900000010000,nextAttackAt:1900000010000};
 await q("update online_adventure_rooms set snapshot=snapshot||jsonb_build_object('enemies',$2::jsonb,'telegraphs','[]'::jsonb) where id=$1",room,JSON.stringify([dummy]));
 const hit=await rpc('attack',{dir:'right'});assert.equal(hit.adventure.snapshot.enemies[0].hp,0);
 assert.equal((await status(b)).xp,8);
 assert.equal((await rpc('poll')).active.exp,8);
 // Include future party sizes without increasing the live room capacity.
 for(let i=2;i<6;i++){
  const uid=randomUUID();
  await q('insert into auth.users values($1)',uid);
  await login(uid);
  const id=(await rpc('create_character',{name:'Share'+i,gender:'male'})).characters[0].id;
  players.push(id);
  await rpc('join',{character_id:id});
  await q('insert into online_adventure_members(room_id,character_id) values($1,$2)',room,id);
 }
 for(const [index,expected] of [100,80,70,65,60,55].entries()){
  await q('update online_characters set adventure_xp=1880,xp_progress=0,xp_peak=24');
  await q("update online_presence set location='dungeon',seen_at=now()");
  await q("update online_adventure_members set floor=24,x=10,y=10,xp_action_at=now()");
  const group=players.slice(0,index+1);
  await q('update online_adventure_members set x=30 where not(character_id=any($1::uuid[]))',group);
  await kill('party'+index,24);
  for(const id of players)assert.equal((await status(id)).xp,group.includes(id)?expected:0);
 }

 console.log('PASS migration, HUD, sharing, range, idle, floors, replay, boss, level scaling');
} finally {await db.close()}
