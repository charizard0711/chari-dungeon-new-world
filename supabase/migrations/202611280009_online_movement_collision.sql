begin;

-- Walking through party members does not need an occupancy query. Enemies still
-- reserve their squares under the same room lock as player moves and attacks.
do $$
declare d text; hook text;
begin
 select pg_get_functiondef('public.online_dungeon_walk(jsonb)'::regprocedure) into d;
 hook:=$hook$if exists(select 1 from online_adventure_members a join online_presence q on q.character_id=a.character_id where a.room_id=m.room_id and a.floor=m.floor and a.character_id<>c.id and a.finished_at is null and q.location='dungeon'and q.seen_at>clock_timestamp()-interval '5 seconds'and a.x=nx and a.y=ny)or($hook$;
 if strpos(d,hook)=0 then raise exception 'Dungeon walk collision hook missing';end if;
 execute replace(d,hook,'if (');

 select pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure) into d;
 hook:=$hook$if exists(select 1 from online_adventure_members m join online_presence p on p.character_id=m.character_id where m.room_id=room.id and m.floor=member.floor and m.character_id<>c.id and p.location='dungeon' and p.seen_at>clock_timestamp()-interval '3 seconds' and m.x=nx and m.y=ny and not(current_setting('online.resolving_boss',true)='on' and coalesce(nullif(current_setting('online.shared_moves',true),''),'[]')::jsonb ? m.character_id::text)) or ($hook$;
 if strpos(d,hook)=0 then raise exception 'Adventure movement collision hook missing';end if;
 execute replace(d,hook,'if (');

 -- A cast that expires between AI ticks has priority over a later step.
 select pg_get_functiondef('public.online_adventure_tick(uuid)'::regprocedure) into d;
 hook:='if nowms-lastms<110 then return;end if;';
 if strpos(d,hook)=0 then raise exception 'Timed attack deadline hook missing';end if;
 execute replace(d,hook,$patch$
 if nowms-lastms<110 and not exists(
  select 1 from jsonb_array_elements(r.snapshot->'telegraphs') warning
  where (warning->>'resolvesAt')::bigint<=nowms
 ) then return;end if;$patch$);
end$$;

-- Keep the four existing direction checks for ordinary mobs. When a teammate
-- blocks the direct approach, a sideways step is allowed if it opens a route.
do $$
declare
 d text;
 cutoff text:=$hook$ if guarded then
  if ny+dy>ny
   or abs(nx+dx-rear_x)+abs(ny+dy-rear_y)>=abs(nx-rear_x)+abs(ny-rear_y) then continue;end if;
 elsif pr->>'behavior'not in('loop','random') and abs(nx+dx-m.x)+abs(ny+dy-m.y)>=dist then
  continue;
 end if;$hook$;
 enemy_check text:=$hook$if exists(select 1 from jsonb_array_elements(es)z where(z->>'hp')::int>0 and(z->>'x')::int=nx+dx and(z->>'y')::int=ny+dy)or exists($hook$;
begin
 select pg_get_functiondef('public.online_enemy_step_cached(uuid,text,uuid,jsonb,jsonb)'::regprocedure) into d;
 if strpos(d,'declare detour int[];')=0 or strpos(d,cutoff)=0 or strpos(d,enemy_check)=0
 or strpos(d,' if abs(nx+dx-coalesce')=0 then
  raise exception 'Crowded enemy movement hooks missing';
 end if;
 d:=replace(d,'declare detour int[];','declare detour int[];blocked_dx int;blocked_dy int;flank boolean;');
 d:=replace(d,cutoff,'');
 d:=replace(d,' if abs(nx+dx-coalesce',$patch$
 flank:=false;
 if guarded then
  if ny+dy>ny
   or abs(nx+dx-rear_x)+abs(ny+dy-rear_y)>=abs(nx-rear_x)+abs(ny-rear_y) then continue;end if;
 elsif pr->>'behavior' not in('loop','random') and abs(nx+dx-m.x)+abs(ny+dy-m.y)>=dist then
  if blocked_dx is null or coalesce((e->>'retainer')::boolean,false)
    or dx*blocked_dx+dy*blocked_dy<>0
    or online_frame_blocked(nx+dx+blocked_dx,ny+dy+blocked_dy,1,s,cfg) then continue;end if;
  flank:=true;
 end if;
 if abs(nx+dx-coalesce$patch$);
 d:=replace(d,enemy_check,$patch$
 if exists(select 1 from jsonb_array_elements(es)z where (z->>'hp')::int>0 and (
  ((z->>'x')::int=nx+dx and (z->>'y')::int=ny+dy)
  or (flank and (z->>'x')::int=nx+dx+blocked_dx and (z->>'y')::int=ny+dy+blocked_dy)
 )) then
  if not flank and blocked_dx is null then blocked_dx:=dx;blocked_dy:=dy;end if;
  continue;
 end if;
 if exists($patch$);
 execute d;
end$$;

commit;
