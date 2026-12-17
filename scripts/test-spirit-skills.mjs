import assert from 'node:assert/strict';
import { makeHousingDb } from './housing-test-db.mjs';

const { db, login, rpc } = await makeHousingDb({before:'202612170004'}); // Historical imprint contract
const uid = '11111111-1111-4111-8111-111111111111';
const query = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.value;
const floors = [null, 'snow', 'magma', 'storm', 'dark'];
const preferredCenters = [[49,77],[35,64],[33,43],[34,44],[35,51]];
const shapeCounts = { fire:12, ice:12, thunder:8, wind:12, water:15, dark:9, light:12 };
let cid, room;
const cooldown = () => query('select spirit_skill_steps_remaining value from online_characters where id=$1',[cid]);
const spiritCast = (extra = {}) => rpc('cast_character_skill',{ key:'spirit', ...extra });
const setCharacter = (element, steps) => db.query(
 "update online_characters set spirit_element=$2,spirit_skill_steps_remaining=$3,hp=100,invisible_until=clock_timestamp()+interval '1 minute' where id=$1",
 [cid, element, steps],
);
const place = (floor, x, y, dir='right') => db.query(
 "update online_adventure_members set floor=$2,x=$3,y=$4,dir=$5,attack_at='epoch' where character_id=$1",
 [cid, floor, x, y, dir],
);
const state = (name) => name
 ? query('select online_'+name+'_state($1) value',[room])
 : query('select snapshot value from online_adventure_rooms where id=$1',[room]);
const save = (name,s) => name
 ? db.query('select online_'+name+'_save($1,$2::jsonb)',[room,JSON.stringify(s)])
 : db.query('update online_adventure_rooms set snapshot=$2::jsonb where id=$1',[room,JSON.stringify(s)]);
const map = (name) => name
 ? query('select online_'+name+'_plan() value')
 : query("select data value from online_adventure_config where id='floor1'");
const shape = (element,x,y,dir) => query(
 "select jsonb_agg(jsonb_build_object('x',tile_x,'y',tile_y) order by tile_y,tile_x) value from online_spirit_skill_tiles($1,$2,$3,$4)",
 [element,x,y,dir],
);
const reach = (floor,cfg,s,ox,oy,tx,ty) => query(
 "select online_spirit_skill_reachable($1,$2::jsonb,$3::jsonb,'{}',online_spirit_skill_in_arena($1,$2::jsonb,$4,$5),$4,$5,$6,$7) value",
 [floor,JSON.stringify(cfg),JSON.stringify(s),ox,oy,tx,ty],
);
const newest = packet => packet.adventure.snapshot.events.filter(e=>e.action_kind==='spirit_skill').at(-1);

try {
 await db.query('insert into auth.users values($1)',[uid]);
 await login(uid);
 cid=(await rpc('create_character',{name:'SpiritSkill',gender:'male'})).characters[0].id;
 await rpc('join',{character_id:cid});
 await db.query("update online_presence set x=4,y=10 where user_id=$1",[uid]);
 await assert.rejects(spiritCast(), /ダンジョン内/);
 room=(await rpc('room_create',{name:'Skill Test'})).adventure.id;
 await assert.rejects(spiritCast(), /刻印/);
 await assert.rejects(rpc('spirit_skill',{key:'spirit'}), /確認/);

 for (const [element, count] of Object.entries(shapeCounts)) {
  const right=await shape(element,11,19,'right'),down=await shape(element,11,19,'down');
  assert.equal(right.length,count,element);
  assert(!right.some(({x,y})=>x===11&&y===19));
  assert.deepEqual(new Set(down.map(({x,y})=>x+','+y)),new Set(right.map(({x,y})=>(11-(y-19))+','+(19+(x-11)))));
 }
 assert.equal(await shape('earth',0,0,'right'),null);
 assert.deepEqual(await query("select jsonb_build_array(online_spirit_skill_damage(40,'wind','thunder'),online_spirit_skill_damage(40,'fire','fire'),online_spirit_skill_damage(40,'fire','wind'),online_spirit_skill_damage(1,'dark','dark')) value"),[60,30,40,1]);

 for (const [index,name] of floors.entries()) {
  const floor=index+1,layout=await map(name),[x,y]=preferredCenters[index];
  const initial=await state(name);
  const baseline={...initial,enemies:[],telegraphs:[],bossEncounter:{phase:'waiting',at:0},stairs:false};
  assert(await reach(floor,layout,baseline,x,y,x+1,y), 'test hit is reachable at floor '+floor);
  assert(await reach(floor,layout,baseline,x,y,x-1,y), 'test walk is reachable at floor '+floor);
  const foe = {id:'qa-target',key:'m_jelly',name:'Target',x:x+1,y,hp:1000,max:1000,atk:1,def:0,
   dir:'left',nextMoveAt:Date.now()+120_000,nextAttackAt:Date.now()+120_000};
  const outside={...foe,id:'qa-outside',x:x-1};
  await save(name,{...baseline,enemies:[foe,outside]});
  await setCharacter('fire',0);
  await place(floor,x,y);

  const result=await spiritCast({element:'light',dir:'left',origin_x:1,origin_y:1,damage:999999,hit_tiles:[{x:x-1,y}]});
  const event=newest(result);
  assert.equal(event.skill_type,'fire','the server derives the imprint');
  assert.equal(event.dir,'right','the server derives facing');
  assert.equal(event.origin_x,x);
  assert.equal(event.origin_y,y);
  assert.equal(event.hit_target,true);
  assert.equal(event.spirit_hits.length,1);
  assert.deepEqual(event.spirit_hits[0],{x:x+1,y,damage:event.damage});
  assert(event.damage>=20&&event.damage<1000);
  assert(event.hit_tiles.length>1,'effect uses the full footprint');
  assert.equal(result.adventure.snapshot.enemies.find(f=>f.id==='qa-target').hp,1000-event.damage);
  assert.equal(result.adventure.snapshot.enemies.find(f=>f.id==='qa-outside').hp,1000);
  assert.equal(result.active.spiritSkillStepsRemaining,200);
  assert.equal(result.active.invisibleUntil,0);
  await assert.rejects(spiritCast(), /あと200歩/);
  assert.equal((await query('select online_combat_pulse() value')).spiritSkillStepsRemaining,200);

  // Wake and blocked steps do not charge. Successful and retried batches do.
  await save(name,baseline);
  await db.query("update online_presence set moved_at='epoch' where user_id=$1",[uid]);
  await rpc('wait');
  assert.equal(await cooldown(),200);
  await db.query("update online_presence set moved_at='epoch' where user_id=$1",[uid]);
  const walk=(sequence,steps)=>query("select online_dungeon_walk($1::jsonb) value",[JSON.stringify({
   roomId:room,floor,session:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa'+floor,sequence,steps,
  })]);
  const receipt=await walk(1,[{x:x-1,y},{x:x-5,y}]);
  assert.equal(receipt.ack.accepted,1);
  assert.equal(receipt.spiritSkillStepsRemaining,199);
  assert.equal((await walk(1,[{x:x-1,y},{x:x-5,y}])).spiritSkillStepsRemaining,199);
  assert.equal(await cooldown(),199);
 }

 await db.query("update online_presence set location='town',x=12,y=13,moved_at='epoch' where user_id=$1",[uid]);
 await db.query("update online_characters set inventory=inventory||'{\"spirit-egg-light\":1}'::jsonb where id=$1",[cid]);
 const overwritten=await rpc('use_item',{kind:'spirit-egg-light',confirmSpirit:true,expectedSpiritElement:'fire'});
 assert.equal(overwritten.active.spiritElement,'light');
 assert.equal(overwritten.active.spiritSkillStepsRemaining,199);
 await db.query("update online_characters set adventure_xp=80,hp=50,character_skills='[null,\"heal\"]'::jsonb where id=$1",[cid]);
 await assert.rejects(rpc('set_character_skill',{key:'area_heal',slot:1}),/精霊スキル/);
 await assert.rejects(rpc('cast_character_skill',{key:'heal'}),/装備してください/);
 const equipped=await rpc('set_character_skill',{key:'heal',slot:0});
 assert.deepEqual(equipped.active.skillLoadout,['heal','heal'],'the stored slot 2 stays intact');
 assert((await rpc('cast_character_skill',{key:'heal'})).active.hp>50,'slot 1 still casts its equipped skill');
 const town=await query('select online_town_walk($1::jsonb) value',[JSON.stringify({steps:[{x:13,y:13}]})]);
 assert.equal(town.walkBatch.accepted,1);
 assert.equal(town.progress.spiritSkillStepsRemaining,198);
 assert.equal((await query('select online_town_live() value')).spiritSkillStepsRemaining,198);

 // Necklace power cannot push the first boss through its protected HP gate.
 const vesper=(await map(null)).enemies.find(enemy=>enemy.id==='vesper');
 const threshold=Math.ceil(vesper.max*2/3);
 await db.query("update online_presence set location='dungeon' where user_id=$1",[uid]);
 await setCharacter('fire',0);
 await place(1,vesper.x,vesper.y+1,'up');
 await db.query("update online_characters set gear=gear||'{\"necklace\":true,\"necklace_key\":\"n_celestial\"}'::jsonb where id=$1",[cid]);
 await save(null,{...(await state(null)),enemies:[{...vesper,hp:threshold+4,nextMoveAt:Date.now()+60000,nextAttackAt:Date.now()+60000}],
  bossEncounter:{phase:'battle',at:Date.now()-5000,smashCount:0,participants:[cid]},telegraphs:[],stairs:false});
 const gated=await spiritCast();
 assert.equal(newest(gated).spirit_hits[0].damage,4);
 assert.equal(gated.adventure.snapshot.enemies.find(enemy=>enemy.id===vesper.id).hp,threshold);
 assert.equal(gated.adventure.snapshot.stairs,false);

 // A spirit-skill kill completes the fight and stages guaranteed gear in the killer's diamond chest.
 const name='magma',layout=await map(name),dragon=layout.boss;
 await db.query("update online_presence set location='dungeon',moved_at='epoch' where user_id=$1",[uid]);
 await setCharacter('fire',0);
 await place(3,dragon.x,dragon.y+1,'up');
 const fight={...(await state(name)), enemies:[{...dragon,hp:1,nextMoveAt:Date.now()+60000,nextAttackAt:Date.now()+60000}],
  bossEncounter:{phase:'opening',at:Date.now()},magmaGateOpen:true,magmaMidbossDown:true,telegraphs:[]};
 await save(name,fight);
 await assert.rejects(spiritCast(), /演出中/);
 assert.equal(await cooldown(),0);
 await save(name,{...fight,bossEncounter:{phase:'battle',at:Date.now()-5000}});
 const equipmentCount=()=>query('select online_equipment_count(equipment) value from online_characters where id=$1',[cid]);
 const gearBefore=await equipmentCount();
 const cleared=await spiritCast();
 assert.equal(newest(cleared).spirit_hits[0].damage,1);
 assert.equal(cleared.adventure.snapshot.bossEncounter.phase,'cleared');
 assert.equal(cleared.adventure.snapshot.stairs,true);
 assert.equal(cleared.adventure.snapshot.enemies.find(e=>e.id===dragon.id).hp,0);
 assert.deepEqual(cleared.adventure.snapshot.bossChest,{
  id:'magma_reward',x:dragon.x,y:dragon.y,eligible:true,opened:false,
 });
 assert.equal(cleared.bossChestRewards,undefined);
 assert.equal(await equipmentCount(),gearBefore);
 assert.equal((cleared.drops??[]).some(drop=>drop.x===dragon.x&&drop.y===dragon.y&&drop.category!=='item'),false);
 const staged=await query(`select reward_loot value from online_boss_chest_claims
  where room_id=$1 and floor=3 and character_id=$2 and claimed_at is null`,[room,cid]);
 assert.ok(staged.some(reward=>reward.category==='weapon'&&reward.amount===1));
 const opened=await rpc('interact',{id:'magma_reward'});
 const awardedGear=opened.bossChestRewards.filter(reward=>reward.category!=='item');
 assert.equal(opened.adventure.snapshot.bossChest.opened,true);
 assert.deepEqual(awardedGear,staged.filter(reward=>reward.category!=='item'));
 assert.equal(await equipmentCount(),gearBefore+awardedGear.length);
 await assert.rejects(rpc('interact',{id:'magma_reward'}),/開封済み/);
 assert.equal(await cooldown(),200);

 // The room geometry helper rejects casts into another arena, through walls, and isolated diagonal corners.
 const current=await state(name),edge=layout.arena;
 assert.equal(await reach(3,layout,current,edge.x+1,edge.y+1,edge.x-1,edge.y+1),false);
 const [cx,cy]=preferredCenters[2];
 const wallConfig={...layout,rows:[...layout.rows]};
 for(const [x,y] of [[cx+1,cy],[cx,cy+1]]) wallConfig.rows[y]=wallConfig.rows[y].slice(0,x)+'#'+wallConfig.rows[y].slice(x+1);
 assert.equal(await reach(3,wallConfig,current,cx,cy,cx+1,cy+1),false);
 await setCharacter('fire',0);
 await place(3,edge.x+edge.w-1,edge.y+2,'right');
 await assert.rejects(spiritCast(),/届きません/);
 assert.equal(await cooldown(),0);
 await place(3,edge.x+2,edge.y+2,'right');
 const miss=newest(await spiritCast());
 assert.equal(miss.hit_target,false);
 assert.deepEqual(miss.spirit_hits,[]);
 assert(miss.hit_tiles.length>0);
 assert.equal(await cooldown(),200);

 await db.query('update online_characters set spirit_skill_steps_remaining=1 where id=$1',[cid]);
 await place(3,edge.x+5,edge.y+3,'right');
 await assert.rejects(spiritCast(),/あと1歩/);
 await db.query("update online_presence set moved_at='epoch' where user_id=$1",[uid]);
 const lastStep=await query('select online_dungeon_walk($1::jsonb) value',[JSON.stringify({
  roomId:room,floor:3,session:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',sequence:1,steps:[{x:edge.x+6,y:edge.y+3}],
 })]);
 assert.equal(lastStep.ack.accepted,1);
 assert.equal(lastStep.spiritSkillStepsRemaining,0);
 assert.equal((await spiritCast()).active.spiritSkillStepsRemaining,200);
 assert.equal(await query("select has_function_privilege('authenticated','public.online_spirit_skill_tiles(text,int,int,text)','EXECUTE') value"),false);
 console.log('PASS seven rotating spirit ranges, authoritative floor 1–5 casts, accepted movement and replay-safe recharge, persistent overwrite, boss clear, personal diamond chest, and walls');
} catch (error) {
 console.error(error.message, (error.where ?? '').split('\n').slice(0,4).join('\n'), error.stack?.split('\n').find(line=>line.includes('test-spirit-skills')));
 process.exitCode=1;
} finally {
 await db.close();
}
