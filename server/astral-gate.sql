begin;
-- Floor one: two annexes and an isolated landing. Do not register the landing
-- as a discovered area: room_teleport must never offer a shortcut into it.
do $map$
declare cfg jsonb; r jsonb; y int; row_text text; p jsonb;
begin
 select data into strict cfg from online_adventure_config where id='floor1' for update;
 for r in select value from jsonb_array_elements('[ [49,35,4,4],[49,59,4,4],[51,39,1,3],[51,56,1,3],[77,26,7,7] ]') loop
  for y in (r->>1)::int..(r->>1)::int+(r->>3)::int-1 loop
   row_text:=cfg->'rows'->>y;
   cfg:=jsonb_set(cfg,array['rows',y::text],to_jsonb(overlay(row_text placing repeat('.',(r->>2)::int) from (r->>0)::int+1)));
  end loop;
 end loop;
 for p in select value from jsonb_array_elements('[{"id":"hall_north","name":"封印の転送室","label":"","x":49,"y":35,"w":4,"h":4,"sx":50,"sy":37,"color":4685152},{"id":"hall_south","name":"泉の宝物庫","label":"","x":49,"y":59,"w":4,"h":4,"sx":50,"sy":59,"color":4685152}]') loop
  if not cfg->'areas' @> jsonb_build_array(jsonb_build_object('id',p->>'id')) then
   cfg:=jsonb_insert(cfg,'{areas,-1}',p,true);
  end if;
 end loop;
 for p in select value from jsonb_array_elements('[{"id":"hall_cache","kind":"chest","x":51,"y":60,"frame":0,"atlas":"chest","w":0.9,"h":0.9,"size":43,"chestType":"gold","ground":false},{"id":"seal_no1","kind":"seal","x":51,"y":36,"frame":14,"atlas":"detail","w":1,"h":1,"size":43,"chestType":"common","ground":false},{"id":"seal_return","kind":"seal","x":80,"y":31,"frame":14,"atlas":"detail","w":1,"h":1,"size":43,"chestType":"common","ground":false}]') loop
  if not cfg->'props' @> jsonb_build_array(jsonb_build_object('id',p->>'id')) then
   cfg:=jsonb_insert(cfg,'{props,-1}',p,true);
  end if;
 end loop;
 update online_adventure_config set data=jsonb_set(cfg,'{boss,pads}','[{"x":49,"y":19}]') where id='floor1';
end $map$;

-- Existing SUPER catalog authorization applies. No shop price, drops or gacha.
insert into online_catalog(key,category,grade,shop_price,gacha_pool)
 values ('back_key_1','item','D',null,false) on conflict(key) do nothing;

create or replace function zero_astral_loot(bundle jsonb, boss jsonb) returns jsonb
language sql immutable set search_path=public,pg_temp as $$
 select case when boss->>'prismatic'='true' then (
  select jsonb_agg(case when v->>'category'<>'item' and left(v->>'kind',5)<>'star_'
   then jsonb_set(v,'{kind}',to_jsonb('star_'||(v->>'kind'))) else v end order by n)
  from jsonb_array_elements(bundle) with ordinality a(v,n)
 ) else bundle end
$$;
revoke all on function zero_astral_loot(jsonb,jsonb) from public,anon,authenticated;

-- The target is fixed at cast start. Pick the nearest intact 3x3 square,
-- including at the edge of the arena or beside an earlier stab.
create or replace function zero_astral_cast(rid uuid,s jsonb,e jsonb,stamp bigint) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare aim record;center record;pit jsonb;warnings jsonb;
begin
 select a.x,a.y into aim from online_adventure_members a
 join online_characters c on c.id=a.character_id join online_presence p on p.character_id=a.character_id
 where a.room_id=rid and a.floor=1 and a.finished_at is null and online_in_boss_room(a.x,a.y)
 and c.hp>0 and p.location='dungeon' and p.seen_at>clock_timestamp()-interval '30 seconds'
 order by (a.character_id::text=e->>'target') desc,abs(a.x-(e->>'x')::int)+abs(a.y-(e->>'y')::int),a.character_id limit 1;
 if not found then return s;end if;
 for center in select x,y from generate_series(42,57) gx(x),generate_series(4,21) gy(y)
  order by (x-aim.x)^2+(y-aim.y)^2,y,x loop
  if exists(select from jsonb_array_elements(s->'enemies') z where (z->>'hp')::int>0
    and abs((z->>'x')::int-center.x)<=1 and abs((z->>'y')::int-center.y)<=1) then continue;end if;
  select jsonb_agg(jsonb_build_object('x',x,'y',y) order by y,x) into pit
   from generate_series(center.x-1,center.x+1) gx(x),generate_series(center.y-1,center.y+1) gy(y)
   where not online_adventure_blocked(x,y,1,s);
  if coalesce(jsonb_array_length(pit),0)<>9 then continue;end if;
  select coalesce(jsonb_agg(w),'[]') into warnings from jsonb_array_elements(s->'telegraphs') w
   where w->>'source' is distinct from 'vesper';
  return jsonb_set(s,'{bossEncounter}',(s->'bossEncounter')||'{"rainUsed":true,"smashCount":2}')||
   jsonb_build_object('telegraphs',warnings||jsonb_build_array(jsonb_build_object(
    'id','vesper:rain:'||stamp,'source','vesper','pattern',3,'kind','starRain','name','星晶剣雨',
    'targetX',center.x,'targetY',center.y,'castAt',stamp,'durationMs',1900,'resolvesAt',stamp+1900,
    'remaining',2,'damage',22,'pit',pit,'tiles',online_arena_pattern(3,center.x,center.y,0,0,s))));
 end loop;
 return s;
end $$;
revoke all on function zero_astral_cast(uuid,jsonb,jsonb,bigint) from public,anon,authenticated;

-- Resolve damage against the original X first. Then eject everyone on the
-- collapsing square and push other living party members one free step outward.
create or replace function zero_astral_impact(rid uuid,s jsonb,t jsonb,stamp bigint) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare cx int:=(t->>'targetX')::int;cy int:=(t->>'targetY')::int;
 m record;landing record;hits jsonb:='[]';inside_pit boolean;z record;
begin
 if s#>>'{bossEncounter,phase}' is distinct from 'battle' or s#>'{bossEncounter,rainHit}' is not null then return s;end if;
 s:=s||jsonb_build_object('brokenFloors',coalesce(s->'brokenFloors','[]')||(t->'pit'));
 for m in select a.* from online_adventure_members a join online_characters c on c.id=a.character_id
  where a.room_id=rid and a.floor=1 and a.finished_at is null and online_in_boss_room(a.x,a.y) and c.hp>0
  order by abs(a.x-cx)+abs(a.y-cy) desc,a.character_id loop
  inside_pit:=abs(m.x-cx)<=1 and abs(m.y-cy)<=1;
  select x,y into landing from generate_series(41,58) gx(x),generate_series(3,22) gy(y)
   where (inside_pit or (abs(x-m.x)+abs(y-m.y)=1 and abs(x-cx)+abs(y-cy)>abs(m.x-cx)+abs(m.y-cy)))
    and not online_adventure_blocked(x,y,1,s)
    and not exists(select from online_adventure_members a where a.room_id=rid and a.floor=1
     and a.finished_at is null and a.x=gx.x and a.y=gy.y)
    and not exists(select from jsonb_array_elements(s->'enemies') mob where (mob->>'hp')::int>0
     and (mob->>'x')::int=gx.x and (mob->>'y')::int=gy.y)
   order by abs(x-m.x)+abs(y-m.y), (x-cx)^2+(y-cy)^2 desc,y,x limit 1;
  if found then
   update online_adventure_members set x=landing.x,y=landing.y where id=m.id;
   hits:=hits||jsonb_build_array(jsonb_build_object('id',m.character_id,'x',landing.x,'y',landing.y));
  end if;
 end loop;
 -- A guard can still have been pulled into the marked square during the windup.
 for z in select v,n from jsonb_array_elements(s->'enemies') with ordinality a(v,n)
  where (v->>'hp')::int>0 and abs((v->>'x')::int-cx)<=1 and abs((v->>'y')::int-cy)<=1 loop
  select x,y into landing from generate_series(41,58) gx(x),generate_series(3,22) gy(y)
   where not online_adventure_blocked(x,y,1,s)
   and not exists(select from online_adventure_members a where a.room_id=rid and a.floor=1
    and a.finished_at is null and a.x=gx.x and a.y=gy.y)
   and not exists(select from jsonb_array_elements(s->'enemies') mob where (mob->>'hp')::int>0
    and (mob->>'x')::int=gx.x and (mob->>'y')::int=gy.y)
   order by abs(x-(z.v->>'x')::int)+abs(y-(z.v->>'y')::int),y,x limit 1;
  if found then s:=jsonb_set(s,array['enemies',(z.n-1)::text],z.v||to_jsonb(landing));end if;
 end loop;
 return jsonb_set(s,'{bossEncounter,rainHit}',jsonb_build_object('at',stamp,'knockbacks',hits));
end $$;
revoke all on function zero_astral_impact(uuid,jsonb,jsonb,bigint) from public,anon,authenticated;

-- Apply only to the matching definitions, preserving existing combat and RPC guards.
do $patch$
declare rec record; d text; i int;
begin
 for rec in select * from (values
 ('online_world',array[
  $a$if action='cast_panel_skill' and exists$a$,
  $a$if action='drop_item' and payload->>'kind'='back_key_1' then raise exception '裏鍵No1は落とせません。';end if;
  if action='cast_panel_skill' and exists$a$]),
 ('online_dungeon_walk',array['(47,15)','(49,19)']),
 ('online_place_panel',array['(47,15)','(49,19)']),
 ('zero_party_blocked',array['(45,15)','(47,19)']),
 ('zero_ramil_follow',array['(47,15)','(49,19)']),
 ('online_floor1_boss_step',array['(47,15)','(49,19)',
  $a$'padCount',1$a$,$a$'padCount',1,'prismatic',random()<0.01$a$]),
 ('online_world_adventures',array['(47,15)','(49,19)',
  $a$if a->>'kind'='heal' then$a$,
  $a$if a->>'kind'='seal' then
     if member.rail_trip is not null or c.hp<=0 then raise exception '対象の近くで操作してください。';end if;
     if keytext='seal_no1' and coalesce((c.inventory->>'back_key_1')::int,0)<1 then
      raise exception '封印を解くには裏鍵No1が必要です。';
     end if;
     nx:=case when keytext='seal_no1' then 80 else 51 end;
     ny:=case when keytext='seal_no1' then 29 else 37 end;
     select x,y into wx,wy from generate_series(nx-1,nx+1) gx(x),generate_series(ny-1,ny+1) gy(y)
      where not online_adventure_blocked(x,y,1,s)
       and not exists(select 1 from online_adventure_members other where other.room_id=member.room_id and other.floor=1
        and other.finished_at is null and (other.x,other.y)=(gx.x,gy.y))
       and not exists(select 1 from jsonb_array_elements(s->'enemies') z
        where (z->>'hp')::int>0 and ((z->>'x')::int,(z->>'y')::int)=(gx.x,gy.y))
      order by abs(x-nx)+abs(y-ny),y,x limit 1;
     if wx is null then raise exception 'そのマスは埋まっています。';end if;
     update online_adventure_members set x=wx,y=wy,dir='down',boss_warp_revision=boss_warp_revision+1
      where id=member.id returning * into member;
     perform online_explore_step(member.room_id,1,wx,wy,cfg);
    elsif a->>'kind'='heal' then$a$]),
 ('online_maze_sync_pre_cinematic',array[
  $a$e||'{"hp":480,"x":50,"y":10}'::jsonb$a$,
  $a$e||'{"hp":480,"x":50,"y":10}'::jsonb||jsonb_build_object('prismatic',coalesce((s#>>'{bossEncounter,prismatic}')::boolean,false))$a$]),
 ('online_maze_sync_pre_panels',array[
  $a$if smash is null or nowms>=(smash->>'at')::bigint+(smash->>'duration')::int then$a$,
  $a$if boss->>'rainUsed' is distinct from 'true' and (smash is null or smash->>'applied'='true') then
   select value into e from jsonb_array_elements(s->'enemies') where value->>'id'='vesper';
   if (e->>'hp')::int>0 and (e->>'hp')::int*5<=(e->>'max')::int then
    s:=zero_astral_cast(rid,s,e,nowms);
    boss:=s->'bossEncounter';
   end if;
  end if;
  if smash is null or nowms>=(smash->>'at')::bigint+(smash->>'duration')::int then$a$,
  $a$if stage<2 and(e->>'hp')::int>0$a$,
  $a$if stage<2 and(e->>'hp')::int>0 and (e->>'hp')::int*5>(e->>'max')::int$a$,
  $a$and online_in_boss_room(a.x,a.y)and c.hp>0$a$,
  $a$and online_in_boss_room(a.x,a.y) and tiles @> jsonb_build_array(jsonb_build_object('x',a.x,'y',a.y)) and c.hp>0$a$,
  $a$select jsonb_agg(jsonb_build_object('x',x,'y',y)order by score,y,x)into tiles from(
     select x,y,abs(x-bx)+abs(y-(bosy+1))score from generate_series(greatest(42,bx-3),least(57,bx+3))gx(x)cross join generate_series(greatest(4,bosy-2),least(21,bosy+3))gy(y)
     where not online_adventure_blocked(x,y,1,s)and(x<>bx or y<>bosy)and not exists(select 1 from jsonb_array_elements(reserved)z where(z->>'x')::int=gx.x and(z->>'y')::int=gy.y)
     and not exists(select 1 from online_adventure_members a join online_presence p on p.character_id=a.character_id where a.room_id=rid and a.finished_at is null and a.floor=1 and a.x=gx.x and a.y=gy.y and p.location='dungeon')
     and not exists(select 1 from jsonb_array_elements(s->'enemies')z where(z->>'hp')::int>0 and(z->>'x')::int=x and(z->>'y')::int=y)
     order by score,y,x limit 3)q;
    if jsonb_array_length(coalesce(tiles,'[]'))=3 then$a$,
  $a$-- Attack the exact sword tip. Never search for substitute tiles or stall an HP gate.
    if online_in_boss_room(bx,bosy+1) and not online_adventure_blocked(bx,bosy+1,1,s)
       and not exists(select 1 from jsonb_array_elements(s->'enemies') z
         where (z->>'hp')::int>0 and ((z->>'x')::int,(z->>'y')::int)=(bx,bosy+1)) then
     tiles:=jsonb_build_array(jsonb_build_object('x',bx,'y',bosy+1));
    else tiles:='[]';end if;
    if online_in_boss_room(bx,bosy) then$a$]),
 ('online_adventure_tick',array[
  $a$'telegraphs','[]'::jsonb,'realtimePaused',false$a$,
  $a$'telegraphs',coalesce((select jsonb_agg(w||jsonb_build_object('castAt',nowms,'resolvesAt',nowms+1900))
    from jsonb_array_elements(s->'telegraphs') w where w->>'kind'='starRain'),'[]'::jsonb),'realtimePaused',false$a$,
  $a$end loop;
s:=s||jsonb_build_object('telegraphs',danger,'realtimeAt',nowms$a$,
  $a$if t->>'kind'='starRain' then s:=zero_astral_impact(rid,s,t,nowms);end if;
end loop;
s:=s||jsonb_build_object('telegraphs',danger,'realtimeAt',nowms$a$]),
 ('online_arena_pattern',array[
  'or pattern=1 and abs(u)+abs(v)<=2',
  'or pattern=1 and abs(u)+abs(v)<=2 or pattern=3 and abs(u)=abs(v)']),
 ('online_boss_chest_record',array['online_roll_boss_chest_loot(floor_no,true)','zero_astral_loot(online_roll_boss_chest_loot(floor_no,true),boss)']),
 ('online_boss_chest_collect',array['online_roll_boss_chest_loot(m.floor,false)','zero_astral_loot(online_roll_boss_chest_loot(m.floor,false),online_defeated_area_boss(m.floor,s))'])
 ) t(fn,edits)
 union all
 select fn,array[
  $a$jsonb_build_array(cfg->'boss'||jsonb_build_object($a$,
  $a$jsonb_build_array(cfg->'boss'||jsonb_build_object('prismatic',random()<0.01,$a$]
 from unnest(array['online_snow_tick','online_magma_tick','online_storm_tick','online_dark_tick','online_sakura_tick','online_element_tick']) a(fn)
 union all
 select fn,array[
  $a$danger:=coalesce(s->'telegraphs','[]');$a$,
  $a$danger:=coalesce(s->'telegraphs','[]');
 if eid='vesper' and (s#>>'{bossEncounter,smash,applied}'='false'
   or coalesce((s#>>'{bossEncounter,rainHit,at}')::bigint,0)+600>nowms
   or exists(select from jsonb_array_elements(danger) w where w->>'kind'='starRain')) then return s;end if;$a$]
 from unnest(array['online_enemy_step_cached','online_enemy_step_state']) a(fn)
 loop
  select pg_get_functiondef(oid) into strict d from pg_proc where pronamespace='public'::regnamespace and proname=rec.fn;
  d:=replace(d,chr(13)||chr(10),chr(10));
  if strpos(d,'/* astral_gate_v1 */')>0 then continue;end if;
  for i in 1..array_length(rec.edits,1) by 2 loop
   rec.edits[i]:=replace(rec.edits[i],chr(13)||chr(10),chr(10));
   if strpos(d,rec.edits[i])=0 then raise exception 'astral gate mismatch %: %',rec.fn,rec.edits[i];end if;
   d:=replace(d,rec.edits[i],rec.edits[i+1]);
  end loop;
  execute replace(d,'AS $function$','AS $function$ /* astral_gate_v1 */');
 end loop;
end $patch$;
commit;
