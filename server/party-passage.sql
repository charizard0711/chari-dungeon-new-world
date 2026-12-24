begin;
create table if not exists public.zero_party_hold (
 member_id uuid primary key references public.online_adventure_members(id) on delete cascade,
 target text not null, started timestamptz not null, sampled timestamptz not null
);
revoke all on public.zero_party_hold from public;

-- Only record presses against a live teammate. Regular steps don't write to this table.
create or replace function public.zero_party_blocked(m public.online_adventure_members, px int, py int, press text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare ally uuid; stamp timestamptz; since timestamptz;
begin
 -- Ramil's waiting tile cannot be bypassed by holding a direction.
 if m.floor=1 and exists(
  select 1 from online_adventure_rooms r where r.id=m.room_id
   and r.snapshot#>>'{bossEncounter,phase}'='waiting'
   and ((px,py)=((r.snapshot#>>'{ramil,x}')::int,(r.snapshot#>>'{ramil,y}')::int)
    or ((px,py)=(45,15) and not coalesce(online_in_boss_room(
     (r.snapshot#>>'{ramil,x}')::int,(r.snapshot#>>'{ramil,y}')::int),false)))
 ) then return true;end if;
 select a.character_id into ally from online_adventure_members a
 join online_presence p on p.character_id=a.character_id
 join online_characters c on c.id=a.character_id
 where a.room_id=m.room_id and a.floor=m.floor and a.finished_at is null
 and a.character_id<>m.character_id and a.rail_trip is null and c.hp>0
 and (a.x,a.y)=(px,py) and p.location='dungeon'
 and p.seen_at>statement_timestamp()-interval '8 seconds'
 order by a.character_id limit 1;
 if ally is null then return false; end if;
 if press is null or length(press) not between 1 and 64 then return true; end if;
 stamp:=clock_timestamp();
 insert into zero_party_hold as h values(m.id,concat_ws('/',m.room_id,m.floor,m.x,m.y,px,py,ally,press),stamp,stamp)
 on conflict(member_id) do update set target=excluded.target,sampled=stamp,
 started=case when h.target=excluded.target and h.sampled>=stamp-interval '550 milliseconds'
 then h.started else stamp end returning started into since;
 if stamp-since<interval '1 second' then return true; end if;
 delete from zero_party_hold where member_id=m.id;
 return false;
end $$;
revoke all on function public.zero_party_blocked from public;

do $patch$
declare f record; def text; old text; n int:=0;
 check_step constant text:='zero_party_blocked(m,nx,ny,step->>''press'')';
begin
 for f in select oid,proname,proowner::regrole as owner from pg_proc
 where pronamespace='public'::regnamespace and proname in
 ('online_dungeon_walk','online_snow_walk','online_magma_walk','online_storm_walk',
 'online_dark_walk','online_sakura_walk','online_element_walk','online_world_adventures') loop
  n:=n+1;
  execute format('grant execute on function public.zero_party_blocked to %s',f.owner);
  def:=pg_get_functiondef(f.oid);
  if strpos(def,'zero_party_blocked(')>0 then continue; end if;
  if f.proname='online_world_adventures' then
   old:='if member.floor=1 and s->''keys'' ? ''amber''';
   if strpos(def,old)=0 or strpos(def,'elsif action=''wait'' then')=0 then raise exception 'move hook missing'; end if;
   def:=replace(def,old,'if not zero_party_blocked(member,nx,ny,payload->>''press'') then '||old);
   def:=replace(def,'elsif action=''wait'' then','end if; elsif action=''wait'' then');
  elsif f.proname='online_dungeon_walk' then
   old:='if (m.floor=1 and exists(select 1 from jsonb_array_elements(s->''enemies'')';
   def:=replace(def,old,'if '||check_step||' then stopped:=true;exit;end if; '||old);
  elsif f.proname='online_snow_walk' then
   old:='online_snow_enemy_at(s,nx+dx,ny+dy)';
   if strpos(def,old)=0 then raise exception 'ice hook missing'; end if;
   def:=replace(def,old,old||' or zero_party_blocked(m,nx+dx,ny+dy,null)');
   def:=replace(def,'online_snow_enemy_at(s,nx,ny)','online_snow_enemy_at(s,nx,ny) or '||check_step);
  else
   old:=replace(f.proname,'_walk','_occupied')||'(m.room_id,m.character_id,'||
     case when f.proname='online_element_walk' then 'm.floor,' else '' end||'nx,ny)';
   def:=replace(def,old,check_step);
  end if;
  if strpos(def,'zero_party_blocked(')=0 then raise exception 'missing hook %',f.proname; end if;
  execute def;
 end loop;
 if n<>8 then raise exception 'expected 8 movement functions, found %',n; end if;
end $patch$;
commit;
