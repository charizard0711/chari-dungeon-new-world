begin;
set local lock_timeout='5s';

-- The first clear owns the reward location even if a SUPER replay resets
-- the encounter. The existing per-player receipt continues to own the claim.
alter table public.online_room_boss_clears
 add column defeat_x integer,
 add column defeat_y integer,
 add constraint online_boss_defeat_coordinates_pair check ((defeat_x is null)=(defeat_y is null));

with clears as materialized (
 select room_id,floor,online_boss_chest_floor_state(room_id,floor) state
 from online_room_boss_clears
), recorded_positions as (
 select c.room_id,c.floor,(e->>'x')::int x,(e->>'y')::int y
 from clears c cross join lateral (
  select e from jsonb_array_elements(coalesce(c.state->'enemies','[]')) e
  where e->>'id'=online_area_boss_id(c.floor) and (e->>'hp')::int<=0
   and jsonb_typeof(e->'x')='number' and jsonb_typeof(e->'y')='number' limit 1
 ) defeat(e)
 where c.state->>'bossReplay' is distinct from 'true'
  and (c.state->>'stairs'='true' or c.state#>>'{bossEncounter,phase}'='cleared')
)
update online_room_boss_clears c set defeat_x=p.x,defeat_y=p.y
from recorded_positions p where (c.room_id,c.floor)=(p.room_id,p.floor);

create function public.online_boss_chest_position(rid uuid,floor_no int) returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select coalesce((
  select jsonb_build_object('id',online_boss_chest_id(floor_no),'x',defeat_x,'y',defeat_y)
  from online_room_boss_clears where room_id=rid and floor=floor_no and defeat_x is not null
 ),online_boss_chest_prop(floor_no))
$$;

create function public.online_pending_boss_chest_position(rid uuid,floor_no int,cid uuid,s jsonb)
returns jsonb language plpgsql stable set search_path=public,pg_temp as $$
begin
 if s->>'stairs' is distinct from 'true' or s#>>'{bossEncounter,phase}' in ('opening','battle','returning')
  or not exists(select 1 from online_boss_chest_claims
   where room_id=rid and floor=floor_no and character_id=cid and claimed_at is null)
 then return null;end if;
 return online_boss_chest_position(rid,floor_no);
end$$;

create function public.online_chest_blocks_at(chest jsonb,x int,y int) returns boolean
language sql immutable parallel safe as $$
 select coalesce(((chest->>'x')::int,(chest->>'y')::int)=(x,y),false)
$$;

revoke all on function public.online_boss_chest_position(uuid,int),
 public.online_pending_boss_chest_position(uuid,int,uuid,jsonb),
 public.online_chest_blocks_at(jsonb,int,int) from public,anon,authenticated;

do $reward$
declare source text;hook text;
begin
 source:=pg_get_functiondef('public.online_boss_chest_record(uuid,int,uuid,jsonb)'::regprocedure);
 hook:='insert into online_boss_chest_claims(room_id,floor,character_id)';
 if strpos(source,hook)=0 then raise exception 'First boss clear position hook missing';end if;
 execute replace(source,hook,$new$update online_room_boss_clears
 set defeat_x=(boss->>'x')::int,defeat_y=(boss->>'y')::int
 where room_id=rid and floor=floor_no and defeat_x is null;
 insert into online_boss_chest_claims(room_id,floor,character_id)$new$);

 source:=pg_get_functiondef('public.online_boss_chest_snapshot(uuid,int,uuid,jsonb)'::regprocedure);
 hook:='online_boss_chest_prop(floor_no)';
 if strpos(source,hook)=0 then raise exception 'Reward snapshot position hook missing';end if;
 execute replace(source,hook,'online_boss_chest_position(rid,floor_no)');

 source:=pg_get_functiondef('public.online_boss_chest_open(uuid,text)'::regprocedure);
 hook:='online_boss_chest_prop(m.floor)';
 if strpos(source,hook)=0 then raise exception 'Reward receipt position hook missing';end if;
 execute replace(source,hook,'online_boss_chest_position(m.room_id,m.floor)');
end$reward$;

-- Keep the existing blocker signatures for enemy AI and visibility. Player
-- movement supplies its own opened IDs to the same underlying blocker.
do $collision$
declare source text;modified text;hook text;rule text;arguments text;decl text;name text;theme text;floor_no int;
 f1_prop_condition constant text:=$old$and(p->>'id'<>'stairs'or coalesce((s->>'stairs')::boolean,false))$old$;
 f1_chest_rule constant text:=$new$and (p->>'kind'<>'chest' or
    (p->>'id'<>'vesper_reward' and not coalesce(opened_chests?(p->>'id'),false))) $new$;
 cursor_init constant text:=$new$
 opened_chests:=s#>array['personalChests',m.character_id::text];
 pending_chest:=online_pending_boss_chest_position(m.room_id,m.floor,m.character_id,s);
 $new$;
begin
 source:=pg_get_functiondef('public.online_frame_blocked(int,int,int,jsonb,jsonb)'::regprocedure);
 if strpos(source,f1_prop_condition)=0 then raise exception 'Floor 1 prop collision hook missing';end if;
 modified:=replace(source,f1_prop_condition,f1_chest_rule||f1_prop_condition);
 execute replace(modified,'frame_cfg jsonb)','frame_cfg jsonb, opened_chests jsonb)');
 execute split_part(source,'AS $function$',1)||
  'AS $body$begin return public.online_frame_blocked(px,py,f,s,frame_cfg,null::jsonb);end$body$';

 source:=pg_get_functiondef('public.online_adventure_blocked_pre_cinematic(int,int,int,jsonb)'::regprocedure);
 if strpos(source,f1_prop_condition)=0 then raise exception 'Legacy floor 1 prop collision hook missing';end if;
 execute replace(source,f1_prop_condition,'and p->>''id''<>''vesper_reward'' '||f1_prop_condition);

 source:=pg_get_functiondef('public.online_dungeon_walk(jsonb)'::regprocedure);
 hook:='for step in select value from jsonb_array_elements(payload->''steps'')';
 if strpos(source,hook)=0 or strpos(source,'online_frame_blocked(nx,ny,m.floor,s,cfg)')=0
  then raise exception 'Floor 1 walk hook missing';end if;
 source:=replace(source,'declare uid uuid', 'declare opened_chests jsonb;pending_chest jsonb;uid uuid');
 source:=replace(source,hook,cursor_init||hook);
 execute replace(source,'online_frame_blocked(nx,ny,m.floor,s,cfg)',
  'online_frame_blocked(nx,ny,m.floor,s,cfg,opened_chests) or online_chest_blocks_at(pending_chest,nx,ny)');

 source:=pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure);
 hook:='public.online_adventure_blocked(nx,ny,member.floor,s)';
 if strpos(source,hook)=0 then raise exception 'Legacy floor 1 walk hook missing';end if;
 execute replace(source,hook,$new$(
  online_frame_blocked(nx,ny,member.floor,s,cfg,s#>array['personalChests',c.id::text])
  or online_chest_blocks_at(online_pending_boss_chest_position(room.id,member.floor,c.id,s),nx,ny)
 )$new$);

 for floor_no in 2..5 loop
  theme:=(array['snow','magma','storm','dark'])[floor_no-1];
  name:='online_'||theme||'_blocked';
  arguments:=case when floor_no=2 then 'cfg,s,x,y,gates' else 'cfg,s,x,y' end;
  decl:=case when floor_no=2 then 'jsonb,jsonb,int,int,jsonb' else 'jsonb,jsonb,int,int' end;
  source:=pg_get_functiondef(format('public.%I(%s)',name,decl)::regprocedure);
  if floor_no=2 then
   hook:=$old$p->>'kind' in('chest','portal','hearth','furnace')$old$;
   modified:=replace(source,'gates jsonb DEFAULT ''{}''::jsonb)','gates jsonb, opened_chests jsonb)');
   rule:=$new$p->>'kind' in('portal','hearth','furnace')$new$;
  else
   hook:=format($old$(p->>'id'<>%L or s->>'stairs'='true')$old$,theme||'_reward');
   modified:=replace(source,'y integer)','y integer, opened_chests jsonb)');
   rule:='(p->>''kind''<>''chest'' or ('||format('p->>''id''<>%L',theme||'_reward')
    ||' and not coalesce(opened_chests?(p->>''id''),false)))';
  end if;
  if strpos(modified,hook)=0 or modified=source then raise exception 'Chest prop collision hook missing for %',theme;end if;
  if floor_no=2 then
   rule:=rule||$new$ or (p->>'kind'='chest' and p->>'id'<>'snow_reward'
    and not coalesce(opened_chests?(p->>'id'),false))$new$;
  end if;
  execute replace(modified,hook,rule);
  execute split_part(source,'AS $function$',1)||format('AS $body$select public.%I(%s,null::jsonb)$body$',name,arguments);

  source:=pg_get_functiondef(format('public.online_%s_walk(online_adventure_members,online_presence,uuid,int,jsonb)',theme)::regprocedure);
  hook:='for step in select value from jsonb_array_elements(payload->''steps'')';
  if strpos(source,hook)=0 then raise exception 'Chest walk hook missing for %',theme;end if;
  source:=replace(source,'declare','declare opened_chests jsonb;pending_chest jsonb;');
  source:=replace(source,hook,cursor_init||hook);
  arguments:=case when floor_no=2 then 'cfg,s,nx,ny,m.rail_gates' else 'cfg,s,nx,ny' end;
  hook:=format('%I(%s)',name,arguments);
  if strpos(source,hook)=0 then raise exception 'Chest walk blocker hook missing for %',theme;end if;
  source:=replace(source,hook,format('%I(%s,opened_chests) or online_chest_blocks_at(pending_chest,nx,ny)',name,arguments));
  if floor_no=2 then
   hook:='online_snow_blocked(cfg,s,nx+dx,ny+dy,m.rail_gates)';
   if strpos(source,hook)=0 then raise exception 'Chest ice slide blocker hook missing';end if;
   source:=replace(source,hook,$new$online_snow_blocked(cfg,s,nx+dx,ny+dy,m.rail_gates,opened_chests)
    or online_chest_blocks_at(pending_chest,nx+dx,ny+dy)$new$);
  end if;
  execute source;
 end loop;
end$collision$;

revoke all on function public.online_frame_blocked(int,int,int,jsonb,jsonb,jsonb),
 public.online_snow_blocked(jsonb,jsonb,int,int,jsonb,jsonb),
 public.online_magma_blocked(jsonb,jsonb,int,int,jsonb),
 public.online_storm_blocked(jsonb,jsonb,int,int,jsonb),
 public.online_dark_blocked(jsonb,jsonb,int,int,jsonb) from public,anon,authenticated;

commit;
