begin;
set local lock_timeout='5s';

-- Completion and its payout are independent of the current arena setup.
create table public.online_room_boss_clears (
 room_id uuid not null references public.online_adventure_rooms(id) on delete cascade,
 floor int not null check(floor between 1 and 5),
 primary key(room_id,floor)
);
alter table public.online_room_boss_clears enable row level security;
revoke all on public.online_room_boss_clears from public,anon,authenticated;

-- Recover paid encounters already present in saved rooms. The next-floor
-- checkpoint also covers older F1/F2 test warps that briefly hid their stairs.
insert into public.online_room_boss_clears(room_id,floor)
select r.id,1 from online_adventure_rooms r where r.status='cleared'
 or r.snapshot->>'stairs'='true' or r.snapshot#>>'{bossEncounter,phase}'='cleared'
 or r.snapshot->'discovered'?'depth2'
 or exists(select 1 from online_adventure_rewards a where a.room_id=r.id)
 or exists(select 1 from online_adventure_xp_awards a where a.room_id=r.id and a.enemy_id='vesper')
union
select r.id,2 from online_adventure_rooms r where r.snapshot->'discovered'?'depth3'
union
select r.id,3 from online_adventure_rooms r where r.snapshot->'discovered'?'depth4'
union
select r.id,4 from online_adventure_rooms r where r.snapshot->'discovered'?'depth5'
union
select f.room_id,2 from online_adventure_snow f where f.snapshot->>'stairs'='true' or f.snapshot#>>'{bossEncounter,phase}'='cleared'
union
select f.room_id,3 from online_adventure_magma f where f.snapshot->>'stairs'='true' or f.snapshot#>>'{bossEncounter,phase}'='cleared'
union
select f.room_id,4 from online_adventure_storm f where f.snapshot->>'stairs'='true' or f.snapshot#>>'{bossEncounter,phase}'='cleared'
union
select f.room_id,5 from online_adventure_dark f where f.snapshot->>'stairs'='true' or f.snapshot#>>'{bossEncounter,phase}'='cleared'
on conflict do nothing;

create function public.online_area_boss_id(floor_no int) returns text
language sql immutable parallel safe as $$
 select case floor_no when 1 then 'vesper' when 2 then 'glacio' when 3 then 'magma_dragon'
  when 4 then 'storm_roc' when 5 then 'dark_lord' end
$$;

create function public.online_room_boss_cleared(rid uuid,floor_no int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select exists(select 1 from online_room_boss_clears where room_id=rid and floor=floor_no)
$$;

create function public.online_rearm_boss_for_test(rid uuid,floor_no int,s jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare boss_id text:=online_area_boss_id(floor_no);
begin
 insert into online_room_boss_clears(room_id,floor) values(rid,floor_no) on conflict do nothing;
 s:=s||'{"bossReplay":true}'::jsonb;
 if floor_no=1 then
  -- The original test warp resets the F1 encounter and broken arena tiles.
  update online_adventure_rooms set snapshot=s where id=rid;
  return;
 elsif floor_no=2 then
  -- The original test warp clears the snow boss, its guards and ice walls.
  perform online_snow_save(rid,s);
  return;
 end if;
 s:=s||jsonb_build_object(
  'stairs',false,
  'bossEncounter',jsonb_build_object('phase','waiting','at',online_adventure_now_ms()),
  'enemies',coalesce((select jsonb_agg(enemy order by pos)
    from jsonb_array_elements(s->'enemies') with ordinality e(enemy,pos)
    where enemy->>'id' is distinct from boss_id),'[]'::jsonb),
  'telegraphs',coalesce((select jsonb_agg(warning order by pos)
    from jsonb_array_elements(s->'telegraphs') with ordinality w(warning,pos)
    where warning->>'source' is distinct from boss_id),'[]'::jsonb)
 );
 case floor_no
  when 3 then perform online_magma_save(rid,s);
  when 4 then perform online_storm_save(rid,s);
  when 5 then perform online_dark_save(rid,s||'{"darkBossPhase":1,"darkEclipsesDone":1,"darkBraziers":{}}'::jsonb);
 end case;
end$$;

do $install$
declare source text;hook text;revisit_begin int;legacy_begin int;
begin
 source:=pg_get_functiondef('public.online_group_boss_test_warp()'::regprocedure);
 revisit_begin:=strpos(source,$old$if actor.floor>=3 and (s#>>'{bossEncounter,phase}'='cleared' or s->>'stairs'='true') then$old$);
 legacy_begin:=strpos(source,$old$if actor.rail_trip is not null then update online_adventure_members set rail_trip=null where id=actor.id;end if;$old$);
 if revisit_begin=0 or legacy_begin<=revisit_begin then raise exception 'Boss replay warp branch hooks missing';end if;
 source:=substring(source,1,revisit_begin-1)||$new$if s#>>'{bossEncounter,phase}'='cleared' or s->>'stairs'='true'
  or (actor.floor=1 and saved_room.status='cleared')
  or online_room_boss_cleared(actor.room_id,actor.floor) then
  perform online_rearm_boss_for_test(actor.room_id,actor.floor,s);
 end if;
 -- Retain the usual staging and multi-floor gathering. In particular, a
 -- passenger reaches the same entrance area as other gathered members.
 $new$||substring(source,legacy_begin);
 hook:=$rx$end;[[:space:]]+end[[:space:]]+if;[[:space:]]+arena:=$rx$;
 if source !~ hook then raise exception 'Boss replay warp end hook missing';end if;
 execute regexp_replace(source,hook,$new$end;

 arena:=$new$);

 source:=pg_get_functiondef('public.online_floor_kill(uuid,int,uuid,jsonb)'::regprocedure);
 hook:=$old$update online_characters c set gold=least(2147483647,c.gold::bigint+$old$;
 if strpos(source,hook)=0 then raise exception 'Boss replay kill payout hook missing';end if;
 execute replace(source,hook,$new$if boss and not retainer and enemy->>'id'=online_area_boss_id(floor_no) then
  insert into online_room_boss_clears(room_id,floor) values(rid,floor_no) on conflict do nothing;
  if not found then return;end if;
 elsif retainer and ((floor_no=1 and (select snapshot->>'bossReplay'='true' from online_adventure_rooms where id=rid))
  or (floor_no=2 and online_snow_state(rid)->>'bossReplay'='true')) then
  return;
 end if;
 $new$||hook);

 source:=pg_get_functiondef('public.online_award_adventure_xp()'::regprocedure);
 hook:=$old$boss:=online_in_boss_room((enemy->>'x')::int,(enemy->>'y')::int);$old$;
 if strpos(source,hook)=0 then raise exception 'Boss replay XP hook missing';end if;
 execute replace(source,hook,hook||$new$
  if new.snapshot->>'bossReplay'='true' and (enemy->>'id'=online_area_boss_id(1) or enemy->>'retainer'='true')
   then continue;end if;$new$);

 source:=pg_get_functiondef('public.online_adventure_board()'::regprocedure);
 hook:=$old$'completed',exists(select 1 from online_adventure_dark f where f.room_id=r.id and f.snapshot->>'stairs'='true')$old$;
 if strpos(source,hook)=0 then raise exception 'Boss replay board completion hook missing';end if;
 execute replace(source,hook,$new$'completed',online_room_boss_cleared(r.id,5) or exists(select 1 from online_adventure_dark f where f.room_id=r.id and f.snapshot->>'stairs'='true')$new$);

 source:=pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure);
 hook:=$old$not (room.status='active' and coalesce((s->'discovered') ? 'depth3',false)) then$old$;
 if strpos(source,hook)=0 then raise exception 'Boss replay finish progression hook missing';end if;
 execute replace(source,hook,$new$not online_room_boss_cleared(room.id,1) and
      not (room.status='active' and coalesce((s->'discovered') ? 'depth3',false)) then$new$);
end$install$;

revoke all on function public.online_area_boss_id(int), public.online_room_boss_cleared(uuid,int),
 public.online_rearm_boss_for_test(uuid,int,jsonb) from public,anon,authenticated;

commit;
