import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';

const migration='202612050001_online_floor1_attack_hot_path.sql';
const uid='11111111-1111-4111-8111-111111111111';
const {db,login,rpc}=await makeHousingDb({before:migration});
const value=async(source,params=[])=>(await db.query(source,params)).rows[0].value;

try{
  await db.query('insert into auth.users values ($1)',[uid]);
  await login(uid);
  const {characters:[{id:cid}]}=await rpc('create_character',{name:'剣士',gender:'male'});
  await rpc('join',{character_id:cid});
  await db.exec("update online_presence set x=4,y=10,moved_at='epoch' where user_id=auth.uid()");
  const {adventure:{id:rid}}=await rpc('room_create',{name:'攻撃確認'});
  const before=await value("select pg_get_functiondef('public.online_world_warehouse(text,jsonb)'::regprocedure) value");
  assert.match(before,/\nbegin\r?\n/);
  await db.exec(before.replace(/\nbegin\r?\n/,`
begin
 if action='poll' then
  perform set_config('test.warehouse_polls', (coalesce(nullif(current_setting('test.warehouse_polls',true),''),'0')::int+1)::text, true);
 end if;
`));
  await db.exec(`create or replace function online_adventure_now_ms() returns bigint
  language sql volatile security definer set search_path=public,pg_temp as $$select 1900000000000::bigint$$`);

  async function exercise(floor,stale=false){
    await db.exec('begin');
    try{
      await db.exec("select setseed(.27),set_config('test.warehouse_polls','0',true)");
      const x=floor===1?49:31,y=floor===1?77:47;
      await db.query("update online_adventure_members set floor=$1,x=$2,y=$3,attack_at='epoch' where character_id=$4",[floor,x,y,cid]);
      if(floor===1){
        const enemy={id:'m1',key:'m_jelly',name:'ゼリー',x:x+1,y,hp:1,max:12,atk:1,def:0,dir:'left',nextMoveAt:1900000010000,nextAttackAt:1900000010000};
        await db.query(`update online_adventure_rooms set snapshot=snapshot||jsonb_build_object('enemies',$2::jsonb,'telegraphs','[]'::jsonb) where id=$1`,[rid,JSON.stringify([enemy])]);
      }
      if(stale)await db.query(`update online_characters set inventory=inventory-'potion',
        quick_slots=jsonb_set(quick_slots,'{0}','{"category":"item","key":"potion"}') where id=$1`,[cid]);
      const response=await rpc('attack',{dir:'right'});
      assert.equal(response.active?.id,cid);
      assert.equal(response.adventure?.floor,floor);
      assert.ok(response.trainingHits?.some(hit=>hit.character_id===cid), 'full packet still carries the hit event');
      assert.ok(await value("select attack_at>'epoch' as value from online_adventure_members where character_id=$1",[cid]), 'the server saves the attack cooldown');
      if(floor===1){
        assert.equal(response.adventure.snapshot.enemies.find(enemy=>enemy.id==='m1').hp,0);
        assert.equal(response.adventure.snapshot.enemies.filter(enemy=>enemy.fragment).length,2,'the kill still resolves splitting');
      }
      if(stale)assert.equal(response.active.quickSlots?.[0],null,'legacy dangling item slot still repairs');
      return {
        polls:await value("select current_setting('test.warehouse_polls')::int value"),
        result:{keys:Object.keys(response).sort(),
          active:{id:response.active.id,hp:response.active.hp,gold:response.active.gold,exp:response.active.exp,
            inventory:response.active.inventory,quickSlots:response.active.quickSlots},
          players:response.players.map(actor=>[actor.character_id,actor.x,actor.y,actor.dir]),
          enemies:response.adventure.snapshot.enemies.map(enemy=>[enemy.id,enemy.hp,enemy.x,enemy.y]),
          events:response.trainingHits.map(hit=>[hit.character_id,hit.damage,hit.dir,hit.origin_x,hit.origin_y]),
          drops:response.drops.map(drop=>[drop.kind,drop.category,drop.x,drop.y,drop.amount])},
      };
    }finally{await db.exec('rollback');}
  }

  const scenarios=[[1,false],[1,true],[2,false]];
  const baseline=[];
  for(const args of scenarios)baseline.push(await exercise(...args));
  const sql=await readFile(new URL('../supabase/migrations/'+migration,import.meta.url),'utf8');
  await db.exec(sql);
  await db.exec(sql);
  for(const [index,args] of scenarios.entries()){
    const actual=await exercise(...args);
    const expected=baseline[index];
    assert.deepEqual(actual.result,expected.result,`floor ${args[0]} legacy ${args[1]} result parity`);
    assert.equal(actual.polls,expected.polls-(index===0?1:0),`floor ${args[0]} legacy ${args[1]} serialization count`);
  }
  console.log('PASS: floor-1 attack removes one serialization; cooldown, damage, splitting, drops, progression, legacy slots and floor-2 packets preserved.');
}catch(error){
  console.error(error.message,error.where?.split('\n')[0]??'');
  process.exitCode=1;
}finally{await db.close();}
