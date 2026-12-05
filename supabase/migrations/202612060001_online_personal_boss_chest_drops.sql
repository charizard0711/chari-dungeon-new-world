begin;
set local lock_timeout='5s';

-- A null bundle identifies an unopened chest saved before boss drops moved inside.
alter table public.online_boss_chest_claims add column if not exists reward_loot jsonb;

alter table public.online_spirit_reservations
 add column if not exists chest_room_id uuid,
 add column if not exists chest_floor int,
 drop constraint online_spirit_reservations_location_check,
 drop constraint online_spirit_reservations_check,
 drop constraint if exists online_spirit_reservations_chest_fkey;
alter table public.online_spirit_reservations
 add constraint online_spirit_reservations_location_check
 check (location in ('dungeon','town','inventory','warehouse','imprint','boss_chest')),
 add constraint online_spirit_reservations_check
 check ((character_id is not null)=(location in ('inventory','warehouse','imprint','boss_chest'))
    and (dungeon_drop is not null)=(location='dungeon')
    and (town_drop is not null)=(location='town')
    and (chest_room_id is not null)=(location='boss_chest')
    and (chest_floor is not null)=(location='boss_chest')),
 add constraint online_spirit_reservations_chest_fkey
 foreign key (chest_room_id,chest_floor,character_id)
 references public.online_boss_chest_claims(room_id,floor,character_id) on delete cascade;

create or replace function public.online_boss_chest_gear(floor_no int,weapon_only boolean)
returns public.online_catalog language sql volatile set search_path=public,pg_temp as $$
 select case floor_no
  when 1 then online_floor_gear(weapon_only)
  when 2 then online_snow_gear(weapon_only)
  when 3 then online_magma_gear(weapon_only)
  when 4 then online_storm_gear(weapon_only)
  when 5 then online_dark_gear(weapon_only)
 end
$$;

create or replace function public.online_roll_boss_chest_loot(floor_no int,include_boss_drops boolean)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare gear online_catalog:=online_boss_chest_gear(floor_no,true);loot jsonb;
begin
 if gear.key is null then raise exception '宝箱の報酬を準備できませんでした。';end if;
 loot:=jsonb_build_array(jsonb_build_object(
  'kind',case when random()<.01 then 'star_'||gear.key else gear.key end,
  'category',gear.category,'amount',1));
 if not include_boss_drops then return loot;end if;

 gear:=online_boss_chest_gear(floor_no,false);
 if gear.key is null then raise exception '宝箱の報酬を準備できませんでした。';end if;
 loot:=loot||jsonb_build_array(
  jsonb_build_object('kind',case when random()<.01 then 'star_'||gear.key else gear.key end,
                     'category',gear.category,'amount',1),
  jsonb_build_object('kind',online_floor_rare_item(),'category','item','amount',1));
 if random()<.30 then
  loot:=loot||jsonb_build_array(jsonb_build_object('kind',online_floor_consumable(),'category','item','amount',1));
 end if;
 return loot;
end$$;

create or replace function public.online_reserve_boss_chest_egg(rid uuid,floor_no int,killer uuid,boss jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
declare element_key text;winner uuid;
begin
 element_key:=case
  when floor_no=2 and boss->>'id'='glacio' then 'ice'
  when floor_no=3 and boss->>'id'='magma_dragon' then 'fire'
  when floor_no=4 and boss->>'id'='storm_roc' then 'thunder'
  when floor_no=5 and boss->>'id'='dark_lord' then 'dark'
 end;
 if element_key is null or exists(select 1 from online_spirit_reservations where element=element_key)
    or online_spirit_drop_roll()>=.001 then return;end if;
 select character_id into winner from online_boss_chest_claims
 where room_id=rid and floor=floor_no and claimed_at is null
 order by (character_id=killer) desc nulls last, character_id limit 1;
 if winner is null then return;end if;
 insert into online_spirit_reservations(element,location,character_id,chest_room_id,chest_floor)
 values(element_key,'boss_chest',winner,rid,floor_no) on conflict(element) do nothing;
end$$;

create or replace function public.online_boss_chest_record(rid uuid,floor_no int,killer uuid,boss jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
declare s jsonb:=online_boss_chest_floor_state(rid,floor_no);cfg jsonb;
begin
 select data into cfg from online_adventure_config where id='floor'||floor_no;
 update online_room_boss_clears
 set defeat_x=(boss->>'x')::int,defeat_y=(boss->>'y')::int
 where room_id=rid and floor=floor_no and defeat_x is null;
 insert into online_boss_chest_claims(room_id,floor,character_id,reward_loot)
 select m.room_id,floor_no,m.character_id,online_roll_boss_chest_loot(floor_no,true)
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
 perform online_reserve_boss_chest_egg(rid,floor_no,killer,boss);
end$$;

create or replace function public.online_spirit_room_closed() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not exists(
  select 1 from online_adventure_members m
  where m.room_id=new.room_id and (m.finished_at is null or m.board_parked)
 ) then
  delete from online_adventure_loot d using online_spirit_reservations e
  where d.id=e.dungeon_drop and d.room_id=new.room_id;
  delete from online_spirit_reservations where location='boss_chest' and chest_room_id=new.room_id;
 end if;
 return new;
end$$;

create or replace function public.online_boss_chest_collect(uid uuid,keytext text) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare
 m online_adventure_members;
 p online_presence;
 c online_characters;
 s jsonb;
 chest jsonb;
 bundle jsonb;
 loot jsonb:='[]';
 egg_element text;
 reward record;
begin
 perform online_lock_action('interact');
 select * into p from online_presence where user_id=uid and location='dungeon';
 select * into m from online_adventure_members where character_id=p.character_id and finished_at is null;
 if m.id is null or m.rail_trip is not null then raise exception '今は宝箱を開けません。';end if;
 select * into c from online_characters where id=m.character_id and user_id=uid and hp>0 for no key update;
 if not found then raise exception '今は宝箱を開けません。';end if;
 s:=online_boss_chest_floor_state(m.room_id,m.floor);
 chest:=online_boss_chest_state(m.room_id,m.floor,m.character_id,s);
 if chest is null or chest->>'id' is distinct from keytext then
  raise exception 'この層のボスを倒すと宝箱が出現します。';end if;
 if abs(m.x-(chest->>'x')::int)+abs(m.y-(chest->>'y')::int)>2 then raise exception '宝箱に近づいてください。';end if;
 if chest->>'opened'='true' then raise exception 'この宝箱は開封済みです。';end if;
 if chest->>'eligible'='false' then raise exception 'この宝箱はボス戦に参加した人が開けられます。';end if;

 select reward_loot into bundle from online_boss_chest_claims
 where room_id=m.room_id and floor=m.floor and character_id=m.character_id and claimed_at is null for update;
 if found then
  bundle:=coalesce(bundle,online_roll_boss_chest_loot(m.floor,false));
  loot:=bundle;
  select element into egg_element from online_spirit_reservations where location='boss_chest'
   and chest_room_id=m.room_id and chest_floor=m.floor and character_id=m.character_id for update;
  if egg_element is not null then
   loot:=loot||jsonb_build_array(jsonb_build_object('kind','spirit-egg-'||egg_element,'category','item','amount',1));
  end if;
  if (select count(*) from jsonb_to_recordset(loot) as item(category text) where category<>'item')
     >greatest(0,150-online_equipment_count(c.equipment)) then
   raise exception '装備がいっぱいです。空きを作るとダイヤの宝箱を開けられます。';
  end if;
  if exists(select 1 from jsonb_to_recordset(loot) as item(kind text,category text)
   where category='item' group by kind
   having coalesce((c.inventory->>kind)::int,0)+count(*)>online_carried_item_limit(kind)) then
   raise exception '消耗品がいっぱいです。空きを作るとダイヤの宝箱を開けられます。';
  end if;
  for reward in select kind from jsonb_to_recordset(loot) as item(kind text) loop
   perform online_give_equipment(m.character_id,regexp_replace(reward.kind,'^star_',''),
                                 left(reward.kind,5)='star_');
  end loop;
  if egg_element is not null then
   update online_spirit_reservations set location='inventory',chest_room_id=null,chest_floor=null
   where element=egg_element;
  end if;
  update online_boss_chest_claims set reward_loot=bundle,claimed_at=clock_timestamp()
  where room_id=m.room_id and floor=m.floor and character_id=m.character_id;
 elsif s->>'bossReplay' is distinct from 'true' then
  raise exception 'この宝箱は開封済みです。';
 end if;

 if s->>'bossReplay'='true' then
  s:=jsonb_set(s,'{replayChestOpened}',coalesce(s->'replayChestOpened','[]')||jsonb_build_array(m.character_id));
  case m.floor
   when 1 then update online_adventure_rooms set snapshot=s where id=m.room_id;
   when 2 then perform online_snow_save(m.room_id,s);
   when 3 then perform online_magma_save(m.room_id,s);
   when 4 then perform online_storm_save(m.room_id,s);
   when 5 then perform online_dark_save(m.room_id,s);
  end case;
 end if;
 return loot;
end$$;

create or replace function public.online_boss_chest_open(uid uuid,keytext text) returns void
language plpgsql set search_path=public,pg_temp as $$
begin
 perform online_boss_chest_collect(uid,keytext);
end$$;

do $install$
declare source text;hook constant text:=$old$if floor_no not in(1,2,3,4,5) then return;end if;$old$;
 reward_hook constant text:=$old$perform online_boss_chest_open(auth.uid(),payload->>'id');$old$;
 reward_branch constant text:=$pattern$perform online_boss_chest_open\(auth\.uid\(\),payload->>'id'\);[[:space:]]+return online_world_pre_board\('poll','\{\}'\);$pattern$;
begin
 source:=pg_get_functiondef('public.online_floor_kill(uuid,int,uuid,jsonb)'::regprocedure);
 if strpos(source,'/* boss_chest_loot */')=0 then
  if strpos(source,hook)=0 then raise exception 'Boss loot drop hook missing';end if;
  execute replace(source,hook,$new$/* boss_chest_loot */
 if floor_no not in(1,2,3,4,5) or (boss and not retainer and enemy->>'id'=online_area_boss_id(floor_no))
 then return;end if;$new$);
 end if;
 source:=pg_get_functiondef('public.online_world_pre_board(text,jsonb)'::regprocedure);
 if strpos(source,'bossChestRewards')=0 then
  if strpos(source,reward_hook)=0 or source !~ reward_branch then raise exception 'Boss chest RPC hook missing';end if;
  execute regexp_replace(source,reward_branch,$new$result:=online_boss_chest_collect(auth.uid(),payload->>'id');
  return online_world_pre_board('poll','{}')||jsonb_build_object('bossChestRewards',result);$new$);
 end if;
end$install$;

revoke all on function public.online_boss_chest_gear(int,boolean),
 public.online_roll_boss_chest_loot(int,boolean),public.online_reserve_boss_chest_egg(uuid,int,uuid,jsonb),
 public.online_boss_chest_collect(uuid,text),public.online_boss_chest_open(uuid,text)
 from public,anon,authenticated;

commit;
