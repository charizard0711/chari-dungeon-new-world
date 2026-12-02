begin;
set local lock_timeout = '5s';

alter table public.online_adventure_members add column boss_warp_revision bigint not null default 0
 check (boss_warp_revision>=0);

create function public.online_group_boss_test_warp() returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 uid uuid:=auth.uid();
 actor online_adventure_members;
 saved_room online_adventure_rooms;
 member_to_move record;
 landing record;
 cfg jsonb;
 s jsonb;
 origin_x int;
 origin_y int;
 arena boolean;
 start_x int;
 start_y int;
 occupied jsonb:='[]';
 seen_after timestamptz;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true)
  or not coalesce((select super_account from online_profiles where user_id=uid),false) then
  raise exception 'スーパーアカウント専用です。';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 select m.* into actor from online_presence p join online_adventure_members m on m.character_id=p.character_id
 where p.user_id=uid and p.location='dungeon' and m.finished_at is null and not m.board_parked;
 if not found then raise exception 'ダンジョン内で使用してください。';end if;

 -- Do not acquire any of the guests' advisory user locks. Their requests
 -- may already own them and be waiting on this shared room lock.
 perform pg_advisory_xact_lock(hashtextextended('online-room:'||actor.room_id::text,0));
 select * into actor from online_adventure_members where id=actor.id and finished_at is null and not board_parked for update;
 if not found then raise exception 'ダンジョン内で使用してください。';end if;
 select * into saved_room from online_adventure_rooms where id=actor.room_id for update;
 if not found or saved_room.status='abandoned' then raise exception '参加中の冒険がありません。';end if;
 if actor.floor not between 1 and 5 then raise exception 'この階層にはまだボス部屋がありません。';end if;
 if not exists(select 1 from online_characters where id=actor.character_id and hp>0) then
  raise exception '復活してから使用してください。';
 end if;

 cfg:=case actor.floor when 2 then online_snow_plan() when 3 then online_magma_plan()
  when 4 then online_storm_plan() when 5 then online_dark_plan()
  else (select data from online_adventure_config where id='floor1') end;
 s:=case actor.floor when 2 then online_snow_state(actor.room_id) when 3 then online_magma_state(actor.room_id)
  when 4 then online_storm_state(actor.room_id) when 5 then online_dark_state(actor.room_id)
  else saved_room.snapshot end;
 if s#>>'{bossEncounter,phase}' in ('opening','battle','returning') then
  raise exception '戦闘・演出中は使用できません。';
 end if;

 if actor.floor>=3 and (s#>>'{bossEncounter,phase}'='cleared' or s->>'stairs'='true') then
  -- A revisit uses the usual staging area and leaves the cleared floor intact.
  origin_x:=(cfg#>>'{bossPad,x}')::int;origin_y:=(cfg#>>'{bossPad,y}')::int+1;
 else
  -- Preserve the existing F1 and F2 replay preparation and ordinary warps.
  -- The snow-floor implementation normally refuses passengers, but a group
  -- teleport cancels all of the gathered players' current trips.
  if actor.rail_trip is not null then update online_adventure_members set rail_trip=null where id=actor.id;end if;
  perform online_world_pre_worn_gear('boss_test_warp','{}');
  select * into actor from online_adventure_members where id=actor.id;
  origin_x:=actor.x;origin_y:=actor.y;
  s:=case actor.floor when 2 then online_snow_state(actor.room_id) when 3 then online_magma_state(actor.room_id)
   when 4 then online_storm_state(actor.room_id) when 5 then online_dark_state(actor.room_id)
   else (select snapshot from online_adventure_rooms where id=actor.room_id) end;
 end if;

 arena:=online_spirit_skill_in_arena(actor.floor,cfg,origin_x,origin_y);
 start_x:=case actor.floor when 1 then (cfg#>>'{boss,pads,0,x}')::int
  when 2 then 35 else (cfg#>>'{bossPad,x}')::int end;
 start_y:=case actor.floor when 1 then (cfg#>>'{boss,pads,0,y}')::int
  when 2 then 22 else (cfg#>>'{bossPad,y}')::int end;
 seen_after:=clock_timestamp()-interval '30 seconds';

 for member_to_move in
  select m.id,m.character_id,m.rail_gates,p.user_id
  from online_adventure_members m join online_presence p on p.character_id=m.character_id
  where m.room_id=actor.room_id and m.finished_at is null and not m.board_parked and p.location='dungeon'
   and (m.id=actor.id or p.seen_at>seen_after)
  order by (m.id=actor.id) desc,m.id
 loop
  select tile.x,tile.y into landing
  from generate_series(origin_x-3,origin_x+3) gx(x) cross join generate_series(origin_y-3,origin_y+3) gy(y)
  cross join lateral (select gx.x,gy.y,abs(gx.x-origin_x)+abs(gy.y-origin_y) distance) tile
  where tile.distance<=3
   and (tile.x,tile.y) is distinct from (start_x,start_y)
   and not online_spirit_skill_blocked(actor.floor,cfg,s,member_to_move.rail_gates,arena,tile.x,tile.y)
   and online_spirit_skill_reachable(actor.floor,cfg,s,member_to_move.rail_gates,arena,origin_x,origin_y,tile.x,tile.y)
   and not online_snow_enemy_at(s,tile.x,tile.y)
   and not occupied @> jsonb_build_array(jsonb_build_array(tile.x,tile.y))
   and not exists(
    select 1 from online_adventure_members other join online_presence p on p.character_id=other.character_id
    where other.room_id=actor.room_id and other.floor=actor.floor and other.finished_at is null
     and other.rail_trip is null and other.id<>actor.id and p.location='dungeon'
     and (other.board_parked or p.seen_at<=seen_after) and other.x=tile.x and other.y=tile.y
   )
  order by tile.distance,abs(tile.y-origin_y),tile.y,tile.x limit 1;
  if not found then raise exception 'ボス部屋の転送先が埋まっています。';end if;

  occupied:=occupied||jsonb_build_array(jsonb_build_array(landing.x,landing.y));
  update online_adventure_members set floor=actor.floor,x=landing.x,y=landing.y,dir='up',rail_trip=null,
   boss_warp_revision=boss_warp_revision+1 where id=member_to_move.id;
  update online_presence set dir='up',moved_at=clock_timestamp(),seen_at=clock_timestamp()
   where user_id=member_to_move.user_id and character_id=member_to_move.character_id;
  -- A transport retry can still arrive on the existing motion session.
  -- Retain its sequence while making its old route unusable.
  update online_motion_channels set reply=jsonb_build_object('ack',jsonb_build_object(
   'sequence',sequence,'accepted',0,'stopped',true,'route','[]'::jsonb))
   where character_id=member_to_move.character_id;
  perform online_explore_step(actor.room_id,actor.floor,landing.x,landing.y,cfg);
 end loop;
end$$;

revoke all on function public.online_group_boss_test_warp() from public,anon,authenticated;

do $install$
declare source text; hook text;
begin
 source:=pg_get_functiondef('public.online_world(text,jsonb)'::regprocedure);
 hook:=$old$if action='room_join' and exists($old$;
 if strpos(source,hook)=0 then raise exception 'Group boss Warp RPC hook missing';end if;
 execute replace(source,hook,$new$if action='boss_test_warp' then
  perform online_group_boss_test_warp();
  return online_world_pre_board('poll','{}');
 end if;
 if action='room_join' and exists($new$);

 source:=pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure);
 hook:=$old$'status',room.status,'inside',pres.location='dungeon','floor',member.floor,$old$;
 if strpos(source,hook)=0 then raise exception 'Group boss warp full packet hook missing';end if;
 execute replace(source,hook,hook||$new$'bossWarpRevision',member.boss_warp_revision,$new$);

 source:=pg_get_functiondef('public.online_motion_state(uuid)'::regprocedure);
 hook:=$old$'roomId',m.room_id,$old$;
 if strpos(source,hook)=0 then raise exception 'Group boss warp compact packet hook missing';end if;
 execute replace(source,hook,hook||$new$'bossWarpRevision',m.boss_warp_revision,$new$);

 source:=pg_get_functiondef('public.online_dungeon_walk(jsonb)'::regprocedure);
 hook:=$rx$[[:space:]]*or[[:space:]]+m[.]floor[[:space:]]+is[[:space:]]+distinct[[:space:]]+from[[:space:]]*\(payload->>'floor'\)::int$rx$;
 if source !~ hook then raise exception 'Group boss warp movement floor check missing';end if;
 source:=regexp_replace(source,hook,'');
 hook:=$old$select * into channel from online_motion_channels where character_id=p.character_id;$old$;
 if strpos(source,hook)=0 then raise exception 'Group boss warp movement version hook missing';end if;
 execute replace(source,hook,$new$select * into m from online_adventure_members where id=m.id and finished_at is null;
if not found or m.room_id::text is distinct from payload->>'roomId' then
 raise exception 'エリアが変わりました。状態を再確認してください。';
end if;
if m.floor is distinct from (payload->>'floor')::int or
 (payload?'bossWarpRevision' and payload->'bossWarpRevision' is distinct from to_jsonb(m.boss_warp_revision)) then
 return online_motion_state(p.character_id)||jsonb_build_object('ack',jsonb_build_object(
  'sequence',seq,'accepted',0,'stopped',true,'route','[]'::jsonb));
end if;
$new$||hook);

 source:=pg_get_functiondef('public.online_combat_pulse()'::regprocedure);
 hook:=$rx$\mupdate[[:space:]]+online_presence[[:space:]]+set[[:space:]]+seen_at=clock_timestamp\(\)$rx$;
 if source !~ hook then raise exception 'Group boss warp pulse refresh hook missing';end if;
 execute regexp_replace(source,hook,$new$select * into m from online_adventure_members where id=m.id and finished_at is null;
if not found then return jsonb_build_object('deferred',true);end if;
update online_presence set seen_at=clock_timestamp()$new$);
end$install$;

commit;
