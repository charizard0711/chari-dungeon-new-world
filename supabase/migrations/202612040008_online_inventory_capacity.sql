begin;
set local lock_timeout='5s';

create function public.online_carried_item_limit(item_key text) returns integer
language sql immutable parallel safe as $$
 select case
  when item_key like 'spirit-egg-%' then 9999
  when item_key='potion' then 300
  when item_key in ('dynamite','mystery_bread') then 30
  else 99 end
$$;

create function public.online_equipment_count(items jsonb) returns integer
language sql immutable parallel safe as $$
 select coalesce(sum(jsonb_array_length(value)),0)::int
 from jsonb_each(items) where jsonb_typeof(value)='array'
$$;

-- Only automatic cooperation rewards need a holding area. The chest receipt
-- already retains an unopened boss reward until the player has space.
create table public.online_pending_cooperation_rewards (
 character_id uuid not null references public.online_characters(id) on delete cascade,
 item_key text not null check(item_key in ('dynamite','mystery_bread')),
 amount integer not null check(amount>0),
 primary key(character_id,item_key)
);
alter table public.online_pending_cooperation_rewards enable row level security;
revoke all on public.online_pending_cooperation_rewards from public,anon,authenticated;

create function public.online_give_cooperation_reward(cid uuid,reward_key text) returns void
language plpgsql set search_path=public,pg_temp as $$
declare held integer;
begin
 select coalesce((inventory->>reward_key)::int,0) into strict held
 from online_characters where id=cid for no key update;
 if held<online_carried_item_limit(reward_key) then
  perform online_give_equipment(cid,reward_key,false);
 else
  insert into online_pending_cooperation_rewards(character_id,item_key,amount)
   values(cid,reward_key,1)
   on conflict(character_id,item_key) do update
   set amount=online_pending_cooperation_rewards.amount+1;
 end if;
end$$;

create function public.online_enforce_inventory_capacity() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 old_inventory jsonb:='{}';old_equipment jsonb:='{}';old_warehouse jsonb:='{}';
 pieces integer;reward record;held integer;delivered integer;
begin
 if tg_op='UPDATE' then
  old_inventory:=old.inventory;
  old_equipment:=old.equipment;
  old_warehouse:=old.warehouse;
 end if;
 if new.equipment is distinct from old_equipment then
  pieces:=online_equipment_count(new.equipment);
  if pieces>150 and pieces>online_equipment_count(old_equipment) then
   raise exception '装備の所持上限（150個）です。';
  end if;
 end if;
 if new.warehouse->'equipment' is distinct from old_warehouse->'equipment' then
  pieces:=online_equipment_count(new.warehouse->'equipment');
  if pieces>300 and pieces>online_equipment_count(old_warehouse->'equipment') then
   raise exception '倉庫の装備上限は300個です。';
  end if;
 end if;
 if new.warehouse->'inventory' is distinct from old_warehouse->'inventory' and exists(
  select 1 from jsonb_each_text(new.warehouse->'inventory') i
  where i.value::int>999 and i.value::int>coalesce((old_warehouse->'inventory'->>i.key)::int,0)
 ) then
  raise exception '倉庫の消耗品は1種類につき999個までです。';
 end if;
 if new.inventory is distinct from old_inventory then
  if exists(
   select 1 from jsonb_each_text(new.inventory) i
   where i.value::int>online_carried_item_limit(i.key)
     and i.value::int>coalesce((old_inventory->>i.key)::int,0)
  ) then
   raise exception '消耗品の所持上限です。';
  end if;
  -- A decrease can free room for the corresponding personal bonus.
  if coalesce((new.inventory->>'dynamite')::int,0)<coalesce((old_inventory->>'dynamite')::int,0)
    or coalesce((new.inventory->>'mystery_bread')::int,0)<coalesce((old_inventory->>'mystery_bread')::int,0) then
   for reward in select item_key,amount from online_pending_cooperation_rewards
    where character_id=new.id
     and coalesce((new.inventory->>item_key)::int,0)<coalesce((old_inventory->>item_key)::int,0)
     and coalesce((new.inventory->>item_key)::int,0)<online_carried_item_limit(item_key)
    order by item_key for update
   loop
    held:=coalesce((new.inventory->>reward.item_key)::int,0);
    delivered:=least(reward.amount,online_carried_item_limit(reward.item_key)-held);
    new.inventory:=jsonb_set(new.inventory,array[reward.item_key],to_jsonb(held+delivered));
    if reward.amount=delivered then
     delete from online_pending_cooperation_rewards where character_id=new.id and item_key=reward.item_key;
    else
     update online_pending_cooperation_rewards set amount=amount-delivered
      where character_id=new.id and item_key=reward.item_key;
    end if;
   end loop;
  end if;
 end if;
 return new;
end$$;

-- Existing saves may be above the new limits. Only increases are checked.
-- Keeping the check at the table also covers market and legacy RPC paths.
create trigger online_inventory_capacity
 before insert or update of inventory,equipment,warehouse on public.online_characters
 for each row execute function public.online_enforce_inventory_capacity();

do $install$
declare source text;hook text;signature text;
begin
 source:=pg_get_functiondef('public.online_world_warehouse(text,jsonb)'::regprocedure);
 hook:=$old$select coalesce(sum(jsonb_array_length(value)),0) into total from jsonb_each(store->'equipment');if total>=200 then raise exception '倉庫の装備上限は200個です。';end if;$old$;
 if strpos(source,hook)=0 then raise exception 'Warehouse equipment capacity hook missing';end if;
 execute replace(replace(source,hook,''),'total integer;','');

 foreach signature in array array[
  'public.online_magma_interact(online_adventure_members,text)',
  'public.online_storm_interact(online_adventure_members,text)',
  'public.online_dark_interact(online_adventure_members,text)'
 ] loop
  source:=pg_get_functiondef(signature::regprocedure);
  hook:='online_give_equipment(worker.cid,online_floor_rare_item(),false)';
  if strpos(source,hook)=0 then raise exception 'Cooperation reward hook missing for %',signature;end if;
  execute replace(source,hook,'online_give_cooperation_reward(worker.cid,online_floor_rare_item())');
 end loop;

 source:=pg_get_functiondef('public.online_boss_chest_open(uuid,text)'::regprocedure);
 hook:='update online_boss_chest_claims set claimed_at=clock_timestamp()';
 if strpos(source,hook)=0 then raise exception 'Boss chest receipt hook missing';end if;
 execute replace(source,hook,$new$if exists(
  select 1 from online_boss_chest_claims where room_id=m.room_id and floor=m.floor
   and character_id=m.character_id and claimed_at is null
 ) and (select online_equipment_count(equipment) from online_characters where id=m.character_id)>=150 then
  raise exception '装備がいっぱいです。空きを作るとダイヤの宝箱を開けられます。';
 end if;
 update online_boss_chest_claims set claimed_at=clock_timestamp()$new$);
end$install$;

revoke all on function public.online_carried_item_limit(text),public.online_equipment_count(jsonb),
 public.online_give_cooperation_reward(uuid,text),public.online_enforce_inventory_capacity()
 from public,anon,authenticated;

commit;
