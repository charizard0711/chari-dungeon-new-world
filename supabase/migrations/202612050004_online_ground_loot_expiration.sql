begin;
set local lock_timeout='5s';

-- Existing drops predate this system. Give them the full manual-drop grace period at rollout.
do $columns$
declare
 relation regclass;
begin
 foreach relation in array array['public.online_ground_items'::regclass,'public.online_adventure_loot'::regclass] loop
  if not exists(select 1 from pg_attribute where attrelid=relation and attname='expires_at' and not attisdropped) then
   execute format('alter table %s add column expires_at timestamptz',relation);
   execute format($sql$update %s set expires_at=statement_timestamp()+interval '10 minutes'
    where kind not like 'spirit-egg-%%'$sql$,relation);
  end if;
 end loop;
end$columns$;

alter table public.online_ground_items alter column expires_at set default (clock_timestamp()+interval '10 minutes');
alter table public.online_adventure_loot alter column expires_at set default (clock_timestamp()+interval '5 minutes');

create or replace function public.online_keep_ground_egg() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
 new.expires_at:=null;
 return new;
end$$;

-- Boss eggs and eggs dropped by players both reserve an element until they are recovered.
drop trigger if exists online_keep_ground_egg on public.online_ground_items;
create trigger online_keep_ground_egg before insert or update of kind,expires_at on public.online_ground_items
 for each row when (new.kind like 'spirit-egg-%') execute function public.online_keep_ground_egg();
drop trigger if exists online_keep_ground_egg on public.online_adventure_loot;
create trigger online_keep_ground_egg before insert or update of kind,expires_at on public.online_adventure_loot
 for each row when (new.kind like 'spirit-egg-%') execute function public.online_keep_ground_egg();

create index if not exists online_ground_items_expiration_idx on public.online_ground_items(expires_at,id)
 where expires_at is not null;
create index if not exists online_adventure_loot_expiration_idx on public.online_adventure_loot(expires_at,id)
 where expires_at is not null;

create table if not exists public.online_ground_loot_cleanup (
 singleton boolean primary key check(singleton),
 next_run_at timestamptz not null
);
alter table public.online_ground_loot_cleanup enable row level security;
revoke all on public.online_ground_loot_cleanup from public,anon,authenticated;
insert into public.online_ground_loot_cleanup values(true,'-infinity') on conflict do nothing;

-- Use an existing full poll to drive cleanup at most once a minute. Skip rows in use by a pickup.
create or replace function public.online_prune_expired_ground_loot() returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 stamp timestamptz:=clock_timestamp();
begin
 perform 1 from online_ground_loot_cleanup where singleton and next_run_at<=stamp for update skip locked;
 if not found then return;end if;
 update online_ground_loot_cleanup set next_run_at=stamp+interval '1 minute' where singleton;

 delete from online_ground_items d using (
  select id from online_ground_items where expires_at<=stamp order by expires_at,id limit 256 for update skip locked
 ) expired where d.id=expired.id;
 delete from online_adventure_loot d using (
  select id from online_adventure_loot where expires_at<=stamp order by expires_at,id limit 256 for update skip locked
 ) expired where d.id=expired.id;
end$$;

create or replace function public.online_town_drops() returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
  'id',id,'kind',kind,'category',category,'x',x,'y',y,'amount',gold_amount,
  'expiresAt',floor(extract(epoch from expires_at)*1000)::bigint
 )) order by created_at,id),'[]'::jsonb)
 from online_ground_items
 where expires_at is null or expires_at>statement_timestamp()
$$;

create or replace function public.online_dungeon_drops(rid uuid,floor_no int,tile_x int,tile_y int,whole_floor boolean)
returns jsonb language sql stable set search_path=public,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',d.id,'kind',d.kind,'category',d.category,'x',d.x,'y',d.y,'amount',d.amount,
  'expiresAt',floor(extract(epoch from d.expires_at)*1000)::bigint
 ) order by d.id),'[]'::jsonb)
 from online_adventure_loot d
 where d.room_id=rid and d.floor=floor_no
  and d.x between case when whole_floor then -2147483648 else tile_x-18 end
              and case when whole_floor then 2147483647 else tile_x+18 end
  and d.y between case when whole_floor then -2147483648 else tile_y-14 end
              and case when whole_floor then 2147483647 else tile_y+14 end
  and (d.expires_at is null or d.expires_at>statement_timestamp())
$$;

revoke all on function public.online_keep_ground_egg(),public.online_prune_expired_ground_loot(),
 public.online_town_drops(),public.online_dungeon_drops(uuid,int,int,int,boolean) from public,anon,authenticated;

do $install$
declare
 patch record;
 source text;
 previous_fragment text;
begin
 for patch in select * from (values
  ('online_world(text,jsonb)',1,
   $old$return online_world_pre_board(action,payload);$old$,
   $new$result:=online_world_pre_board(action,payload);
  if action='poll' and result->>'pollDeferred' is distinct from 'true' then
   perform online_prune_expired_ground_loot();
  end if;
  return result;$new$),
  ('online_world_core(text,jsonb)',1,
   $old$coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'category',category,'x',x,'y',y) order by created_at,id) from public.online_ground_items),'[]')$old$,
   $new$public.online_town_drops()$new$),
  ('online_town_live(bigint,bigint)',1,
   $old$coalesce((
   select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'id',id,'kind',kind,'category',category,'x',x,'y',y,'amount',gold_amount
   )) order by created_at,id) from online_ground_items
  ),'[]'::jsonb)$old$,
   $new$online_town_drops()$new$),
  ('online_world_social(text,jsonb)',1,
   $old$result:=jsonb_set(result,'{drops}',coalesce((select jsonb_agg(e||case when g.gold_amount is not null then jsonb_build_object('amount',g.gold_amount) else '{}'::jsonb end) from jsonb_array_elements(result->'drops') e left join public.online_ground_items g on g.id=(e->>'id')::uuid),'[]'));$old$,
   $new$-- Town ground loot already contains the gold amount.$new$),
  ('online_world_core(text,jsonb)',2,
   $old$where dropped_by=uid)>=50$old$,
   $new$where dropped_by=uid and (expires_at is null or expires_at>statement_timestamp()))>=50$new$),
  ('online_world_equipment(text,jsonb)',2,
   $old$where dropped_by=uid)>=50$old$,
   $new$where dropped_by=uid and (expires_at is null or expires_at>statement_timestamp()))>=50$new$),
  ('online_world_social(text,jsonb)',1,
   $old$where dropped_by=uid)>=50$old$,
   $new$where dropped_by=uid and (expires_at is null or expires_at>statement_timestamp()))>=50$new$),
  ('online_world_core(text,jsonb)',1,
   $old$select * into d from public.online_ground_items where id=(payload->>'drop_id')::uuid for update;$old$,
   $new$select * into d from public.online_ground_items where id=(payload->>'drop_id')::uuid for update;
     if d.expires_at<=clock_timestamp() then raise exception '落とし物は時間切れで消えました。';end if;$new$),
  ('online_world_social(text,jsonb)',1,
   $old$select * into d from public.online_ground_items where id=(payload->>'drop_id')::uuid for update;$old$,
   $new$select * into d from public.online_ground_items where id=(payload->>'drop_id')::uuid for update;
   if d.expires_at<=clock_timestamp() then raise exception '落とし物は時間切れで消えました。';end if;$new$),
  ('online_world_equipment(text,jsonb)',1,
   $old$select * into drop_row from public.online_ground_items where id=(payload->>'drop_id')::uuid for update;$old$,
   $new$select * into drop_row from public.online_ground_items where id=(payload->>'drop_id')::uuid for update;
  if drop_row.expires_at<=clock_timestamp() then raise exception '落とし物は時間切れで消えました。';end if;$new$),
  ('online_world_adventures(text,jsonb)',1,
   $old$select * into loot from online_adventure_loot where id=(payload->>'drop_id')::uuid and room_id=room.id and floor=member.floor for update;$old$,
   $new$select * into loot from online_adventure_loot where id=(payload->>'drop_id')::uuid and room_id=room.id and floor=member.floor for update;
    if loot.expires_at<=clock_timestamp() then raise exception '落とし物は時間切れで消えました。';end if;$new$),
  ('online_world_adventures(text,jsonb)',1,
   $old$insert into online_adventure_loot(room_id,floor,x,y,kind,category,amount) values(room.id,member.floor,member.x,member.y,'gold','item',n);$old$,
   $new$insert into online_adventure_loot(room_id,floor,x,y,kind,category,amount,expires_at)
     values(room.id,member.floor,member.x,member.y,'gold','item',n,clock_timestamp()+interval '10 minutes');$new$),
  ('online_world_adventures(text,jsonb)',1,
   $old$insert into online_adventure_loot(room_id,floor,x,y,kind,category) values(room.id,member.floor,member.x,member.y,keytext,'item') returning id into loot.id;$old$,
   $new$insert into online_adventure_loot(room_id,floor,x,y,kind,category,expires_at)
     values(room.id,member.floor,member.x,member.y,keytext,'item',clock_timestamp()+interval '10 minutes') returning id into loot.id;$new$),
  ('online_world_adventures(text,jsonb)',1,
   $old$insert into online_adventure_loot(room_id,floor,x,y,kind,category,equipment_state) values(room.id,member.floor,member.x,member.y,online_gear_drop_key(equipment_slot,keytext),equipment_slot,item);$old$,
   $new$insert into online_adventure_loot(room_id,floor,x,y,kind,category,equipment_state,expires_at)
     values(room.id,member.floor,member.x,member.y,online_gear_drop_key(equipment_slot,keytext),equipment_slot,item,clock_timestamp()+interval '10 minutes');$new$)
 ) patches(signature,expected,previous,replacement) loop
  source:=replace(pg_get_functiondef(('public.'||patch.signature)::regprocedure),chr(13),'');
  if array_length(string_to_array(source,patch.replacement),1)=patch.expected+1 then continue;end if;
  previous_fragment:=patch.previous;
  if patch.signature='online_town_live(bigint,bigint)' and strpos(source,previous_fragment)=0 then
   -- The live SQL editor and the migration can indent this field differently.
   select min(m[1]) into previous_fragment
   from regexp_matches(source,$field$'drops',[[:space:]]*(.*?),[[:space:]]*'npcs',$field$,'g') m
   having count(*)=1;
   if regexp_replace(previous_fragment,'[[:space:]]+','','g')
       is distinct from regexp_replace(patch.previous,'[[:space:]]+','','g') then
    raise exception 'Ground loot expiration hook differs for %',patch.signature;
   end if;
  end if;
  if array_length(string_to_array(source,previous_fragment),1)<>patch.expected+1 then
   raise exception 'Ground loot expiration hook missing or ambiguous for %',patch.signature;
  end if;
  execute replace(source,previous_fragment,patch.replacement);
 end loop;
end$install$;

commit;
