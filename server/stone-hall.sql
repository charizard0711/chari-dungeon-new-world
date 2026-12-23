begin;
-- Floor 1: Stone Hall spans x16..31, y4..19. The south passage aligns with (24,12).
do $patch$
declare item record; d text; i int;
begin
 for item in select * from (values
 ('online_turn_target',array[
 $a$where a.room_id=rid and a.floor=1$a$,
 $a$where (e->>'id'<>'guardian' or (a.x between 16 and 31 and a.y between 4 and 19
      and (e->>'x')::int between 16 and 31 and (e->>'y')::int between 4 and 19
      and not coalesce((e->>'returning')::boolean,false)))
    and a.room_id=rid and a.floor=1$a$]),
 ('zero_retreat',array[
 'if hx is null then return s;end if;',
 $a$if hx is null then return s;end if;
 if e->>'id'='guardian' then
  hx:=24;hy:=12;
  -- Stop next to the center if another actor is standing there.
  if abs(ex-hx)+abs(ey-hy)=1 and (
   exists(select 1 from online_adventure_members m where m.room_id=rid and m.floor=1 and m.finished_at is null and (m.x,m.y)=(hx,hy))
   or exists(select 1 from jsonb_array_elements(s->'enemies') z where (z->>'hp')::int>0 and ((z->>'x')::int,(z->>'y')::int)=(hx,hy))
  ) then hx:=ex;hy:=ey;end if;
 end if;$a$]),
 ('online_adventure_tick',array[
 $a$if not exists(select 1 from jsonb_array_elements(s->'enemies')z where z->>'id'=t->>'source'$a$,
 $a$if t->>'source'='guardian' and not exists(
   select 1 from jsonb_array_elements(s->'enemies') g where g->>'id'='guardian' and online_turn_target(rid,g) is not null
 ) then continue;end if;
 if not exists(select 1 from jsonb_array_elements(s->'enemies')z where z->>'id'=t->>'source'$a$,
 $a$if not zero_entry(m.x,m.y) and exists$a$,
 $a$if (t->>'source' is distinct from 'guardian' or (m.x between 16 and 31 and m.y between 4 and 19))
    and not zero_entry(m.x,m.y) and exists$a$]),
 ('zero_refresh',array[
 $a$if q.eid='guardian' and floor_no=1 then$a$,
 $a$if q.eid='guardian' and floor_no=1 then
    x0:=24;y0:=12;$a$]),
 ('online_dungeon_walk',array['portal','center']),
 ('online_world_adventures',array['portal','center'])
 ) t(fn,edits) loop
  select pg_get_functiondef(oid) into strict d from pg_proc where pronamespace='public'::regnamespace and proname=item.fn;
  if position('/* stone_hall_center */' in d)>0 then continue;end if;
  if item.edits[1]='portal' then
   item.edits:=array[
   $a$and ((mob->>'x')::int,(mob->>'y')::int)=(nx,ny))
        or ((s#>>'{guardianPortal,x}')::int,(s#>>'{guardianPortal,y}')::int)=(nx,ny)) then$a$,
   $a$) or s->'guardianPortal'->>'x' is not null) and (nx,ny)=(24,12) then$a$];
  end if;
  for i in 1..array_length(item.edits,1) by 2 loop
   if position(item.edits[i] in d)=0 then raise exception 'Missing stone hall hook % %',item.fn,i;end if;
   d:=replace(d,item.edits[i],'/* stone_hall_center */ '||item.edits[i+1]);
  end loop;
  execute d;
 end loop;
end $patch$;
commit;
