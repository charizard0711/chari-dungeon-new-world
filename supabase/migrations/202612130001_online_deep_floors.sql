-- Extend the elemental engine in place. Floor data stays room-local and lazy;
-- no reset or duplication of existing 1F–10F progress, drops or train passes.
begin;
set local lock_timeout='5s';

-- Fail the entire migration if a required hook changed upstream. Normalize
-- CRLF because SQL editor uploads and prior releases can use different EOLs.
create function pg_temp.deep_patch(fn regprocedure, variadic pairs text[]) returns void
language plpgsql as $body$
declare src text:=replace(pg_get_functiondef(fn),chr(13),'');i int;hook text;
begin
 if cardinality(pairs)%2<>0 then raise exception 'Invalid patch pairs: %',fn;end if;
 for i in 1..cardinality(pairs) by 2 loop
  hook:=replace(pairs[i],chr(13),'');
  if strpos(src,hook)=0 then raise exception 'Missing deep-floor hook in %: %',fn,hook;end if;
  src:=replace(src,hook,replace(pairs[i+1],chr(13),''));
 end loop;
 execute src;
end$body$;

-- Keep identifiers deterministic for immutable loot, rail and boss lookups.
select pg_temp.deep_patch('public.online_deep_rail_prefix(int)',
 $a$when 10 then 'twin_' end$a$,$b$when 10 then 'twin_'
  when 11 then 'spore_'
  when 12 then 'sand_'
  when 13 then 'wreck_'
  when 14 then 'gear_'
  when 15 then 'tempest_'
  when 16 then 'root_'
  when 17 then 'rose_'
  when 18 then 'mirror_'
  when 19 then 'rift_'
  when 20 then 'scales_' end$b$);
select pg_temp.deep_patch('public.online_area_boss_id(int)',
 $a$when 10 then 'twin_ignivel' end$a$,$b$when 10 then 'twin_ignivel'
  when 11 then 'spore_miseria'
  when 12 then 'sand_kairos'
  when 13 then 'wreck_morgan'
  when 14 then 'gear_gerhardt'
  when 15 then 'tempest_twins'
  when 16 then 'root_elda'
  when 17 then 'rose_valeris'
  when 18 then 'mirror_rifrea'
  when 19 then 'rift_void'
  when 20 then 'scales_justia' end$b$);
select pg_temp.deep_patch('public.online_boss_chest_id(int)',
 $a$when 10 then 'twin_reward' end$a$,$b$when 10 then 'twin_reward'
  when 11 then 'spore_reward'
  when 12 then 'sand_reward'
  when 13 then 'wreck_reward'
  when 14 then 'gear_reward'
  when 15 then 'tempest_reward'
  when 16 then 'root_reward'
  when 17 then 'rose_reward'
  when 18 then 'mirror_reward'
  when 19 then 'rift_reward'
  when 20 then 'scales_reward' end$b$);
select pg_temp.deep_patch('public.online_reserve_boss_chest_egg(uuid,int,uuid,jsonb)',
 $a$when floor_no=10 and boss->>'id'='twin_ignivel'$a$,
 $b$when floor_no between 11 and 20 and boss->>'id'=online_area_boss_id(floor_no) then
    case floor_no
     when 15 then case when random()<.5 then 'wind' else 'thunder' end
     when 20 then case when random()<.5 then 'light' else 'dark' end
     else boss->>'element' end
   when floor_no=10 and boss->>'id'='twin_ignivel'$b$);

-- The explicit lists constrain each edit to a known branch in that RPC.
do $extend$
declare fn regprocedure;
begin
 foreach fn in array array[
  'public.online_element_plan(int)'::regprocedure,
  'public.online_element_state(uuid,int)'::regprocedure,
  'public.online_dungeon_walk(jsonb)'::regprocedure,
  'public.online_combat_pulse()'::regprocedure,
  'public.online_motion_state(uuid)'::regprocedure,
  'public.online_adventure_blocked(int,int,int,jsonb)'::regprocedure,
  'public.online_frame_blocked(int,int,int,jsonb,jsonb,jsonb)'::regprocedure,
  'public.online_spirit_skill_blocked(int,jsonb,jsonb,jsonb,boolean,int,int)'::regprocedure,
  'public.online_boss_chest_gear(int,boolean)'::regprocedure,
  'public.online_world_pre_worn_gear(text,jsonb)'::regprocedure,
  'public.online_world_v7(text,jsonb)'::regprocedure
 ] loop
  perform pg_temp.deep_patch(fn,'between 7 and 10','between 7 and 20');
 end loop;
end$extend$;
select pg_temp.deep_patch('public.online_element_advance(online_adventure_members)',
 'm.floor between 7 and 9','m.floor between 7 and 19');
select pg_temp.deep_patch('public.online_world_pre_exploration(text,jsonb)',
 'm.floor between 7 and 10','m.floor between 7 and 20',
 'm.floor in(1,3,4,5,6,7,8,9,10)','(m.floor=1 or m.floor between 3 and 20)');
select pg_temp.deep_patch('public.online_boss_chest_collect(uuid,text)',
 'when 7,8,9,10 then','when 7,8,9,10,11,12,13,14,15,16,17,18,19,20 then');
select pg_temp.deep_patch('public.online_rearm_boss_for_test(uuid,int,jsonb)',
 'when 7,8,9,10 then','when 7,8,9,10,11,12,13,14,15,16,17,18,19,20 then');
select pg_temp.deep_patch('public.online_place_panel(text)',
 'member.floor not between 1 and 10','member.floor not between 1 and 20',
 'when 7,8,9,10 then','when 7,8,9,10,11,12,13,14,15,16,17,18,19,20 then');
select pg_temp.deep_patch('public.online_floor_kill(uuid,int,uuid,jsonb)',
 'floor_no between 7 and 10','floor_no between 7 and 20',
 'floor_no not between 1 and 10','floor_no not between 1 and 20',
 'floor_no between 5 and 10','floor_no between 5 and 20');
select pg_temp.deep_patch('public.online_board_listing(online_adventure_rooms)',
 'r.recruit_floor between 7 and 10','r.recruit_floor between 7 and 20',
 'r.recruit_floor between 3 and 10','r.recruit_floor between 3 and 20');
create or replace function public.online_board_room_floor(s jsonb) returns integer
language sql immutable as $$
 select coalesce((select max(i) from generate_series(2,20) n(i)
   where s->'discovered' ? ('depth'||i)),1)
$$;
select pg_temp.deep_patch('public.online_adventure_board()',
 'case when online_element_plan(10) is not null then online_room_boss_cleared(r.id,10)',
 'case when online_element_plan(20) is not null then online_room_boss_cleared(r.id,20)
       when online_element_plan(10) is not null then online_room_boss_cleared(r.id,10)');

select pg_temp.deep_patch('public.online_spirit_imprint(text,text,jsonb)',
 'else (select snapshot from online_adventure_rooms where id=m.room_id)',
 'when 1 then (select snapshot from online_adventure_rooms where id=m.room_id)
    else online_element_state(m.room_id,m.floor)');
select pg_temp.deep_patch('public.online_weapon_echo_tick(jsonb,uuid,int,bigint)',
 'floor_no between 7 and 10','floor_no between 7 and 20',
 'when 7,8,9,10 then','when 7,8,9,10,11,12,13,14,15,16,17,18,19,20 then',
 $a$else
       (select data from online_adventure_config where id='floor1') end);$a$,
 $b$when 1 then (select data from online_adventure_config where id='floor1')
       else online_element_plan(floor_no) end);$b$);
select pg_temp.deep_patch('public.online_group_boss_test_warp()',
 'actor.floor not between 1 and 10','actor.floor not between 1 and 20',
 $a$else (select data from online_adventure_config where id='floor1') end;$a$,
 $b$when 1 then (select data from online_adventure_config where id='floor1') else online_element_plan(actor.floor) end;$b$,
 'else saved_room.snapshot end;',
 'when 1 then saved_room.snapshot else online_element_state(actor.room_id,actor.floor) end;',
 'else (select snapshot from online_adventure_rooms where id=actor.room_id) end;',
 'when 1 then (select snapshot from online_adventure_rooms where id=actor.room_id)
    else online_element_state(actor.room_id,actor.floor) end;');

select pg_temp.deep_patch('public.online_world_pre_board(text,jsonb)',
 $a$'twin_reward')$a$,$b$'twin_reward','spore_reward','sand_reward','wreck_reward','gear_reward','tempest_reward','root_reward','rose_reward','mirror_reward','rift_reward','scales_reward')$b$,
 'when 7,8,9,10 then','when 7,8,9,10,11,12,13,14,15,16,17,18,19,20 then',
 'target_floor between 3 and 10','target_floor between 3 and 20',
 'm.floor between 2 and 10','m.floor between 2 and 20',
 'between 7 and 10','between 7 and 20',
 $a$result#>>'{adventure,floor}' in ('3','4','5','6','7','8','9','10')$a$,
 $b$(result#>>'{adventure,floor}')::int between 3 and 20$b$);
select pg_temp.deep_patch('public.online_world_adventures(text,jsonb)',
 'member.floor between 7 and 10','member.floor between 7 and 20',
 'member.floor between 2 and 10','member.floor between 2 and 20',
 'when 7,8,9,10 then','when 7,8,9,10,11,12,13,14,15,16,17,18,19,20 then',
 'when 10 then online_element_plan(10) else cfg end;',
 'when 10 then online_element_plan(10) when 1 then cfg else online_element_plan(member.floor) end;',
 $a$if action='room_finish' and online_element_plan(10) is not null$a$,
 $b$if action='room_finish' and online_element_plan(20) is not null and not online_room_boss_cleared(room.id,20)
     then raise exception '先に第20層のボスを倒してください。';end if;
   if action='room_finish' and online_element_plan(20) is null and online_element_plan(10) is not null$b$);

-- The server sends exact affected cells. FX consume the same warning.tiles.
-- Project one bounded arena, never the whole 70x98 map. The same cutouts in
-- special attacks protect the four adjacent shelter cells and the center.
create function public.online_deep_pattern(cfg jsonb,pattern int,ex int,ey int,tx int,ty int,heading text)
returns jsonb language sql immutable set search_path=public,pg_temp as $$
 with arena as (
  select (cfg->>'floor')::int f,(cfg#>>'{arena,x}')::int x0,(cfg#>>'{arena,y}')::int y0,
   (cfg#>>'{arena,w}')::int w,(cfg#>>'{arena,h}')::int h,
   case heading when 'right' then 1 when 'left' then -1 else 0 end dx,
   case heading when 'down' then 1 when 'up' then -1 else 0 end dy
 ), cells as (
  select f,x,y,abs(x-tx) u,abs(y-ty) v,abs(x-ex) a,abs(y-ey) b,
   abs(x-(2*x0+w-1-tx)) mirror_x,(x-ex)*dx+(y-ey)*dy forward_steps,abs((x-ex)*dy-(y-ey)*dx) lateral_steps
  from arena,generate_series(x0,x0+w-1) gx(x),generate_series(y0,y0+h-1) gy(y)
 ), footprint as (
  select x,y,u+v dist from cells
  where case pattern
   when 0 then case f
    when 11 then u*u+v*v<=5 or (u-4)*(u-4)+(v-3)*(v-3)<=3
    when 12 then v<=5 and u<=v+1
    when 13 then v in (0,3) or u=0 and v<=6
    when 14 then a+b between 4 and 5 or a=b or a=0 or b=0 or u+v<=1
    when 15 then (x<ex and v in (0,3)) or (x>=ex and (x+2*(y%2))%5=2) or u+v<=1
    when 16 then a=b or a=2*b or b=2*a or v=0 or u=0
    when 17 then u*u+v*v between 10 and 26 or u+v<=2
    when 18 then least(u,mirror_x)+v<=3 or (v=0 and u+mirror_x<=8)
    when 19 then abs(u-v)<=1 or u+v=6
    when 20 then (a%5=2 and v<=6) or u=0 or v=0
    else false end
   when 1 then forward_steps between 1 and 3 and lateral_steps<=forward_steps
   when 2 then case f
    when 11 then u+v<=3
    when 12 then v<=3 and (u<=1 or u=v)
    when 13 then u<=4 and v<=2
    when 14 then u+v<=1 or greatest(u,v)=3
    when 15 then u<=4 and v<=4 and (u=v or u=0 or v=0)
    when 16 then u<=4 and v<=4 and (u+v<=2 or u*v=0)
    when 17 then u+v<=4 and (u<=1 or v<=1)
    when 18 then least(u,mirror_x)<=1 and v<=2
    when 19 then u<=4 and v<=4 and (u=v or u+v<=2)
    when 20 then u*u+v*v<=12
    else false end
   else false end
 )
 select coalesce(jsonb_agg(jsonb_build_object('x',x,'y',y) order by dist,y,x),'[]')
 from footprint t
 where online_snow_tile(cfg,t.x,t.y) in ('.','A','B','H')
  and (pattern<>0 or not exists(select 1 from jsonb_to_recordset(cfg->'shelters') safe(x int,y int)
        where abs(t.x-safe.x)+abs(t.y-safe.y)<=1))
$$;
revoke all on function public.online_deep_pattern(jsonb,int,int,int,int,int,text) from public,anon,authenticated;

select pg_temp.deep_patch('public.online_element_pattern(jsonb,int,int,int,int,int,text)',
 $a$with direction as ($a$,
 $b$select case when (cfg->>'floor')::int>=11 then online_deep_pattern(cfg,pattern,ex,ey,tx,ty,heading) else (
 with direction as ($b$,
 $a$else false end))$a$, $b$else false end))
 ) end$b$);

select pg_temp.deep_patch('public.online_element_tick(uuid,int)',
 $a$if warning->>'kind'='twin_breath' then$a$,
 $b$if f in (15,20) and warning->>'source'=cfg#>>'{boss,id}' then
    -- Damage, spirit resistance and shield bonuses resolve on the side
    -- actually occupied at impact. Raging bosses exchange the elements.
    warning:=warning||jsonb_build_object('element',case
     when (target.x<(warning->>'originX')::int)<>(warning->>'reversed'='true')
      then case when f=15 then 'wind' else 'light' end
     else case when f=15 then 'thunder' else 'dark' end end);
   elsif warning->>'kind'='twin_breath' then$b$,
 $a$else (array['氷焔の双息'$a$,
 $b$when 11 then (array['燐光の胞子雨','毒傘払い','月白の菌輪'])[pattern+1]
       when 12 then (array['逆流する時砂','砂塵払い','刻の環'])[pattern+1]
       when 13 then (array['幽帆の砲列','幽海斬','呪縛の錨'])[pattern+1]
       when 14 then (array['逆回転する歯車','機巧槌','真鍮の輪'])[pattern+1]
       when 15 then (array['風雷双轟','嵐の双爪','轟雷の風穴'])[pattern+1]
       when 16 then (array['世界樹の根縛','大樹の一撃','落葉の陣'])[pattern+1]
       when 17 then (array['紅月の茨','血薔薇斬','真紅の花冠'])[pattern+1]
       when 18 then (array['鏡花水月','鏡面斬','水鏡の破片'])[pattern+1]
       when 19 then (array['断界の刃','空間断ち','虚空震'])[pattern+1]
       when 20 then (array['日月の審判','裁定の剣','双極の天罰'])[pattern+1]
       else (array['氷焔の双息'$b$,
 $a$case pattern when 0 then (array['wind_gale'$a$,
 $b$case pattern when 0 then case when f>=11 then (cfg->>'prefix')||'_special'
        else (array['wind_gale'$b$,
 $a$'twin_breath'])[f-6]$a$,$b$'twin_breath'])[f-6] end$b$,
 $a$when 'twin_lizard' then '熔岩の爪'$a$,
 $b$when 'spore_cap' then '胞子弾' when 'spore_moth' then '毒鱗粉'
      when 'sand_scarab' then '砂の牙' when 'sand_guard' then '石棺打ち'
      when 'wreck_wisp' then '鬼火' when 'wreck_sailor' then '水葬斬'
      when 'gear_drone' then '放電' when 'gear_soldier' then '歯車斬'
      when 'tempest_fox' then '風裂き' when 'tempest_ram' then '雷角'
      when 'root_bird' then '木の葉刃' when 'root_golem' then '樹撃'
      when 'rose_bat' then '吸血牙' when 'rose_knight' then '毒棘突き'
      when 'mirror_jelly' then '薄氷' when 'mirror_sentinel' then '鏡の矛'
      when 'rift_spark' then '電弧' when 'rift_knight' then '裂空斬'
      when 'scales_eye' then '陽光' when 'scales_guard' then '月影斬'
      when 'twin_lizard' then '熔岩の爪'$b$);

-- Preserve bridge occupancy checks, the switch transaction and normal per-player
-- panels. Out-of-order crests neither toggle a bridge nor bypass the gate.
select pg_temp.deep_patch('public.online_element_walk(online_adventure_members,online_presence,uuid,int,jsonb)',
 $a$if not (crests?(crest->>'id')) then$a$,
 $b$if m.floor in (11,15) and (crest->>'order')::int>jsonb_array_length(crests)+1 then
    stopped:=true;exit;
   end if;
   if not (crests?(crest->>'id')) then$b$,
 $a$if found and (m.floor not in (7,9) or alt) then$a$,
 $b$if found and (m.floor not in (7,9) or alt)
     and (m.floor<>17 or alt=((event_pad->>'order')::int=1)) then
    -- Both mirror seals must be stepped on within 12 seconds. A solo
    -- player can cross the hall. Allies can share the same event window.
    if m.floor=18 then
     if event_pad->>'order'='1' then event_steps:='[]';
     elsif nowms>coalesce((s->>'eventAt')::bigint,0)+12000 then
      event_steps:='[]';
     end if;
    end if;$b$);

-- Take the metadata locks only after checking all of the required RPC anchors.
alter table public.online_adventure_element drop constraint online_adventure_element_floor_no_check,
 add constraint online_adventure_element_floor_no_check check(floor_no between 7 and 20);
alter table public.online_adventure_rooms drop constraint online_adventure_rooms_recruit_floor_check,
 add constraint online_adventure_rooms_recruit_floor_check check(recruit_floor between 1 and 20);
alter table public.online_room_boss_clears drop constraint online_room_boss_clears_floor_check,
 add constraint online_room_boss_clears_floor_check check(floor between 1 and 20);
drop function pg_temp.deep_patch(regprocedure,text[]);
commit;
