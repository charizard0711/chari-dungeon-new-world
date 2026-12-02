begin;
set local lock_timeout = '5s';

create function public.online_spirit_item_element(item_key text) returns text
language sql immutable strict set search_path=public,pg_temp as $$
 select substring(item_key from '^spirit-egg-(fire|ice|thunder|wind|water|dark|light)$')
$$;

alter table public.online_characters add column spirit_element text
 check (spirit_element in ('fire','ice','thunder','wind','water','dark','light')),
 add column spirit_imprint_test boolean not null default false,
 add check (not spirit_imprint_test or spirit_element is not null);

-- A reservation follows the one ordinary egg throughout its lifecycle.
-- Extra SUPER grants use the same item stack while leaving its reservation alone.
create table public.online_spirit_reservations(
 element text primary key check(element in ('fire','ice','thunder','wind','water','dark','light')),
 location text not null check(location in ('dungeon','town','inventory','warehouse','imprint')),
 source text not null default 'boss' check(source in ('boss','super')),
 character_id uuid references public.online_characters(id) on delete cascade,
 dungeon_drop uuid references public.online_adventure_loot(id) on delete cascade,
 town_drop uuid references public.online_ground_items(id) on delete cascade,
 check ((character_id is not null)=(location in ('inventory','warehouse','imprint'))
    and (dungeon_drop is not null)=(location='dungeon')
    and (town_drop is not null)=(location='town'))
);
alter table public.online_spirit_reservations enable row level security;
revoke all on public.online_spirit_reservations from public,anon,authenticated;

insert into public.online_catalog(key,category)
select 'spirit-egg-'||element,'item'
from unnest(array['fire','ice','thunder','wind','water','dark','light']) as eggs(element);

create function public.online_spirit_drop_roll() returns double precision
language sql volatile set search_path=public,pg_temp as $$ select random() $$;

create function public.online_maybe_drop_spirit_egg(rid uuid,floor_no int,enemy jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare element_key text; drop_id uuid;
begin
 element_key:=case
  when floor_no=2 and enemy->>'id'='glacio' then 'ice'
  when floor_no=3 and enemy->>'id'='magma_dragon' then 'fire'
  when floor_no=4 and enemy->>'id'='storm_roc' then 'thunder'
  when floor_no=5 and enemy->>'id'='dark_lord' then 'dark'
 end;
 if element_key is null or exists(select 1 from online_spirit_reservations where element=element_key)
  or online_spirit_drop_roll()>=.001 then return;end if;
 insert into online_adventure_loot(room_id,floor,x,y,kind,category)
 values(rid,floor_no,(enemy->>'x')::int,(enemy->>'y')::int,'spirit-egg-'||element_key,'item')
 returning id into drop_id;
 insert into online_spirit_reservations(element,location,dungeon_drop)
 values(element_key,'dungeon',drop_id) on conflict(element) do nothing;
 if not found then delete from online_adventure_loot where id=drop_id;end if;
end$$;

create function public.online_spirit_claim_grant(cid uuid,item_key text) returns void
language sql set search_path=public,pg_temp as $$
 insert into online_spirit_reservations(element,location,character_id,source)
 select element,'inventory',cid,'super' from (select online_spirit_item_element(item_key) element) egg
 where element is not null on conflict(element) do nothing
$$;

create function public.online_spirit_ground(
 cid uuid,item_key text,drop_id uuid,ground_location text,picking_up boolean
) returns void
language plpgsql set search_path=public,pg_temp as $$
declare element_key text:=online_spirit_item_element(item_key);
begin
 if element_key is null then return;end if;
 if picking_up then
  update online_spirit_reservations set location='inventory',character_id=cid,dungeon_drop=null,town_drop=null
  where element=element_key and location=ground_location
   and (dungeon_drop=drop_id or town_drop=drop_id);
 else
  update online_spirit_reservations set location=ground_location,character_id=null,
   dungeon_drop=case when ground_location='dungeon' then drop_id end,
   town_drop=case when ground_location='town' then drop_id end
  where element=element_key and location='inventory' and character_id=cid;
 end if;
end$$;

create function public.online_spirit_store(cid uuid,item_key text,deposited boolean) returns void
language sql set search_path=public,pg_temp as $$
 update online_spirit_reservations set location=case when deposited then 'warehouse' else 'inventory' end
 where element=online_spirit_item_element(item_key) and character_id=cid
  and location=case when deposited then 'inventory' else 'warehouse' end
$$;

create function public.online_spirit_room_closed() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not exists(
  select 1 from online_adventure_members m
  where m.room_id=new.room_id and (m.finished_at is null or m.board_parked)
 ) then
  delete from online_adventure_loot d using online_spirit_reservations e
  where d.id=e.dungeon_drop and d.room_id=new.room_id;
 end if;
 return new;
end$$;

create trigger online_spirit_room_closed
after update of finished_at,board_parked on public.online_adventure_members
for each row when (new.finished_at is not null and not new.board_parked)
execute function public.online_spirit_room_closed();

create function public.online_spirit_imprint(item_key text,element_key text,payload jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 uid uuid:=auth.uid();
 p online_presence;
 m online_adventure_members;
 c online_characters;
 s jsonb;
 quantity int;
 test_imprint boolean;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then raise exception 'ログインしてください。';end if;
 if payload->'confirmSpirit' is distinct from 'true'::jsonb or not (payload ? 'expectedSpiritElement') then
  raise exception '精霊の刻印を確認してください。';
 end if;
 perform online_lock_action('use_item');
 select * into p from online_presence where user_id=uid;
 if p.character_id is null or p.location='warehouse' then raise exception '今は精霊の卵を使えません。';end if;
 if p.location='dungeon' then
  select * into m from online_adventure_members where character_id=p.character_id and finished_at is null;
  if not found or m.rail_trip is not null then raise exception '今は精霊の卵を使えません。';end if;
  perform pg_advisory_xact_lock(hashtextextended('online-room:'||m.room_id::text,0));
  s:=case m.floor
    when 2 then online_snow_state(m.room_id)
    when 3 then online_magma_state(m.room_id)
    when 4 then online_storm_state(m.room_id)
    when 5 then online_dark_state(m.room_id)
    else (select snapshot from online_adventure_rooms where id=m.room_id)
  end;
  if s#>>'{bossEncounter,phase}' in ('opening','returning') then raise exception 'ボスの演出中は使えません。';end if;
 end if;
 select * into c from online_characters where id=p.character_id and user_id=uid for update;
 if not found or c.hp<=0 then raise exception '今は精霊の卵を使えません。';end if;
 if c.spirit_element is distinct from payload->>'expectedSpiritElement' then
  raise exception '精霊の刻印が変わりました。もう一度選んでください。';
 end if;
 if c.spirit_element=element_key then raise exception '同じ属性が刻印されています。';end if;
 quantity:=coalesce((c.inventory->>item_key)::int,0);
 if quantity<1 then raise exception '精霊の卵を持っていません。';end if;

 -- Stable ordering also covers two SUPER users with opposing test eggs.
 perform 1 from online_spirit_reservations where element in (c.spirit_element,element_key) order by element for update;
 delete from online_spirit_reservations
 where element=c.spirit_element and character_id=c.id and location='imprint';
 update online_spirit_reservations set location='imprint'
 where element=element_key and character_id=c.id and location='inventory';
 test_imprint:=not found;
 update online_characters set spirit_element=element_key,spirit_imprint_test=test_imprint,
  inventory=case when quantity=1 then inventory-item_key else jsonb_set(inventory,array[item_key],to_jsonb(quantity-1)) end
 where id=c.id;
end$$;

create or replace function public.online_character_extras(cid uuid) returns jsonb
language sql stable security definer set search_path=public,pg_temp as $$
 select jsonb_build_object('gold',gold,'instances',instances,'quickSlots',quick_slots,'spiritElement',spirit_element)
 from public.online_characters where id=cid and user_id=auth.uid()
$$;

do $install$
declare
 source text;
 hook text;
begin
 source:=pg_get_functiondef('public.online_world(text,jsonb)'::regprocedure);
 hook:=$old$if action='room_join' and exists($old$;
 if strpos(source,hook)=0 then raise exception 'Spirit use hook missing';end if;
 execute replace(source,hook,$new$if action='use_item' and online_spirit_item_element(payload->>'kind') is not null then
  perform online_spirit_imprint(payload->>'kind',online_spirit_item_element(payload->>'kind'),payload);
  return online_world_pre_board('poll','{}');
 end if;
 if action='room_join' and exists($new$);

 source:=pg_get_functiondef('public.online_floor_kill(uuid,int,uuid,jsonb)'::regprocedure);
 hook:=$rx$\mif[[:space:]]+not[[:space:]]+retainer[[:space:]]+and[[:space:]]+\(boss[[:space:]]+or[[:space:]]+elite$rx$;
 if source !~ hook then raise exception 'Spirit boss reward hook missing';end if;
 execute regexp_replace(source,hook,$new$if boss and not retainer then perform online_maybe_drop_spirit_egg(rid,floor_no,enemy);end if;
 if not retainer and (boss or elite$new$);

 source:=pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure);
 hook:=$old$values(room.id,member.floor,member.x,member.y,keytext,'item');$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit dungeon drop hook missing';end if;
 source:=replace(source,hook,$new$values(room.id,member.floor,member.x,member.y,keytext,'item') returning id into loot.id;
    if keytext like 'spirit-egg-%' then perform online_spirit_ground(c.id,keytext,loot.id,'dungeon',false);end if;$new$);
 hook:=$old$delete from online_adventure_loot where id=loot.id;$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit dungeon pickup hook missing';end if;
 execute replace(source,hook,$new$
    if loot.kind like 'spirit-egg-%' then perform online_spirit_ground(c.id,loot.kind,loot.id,'dungeon',true);end if;
    delete from online_adventure_loot where id=loot.id;$new$);

 source:=pg_get_functiondef('public.online_world_equipment(text,jsonb)'::regprocedure);
 hook:=$old$perform public.online_give_equipment(c.id,payload->>'key',coalesce((payload->>'starred')::boolean,false));$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit SUPER grant hook missing';end if;
 source:=replace(source,hook,hook||$new$
  if payload->>'key' like 'spirit-egg-%' then perform online_spirit_claim_grant(c.id,payload->>'key');end if;$new$);
 hook:=$old$values(k,'item',r.x,r.y,uid);$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit town drop hook missing';end if;
 source:=replace(source,hook,$new$values(k,'item',r.x,r.y,uid) returning id into drop_row.id;
  if k like 'spirit-egg-%' then perform online_spirit_ground(c.id,k,drop_row.id,'town',false);end if;$new$);
 hook:=$old$delete from public.online_ground_items where id=drop_row.id;$old$;
 if strpos(source,hook)=0 then raise exception 'Spirit town pickup hook missing';end if;
 execute replace(source,hook,$new$if drop_row.kind like 'spirit-egg-%' then perform online_spirit_ground(c.id,drop_row.kind,drop_row.id,'town',true);end if;
  delete from public.online_ground_items where id=drop_row.id;$new$);

 source:=pg_get_functiondef('public.online_world_warehouse(text,jsonb)'::regprocedure);
 hook:=$rx$\mend[[:space:]]+if[[:space:]]*;[[:space:]]*elsif[[:space:]]+s[[:space:]]+in\('weapon','armor','shield','necklace','boots','gloves'\)[[:space:]]+then$rx$;
 if source !~ hook then raise exception 'Spirit warehouse hook missing';end if;
 execute regexp_replace(source,hook,$new$end if;
    if k like 'spirit-egg-%' then perform online_spirit_store(c.id,k,deposit);end if;
   elsif s in('weapon','armor','shield','necklace','boots','gloves') then$new$);
end$install$;

revoke all on function
 public.online_spirit_item_element(text),public.online_spirit_drop_roll(),
 public.online_maybe_drop_spirit_egg(uuid,int,jsonb),public.online_spirit_claim_grant(uuid,text),
 public.online_spirit_ground(uuid,text,uuid,text,boolean),public.online_spirit_store(uuid,text,boolean),
 public.online_spirit_room_closed(),public.online_spirit_imprint(text,text,jsonb)
from public,anon,authenticated;

commit;
