begin;
set local lock_timeout='4s';

-- Motion only reads tables. Pin its member, map, loot and HP reads to one
-- statement snapshot. Tick/attack callers invoke it AFTER their writes.
alter function public.online_motion_state(uuid) stable;

-- Non-blocking readers must not call the mutation pipeline on contention.
create or replace function public.online_committed_frame()
returns jsonb language sql stable security invoker set search_path=public,pg_temp as $$
 select public.online_motion_state(p.character_id)
 from public.online_presence p
 join public.online_characters c on c.id=p.character_id and c.user_id=p.user_id
 join public.online_adventure_members m on m.character_id=p.character_id and m.finished_at is null
 where p.user_id=auth.uid() and p.location='dungeon' limit 1
$$;
revoke all on function public.online_committed_frame() from public,anon,authenticated;

-- One authoritative tick per floor window, even when several observers
-- arrive together. Never bypass a due telegraph or the mimic hook.
create or replace function public.online_room_frame(known jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
 cid uuid;rid uuid;f int; s jsonb; frame jsonb; stamp bigint; seen timestamptz;
 tokens jsonb:='{}'; chunks jsonb:='{}'; payload jsonb; part text; signature text;
 source text:='tick'; enemies jsonb; exploration jsonb; page record;
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then raise exception 'Login required';end if;
 select p.character_id,m.room_id,m.floor,p.seen_at into cid,rid,f,seen
 from public.online_presence p join public.online_adventure_members m on m.character_id=p.character_id and m.finished_at is null
 where p.user_id=auth.uid() and p.location='dungeon';
 if rid is null then return '{"deferred":true}';end if;
 if seen>clock_timestamp()-interval '1 second' and f<>3 then
  if f=1 then select snapshot into s from public.online_adventure_rooms where id=rid;
  elsif f=2 then s:=online_snow_state(rid);
  elsif f=4 then s:=online_storm_state(rid);
  elsif f=5 then s:=online_dark_state(rid);
  elsif f=6 then s:=online_sakura_state(rid);
  elsif f between 7 and 30 then s:=online_element_state(rid,f);
  end if;
  stamp:=online_adventure_now_ms();
  if stamp-(s->>'realtimeAt')::bigint < (case when f<=2 then 110 else 105 end)
   and not exists(select 1 from jsonb_array_elements(s->'telegraphs') w where (w->>'resolvesAt')::bigint<=stamp)
   and (f<=2 or not exists(select 1 from public.online_adventure_members a
     where a.room_id=rid and a.floor=f and a.finished_at is null and a.rail_trip is not null))
  then source:='shared';end if;
 end if;
 if source='tick' then
  frame:=public.online_combat_pulse();
  if frame->>'deferred'='true' then source:='committed';end if;
 end if;
 if source<>'tick' then frame:=public.online_committed_frame();end if;
 if frame->>'characterId' is null then return '{"deferred":true}';end if;

 -- Chunk by stable list position so removal and order changes are exact.
 -- Never trust any client state: tokens can only omit fields from its own reply.
 s:=frame->'snapshot';
 enemies:=s->'enemies';exploration:=frame->'exploration';
 if jsonb_typeof(enemies) is distinct from 'array' then return frame;end if;
 frame:=(frame-'exploration'-'snapshot')||jsonb_build_object('snapshot',s-'enemies'-'messages'-'events');
 for page in
  select 'history' k,
   (case when s?'messages' then jsonb_build_object('messages',s->'messages') else '{}'::jsonb end)||
   (case when s?'events' then jsonb_build_object('events',s->'events') else '{}'::jsonb end) v
  union all select 'map',exploration
  union all select 'e'||((idx-1)/8)::text,jsonb_agg(e order by idx)
   from jsonb_array_elements(enemies) with ordinality a(e,idx) group by (idx-1)/8
 loop
  part:=page.k;payload:=page.v;signature:=md5(payload::text);
  tokens:=tokens||jsonb_build_object(part,signature);
  if known->>part is distinct from signature then chunks:=chunks||jsonb_build_object(part,payload);end if;
 end loop;
 return frame||jsonb_build_object('frameSource',source,'tokens',tokens,'chunks',chunks,'enemyCount',jsonb_array_length(enemies));
end
$$;
revoke all on function public.online_room_frame(jsonb) from public,anon;
grant execute on function public.online_room_frame(jsonb) to authenticated;

-- A busy full poll can still refresh combat. The client must retry metadata.
create or replace function public.online_room_metadata(known text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb; frame jsonb;
begin
 result:=online_session_poll(known,false);
 if result->>'pollDeferred'='true' then
  frame:=public.online_committed_frame();
  if frame->>'characterId' is not null then return jsonb_build_object('combatOnly',frame);end if;
 end if;
 return result;
end
$$;
revoke all on function public.online_room_metadata(text) from public,anon;
grant execute on function public.online_room_metadata(text) to authenticated;
-- Retry path only. Queue at most once for the room and never wait for an
-- action by this player. A lock timeout leaves the transaction usable.
create or replace function public.online_room_metadata_retry(known text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare rid uuid; old_timeout text:=current_setting('lock_timeout');
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then raise exception 'Login required';end if;
 if pg_try_advisory_xact_lock(hashtextextended(auth.uid()::text,0)) then
  select m.room_id into rid from public.online_presence p
   join public.online_adventure_members m on m.character_id=p.character_id and m.finished_at is null
   where p.user_id=auth.uid() and p.location='dungeon';
  if rid is not null and not pg_try_advisory_xact_lock(hashtextextended('online-room:'||rid::text,0)) then
   begin
    perform set_config('lock_timeout','45ms',true);
    perform pg_advisory_xact_lock(hashtextextended('online-room:'||rid::text,0));
    perform set_config('lock_timeout',old_timeout,true);
   exception when lock_not_available then
    -- PL/pgSQL rolls back the timeout setting with the subtransaction.
    null;
   end;
  end if;
 end if;
 return public.online_room_metadata(known);
end
$$;
revoke all on function public.online_room_metadata_retry(text) from public,anon;
grant execute on function public.online_room_metadata_retry(text) to authenticated;
-- Route only opt-in 1F field attacks through the existing compact branch.
-- Boss turns and legacy callers retain the full post-turn reply.
do $install$
declare
 src text:=replace(pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure),chr(13),'');
 gate text:='member.floor between 2 and 30 and payload->''compactAttack''=''true''::jsonb';
 hook text:=E'case member.floor\n     when 2 then perform online_snow_tick(room.id);';
begin
 if array_length(string_to_array(src,gate),1)<>2 or array_length(string_to_array(src,hook),1)<>2 then
  raise exception 'Check compact attack branch';
 end if;
 src:=replace(src,gate,$gate$(member.floor between 2 and 30 or (
   member.floor=1 and payload->'roomFrame'='true'::jsonb
   and not public.online_in_boss_room(member.x,member.y)
   and not exists(select 1 from public.online_characters ch where ch.user_id=uid and
    (jsonb_array_length(ch.quick_slots)<>20 or exists(
     select 1 from jsonb_array_elements(ch.quick_slots) as slot(entry)
     where slot.entry->>'category'='item' and coalesce((ch.inventory->>(slot.entry->>'key'))::int,0)<=0)))
  )) and payload->'compactAttack'='true'::jsonb$gate$);
 if strpos(src,'jsonb_build_object(''compactAttack'',online_motion_state(c.id))')=0 then raise exception 'Check motion hook';end if;
 -- The first-floor turn resolver always replaces this placeholder *after*
 -- splitting, counters, boss checks and death handling. Other floors emit here.
 src:=replace(src,'jsonb_build_object(''compactAttack'',online_motion_state(c.id))',
   'jsonb_build_object(''compactAttack'',case when member.floor=1 then ''{}''::jsonb else online_motion_state(c.id) end)');
 execute replace(src,hook,'case member.floor
     when 1 then perform public.online_adventure_tick(room.id);
     when 2 then perform online_snow_tick(room.id);');
end
$install$;
do $refresh$
declare
 src text:=pg_get_functiondef('public.online_refresh_combat_result(jsonb,uuid)'::regprocedure);
 hook text:='packet:=online_motion_state(cid);';
begin
 if strpos(src,hook)=0 then raise exception 'Check post-turn refresh';end if;
 execute replace(src,hook,hook||$code$
 if result ? 'compactAttack' then return jsonb_build_object('compactAttack',packet);end if;
 $code$);
end
$refresh$;
commit;
