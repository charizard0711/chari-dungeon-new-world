begin;
set local lock_timeout='5s';

alter table public.online_characters add column spirit_skill_steps_remaining int not null default 0
 check (spirit_skill_steps_remaining between 0 and 200);

create function public.online_spirit_weakness(element text) returns text
language sql immutable parallel safe as $$
 select case element
  when 'fire' then 'water' when 'water' then 'thunder' when 'thunder' then 'wind'
  when 'wind' then 'ice' when 'ice' then 'fire' when 'light' then 'dark' when 'dark' then 'light' end
$$;

create or replace function public.online_spirit_damage(base_damage int,spirit text,attack_element text)
returns int language sql immutable parallel safe set search_path=public,pg_temp as $$
 select case
  when base_damage<=0 or spirit is null or attack_element is null then base_damage
  when spirit=attack_element and online_spirit_weakness(spirit) is not null
   then greatest(1,((base_damage::bigint+5)/10)::int)
  when attack_element=online_spirit_weakness(spirit)
   then least(2147483647::bigint,base_damage::bigint*3)::int
  else base_damage
 end
$$;

create function public.online_spirit_skill_damage(base_damage int,attack_element text,defender text)
returns int language sql immutable parallel safe set search_path=public,pg_temp as $$
 select greatest(1,floor(base_damage*case
  when attack_element=online_spirit_weakness(defender) then 1.50
  when attack_element=defender then .75
  else 1.00 end)::int)
$$;

create function public.online_spirit_skill_tiles(element text,ox int,oy int,dir text)
returns table(tile_x int,tile_y int) language sql immutable parallel safe as $$
 with facing as (
  select case dir when 'right' then 1 when 'left' then -1 else 0 end dx,
   case dir when 'down' then 1 when 'up' then -1 else 0 end dy
 )
 select ox+dx*f-dy*s,oy+dy*f+dx*s
 from facing cross join generate_series(-6,6) as f cross join generate_series(-3,3) as s
 where dir in ('up','down','left','right') and case element
  when 'fire' then f between 1 and 4 and abs(s)<=f/2
  when 'ice' then abs(f)+abs(s) between 1 and 2
  when 'thunder' then (f between 1 and 6 and s=0) or (f=5 and abs(s)=1)
  when 'wind' then abs(f) between 1 and 3 and abs(f)=abs(s)
  when 'water' then f between 1 and 3 and abs(s)<=2
  when 'dark' then f between 2 and 4 and abs(s)<=1
  when 'light' then (f=0 or s=0) and abs(f)+abs(s) between 1 and 3
  else false end
$$;

create function public.online_spirit_skill_in_arena(floor_no int,cfg jsonb,x int,y int)
returns boolean language sql immutable set search_path=public,pg_temp as $$
 select case floor_no when 1 then online_in_boss_room(x,y) when 2 then online_snow_arena(x,y)
  else online_magma_in_area(cfg->'arena',x,y) end
$$;

create function public.online_spirit_skill_blocked(
 floor_no int,cfg jsonb,s jsonb,rail_gates jsonb,arena boolean,x int,y int
) returns boolean language sql stable set search_path=public,pg_temp as $$
 select online_spirit_skill_in_arena(floor_no,cfg,x,y) is distinct from arena or
  coalesce(case floor_no
   when 1 then online_frame_blocked(x,y,1,s,cfg)
   when 2 then online_snow_blocked(cfg,s,x,y,rail_gates)
   when 3 then online_magma_blocked(cfg,s,x,y)
   when 4 then online_storm_blocked(cfg,s,x,y)
   when 5 then online_dark_blocked(cfg,s,x,y)
  end,true)
$$;

create function public.online_spirit_skill_reachable(
 floor_no int,cfg jsonb,s jsonb,rail_gates jsonb,arena boolean,ox int,oy int,tx int,ty int
) returns boolean language plpgsql stable set search_path=public,pg_temp as $$
declare
 dx int:=tx-ox;dy int:=ty-oy;steps int:=greatest(abs(dx),abs(dy));px int:=ox;py int:=oy;
 x int;y int;
begin
 for i in 1..steps loop
  x:=ox+round(dx*i::numeric/steps)::int;y:=oy+round(dy*i::numeric/steps)::int;
  if online_spirit_skill_blocked(floor_no,cfg,s,rail_gates,arena,x,y) or (
   x<>px and y<>py and online_spirit_skill_blocked(floor_no,cfg,s,rail_gates,arena,x,py)
    and online_spirit_skill_blocked(floor_no,cfg,s,rail_gates,arena,px,y)
  ) then return false;end if;
  px:=x;py:=y;
 end loop;
 return true;
end$$;

create function public.online_spirit_skill_step(cid uuid) returns void
language sql set search_path=public,pg_temp as $$
 update online_characters set spirit_skill_steps_remaining=spirit_skill_steps_remaining-1
 where id=cid and spirit_skill_steps_remaining>0
$$;

create or replace function public.online_character_extras(cid uuid) returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object('gold',gold,'instances',instances,'quickSlots',quick_slots,'spiritElement',spirit_element,
   'spiritSkillStepsRemaining',spirit_skill_steps_remaining)
 from public.online_characters where id=cid and user_id=auth.uid()
$$;

do $install$
declare source text; fn regprocedure; sig text; hook text; replacement text;
 step_update text:=$rx$\mskill_steps_remaining[[:space:]]*=[[:space:]]*greatest\(0,[[:space:]]*skill_steps_remaining[[:space:]]*-[[:space:]]*1\)$rx$;
 step_value text:='skill_steps_remaining=greatest(0,skill_steps_remaining-1),spirit_skill_steps_remaining=greatest(0,spirit_skill_steps_remaining-1)';
 batch_update text:=$rx$\mskill_steps_remaining[[:space:]]*=[[:space:]]*greatest\(0,[[:space:]]*skill_steps_remaining[[:space:]]*-[[:space:]]*accepted\)[[:space:]]+where[[:space:]]+id[[:space:]]*=[[:space:]]*m[.]character_id([[:space:]]+and[[:space:]]+skill_steps_remaining[[:space:]]*>[[:space:]]*0)?$rx$;
begin
 -- Apply the existing room locks, real hits, phase caps and death/reward logic.
 source:=pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure);
 hook:=$rx$\mhp_cap[[:space:]]+int[[:space:]]*;$rx$;
 if source !~ hook then raise exception 'Spirit combat variables hook missing';end if;
 source:=regexp_replace(source,hook,$new$hp_cap int;spirit_cfg jsonb;spirit_arena boolean;spirit_tiles jsonb;spirit_hits jsonb:='[]';$new$);
 hook:=$old$perform public.online_lock_action(action);$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat action lock hook missing';end if;
 source:=replace(source,hook,$new$perform public.online_lock_action(case when action='spirit_skill' then 'attack' else action end);$new$);
 hook:=$old$if action like 'room_%' or was_inside then$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat location hook missing';end if;
 source:=replace(source,hook,$new$if action='spirit_skill' and was_inside is distinct from true then
   raise exception '精霊スキルはダンジョン内で使用できます。';
  end if;
  if action like 'room_%' or was_inside then$new$);
 hook:=$old$was_inside and action in('move','attack','skill','wait',$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat dispatch hook missing';end if;
 source:=replace(source,hook,$new$was_inside and action in('move','attack','skill','spirit_skill','wait',$new$);
 if source !~ step_update then raise exception 'Spirit single dungeon walk hook missing';end if;
 source:=regexp_replace(source,step_update,step_value); -- first occurrence is a successful move, before wait

 hook:=$old$elsif action in('attack','skill') then$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat branch hook missing';end if;
 source:=replace(source,hook,$new$elsif action in('attack','skill','spirit_skill') then$new$);
 hook:=$old$if member.attack_at>clock_timestamp()-$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat preparation hook missing';end if;
 source:=replace(source,hook,$new$if action='spirit_skill' then
     if c.spirit_element is null then raise exception '精霊の刻印が必要です。';end if;
     if c.hp<=0 or member.rail_trip is not null or room.status='abandoned' or
        coalesce((s#>>array['panelParalysis',c.id::text])::int,0)>0 or
        coalesce((s#>>array['roots',c.id::text])::int,0)>0 then
      raise exception '今は精霊スキルを使えません。';
     end if;
     if c.spirit_skill_steps_remaining>0 then
      raise exception '精霊スキルはあと%歩で使えます。',c.spirit_skill_steps_remaining;
     end if;
     spirit_cfg:=case member.floor
      when 2 then online_snow_plan() when 3 then online_magma_plan()
      when 4 then online_storm_plan() when 5 then online_dark_plan() else cfg end;
     spirit_arena:=online_spirit_skill_in_arena(member.floor,spirit_cfg,member.x,member.y);
     if spirit_arena and (s#>>'{bossEncounter,phase}' in ('opening','returning')
      or member.floor=1 and s#>>'{bossEncounter,phase}'='battle' and
       online_adventure_now_ms()<(s#>>'{bossEncounter,smash,at}')::bigint+(s#>>'{bossEncounter,smash,duration}')::int
     ) then raise exception 'ボスの演出中は使えません。';end if;
     select coalesce(jsonb_agg(jsonb_build_object('x',tile_x,'y',tile_y) order by tile_y,tile_x),'[]')
     into spirit_tiles from online_spirit_skill_tiles(c.spirit_element,member.x,member.y,member.dir)
     where online_spirit_skill_reachable(member.floor,spirit_cfg,s,member.rail_gates,spirit_arena,member.x,member.y,tile_x,tile_y);
     if jsonb_array_length(spirit_tiles)=0 then raise exception 'この向きには精霊スキルが届きません。';end if;
    end if;
    if member.attack_at>clock_timestamp()-$new$);
 hook:=$old$kind:=coalesce(payload->>'dir',member.dir);$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat facing hook missing';end if;
 source:=replace(source,hook,$new$kind:=case when action='spirit_skill' then member.dir else coalesce(payload->>'dir',member.dir) end;$new$);

 hook:=$old$body_hit:=case when action='skill'$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat tile test hook missing';end if;
 source:=replace(source,hook,$new$body_hit:=case when action='spirit_skill' then
      spirit_tiles @> jsonb_build_array(jsonb_build_object('x',(enemy->>'x')::int,'y',(enemy->>'y')::int))
     when action='skill'$new$);
 hook:=$old$if body_hit then for j in 1..greatest(abs(wx),abs(wy)) loop$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat line of sight hook missing';end if;
 source:=replace(source,hook,$new$if body_hit and action<>'spirit_skill' then for j in 1..greatest(abs(wx),abs(wy)) loop$new$);
 hook:=$old$n:=greatest(1,coalesce(cat.attack_min,3)+floor(random()*greatest(1,coalesce(cat.attack_max,6)-coalesce(cat.attack_min,3)+1))::int-(enemy->>'def')::int);$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat damage hook missing';end if;
 source:=replace(source,hook,$new$if action='spirit_skill' then
      n:=online_spirit_skill_damage(coalesce(nullif(cat.attack_max,0),6)*4-coalesce((enemy->>'def')::int,0),
       c.spirit_element,online_enemy_attack_element(enemy));
     else $new$||hook||$new$end if;$new$);
 hook:=$old$if attack_type='handgun' then n:=greatest(1,round(n*.7)::int);end if;$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat weapon modifier hook missing';end if;
 source:=replace(source,hook,$new$if action<>'spirit_skill' and attack_type='handgun' then n:=greatest(1,round(n*.7)::int);end if;$new$);
 hook:=$old$n:=online_turn_damage(n,enemy,kind);$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat necklace hook missing';end if;
 source:=replace(source,hook,hook||$new$
    if action='spirit_skill' and n>0 then n:=greatest(1,round(n*online_necklace_skill(c.id)));end if;
 $new$);
 hook:=$old$damage:=damage+n;hit:=true;$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat result hook missing';end if;
 source:=replace(source,hook,$new$if action='spirit_skill' then
     n:=least(n,(enemy->>'hp')::int);
     if n>0 then
      spirit_hits:=spirit_hits||jsonb_build_array(jsonb_build_object('x',(enemy->>'x')::int,'y',(enemy->>'y')::int,'damage',n));
     end if;
    end if;
    damage:=damage+n;hit:=true;$new$);
 hook:=$old$'skill_type',case when action='skill' then attack_type end,'hit_target',hit,'hit_tiles',impact_cells,$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat event hook missing';end if;
 source:=replace(source,hook,$new$'skill_type',case when action='spirit_skill' then c.spirit_element when action='skill' then attack_type end,
     'hit_target',case when action='spirit_skill' then jsonb_array_length(spirit_hits)>0 else hit end,
     'hit_tiles',case when action='spirit_skill' then spirit_tiles else impact_cells end,$new$);
 hook:=$old$'origin_y',member.y));if jsonb_array_length(events)>30$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat event hit totals hook missing';end if;
 source:=replace(source,hook,$new$'origin_y',member.y)||case when action='spirit_skill' then jsonb_build_object('spirit_hits',spirit_hits) else '{}'::jsonb end);if jsonb_array_length(events)>30$new$);
 hook:=$old$if action='skill' then update online_characters set skill_steps_remaining=$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat cooldown hook missing';end if;
 source:=replace(source,hook,$new$if action='spirit_skill' then
     update online_characters set spirit_skill_steps_remaining=200,invisible_until=null where id=c.id;
    elsif action='skill' then update online_characters set skill_steps_remaining=$new$);

 hook:=$rx$\maction[[:space:]]+in[[:space:]]*\('attack','skill','wait'\)([[:space:]]+then[[:space:]]+perform[[:space:]]+online_(dark|storm|magma)_save)$rx$;
 if (select count(*) from regexp_matches(source,hook,'g'))<>3 then raise exception 'Spirit combat deeper save hooks missing';end if;
 source:=regexp_replace(source,hook,$new$action in('attack','skill','spirit_skill','wait')\1$new$,'g');
 hook:=$rx$\maction[[:space:]]+in[[:space:]]*\('attack','skill'\)([[:space:]]+then[[:space:]]+perform[[:space:]]+online_snow_save)$rx$;
 if source !~ hook then raise exception 'Spirit combat snow save hook missing';end if;
 source:=regexp_replace(source,hook,$new$action in('attack','skill','spirit_skill')\1$new$);
 hook:=$old$if action='attack' and member.floor between 2 and 5$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat return hook missing';end if;
 execute replace(source,hook,$new$if action='spirit_skill' then return '{}'::jsonb;end if;
   if action='attack' and member.floor between 2 and 5$new$);

 source:=pg_get_functiondef('public.online_world(text,jsonb)'::regprocedure);
 hook:=$old$if action='room_join' and exists($old$;
 if strpos(source,hook)=0 then raise exception 'Spirit skill RPC hook missing';end if;
 execute replace(source,hook,$new$if action='cast_character_skill' and payload->>'key'='spirit' then
  perform online_world_adventures('spirit_skill','{}');
  return online_world_pre_board('poll','{}');
 elsif action='spirit_skill' then raise exception 'スキルを確認してください。';
 end if;
 if action='room_join' and exists($new$);

 -- Subtract only for accepted voluntary movement, not steps spent waiting,
 -- blocked cells, forced movement, or retried/memoized batch requests.
 source:=pg_get_functiondef('public.online_dungeon_walk(jsonb)'::regprocedure);
 if source !~ step_update then raise exception 'Spirit dungeon batch walk hook missing';end if;
 execute regexp_replace(source,step_update,step_value);
 foreach sig in array array['snow','magma','storm','dark'] loop
  source:=pg_get_functiondef(format('public.online_%s_walk(public.online_adventure_members,public.online_presence,uuid,int,jsonb)',sig)::regprocedure);
  if source !~ batch_update then raise exception 'Spirit % batch walk hook missing',sig;end if;
  execute regexp_replace(source,batch_update,
   'skill_steps_remaining=greatest(0,skill_steps_remaining-accepted),spirit_skill_steps_remaining=greatest(0,spirit_skill_steps_remaining-accepted) where id=m.character_id and (skill_steps_remaining>0 or spirit_skill_steps_remaining>0)');
 end loop;

 source:=pg_get_functiondef('public.online_world_core(text,jsonb)'::regprocedure);
 hook:=$rx$\mskill_steps_remaining[[:space:]]*=[[:space:]]*greatest\(0,skill_steps_remaining-1\),time_stop_turns=greatest\(0,time_stop_turns-1\)[[:space:]]+where[[:space:]]+id=c[.]id[[:space:]]+and[[:space:]]+\(skill_steps_remaining>0[[:space:]]+or[[:space:]]+time_stop_turns>0\)$rx$;
 if source !~ hook then raise exception 'Spirit town walk hook missing';end if;
 source:=regexp_replace(source,hook,step_value||',time_stop_turns=greatest(0,time_stop_turns-1) where id=c.id and (spirit_skill_steps_remaining>0 or skill_steps_remaining>0 or time_stop_turns>0)');
 hook:=$old$'skillStepsRemaining',c.skill_steps_remaining,'timeStopTurns'$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit town compact progress hook missing';end if;
 execute replace(source,hook,$new$'skillStepsRemaining',c.skill_steps_remaining,'spiritSkillStepsRemaining',c.spirit_skill_steps_remaining,'timeStopTurns'$new$);

 foreach sig in array array['house','inn'] loop
  hook:=format($rx$\melsif[[:space:]]+p[.]location='%s'[[:space:]]*and[[:space:]]+action='chat'[[:space:]]*then$rx$,sig);
  select p.oid::regprocedure into strict fn
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname like 'online_world%' and p.prosrc ~ hook;
  source:=pg_get_functiondef(fn);
  execute regexp_replace(source,hook,format(
   'perform online_spirit_skill_step(c.id);%s  elsif p.location=%L and action=''chat'' then',chr(10),sig));
 end loop;

 -- The automatic spirit skill occupies character slot 2 while imprinted.
 hook:=$old$if k is null or not(c.character_skills?k) then$old$;
 select p.oid::regprocedure into strict fn
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'online_world%' and strpos(p.prosrc,hook)>0;
 source:=pg_get_functiondef(fn);
 source:=replace(source,hook,$new$if k is null or not(c.character_skills?k) or
    (c.spirit_element is not null and c.character_skills->>0 is distinct from k) then$new$);
 hook:=$old$if k is not null and c.character_skills->>(1-idx)=k then$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit reserved character slot hook missing';end if;
 execute replace(source,hook,$new$if c.spirit_element is not null and idx=1 then
     raise exception 'キャラ2には精霊スキルが入っています。';
    end if;
    if k is not null and c.spirit_element is null and c.character_skills->>(1-idx)=k then$new$);

 source:=pg_get_functiondef('public.online_motion_state(uuid)'::regprocedure);
 hook:=$old$'skillStepsRemaining',c.skill_steps_remaining,'timeStopTurns'$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit combat and motion packet hook missing';end if;
 execute replace(source,hook,$new$'skillStepsRemaining',c.skill_steps_remaining,'spiritSkillStepsRemaining',c.spirit_skill_steps_remaining,'timeStopTurns'$new$);

 source:=pg_get_functiondef('public.online_town_live(bigint,bigint)'::regprocedure);
 hook:=$old$'characterId',presence.character_id,$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit town live packet hook missing';end if;
 execute replace(source,hook,hook||$new$
  'spiritSkillStepsRemaining',(select spirit_skill_steps_remaining from online_characters where id=presence.character_id),$new$);
end$install$;

revoke all on function public.online_spirit_weakness(text),public.online_spirit_skill_damage(int,text,text),
 public.online_spirit_skill_tiles(text,int,int,text),
 public.online_spirit_skill_in_arena(int,jsonb,int,int),
 public.online_spirit_skill_blocked(int,jsonb,jsonb,jsonb,boolean,int,int),
 public.online_spirit_skill_reachable(int,jsonb,jsonb,jsonb,boolean,int,int,int,int),
 public.online_spirit_skill_step(uuid)
from public,anon,authenticated;

commit;
