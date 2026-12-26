import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { makeHousingDb } from './housing-test-db.mjs';

const { db, login, rpc } = await makeHousingDb({ extensions: { pgcrypto } });
try {
 for (const migration of ['towns','aquabelle','aquabelle-market','town-layouts','adventure-refresh','party-passage','villages',
  'cooldown','village-expansion','ramil','jelly-split',...(process.env.ZERO_TEST_ORIGINAL_CLOCK?[]:['attack-motion']),
  'entry-rock','entry-rock-owner','combat-pace','stone-hall','entry-camp','mastery','six-book','six-combat','six-combat','common-skills','skill-books']) {
  await db.exec(await readFile('server/' + migration + '.sql', 'utf8'));
 }
 const open=process.env.ZERO_TEST_OPEN==='1';
 if(open)await db.exec(await readFile('server/open-skills.sql','utf8'));
 console.log('PASS six-combat migration repeated');
 const q = async (sql, params=[]) => (await db.query(sql,params)).rows;
 const scalar = async (...args) => Object.values((await q(...args))[0])[0];
 assert.equal(await scalar("select count(*)::int from pg_proc where starts_with(proname,'zero_six_') and (has_function_privilege('anon',oid,'execute') or has_function_privilege('authenticated',oid,'execute'))"),0);
 const uid=randomUUID();
 await q('insert into auth.users values($1)',[uid]); await login(uid);
 const {characters:[{id}]}=await rpc('create_character',{name:'SixFight',gender:'male'});
 const joined=await rpc('join',{character_id:id});
 if(open){
  assert.equal(joined.active.gear.skillsOpen,true);
  assert.deepEqual(joined.active.gear.weaponSkills,{});
  assert.deepEqual(joined.active.gear.learnedSkills,[]);
 }
 const weapons=await q("select distinct on (family) case when starts_with(key,'w_hammer_') then 'hammer' else weapon_type end family,key from online_catalog where weapon_type is not null and skill is not null order by family,key");
 assert.equal(weapons.length,10);
 for (const w of weapons) await q("select online_give_equipment($1,$2,false)",[id,w.key]);
 await q("update online_catalog set attack_min=100,attack_max=100 where weapon_type is not null");
 await q("update online_presence set x=13,y=10 where user_id=$1",[uid]);
 const room=(await rpc('room_create',{name:'SixCombat'})).adventure.id;
 const allyUser=randomUUID();
 await q('insert into auth.users values($1)',[allyUser]);await login(allyUser);
 const ally=(await rpc('create_character',{name:'SixAlly',gender:'female'})).characters[0].id;
 await rpc('join',{character_id:ally});
 await q("update online_presence set x=13,y=10 where user_id=$1",[allyUser]);
 await rpc('room_join',{room_id:room});
 await login(uid);
 const spot=(await q(`select x,y from online_adventure_rooms r,generate_series(65,83) x,generate_series(62,73) y
 where id=$1 and not exists(select from generate_series(0,7) a,generate_series(-1,1) b where online_adventure_blocked(x+a,y+b,1,snapshot))
 limit 1`,[room]))[0];
 assert.ok(spot);
 await q('update online_adventure_members set x=$2,y=$3 where character_id=$1',[id,spot.x,spot.y]);
 await q('update online_adventure_members set x=$2,y=$3 where character_id=$1',[ally,spot.x+1,spot.y+1]);
 const instances=await scalar("select instances->'weapon' from online_characters where id=$1",[id]);
 const mob=(i,x,y)=>({id:'qa-'+i,key:'slime',hp:10000,max:10000,def:0,atk:100,x:spot.x+x,y:spot.y+y,turnNo:0,dir:'down'});
 let runs=0;
 for(const {family,key} of weapons){
  const index=instances.findIndex(w=>w.key===key);
  const w=instances[index];
  assert.ok(w);
  await rpc('equip',{slot:'weapon',instanceId:w.id,equipped:true});
  const pool=await scalar('select zero_master_six_pool($1)',[family]);
  for(const code of ['base','second','ultimate',...pool]){
   if(!open&&code!=='base')await q("update online_characters set weapon_skills=weapon_skills||jsonb_build_object($2::text,1),gear=gear where id=$1",[id,family+'/'+code]);
   let normal;
   for(const variant of [false,true]){
    // Keep damage fixtures independent of open-mode passive stat bonuses.
    const master={...w.master,...(open?{traits:[]}:{}),bar:[code,'heal','second'],variants:variant?[code]:[]};
    await q("update online_characters set hp=10,weapon_ready_at=null,mastery_ready='{}',instances=jsonb_set(instances,array['weapon',$2::text,'master'],$3::jsonb) where id=$1",[id,String(index),JSON.stringify(master)]);
    await q('update online_characters set weapon_passive=null where id=$1',[id]);
    await q("update online_adventure_members set attack_at='-infinity',six_barrier=0,six_mirror=0 where room_id=$1",[room]);
    await q("update online_characters set hp=5 where id=$1",[ally]);
    await q("update online_presence set seen_at=clock_timestamp() where character_id=$1",[ally]);
    const targets=[mob(1,1,0),mob(3,3,0),mob(4,4,-1),mob(5,2,-1),mob(6,0,1)];
    if(code==='black_feathers')targets[0].hp=4500;
    if(code==='rail_cannon')targets[0].def=50;
    await q("update online_adventure_rooms set snapshot=((snapshot-'weaponEchoes')-'weaponEchoHits')||jsonb_build_object('enemies',$2::jsonb,'realtimeAt',online_adventure_now_ms()+5000) where id=$1",[room,JSON.stringify(targets)]);
    const cast=()=>rpc('skill',{dir:'right',masterSlot:0,masterId:w.id,variant:!variant,code:'ultimate'});
    const result=await cast();
    const event=result.trainingHits.at(-1), snapshot=result.adventure.snapshot;
    const enemies=snapshot.enemies;
    const label=family+'/'+code+' variant='+variant;
    assert.equal(event.mastery.code,code,label);assert.equal(event.mastery.family,family,label);
    assert.equal(event.mastery.variant,variant,label);
    if(code==='base'&&family==='dagger'){
     assert.equal(event.damage,0);assert.equal(enemies[0].hp,10000);
     assert.equal(snapshot.weaponEchoes[0].damage,variant?210:200);
     const later=await scalar("select online_weapon_echo_tick(snapshot,id,1,(snapshot#>>'{weaponEchoes,0,due}')::bigint) from online_adventure_rooms where id=$1",[room]);
     assert.equal(later.enemies[0].hp,variant?9790:9800);
    }else {
     assert.ok(event.damage>0,label);
     assert.equal(event.damage,targets.reduce((sum,mob,i)=>sum+mob.hp-enemies[i].hp,0),label);
     if(variant)assert.ok(event.damage>=normal,label);
     else normal=event.damage;
    }
    if(code==='base'){
     if(family==='bow') {assert.equal(enemies[0].hp,variant?9811:9820);assert.equal(enemies[1].hp,10000);assert.ok(enemies[0].stunnedUntil);}
     if(family==='lance') assert.equal(enemies[0].sixWeaken,variant?22:20);
     if(family==='handgun') assert.equal(enemies[0].sixBreak,variant?12:10);
     if(family==='longsword') assert.equal(result.active.hp,variant?85:80);
     if(family==='greatsword') assert.equal(result.active.hp,variant?32:30);
     if(family==='katana')assert.equal(enemies[0].x,spot.x+2);
    }
    if(code==='incendiary'){
     assert.ok(snapshot.weaponEchoes.length>=2);
     const later=await scalar("select online_weapon_echo_tick(snapshot,id,1,(snapshot#>>'{weaponEchoes,1,due}')::bigint) from online_adventure_rooms where id=$1",[room]);
     assert.ok(later.enemies[0].hp<enemies[0].hp);
    }
    if(code==='dawn_blade'){
     assert.equal(await scalar('select hp from online_characters where id=$1',[ally]),variant?50:5);
     if(variant)await q('update online_adventure_members set x=$2,y=$3 where character_id=$1',[ally,spot.x+1,spot.y+1]);
     if(!variant)await q('update online_adventure_members set x=$2,y=$3 where character_id=$1',[ally,spot.x+5,spot.y]);
    }
    if(code==='bell_chime'||code==='mirror_tide'){
     const guard=()=>scalar('select zero_six_guard($1,$2,100)',[room,id]);
     assert.equal(await guard(),code==='bell_chime'?(variant?50:55):(variant?82:85));
     assert.equal(await guard(),100);
    }
    if(['glacier_pike','fallen_star'].includes(code))assert.equal(event.mastery.focus,'qa-3');
    if(code==='shadow_pin') {assert.ok(enemies[0].nextMoveAt);assert.equal(enemies[1].hp,10000);}
    if(code==='mountain_split')assert.equal(enemies[0].sixBreak,variant?14:12);
    if(code==='thunder_trio')assert.equal(event.damage,variant?231:220);
    if(code==='thunder_maul')assert.ok(enemies[0].stunnedUntil);
    if(code==='crimson_oath')assert.ok(result.active.hp>10);
    if(code==='ultimate'||code==='thunder_trio'){
     await q("update online_adventure_members set attack_at='-infinity' where room_id=$1",[room]);
     await assert.rejects(cast(),/チャージ/);
    }
    runs++;
   }
  }
  console.log('PASS',family,'6 skills in both colours');
 }
 assert.equal(runs,120);
 // A real enemy step consumes a barrier and calculates the lance debuff on the server.
 await q("update online_characters set hp=100,weapon_passive=null where id=$1",[id]);
 await q("update online_adventure_members set six_barrier=40,six_mirror=0 where character_id=$1",[id]);
 const foe={...mob(1,1,0),sixWeaken:20,sixWeakenUntil:Date.now()+120000};
 await q("select online_enemy_step_cached($1,'qa-1',$2,jsonb_build_object('enemies',$3::jsonb),(select data from online_adventure_config where id='floor1'))",[room,id,JSON.stringify([foe])]);
 assert.equal(await scalar("select six_barrier from online_adventure_members where character_id=$1",[id]),0);
 const hp=await scalar("select hp from online_characters where id=$1",[id]);
 assert.ok(hp>=60&&hp<80,'lance weakness and barrier should combine, got HP='+hp);
 assert.equal(await scalar("select zero_six_atk($1::jsonb,$2)",[JSON.stringify(foe),foe.sixWeakenUntil+1]),100);
 // Check geometry in all four directions, including a miss at a side or range boundary.
 for(const [dx,dy] of [[0,1],[1,0],[-1,0],[0,-1]]){
  const hit=(f,s)=>scalar(`select zero_six_hit('{"code":"lance_shower"}','{}',$1,$2,$3,$4,false)`,[dx*f+dy*s,dy*f-dx*s,dx,dy]);
  assert.ok(await hit(5,1));assert.ok(await hit(1,-1));
  assert.ok(!await hit(6,1));assert.ok(!await hit(-1,0));assert.ok(!await hit(5,-2));
 }
 console.log('PASS enemy damage integration, debuff expiry and geometry in four directions');
} catch(e) { console.error(e.message,e.detail,e.where,e.position,e.internalQuery,e.stack); process.exitCode=1; }
finally { await db.close(); }
