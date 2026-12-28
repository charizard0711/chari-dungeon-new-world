-- Apply after astral-gate.sql. The patch may be installed by a different
-- database owner from the one executing the game's SECURITY DEFINER functions.
begin;
do $access$
declare
 edge record; caller_role name; helper regprocedure;
begin
 for edge in select * from (values
  ('zero_astral_cast(uuid,jsonb,jsonb,bigint)',array['online_maze_sync_pre_panels','online_maze_sync']),
  ('zero_astral_impact(uuid,jsonb,jsonb,bigint)',array['online_adventure_tick']),
  -- Chest record/collect use invoker rights, so include the enclosing game RPCs.
  ('zero_astral_loot(jsonb,jsonb)',array['online_boss_chest_record','online_boss_chest_collect',
    'online_floor_kill','online_world','online_world_core','online_world_adventures',
    'online_adventure_tick','online_weapon_echo_tick'])
 ) as routes(signature,callers)
 loop
  helper:=('public.'||edge.signature)::regprocedure;
  for caller_role in select distinct pg_get_userbyid(proowner) from pg_proc
   where pronamespace='public'::regnamespace and proname=any(edge.callers)
  loop
   if caller_role in ('anon','authenticated','zero_gateway') then
    raise exception 'Unexpected owner for %: %',helper,caller_role;
   end if;
   if not has_function_privilege(caller_role,helper,'EXECUTE') then
    execute format('grant execute on function %s to %I',helper,caller_role);
   end if;
   if not has_function_privilege(caller_role,helper,'EXECUTE') then
    raise exception 'Missing execution right on % for %',helper,caller_role;
   end if;
  end loop;
  if has_function_privilege('anon',helper,'EXECUTE') or has_function_privilege('authenticated',helper,'EXECUTE') then
   raise exception 'Unexpected direct player access to %',helper;
  end if;
 end loop;
end $access$;
commit;
