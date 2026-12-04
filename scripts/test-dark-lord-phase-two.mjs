import assert from 'node:assert/strict';
import {makeHousingDb} from './housing-test-db.mjs';

const {db,login,rpc}=await makeHousingDb();
const val=async(sql,args=[]) => (await db.query(sql,args)).rows[0]?.v;
const ids=[];
const users=['10000000-1000-4000-8000-000000050001','10000000-1000-4000-8000-000000050002'];
const zero=Date.now();
const time=at=>db.query("select set_config('test.rose_now',$1,false)",[String(at)]);
const awaitTime=at=>time(zero+at);
const refresh=()=>db.query('update online_presence set seen_at=clock_timestamp(),moved_at=\'epoch\' where character_id=any($1::uuid[])',[ids]);

try {
 await db.exec(`create or replace function online_adventure_now_ms() returns bigint
 language sql volatile security definer set search_path=public,pg_temp as $$
 select coalesce(nullif(current_setting('test.rose_now',true),'')::bigint,floor(extract(epoch from clock_timestamp())*1000)::bigint)$$`);
 for(const [i,uid] of users.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  await login(uid);
  ids[i]=(await rpc('create_character',{name:'Rose'+i,gender:'male'})).characters[0].id;
  await rpc('join',{character_id:ids[i]});
 }
 const room=await val("insert into online_adventure_rooms(name,creator,snapshot) values('Rose QA',$1,'{\"discovered\":[\"depth5\"]}') returning id v",[ids[0]]);
 for(const [i,id] of ids.entries()){
  await db.query('insert into online_adventure_members(room_id,character_id,floor,x,y) values($1,$2,5,$3,$4)',[room,id,35,17-i]);
  await db.query("update online_presence set location='dungeon' where character_id=$1",[id]);
 }
 const state=()=>val('select online_dark_state($1) v',[room]);
 const save=patch=>db.query('select online_dark_save($1,online_dark_state($1)||$2::jsonb)',[room,JSON.stringify(patch)]);
 const boss=async()=> (await state()).enemies.find(e=>e.id==='dark_lord');
 const tick=async at=>{await refresh();await awaitTime(at);await db.query('select online_dark_tick($1)',[room]);return state();};
 const put=(i,x,y)=>db.query("update online_adventure_members set x=$2,y=$3,attack_at='epoch' where character_id=$1",[ids[i],x,y]);
 const hp=(i)=>val('select hp v from online_characters where id=$1',[ids[i]]);
 const setHp=(i,health)=>db.query('update online_characters set hp=$2 where id=$1',[ids[i],health]);
 const position=i=>val("select jsonb_build_array(x,y) v from online_adventure_members where character_id=$1",[ids[i]]);
 const setBoss=async patch=>{const prior=await state(); const b=prior.enemies.find(e=>e.id==='dark_lord'); await save({enemies:[{...b,...patch}]});};
 const phaseWarning=s=>s.telegraphs.find(t=>t.source==='dark_lord');
 const walk=async (seq,steps)=>{await login(users[0]);return val('select online_dungeon_walk($1) v',[JSON.stringify({session:'fbf2de85-1de1-4219-b752-d97220bffbee',sequence:seq,roomId:room,floor:5,steps})]);};

 await awaitTime(0);await refresh();
 const cfg=await val('select online_dark_plan() v');
 const seat=cfg.decor.find(d=>d.art==='throne');
 assert.equal(await val("select online_dark_blocked(online_dark_plan(),online_dark_state($1),$2,$3,'[]') v",[room,seat.x,seat.y]),true);
 assert.equal(await boss(),undefined,'waiting actor stays outside the attackable enemy list');
 await save({darkGateOpen:true,enemies:[]});
 await put(1,cfg.boss.x,cfg.boss.y);
 const opening=await walk(1,[cfg.bossPad]);
 assert.equal(opening.snapshot.bossEncounter.phase,'opening');
 assert.equal(await boss(),undefined);
 assert.equal((await walk(2,[{x:35,y:15}])).ack.accepted,0);
 await assert.rejects(rpc('attack',{dir:'up'}),/登場演出中|ボス戦中/);
 assert.equal((await tick(2799)).bossEncounter.phase,'opening');
 const battle=await tick(2950);
 assert.equal(battle.bossEncounter.phase,'battle');
 assert.notDeepEqual([(await boss()).x,(await boss()).y],await position(1),'legacy player on landing avoids collision');
 assert.equal(battle.enemies.filter(e=>e.id==='dark_lord').length,1);

 // Exercise the real weapon path through the old half-HP transition.
 const charge=zero+5000;
 await awaitTime(5000);await refresh();
 await put(0,35,11);await put(1,35,13);
 await setHp(0,101);await setHp(1,99);
 await save({darkEclipsesDone:2,darkBossPhase:2,realtimeAt:0});
 await setBoss({x:35,y:10,hp:641,nextAttackAt:charge,nextMoveAt:charge});
 await login(users[0]);
 const attack=await rpc('attack',{dir:'up'});
 assert.equal((await boss()).hp,640);
 const split=(await state()).darkKingSplit;
 assert(split);
 assert.equal(attack.active.hp,51);
 assert.equal(await hp(1),50);
 assert.equal((await tick(5500)).telegraphs.length,0);

 await put(0,35,11);
 await put(1,35,13);
 await setHp(0,101);
 await db.query("update online_characters set invulnerable_until=clock_timestamp()+interval '1 minute' where id=$1",[ids[1]]);
 const rose=phaseWarning(await tick(6800));
 assert.equal(rose.kind,'dark-rose-cleave');
 assert.equal(rose.knockback,2);
 assert(rose.tiles.some(p=>p.x===35&&p.y===11));
 const impact=await tick(rose.resolvesAt-zero+10);
 assert.deepEqual(await position(0),[35,12],'push moves only to the last free tile');
 assert.deepEqual(await position(1),[35,13],'invulnerable character stays put');
 assert.deepEqual(impact.darkKingKnockback.knockbacks,[{id:ids[0],x:35,y:12}]);
 assert((await hp(0))<101 && (await hp(0))>0);

 const cross=await tick(rose.resolvesAt-zero+540);
 const crossWarning=phaseWarning(cross);
 assert.equal(crossWarning.kind,'dark-rose-cross');
 assert.equal(crossWarning.knockback,1);
 const crossEnemy=await boss();
 const blink=cross.darkKingBlink;
 assert.deepEqual([crossEnemy.x,crossEnemy.y],[blink.toX,blink.toY]);
 assert.equal(await val('select online_dark_blocked(online_dark_plan(),online_dark_state($1),$2,$3) v',[room,blink.toX,blink.toY]),false);

 // Stay out of the cross and keep both fighters alive for the veil.
 await put(0,43,16);
 await put(1,42,16);
 await tick(crossWarning.resolvesAt-zero+10);
 const vanishing=await tick(crossWarning.resolvesAt-zero+555);
 const veil=vanishing.darkKingVeil;
 assert(veil);
 assert.equal(veil.until-veil.at,1000);
 assert.equal(phaseWarning(vanishing),undefined);
 const hidingBoss=await boss();
 await put(0,hidingBoss.x,hidingBoss.y+1);
 await awaitTime(veil.at-zero+700);
 await login(users[0]);
 await rpc('attack',{dir:'up'});
 assert.equal((await boss()).hp,hidingBoss.hp,'ordinary hits cannot hit a hidden boss');
 await db.query("update online_characters set inventory=inventory||'{\"dynamite\":1}'::jsonb where id=$1",[ids[0]]);
 await rpc('use_item',{kind:'dynamite'});
 assert.equal((await boss()).hp,hidingBoss.hp,'items cannot hit a hidden boss');
 await db.query("update online_characters set spirit_element='wind',spirit_skill_steps_remaining=0 where id=$1",[ids[0]]);
 await put(0,hidingBoss.x,hidingBoss.y+1);
 await rpc('cast_character_skill',{key:'spirit'});
 assert.equal((await boss()).hp,hidingBoss.hp,'spirit attacks cannot hit a hidden boss');
 await put(0,42,15);
 assert.equal((await tick(veil.until-zero-1)).darkKingVeil.revealedAt,undefined);
 assert.equal(await val('select online_dark_targetable($1,$2,$3) v',[await state(),hidingBoss,veil.until]),false,
  'targeting stays locked until the authoritative reappearance');
 const revealed=await tick(veil.until-zero);
 assert.equal(phaseWarning(revealed).kind,'dark-rose-ambush');
 assert.equal(revealed.darkKingVeil.revealedAt,veil.until);
 assert.equal(revealed.darkKingBlink.at,veil.until);
 assert.equal(await val('select online_dark_targetable($1,$2,$3) v',[revealed,await boss(),veil.until]),true);
 assert.equal((await boss()).hp,hidingBoss.hp);
 const packed=await val('select online_motion_state($1) v',[ids[0]]);
 assert.deepEqual(packed.snapshot.darkKingSplit,split);
 assert.deepEqual(packed.snapshot.darkKingBlink,revealed.darkKingBlink);
 assert.deepEqual(packed.snapshot.bossEncounter,revealed.bossEncounter);

 const nextVeilAt=veil.until+400;
 const readyToReappear=nextVeilAt+1000;
 const visibleBoss=await boss();
 await db.query("update online_characters set invisible_until=clock_timestamp()+interval '1 minute' where id=any($1::uuid[])",[ids]);
 await save({telegraphs:[],darkKingVeil:{
  at:nextVeilAt,until:readyToReappear,fromX:visibleBoss.x,fromY:visibleBoss.y}});
 await setBoss({rosePattern:2,nextAttackAt:readyToReappear,nextMoveAt:readyToReappear});
 const allConcealed=await tick(readyToReappear-zero);
 assert.equal(allConcealed.darkKingVeil.revealedAt,readyToReappear,'expiry reveals the boss even without a visible target');
 assert.equal(phaseWarning(allConcealed),undefined);
 assert.equal((await boss()).rosePattern,0,'skip the untargeted ambush instead of entering another veil');

 await put(0,35,20);await put(1,36,20);
 const waiting=await tick(readyToReappear-zero+300);
 assert.deepEqual(waiting.bossEncounter.phase,'waiting');
 for(const key of ['darkKingVeil','darkKingSplit','darkKingBlink','darkKingKnockback']){
  assert.equal(waiting[key],undefined,key+' cleared on wipe');
 }
 assert.equal(await boss(),undefined);
 console.log('PASS throne, switch, no opener hits, multiplayer split, knockback, teleport, veil and wipe.');
} finally {await db.close();}
