-- Arena admission uses the same boundaries as combat on every floor. Existing
-- gates and opening control locks still apply after this directional check.
create function public.online_boss_entry_blocked(
 floor_no int, cfg jsonb, s jsonb, from_x int, from_y int, to_x int, to_y int
) returns boolean language sql immutable set search_path to 'public','pg_temp' as $$
 select case when s#>>'{bossEncounter,phase}' in ('opening','battle') then
  coalesce(online_spirit_skill_in_arena(floor_no,cfg,to_x,to_y),false)
  and not coalesce(online_spirit_skill_in_arena(floor_no,cfg,from_x,from_y),false)
 else false end
$$;
revoke all on function public.online_boss_entry_blocked(int,jsonb,jsonb,int,int,int,int) from public,anon,authenticated;

-- Called only after a validated step while holding the existing room lock.
-- A poll, teleport, reconnect or stopped step must never start the encounter.
create function public.online_floor1_boss_step(s jsonb, rid uuid, cid uuid, x int, y int, stamp bigint)
returns jsonb language plpgsql stable set search_path to 'public','pg_temp' as $$
declare participants jsonb;
begin
 if (x,y) is distinct from (47,15) or s#>>'{bossEncounter,phase}' is distinct from 'waiting' then
  return s;
 end if;
 select coalesce(jsonb_agg(a.character_id order by a.character_id),'[]') into participants
 from online_adventure_members a
 join online_presence p on p.character_id=a.character_id
 join online_characters c on c.id=a.character_id
 where a.room_id=rid and a.finished_at is null and a.floor=1 and a.rail_trip is null
 and online_in_boss_room(a.x,a.y) and p.location='dungeon' and c.hp>0
 and (a.character_id=cid or p.seen_at>clock_timestamp()-interval '5 seconds');
 if not (participants ? cid::text) then return s;end if;
 return jsonb_set(s,'{bossEncounter}',jsonb_build_object(
  'phase','opening','at',stamp,'participants',participants,'padCount',1
 ));
end$$;
revoke all on function public.online_floor1_boss_step(jsonb,uuid,uuid,int,int,bigint) from public,anon,authenticated;

do $migration$
declare
 source text;
 before_source text;
 marker text;
 entry_condition text;
 floor_no int;
 theme text;
begin
 select pg_get_functiondef('public.online_maze_sync_pre_cinematic(uuid)'::regprocedure) into source;
 before_source:=source;
 source:=regexp_replace(source,
  $old$(elsif phase='waiting'\s*then)\s*select[^;]+\s+into actors,panel_pressed\s+from[^;]+;$old$,
  '\1');
 if source=before_source then raise exception 'Missing F1 occupancy hook';end if;
 source:=replace(source,
  $old$if panel_pressed then s:=jsonb_set(s,'{bossEncounter}',jsonb_build_object('phase','opening','at',now_ms,'participants',actors,'padCount',1));end if;$old$,
  '');
 if position('if panel_pressed' in source)>0 then raise exception 'Unremoved F1 occupancy hook';end if;
 source:=replace(source,'actors jsonb;panel_pressed boolean;','');
 execute source;

 select pg_get_functiondef('public.online_dungeon_walk(jsonb)'::regprocedure) into source;
 marker:=$old$if m.floor=1 and online_in_boss_room(nx,ny)and not online_in_boss_room(m.x,m.y)and s#>>'{bossEncounter,phase}'in('opening','battle','returning')then stopped:=true;exit;end if;$old$;
 if position(marker in source)=0 then raise exception 'Missing F1 fast entry hook';end if;
 source:=replace(source,marker,$new$
if m.floor=1 and (online_boss_entry_blocked(1,cfg,s,m.x,m.y,nx,ny) or
 s#>>'{bossEncounter,phase}'='returning' and online_in_boss_room(nx,ny) and not online_in_boss_room(m.x,m.y)) then
 stopped:=true;exit;
end if;$new$);
 marker:=$old$if m.floor=1 then perform online_maze_sync(m.room_id);select snapshot into s from online_adventure_rooms where id=m.room_id;end if;$old$;
 if position(marker in source)=0 then raise exception 'Missing F1 fast step hook';end if;
 source:=replace(source,marker,$new$
if m.floor=1 then
 perform online_maze_sync(m.room_id);
 select snapshot into s from online_adventure_rooms where id=m.room_id;
 if (nx,ny)=(47,15) and s#>>'{bossEncounter,phase}'='waiting' then
  s:=online_floor1_boss_step(s,m.room_id,m.character_id,nx,ny,nowms);
  if s#>>'{bossEncounter,phase}'='opening' then stopped:=true;exit;end if;
 end if;
end if;$new$);
 execute source;

 select pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure) into source;
 marker:='spirit_hits jsonb:=''[]'';';
 if position(marker in source)=0 then raise exception 'Missing adventure declarations';end if;
 source:=replace(source,marker,marker||' prior_floor int;entry_cfg jsonb;entry_state jsonb;');
 marker:= $old$select x,y into wx,wy from generate_series(nx-3,nx+3)$old$;
 if position(marker in source)=0 then raise exception 'Missing adventure landing hook';end if;
 source:=replace(source,
  $old$if area is not null then member.floor:=case when area='depth2' then 2 else 1 end;end if;$old$,
  $new$
   prior_floor:=member.floor;
   if area is not null then member.floor:=case when area='depth2' then 2 else 1 end;end if;
   case member.floor
    when 2 then entry_cfg:=online_snow_plan();entry_state:=online_snow_state(room.id);
    when 3 then entry_cfg:=online_magma_plan();entry_state:=online_magma_state(room.id);
    when 4 then entry_cfg:=online_storm_plan();entry_state:=online_storm_state(room.id);
    when 5 then entry_cfg:=online_dark_plan();entry_state:=online_dark_state(room.id);
    else entry_cfg:=cfg;entry_state:=s;
   end case;
   if online_boss_entry_blocked(member.floor,entry_cfg,entry_state,
     case when prior_floor=member.floor then member.x end,
     case when prior_floor=member.floor then member.y end,nx,ny) then
    raise exception 'ボス戦が終わるまで入場できません。';
   end if;
$new$);
 if position('prior_floor:=member.floor;' in source)=0 then raise exception 'Missing adventure landing floor hook';end if;
 marker:='where not public.online_adventure_blocked(x,y,member.floor,s) and not exists';
 if position(marker in source)=0 then raise exception 'Missing adventure landing filter hook';end if;
 source:=replace(source,marker,$new$where not public.online_adventure_blocked(x,y,member.floor,s)
    and not online_boss_entry_blocked(member.floor,entry_cfg,entry_state,
     case when prior_floor=member.floor then member.x end,
     case when prior_floor=member.floor then member.y end,x,y)
    and not exists$new$);
 marker:=$old$if member.floor=1 then for a in select jsonb_array_elements(cfg->'areas')$old$;
 if position(marker in source)=0 then raise exception 'Missing F1 legacy step hook';end if;
 source:=replace(source,marker,$new$
    if member.floor=1 then
     if (nx,ny)=(47,15) then s:=online_floor1_boss_step(s,room.id,c.id,nx,ny,online_adventure_now_ms());end if;
     for a in select jsonb_array_elements(cfg->'areas')$new$);
 execute source;

 -- Keep the original F1 warp/escape restrictions and fail-return cinematic.
 select pg_get_functiondef('public.online_world_pre_target_turns(text,jsonb)'::regprocedure) into source;
 marker:=$old$if online_in_boss_room(nx,ny)and not online_in_boss_room(m.x,m.y)and s->'bossEncounter'->>'phase'in('opening','battle','returning')then raise exception 'ボス戦が終わるまで入場できません。';end if;$old$;
 if position(marker in source)=0 then raise exception 'Missing F1 legacy entry hook';end if;
 source:=replace(source,marker,$new$
   if online_boss_entry_blocked(1,null,s,m.x,m.y,nx,ny) or
    s#>>'{bossEncounter,phase}'='returning' and online_in_boss_room(nx,ny) and not online_in_boss_room(m.x,m.y) then
    raise exception 'ボス戦が終わるまで入場できません。';
   end if;$new$);
 execute source;

 -- The same fast floor walkers are called by both modern and older clients.
 for floor_no,theme in select * from (values(2,'snow'),(3,'magma'),(4,'storm'),(5,'dark')) as themes(floor_no,theme) loop
  select pg_get_functiondef(format('public.online_%s_walk(online_adventure_members,online_presence,uuid,int,jsonb)',theme)::regprocedure) into source;
  marker:=case when floor_no=2 then 'or online_snow_blocked(cfg,s,nx,ny,m.rail_gates)'
   else format('or online_%s_blocked(cfg,s,nx,ny)',theme) end;
  if position(marker in source)=0 then raise exception 'Missing % movement hook',theme;end if;
  entry_condition:=format('or online_boss_entry_blocked(%s,cfg,s,m.x,m.y,nx,ny)',floor_no);
  source:=replace(source,marker,marker||E'\n   '||entry_condition);
  if floor_no=2 then
   marker:='or online_snow_blocked(cfg,s,nx+dx,ny+dy,m.rail_gates)';
   if position(marker in source)=0 then raise exception 'Missing F2 ice-slide hook';end if;
   source:=replace(source,marker,marker||E'\n    or online_boss_entry_blocked(2,cfg,s,nx,ny,nx+dx,ny+dy)');
  end if;
  execute source;
 end loop;

 select pg_get_functiondef('public.online_world_pre_board(text,jsonb)'::regprocedure) into source;
 marker:='s jsonb;target_floor int;';
 if position(marker in source)=0 then raise exception 'Missing legacy movement declarations';end if;
 source:=replace(source,marker,marker||' walked jsonb; reconnect_cfg jsonb;');
 -- Keep a reconnect of the same character in its running encounter, where the
 -- normal town join would overwrite presence.location even with a saved tile.
 marker:=$old$if action in('interact','attack','skill','room_stairs','use_item','room_return','room_finish','room_teleport','room_enter','move') then$old$;
 if position(marker in source)=0 then raise exception 'Missing arena reconnect hook';end if;
 source:=replace(source,marker,$new$
 if action='join' then
  perform online_lock_action('join');
  select * into p from online_presence where user_id=auth.uid() and location='dungeon';
  if p.character_id::text=payload->>'character_id' then
   select * into m from online_adventure_members where character_id=p.character_id and finished_at is null;
   case m.floor
    when 1 then select snapshot into s from online_adventure_rooms where id=m.room_id;
    when 2 then s:=online_snow_state(m.room_id);
    when 3 then reconnect_cfg:=online_magma_plan();s:=online_magma_state(m.room_id);
    when 4 then reconnect_cfg:=online_storm_plan();s:=online_storm_state(m.room_id);
    when 5 then reconnect_cfg:=online_dark_plan();s:=online_dark_state(m.room_id);
    else null;
   end case;
   if online_boss_entry_blocked(m.floor,reconnect_cfg,s,null,null,m.x,m.y) then
    action:='poll';payload:='{}';
   end if;
  end if;
 end if;
$new$||marker);
 -- Legacy multi-step requests used to bypass the floor-specific step handlers.
 marker:='''room_teleport'',''room_enter'',''move'') then';
 if position(marker in source)=0 then raise exception 'Missing legacy movement actions';end if;
 source:=replace(source,marker,'''room_teleport'',''room_enter'',''move'',''walk_batch'') then');
 marker:='rid:=m.room_id;';
 if position(marker in source)=0 then raise exception 'Missing legacy batch hook';end if;
 source:=replace(source,marker,marker||$new$
   if action='walk_batch' then
    if jsonb_typeof(payload->'steps') is distinct from 'array' or jsonb_array_length(payload->'steps') not between 1 and 3 then
     raise exception '移動経路を確認してください。';
    end if;
    case m.floor
     when 2 then walked:=online_snow_walk(m,p,gen_random_uuid(),1,payload);
     when 3 then walked:=online_magma_walk(m,p,gen_random_uuid(),1,payload);
     when 4 then walked:=online_storm_walk(m,p,gen_random_uuid(),1,payload);
     when 5 then walked:=online_dark_walk(m,p,gen_random_uuid(),1,payload);
    end case;
    return online_world_pre_board('poll','{}')||jsonb_build_object('walkBatch',walked->'ack');
   end if;
$new$);
 execute source;

 select pg_get_functiondef('public.online_snow_tick(uuid)'::regprocedure) into source;
 marker:='where not online_snow_blocked(cfg,s,cell.x,cell.y,target.rail_gates)';
 if position(marker in source)=0 then raise exception 'Missing F2 train arrival hook';end if;
 source:=replace(source,marker,marker||E'\n   and not online_boss_entry_blocked(2,cfg,s,target.x,target.y,cell.x,cell.y)');
 marker:='if not online_snow_blocked(cfg,s,target.x+1,target.y) and not online_snow_enemy_at(s,target.x+1,target.y) then';
 if position(marker in source)=0 then raise exception 'Missing F2 wind displacement hook';end if;
 source:=replace(source,marker,$new$
    if not online_snow_blocked(cfg,s,target.x+1,target.y)
     and not online_boss_entry_blocked(2,cfg,s,target.x,target.y,target.x+1,target.y)
     and not online_snow_enemy_at(s,target.x+1,target.y) then$new$);
 execute source;
end$migration$;
