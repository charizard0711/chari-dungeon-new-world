begin;
-- Keep the original map version and all existing room progress.
update online_adventure_config set data=data||jsonb_build_object(
 'props',(select jsonb_agg(case when p->>'id'='surveyor' then p||'{"x":92,"y":65}'::jsonb else p end order by i)
   from jsonb_array_elements(data->'props') with ordinality a(p,i)),
 'enemies',(select jsonb_agg(case e->>'id' when 'm1' then e||'{"x":65}'::jsonb when 'm2' then e||'{"x":74}'::jsonb else e end order by i)
   from jsonb_array_elements(data->'enemies') with ordinality a(e,i)))
where id='floor1';

create or replace function public.zero_entry(x int,y int) returns boolean language sql immutable parallel safe as $$
 select x between 39 and 55 and y>=70
$$;
create or replace function public.zero_rock(s jsonb) returns jsonb language sql immutable as $$
 select coalesce(s#>'{bridge,rock}','{"x":72,"y":67}'::jsonb)
$$;
-- Relocate old entrance spawns without resetting HP, kills, or room progress.
do $saved$
declare r record; a record; s jsonb; cfg jsonb; pos jsonb; hx int; hy int;
begin
 if strpos(pg_get_functiondef('online_adventure_tick(uuid)'::regprocedure),'entry_rock_v1')>0 then return;end if;
 select data into cfg from online_adventure_config where id='floor1';
 for r in select id,snapshot from online_adventure_rooms where snapshot?'enemies' for update loop
  s:=r.snapshot;
  for a in select value e,ordinality-1 i from jsonb_array_elements(s->'enemies') with ordinality
    where (value->>'hp')::int>0 and (zero_entry((value->>'x')::int,(value->>'y')::int)
     or ((value->>'x')::int,(value->>'y')::int) in ((59,77),(63,78),(72,67),(92,65))) loop
   select (v->>'x')::int,(v->>'y')::int into hx,hy from jsonb_array_elements(cfg->'enemies') v
    where v->>'id'=split_part(a.e->>'id',':mini:',1);
   if hx is null then continue;end if;
   select jsonb_build_object('x',tx,'y',ty) into pos from generate_series(hx-3,hx+3) tx,generate_series(hy-3,hy+3) ty
    where not zero_entry(tx,ty) and (tx,ty) not in ((72,67),(92,65)) and not online_adventure_blocked(tx,ty,1,s)
    and not exists(select 1 from jsonb_array_elements(s->'enemies') e where (e->>'hp')::int>0 and (e->>'x')::int=tx and (e->>'y')::int=ty)
    and not exists(select 1 from online_adventure_members m where m.room_id=r.id and m.floor=1 and m.finished_at is null and m.x=tx and m.y=ty)
    order by abs(tx-hx)+abs(ty-hy) limit 1;
   if found then s:=jsonb_set(s,array['enemies',a.i::text],(a.e-'target'-'provokedBy')||pos);end if;
  end loop;
  if s<>r.snapshot then update online_adventure_rooms set snapshot=s where id=r.id;end if;
 end loop;
end $saved$;
create or replace function public.zero_push(rid uuid,s jsonb,x0 int,y0 int,dx int,dy int) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare x1 int:=x0+2*dx; y1 int:=y0+2*dy; b jsonb:=coalesce(s->'bridge','{"phase":"down"}');begin
 if abs(dx)+abs(dy)<>1 or zero_rock(s)<>jsonb_build_object('x',x0+dx,'y',y0+dy)
  or zero_rock(s)='{"x":82,"y":67}'::jsonb then return s;end if;
 -- Leave one tile around the block so it cannot become trapped against the perimeter.
 if x1 not between 71 and 82 or y1 not between 60 and 69
  or online_adventure_blocked(x1,y1,1,s)
  or exists(select 1 from jsonb_array_elements(s->'enemies') e where (e->>'hp')::int>0 and (e->>'x')::int=x1 and (e->>'y')::int=y1)
  or exists(select 1 from online_adventure_loot l where l.room_id=rid and l.floor=1 and l.x=x1 and l.y=y1 and (l.expires_at is null or l.expires_at>statement_timestamp()))
  or exists(select 1 from online_adventure_members m join online_presence p using(character_id) where m.room_id=rid and m.floor=1 and m.finished_at is null and p.location='dungeon' and m.x=x1 and m.y=y1)
  or online_side_event_tile_blocked(online_side_event_closed_tiles(rid,1),x1,y1,x0+dx,y0+dy)
 then return s;end if;
 b:=b||jsonb_build_object('rock',jsonb_build_object('x',x1,'y',y1));
 if (x1,y1)=(82,67) then b:=b||jsonb_build_object('phase','rising','at',online_adventure_now_ms());end if;
 return s||jsonb_build_object('bridge',b);
end$$;
revoke all on function zero_push(uuid,jsonb,int,int,int,int) from public;

-- A returning mob loses aggro and walks one tile at a time. Only abandon
-- pursuit if there is no other valid target outside the gate.
create or replace function public.zero_retreat(rid uuid,s jsonb,cfg jsonb,e jsonb,stamp bigint)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare hx int;hy int;ex int:=(e->>'x')::int;ey int:=(e->>'y')::int;offx int;offy int;i int;begin
 if e->>'boss'='true' or e->>'retainer'='true' or stamp<coalesce((e->>'nextMoveAt')::bigint,0) then return s;end if;
 select (a->>'x')::int,(a->>'y')::int into hx,hy from jsonb_array_elements(cfg->'enemies') a where a->>'id'=split_part(e->>'id',':mini:',1);
 if hx is null then return s;end if;
 select ordinality::int-1 into i from jsonb_array_elements(s->'enemies') with ordinality where value->>'id'=e->>'id';
 e:=e-'target'-'provokedBy'-'returning';
 if (ex,ey)<>(hx,hy) then
  e:=e||'{"returning":true}'::jsonb;
  select dx,dy into offx,offy from (values(1,0),(-1,0),(0,1),(0,-1)) d(dx,dy)
   where abs(ex+dx-hx)+abs(ey+dy-hy)<abs(ex-hx)+abs(ey-hy)
    and not zero_entry(ex+dx,ey+dy) and not online_frame_blocked(ex+dx,ey+dy,1,s,cfg)
    and not exists(select 1 from jsonb_array_elements(s->'enemies') a where (a->>'hp')::int>0 and (a->>'x')::int=ex+dx and (a->>'y')::int=ey+dy)
    and not exists(select 1 from online_adventure_members m where m.room_id=rid and m.floor=1 and m.finished_at is null and m.x=ex+dx and m.y=ey+dy)
   order by abs(ex+dx-hx) limit 1;
  if found then
   e:=e||jsonb_build_object('x',ex+offx,'y',ey+offy,'returning',true,'nextMoveAt',stamp+330,'movedAt',stamp,
     'dir',case when offx=1 then 'right' when offx=-1 then 'left' when offy=1 then 'down' else 'up' end);
  end if;
 end if;
 return jsonb_set(s,array['enemies',i::text],e);
end$$;
revoke all on function zero_retreat(uuid,jsonb,jsonb,jsonb,bigint) from public;

-- Patch the installed ZERO functions, retaining the other floor and combat upgrades.
do $patch$
declare d text;item record; idx int;begin
 for item in select * from (values
 ('online_adventure_blocked_pre_cinematic(int,int,int,jsonb)',array[
  'begin if f=1 and (px,py)', 'begin if f=1 and px between 71 and 82 and py between 60 and 69 and zero_rock(s)=jsonb_build_object(''x'',px,''y'',py) then return true;end if; if f=1 and (px,py)']),
 ('online_frame_blocked(int,int,int,jsonb,jsonb,jsonb)',array[
  'begin if f=2 then','begin if f=1 and px between 71 and 82 and py between 60 and 69 and zero_rock(s)=jsonb_build_object(''x'',px,''y'',py) then return true;end if; if f=2 then']),
 ('online_world(text,jsonb)',array[
  $a$if action in ('attack','move','skill'$a$,
  $a$if action='cast_panel_skill' and exists(select 1 from online_presence p join online_adventure_members m using(character_id)
    where p.user_id=auth.uid() and p.location='dungeon' and m.finished_at is null and m.floor=1 and zero_entry(m.x,m.y))
    then raise exception '安全地帯では攻撃できません。';end if;
  if action in ('attack','move','skill'$a$]),
 ('online_world_adventures(text,jsonb)',array[
  $a$elsif action in('attack','skill','spirit_skill') then$a$,
  $a$elsif action in('attack','skill','spirit_skill') then
   if member.floor=1 and zero_entry(member.x,member.y) then raise exception '安全地帯では攻撃できません。';end if;$a$,
  'items:=s->''enemies'';hit:=false;damage:=0;',
  $a$if member.floor=1 and action='attack' and member.x between 70 and 83 and member.y between 59 and 70 then
      s:=zero_push(room.id,s,member.x,member.y,dx,dy);
    end if;
    items:=s->'enemies';hit:=false;damage:=0;$a$,
  'and not online_adventure_blocked(member.x+wx+dx','and not (member.floor=1 and zero_entry(member.x+wx+dx,member.y+wy+dy)) and not online_adventure_blocked(member.x+wx+dx']),
 ('online_world_pre_railway(text,jsonb)',array['if online_adventure_blocked(nx,ny,1,s)or exists','if zero_entry(nx,ny) or online_adventure_blocked(nx,ny,1,s)or exists']),
 ('zero_refresh(jsonb,uuid,integer,bigint)',array[
  $a$if q.eid='guardian' and floor_no=1 then$a$,
  $a$if floor_no=1 and (zero_entry(x0,y0) or (x0 between 56 and 64 and y0 between 76 and 78)) then
    x0:=(e->>'x')::int;y0:=(e->>'y')::int;
   end if;
   if q.eid='guardian' and floor_no=1 then$a$,
  'and not online_adventure_blocked(a.x,b.y,floor_no,s)','and not (floor_no=1 and zero_entry(a.x,b.y)) and not online_adventure_blocked(a.x,b.y,floor_no,s)']),
 ('online_turn_target(uuid,jsonb)',array['a.floor=1 and online_in_boss_room','a.floor=1 and not zero_entry(a.x,a.y) and online_in_boss_room']),
 ('online_enemy_step_cached(uuid,text,uuid,jsonb,jsonb)',array[
   'if m.id is null or not exists','if zero_entry(m.x,m.y) or m.id is null or not exists',
   'flank:=false;', 'flank:=false; if zero_entry(nx+dx,ny+dy) then continue;end if;',
   'e:=e||jsonb_build_object(''turnNo''','e:=(e-''returning'')||jsonb_build_object(''turnNo''']),
 ('online_adventure_tick(uuid)',array[
  'if exists(select 1 from jsonb_array_elements(t->''tiles'')','if not zero_entry(m.x,m.y) and exists(select 1 from jsonb_array_elements(t->''tiles'')',
  'and exists(select 1 from online_adventure_members a join online_presence p on p.character_id=a.character_id where a.room_id=rid and a.floor=1 and a.finished_at is null and p.location=''dungeon''and p.seen_at>clock_timestamp()-interval ''5 seconds''and abs(a.x-',
  $a$and (value->>'returning'='true' or value?'target' or exists(select 1 from online_adventure_members a join online_presence p on p.character_id=a.character_id where a.room_id=rid and a.floor=1 and a.finished_at is null and p.location='dungeon'and p.seen_at>clock_timestamp()-interval '5 seconds'and abs(a.x-$a$,
  '<=9)loop','<=9))loop',
  'if target is null then continue;end if;', 'if target is null then s:=zero_retreat(rid,s,cfg,e,nowms);continue;end if;'])
 ) changes(fn,edits) loop
 d:=pg_get_functiondef(item.fn::regprocedure);
 if strpos(d,'/* entry_rock_v1 */')>0 then continue;end if;
 for idx in 1..array_length(item.edits,1) by 2 loop
  if strpos(d,item.edits[idx])=0 then raise exception 'Missing % hook %',item.fn,idx;end if;
  d:=replace(d,item.edits[idx],item.edits[idx+1]);
 end loop;
 execute replace(d,'AS $function$','AS $function$ /* entry_rock_v1 */');
 end loop;
 d:=pg_get_functiondef('online_maze_sync_pre_cinematic(uuid)'::regprocedure);
 if strpos(d,'/* rock_lock */')=0 then
  if strpos(d,'-- Pressure switch')=0 or strpos(d,'if b->>''phase''<>oldphase')=0 then raise exception 'bridge hook missing';end if;
  d:=overlay(d placing $a$/* rock_lock */
  b:=coalesce(s->'bridge','{"phase":"down"}'::jsonb);oldphase:=b->>'phase';
  holder:=null;
  if zero_rock(s)='{"x":82,"y":67}'::jsonb then
   if oldphase<>'rising' or now_ms-(b->>'at')::bigint>=1200 then b:=b||'{"phase":"up","latched":true}';end if;
  elsif oldphase='up' and exists(select 1 from online_adventure_members where room_id=rid and floor=1 and finished_at is null and x between 84 and 94 and y between 61 and 67) then
   b:=b||'{"phase":"up","latched":true,"rock":{"x":82,"y":67}}';
  else b:=b||'{"phase":"down","latched":false}';end if;
  $a$ from strpos(d,'-- Pressure switch') for strpos(d,'if b->>''phase''<>oldphase')-strpos(d,'-- Pressure switch'));
  execute d;
 end if;
end $patch$;
commit;
