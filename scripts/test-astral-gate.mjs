import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { makeHousingDb } from './housing-test-db.mjs';

const { db, login, rpc } = await makeHousingDb({ extensions: { pgcrypto } });
try {
 for (const migration of ['towns','aquabelle','aquabelle-market','town-layouts','adventure-refresh','party-passage','villages',
  'cooldown','village-expansion','ramil','jelly-split',...(process.env.ZERO_TEST_ORIGINAL_CLOCK?[]:['attack-motion']),
  'entry-rock','entry-rock-owner','combat-pace','stone-hall','entry-camp','mastery','six-book','six-combat','common-skills','skill-books','open-skills','skill-drink','skill-aim','arc-slash','arsenal','astral-gate','astral-gate','floor-one-specialties','nox-defense']) {
  await db.exec(await readFile('server/' + migration + '.sql', 'utf8'));
 }

 const q = async (sql,params=[]) => (await db.query(sql,params)).rows;
 const scalar = async (...args) => Object.values((await q(...args))[0])[0];
 const map=JSON.parse(await readFile('src/online/adventure/floor1-maze.json','utf8'));
 const server=await scalar("select data from online_adventure_config where id='floor1'");
 for (const area of map.areas.filter(r=>r.id.startsWith('hall_'))) {
  assert.deepEqual(server.areas.find(a=>a.id===area.id),area);
  assert.equal(area.w*area.h,16);
 }
 for(const [x,y] of [[51,39],[51,40],[51,41],[51,56],[51,57],[51,58]]){
  for(const plan of [server,map])assert.equal(plan.rows[y].slice(x-1,x+2),'#.#');
 }
 assert.deepEqual(map.boss.pads,server.boss.pads);
 const uid=randomUUID();await q("insert into auth.users values($1)",[uid]);await login(uid);
 const id=(await rpc('create_character',{name:'StarRain',gender:'male'})).characters[0].id;
 await rpc('join',{character_id:id});
 const room= (await rpc('room_create',{name:'StarRain'})).adventure.id;
 const secondUid=randomUUID();await q("insert into auth.users values($1)",[secondUid]);await login(secondUid);
 const ally=(await rpc('create_character',{name:'StarAlly',gender:'male'})).characters[0].id;
 await rpc('join',{character_id:ally});await rpc('room_join',{room_id:room});await login(uid);
 const pos=async(x,y)=>{await q('update online_adventure_members set x=$1,y=$2 where character_id=$3',[x,y,id]);await q("update online_presence set moved_at=now()-interval '4 seconds',seen_at=now() where user_id=$1",[uid])};
 const getPos=()=>q('select x,y from online_adventure_members where character_id=$1',[id]).then(a=>a[0]);
 await pos(51,37);
 await assert.rejects(rpc('interact',{id:'seal_no1'}),/裏鍵No1/);
 await assert.rejects(rpc('claim_item',{key:'back_key_1'}));
 await q("update online_profiles set super_account=true where user_id=$1",[uid]);await q('update online_characters set catalog_unlocked=true where id=$1',[id]);
 await rpc('claim_item',{key:'back_key_1'});
 assert.equal(await scalar("select inventory->>'back_key_1' from online_characters where id=$1",[id]),'1');
 await assert.rejects(rpc('drop_item',{kind:'back_key_1'}),/裏鍵No1/);
 const a=await rpc('interact',{id:'seal_no1'});assert.equal(a.adventure.x,80);assert.equal(a.adventure.y,29);
 assert.deepEqual(await getPos(),{x:80,y:29});
 await pos(80,30);await rpc('interact',{id:'seal_return'});assert.deepEqual(await getPos(),{x:51,y:37});
 await pos(51,59);await rpc('interact',{id:'hall_cache'});await assert.rejects(rpc('interact',{id:'hall_cache'}));
 await pos(49,20);const mv=await scalar("select online_dungeon_walk($1::jsonb)",[JSON.stringify({roomId:room,sequence:1,session:randomUUID(),floor:1,steps:[{x:49,y:19}]})])
 assert.equal(mv.ack.accepted,1);assert.equal(mv.ack.stopped,true);
 const snap=()=>scalar('select snapshot from online_adventure_rooms where id=$1',[room]);
 assert.equal((await snap()).bossEncounter.phase,'opening');
 const upd=s=>q('update online_adventure_rooms set snapshot=$1 where id=$2',[JSON.stringify(s),room])
 let s=await snap();s.bossEncounter.at-=16000;s.bossEncounter.prismatic=true;await upd(s);
 const sync=()=>q('select online_maze_sync($1)',[room]);await sync();s=await snap();let e=s.enemies.find(a=>a.id==='vesper');assert.equal(s.bossEncounter.phase,'battle');
 assert.equal(e.prismatic,true);
 e.nextAreaAt=0;e.nextMoveAt=Date.now()+20000;
 await pos(49,15);
 const step=await scalar("select online_enemy_step_cached($1,'vesper',$2,$3::jsonb,(select data from online_adventure_config where id='floor1'))",[room,id,JSON.stringify(s)]);
 assert.equal(step.telegraphs[0].pattern,0);
 const hp=()=>scalar('select hp from online_characters where id=$1',[id]);
 e.hp=Math.floor(e.max*.6);e.x=48;e.y=11;await upd(s);await sync();s=await snap();
 assert.deepEqual(s.bossEncounter.smash.tiles,[{x:48,y:12}]);
 s.bossEncounter.smash.at-=2200;await upd(s);await sync();s=await snap();
 assert.deepEqual(await getPos(),{x:49,y:15});assert(s.brokenFloors.some(t=>t.x===48&&t.y===12));
 s.bossEncounter.smash.at-=2400;s.bossEncounter.smashCount=2;
 e=s.enemies.find(v=>v.id==='vesper');e.hp=Math.floor(e.max/5)+1;e.target=id;
 await upd(s);await sync();s=await snap();assert(!s.bossEncounter.rainUsed);
 await q('update online_adventure_members set x=53,y=15 where room_id=$1 and character_id=$2',[room,ally]);
 e=s.enemies.find(v=>v.id==='vesper');e.hp=Math.floor(e.max/5);
 // Reproduce a patch installed by postgres while the game's routines run as a non-superuser.
 await db.exec(`
  create role qa_game nologin;
  alter table online_adventure_rooms owner to qa_game;
  alter table online_characters owner to qa_game;
  alter table online_presence owner to qa_game;
  alter table online_adventure_members owner to qa_game;
  alter table online_adventure_config owner to qa_game;
  grant usage on schema public,auth to qa_game;
  grant select,update on all tables in schema public to qa_game;
  grant execute on all functions in schema public to qa_game;
  revoke execute on function zero_astral_cast(uuid,jsonb,jsonb,bigint),zero_astral_impact(uuid,jsonb,jsonb,bigint),
   zero_astral_loot(jsonb,jsonb) from qa_game;
  alter function online_maze_sync_pre_panels(uuid) owner to qa_game;
  alter function online_adventure_tick(uuid) owner to qa_game;
  alter function online_floor_kill(uuid,int,uuid,jsonb) owner to qa_game;
 `);
 await upd(s);
 await assert.rejects(sync(),err=>err.code==='42501'&&err.message.includes('zero_astral_cast'));
 const fix=await readFile('server/astral-permissions.sql','utf8');
 await db.exec(fix);await db.exec(fix);
 assert.equal(await scalar("select count(*)::int from pg_proc where starts_with(proname,'zero_astral_') and has_function_privilege('qa_game',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE')"),3);
 console.log('PASS reproduced 42501 at 20% and repaired game-only permissions');
 const baseline=structuredClone(s);
 const burst=structuredClone(baseline);burst.bossEncounter.smashCount=0;delete burst.bossEncounter.smash;
 await upd(burst);await sync();assert.equal((await snap()).telegraphs[0]?.kind,'starRain');
 await upd(s);await sync();await sync();s=await snap();
 assert.equal(s.bossEncounter.rainUsed,true);
 assert.equal(s.telegraphs.length,1);
 const rain=s.telegraphs[0];assert.equal(rain.kind,'starRain');assert.equal(rain.tiles.length,13);
 assert.equal(rain.pit.length,9);assert.equal(rain.targetX,49);assert.equal(rain.targetY,15);
 for(const tile of rain.tiles)assert.equal(Math.abs(tile.x-49),Math.abs(tile.y-15));
 const now=Number(await scalar('select online_adventure_now_ms()'));
 s.realtimeAt=now-160;s.realtimePaused=false;rain.resolvesAt=now-10;rain.castAt=now-1910;
 for(const mob of s.enemies)mob.nextAreaAt=mob.nextMoveAt=mob.nextAttackAt=now+5000;
 await upd(s);const before=await hp();
 await q('select online_adventure_tick($1)',[room]);await sync();s=await snap();
 assert((await hp())<before);assert.equal(s.bossEncounter.rainHit.knockbacks.length,2);
 assert.equal(s.brokenFloors.length,baseline.brokenFloors.length+9);
 for(let x=48;x<=50;x++)for(let y=14;y<=16;y++)assert(s.brokenFloors.some(t=>t.x===x&&t.y===y));
 for(const tile of rain.pit)assert(await scalar('select online_adventure_blocked($1,$2,1,$3::jsonb)',[tile.x,tile.y,JSON.stringify(s)]));
 const p=await getPos();assert(Math.abs(p.x-49)>1||Math.abs(p.y-15)>1);
 assert.deepEqual((await q('select x,y from online_adventure_members where character_id=$1',[ally]))[0],{x:54,y:15});
 assert(!s.telegraphs.some(t=>t.kind==='starRain'));await sync();assert.deepEqual((await snap()).brokenFloors,s.brokenFloors);
 await pos(41,3);const edge=await scalar('select zero_astral_cast($1,$2::jsonb,$3::jsonb,$4)',[room,JSON.stringify(baseline),JSON.stringify(e),now]);
 assert.equal(edge.telegraphs[0].pit.length,9);assert(edge.telegraphs[0].pit.every(t=>t.x>=41&&t.y>=3));
 await pos(49,15);await upd(baseline);await sync();const saved=await snap();
 saved.realtimePaused=true; saved.realtimeAt=now-5000; await upd(saved);
 await q('select online_adventure_tick($1)',[room]);assert.equal((await snap()).telegraphs.filter(t=>t.kind==='starRain').length,1);
 await upd(s);await pos(48,17);
 // Finish through the ordinary combat RPC after the impact, with the same party.
 const wounded=s.enemies.find(m=>m.id==='vesper');
 Object.assign(wounded,{x:47,y:17,hp:1,def:0,nextAreaAt:now+90000,nextMoveAt:now+90000});
 await upd(s);
 await rpc('attack',{dir:'left'});
 const after=await snap();
 assert.equal(after.bossEncounter.phase,'cleared');
 assert(after.stairs&&after.bossEncounter.nox?.party[id]);
 console.log('PASS killing blow accepted, stairs and Nox defense created');
 const bundle=await scalar('select reward_loot from online_boss_chest_claims where room_id=$1',[room]);
 assert(bundle.filter(t=>t.category!=='item').length>=2);
 assert(bundle.every(t=>t.kind.startsWith('star_')===(t.category!=='item')));console.log('PASS: annexes, operator key, transfer, start panel, one cast at 20%, party knockback, 3x3 collapse, edge, resume, single hole, prismatic chest');
} finally {await db.close()}
