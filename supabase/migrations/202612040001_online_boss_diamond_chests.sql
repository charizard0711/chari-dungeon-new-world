begin;
set local lock_timeout='5s';

-- An entitlement comes from the first defeated area boss in this adventure.
-- It survives entering town, individual opens, and a SUPER replay.
create table public.online_boss_chest_claims (
 room_id uuid not null,
 floor int not null,
 character_id uuid not null references public.online_characters(id) on delete cascade,
 claimed_at timestamptz,
 primary key(room_id,floor,character_id),
 foreign key(room_id,floor) references public.online_room_boss_clears(room_id,floor) on delete cascade
);
alter table public.online_boss_chest_claims enable row level security;
revoke all on public.online_boss_chest_claims from public,anon,authenticated;

create function public.online_boss_chest_id(floor_no int) returns text
language sql immutable parallel safe as $$
 select case floor_no when 1 then 'vesper_reward' when 2 then 'snow_reward'
  when 3 then 'magma_reward' when 4 then 'storm_reward' when 5 then 'dark_reward' end
$$;

create function public.online_boss_chest_prop(floor_no int) returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select case floor_no
  when 1 then '{"id":"vesper_reward","x":53,"y":8}'::jsonb
  when 2 then '{"id":"snow_reward","x":39,"y":15}'::jsonb
  else (select jsonb_build_object('id',p->>'id','x',p->'x','y',p->'y')
   from online_adventure_config c cross join jsonb_array_elements(c.data->'props') p
   where c.id='floor'||floor_no and p->>'id'=online_boss_chest_id(floor_no)) end
$$;

create function public.online_boss_chest_floor_state(rid uuid,floor_no int) returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select case floor_no when 1 then (select snapshot from online_adventure_rooms where id=rid)
  when 2 then (select snapshot from online_adventure_snow where room_id=rid)
  when 3 then (select snapshot from online_adventure_magma where room_id=rid)
  when 4 then (select snapshot from online_adventure_storm where room_id=rid)
  when 5 then (select snapshot from online_adventure_dark where room_id=rid) end
$$;

create function public.online_boss_chest_record(rid uuid,floor_no int,killer uuid,boss jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare s jsonb:=online_boss_chest_floor_state(rid,floor_no);cfg jsonb;
begin
 select data into cfg from online_adventure_config where id='floor'||floor_no;
 insert into online_boss_chest_claims(room_id,floor,character_id)
 select m.room_id,floor_no,m.character_id
 from online_adventure_members m
 join online_characters c on c.id=m.character_id
 left join online_presence p on p.character_id=m.character_id
 where m.room_id=rid and m.finished_at is null and (
  m.character_id=killer or coalesce(boss->'contributors','{}')?m.character_id::text
  or coalesce(s#>'{bossEncounter,participants}','[]')?m.character_id::text
  or (m.floor=floor_no and m.rail_trip is null and c.hp>0 and p.location='dungeon'
   and p.seen_at>clock_timestamp()-interval '20 seconds'
   and online_spirit_skill_in_arena(floor_no,cfg,m.x,m.y)))
 on conflict do nothing;
end$$;

-- Saved rooms retain proven participants. Replay-only actor data cannot create
-- a first-clear entitlement, and old reward openings become claimed receipts.
with clears as (
 select room_id,floor,online_boss_chest_floor_state(room_id,floor) s from online_room_boss_clears
), evidence as (
 select clear.room_id,clear.floor,m.character_id,
  coalesce(clear.s#>array['personalChests',m.character_id::text],'[]')?online_boss_chest_id(clear.floor) opened,
  (clear.s->>'bossReplay' is distinct from 'true' and (
   coalesce(clear.s#>'{bossEncounter,participants}','[]')?m.character_id::text
   or exists(select 1 from jsonb_array_elements(coalesce(clear.s->'enemies','[]')) enemy
    where enemy->>'id'=online_area_boss_id(clear.floor) and (enemy->>'hp')::int<=0
     and coalesce(enemy->'contributors','{}')?m.character_id::text)
   or exists(select 1 from online_room_rail_unlocks r where r.room_id=clear.room_id
    and r.character_id=m.character_id and r.floor=clear.floor))) verified
 from clears clear join online_adventure_members m using(room_id)
)
insert into online_boss_chest_claims(room_id,floor,character_id,claimed_at)
select room_id,floor,character_id,case when opened then now() end
from evidence where opened or verified
on conflict do nothing;

create function public.online_boss_chest_snapshot(rid uuid,floor_no int,cid uuid,s jsonb) returns jsonb
language plpgsql stable set search_path=public,pg_temp as $$
declare prop jsonb;receipt online_boss_chest_claims;used jsonb;
begin
 if s->>'stairs' is distinct from 'true' or s#>>'{bossEncounter,phase}' in ('opening','battle','returning')
  or not online_room_boss_cleared(rid,floor_no) then return s;end if;
 prop:=online_boss_chest_prop(floor_no);
 if prop is null then return s;end if;
 select * into receipt from online_boss_chest_claims where room_id=rid and floor=floor_no and character_id=cid;
 if receipt.claimed_at is not null then
  used:=coalesce(s#>array['personalChests',cid::text],'[]');
  if not (used?(prop->>'id')) then
   s:=s||jsonb_build_object('personalChests',coalesce(s->'personalChests','{}')||
    jsonb_build_object(cid::text,used||jsonb_build_array(prop->>'id')));
  end if;
 end if;
 return s||jsonb_build_object('bossChest',prop||jsonb_build_object(
  'eligible',receipt.character_id is not null,'opened',receipt.claimed_at is not null));
end$$;

create function public.online_boss_chest_open(uid uuid,keytext text) returns void
language plpgsql set search_path=public,pg_temp as $$
declare m online_adventure_members;p online_presence;s jsonb;prop jsonb;gift online_catalog;
begin
 perform online_lock_action('interact');
 select * into p from online_presence where user_id=uid and location='dungeon';
 select * into m from online_adventure_members where character_id=p.character_id and finished_at is null;
 if m.id is null or m.rail_trip is not null or not exists(
   select 1 from online_characters where id=m.character_id and user_id=uid and hp>0)
 then raise exception '今は宝箱を開けません。';end if;
 prop:=online_boss_chest_prop(m.floor);s:=online_boss_chest_floor_state(m.room_id,m.floor);
 if prop is null or prop->>'id' is distinct from keytext or s->>'stairs' is distinct from 'true'
  or s#>>'{bossEncounter,phase}' in ('opening','battle','returning')
 then raise exception 'この層のボスを倒すと宝箱が出現します。';end if;
 if not online_room_boss_cleared(m.room_id,m.floor) then raise exception 'この層のボスを倒してください。';end if;
 if abs(m.x-(prop->>'x')::int)+abs(m.y-(prop->>'y')::int)>2 then raise exception '宝箱に近づいてください。';end if;
 update online_boss_chest_claims set claimed_at=clock_timestamp()
 where room_id=m.room_id and floor=m.floor and character_id=m.character_id and claimed_at is null;
 if not found then
  if exists(select 1 from online_boss_chest_claims where room_id=m.room_id and floor=m.floor and character_id=m.character_id)
  then raise exception 'この宝箱は開封済みです。';end if;
  raise exception 'この宝箱はボス戦に参加した人が開けられます。';
 end if;
 case m.floor
  when 1 then gift:=online_floor_gear(true);when 2 then gift:=online_snow_gear(true);
  when 3 then gift:=online_magma_gear(true);when 4 then gift:=online_storm_gear(true);
  when 5 then gift:=online_dark_gear(true);
 end case;
 if gift.key is null then raise exception '宝箱の報酬を準備できませんでした。';end if;
 perform online_give_equipment(m.character_id,gift.key,random()<.01);
end$$;

do $install$
declare src text;hook text;
begin
 src:=pg_get_functiondef('public.online_floor_kill(uuid,int,uuid,jsonb)'::regprocedure);
 hook:='if not found then return;end if;';
 if strpos(src,hook)=0 then raise exception 'Existing boss first-clear receipt hook missing';end if;
 execute replace(src,hook,hook||E'\n  perform online_boss_chest_record(rid,floor_no,killer,enemy);');

 src:=pg_get_functiondef('public.online_motion_state(uuid)'::regprocedure);
 hook:=$hook$'snapshot',s,'positions',actors$hook$;
 if strpos(src,hook)=0 then raise exception 'Boss chest motion packet hook missing';end if;
 execute replace(src,hook,$new$'snapshot',online_boss_chest_snapshot(m.room_id,m.floor,cid,s),'positions',actors$new$);

 src:=pg_get_functiondef('public.online_world_pre_board(text,jsonb)'::regprocedure);
 hook:=$hook$if action='join' then$hook$;
 if strpos(src,hook)=0 then raise exception 'Boss chest action hook missing';end if;
 src:=replace(src,hook,$new$
 if action='interact' and payload->>'id' in('vesper_reward','snow_reward','magma_reward','storm_reward','dark_reward') then
  perform online_boss_chest_open(auth.uid(),payload->>'id');
  return online_world_pre_board('poll','{}');
 end if;
 $new$||hook);
 hook:='return result;';
 if strpos(src,hook)=0 then raise exception 'Boss chest full floor packet hook missing';end if;
 execute replace(src,hook,$new$
 if result#>>'{adventure,floor}'='1' and result#>>'{adventure,inside}'='true' then
  result:=jsonb_set(result,'{adventure,snapshot}',online_boss_chest_snapshot((result#>>'{adventure,id}')::uuid,
   1,(result#>>'{active,id}')::uuid,result#>'{adventure,snapshot}'));
 end if;
 return result;$new$);

 -- Only the actual co-op chest is protected by the bridge. A chest's rarity
 -- controls the loot table, regardless of where it appears on the floor.
 src:=pg_get_functiondef('public.online_snow_interact(online_adventure_members,text)'::regprocedure);
 hook:='if gold_chest and not (m.x between 65 and 68 and m.y between 27 and 31)';
 if strpos(src,hook)=0 then raise exception 'Snow cooperative chest hook missing';end if;
 execute replace(src,hook,$new$if t='snow_chest_6' and not (m.x between 65 and 68 and m.y between 27 and 31)$new$);
end$install$;

revoke all on function public.online_boss_chest_id(int),public.online_boss_chest_prop(int),
 public.online_boss_chest_floor_state(uuid,int),public.online_boss_chest_record(uuid,int,uuid,jsonb),
 public.online_boss_chest_snapshot(uuid,int,uuid,jsonb),public.online_boss_chest_open(uuid,text) from public,anon,authenticated;

commit;
