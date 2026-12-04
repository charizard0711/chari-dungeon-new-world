begin;
set local lock_timeout='5s';

-- Legacy world readers also lock an unfinished room when its member is in
-- town, the inn, or another safe area. Preflight those same locks for every
-- opt-in heartbeat so it never waits behind a player's action or room tick.
do $install$
declare
 definition text:=replace(pg_get_functiondef('public.online_world_pre_realtime_speeds(text,jsonb)'::regprocedure),chr(13),'');
 start_hook constant text:=$hook$ if action='poll'and coalesce((payload->>'allow_deferred')::boolean,false)and auth.uid()is not null then$hook$;
 end_hook constant text:=$hook$ if action<>'walk_batch'then return online_world_pre_walk_batch(action,payload);end if;$hook$;
 guard_start int:=strpos(definition,start_hook);
 guard_end int:=strpos(definition,end_hook);
begin
 if strpos(definition,'/* poll_room_backpressure */')>0 then return;end if;
 if guard_start=0 or guard_end<=guard_start
  or strpos(substr(definition,guard_start,guard_end-guard_start),'pg_try_advisory_xact_lock')=0
 then raise exception 'World poll backpressure hook missing';end if;
 execute left(definition,guard_start-1)||$patch$
 /* poll_room_backpressure */
 if action='poll' and coalesce((payload->>'allow_deferred')::boolean,false)
    and auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then
  if not pg_try_advisory_xact_lock(hashtextextended(auth.uid()::text,0)) then
   return jsonb_build_object('pollDeferred',true);
  end if;
  select member.* into m from online_presence presence
  join online_adventure_members member on member.character_id=presence.character_id and member.finished_at is null
  where presence.user_id=auth.uid();
  if m.id is not null and not pg_try_advisory_xact_lock(hashtextextended('online-room:'||m.room_id::text,0)) then
   return jsonb_build_object('pollDeferred',true);
  end if;
 end if;
$patch$||substr(definition,guard_end);
end$install$;

commit;
