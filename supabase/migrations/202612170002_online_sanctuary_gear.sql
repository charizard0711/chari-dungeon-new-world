begin;
set local lock_timeout = '2s';
-- New rows only. Existing characters keep their loadout.
alter table public.online_characters
 alter column gear set default '{"weapon":false,"armor":false}'::jsonb,
 alter column equipment set default '{"weapon":[],"armor":[],"shield":[],"necklace":[],"boots":[],"gloves":[]}'::jsonb;
create or replace function public.online_sanctuary(cid uuid, choice text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare c public.online_characters;
begin
 if auth.uid() is null or choice is null or choice not in ('check','finish','skip') then raise exception 'Invalid request'; end if;
 select * into strict c from public.online_characters where id=cid and user_id=auth.uid() for update;
 if not c.sanctuary_pending or choice='check' then return c.sanctuary_pending; end if;
 update public.online_characters set sanctuary_pending=false where id=cid;
 if exists(select 1 from public.online_presence where character_id=cid)
   or c.gold is distinct from 300 then return false; end if;
 -- Allow a pending tutorial started before this migration. Keep its dagger.
 if c.equipment->'weapon'='[]'::jsonb and c.equipment->'armor'='[]'::jsonb then
  update public.online_characters set equipment=equipment||'{"armor":["leather"]}'::jsonb where id=cid;
  if choice='skip' then
   update public.online_characters set equipment=equipment||'{"weapon":["w_soldier_blade"]}'::jsonb where id=cid;
   perform public.online_rebuild_instances(cid);
   return false;
  end if;
 elsif choice='skip' or c.equipment->'weapon' is distinct from '["w_iron_dagger"]'::jsonb
   or c.equipment->'armor' is distinct from '["leather"]'::jsonb then return false;
 end if;
 update public.online_characters set gold=gold+500,
  inventory=jsonb_set(inventory,'{potion}',to_jsonb(coalesce((inventory->>'potion')::int,0)+5)),
  equipment=jsonb_set(equipment,'{weapon}',(equipment->'weapon')||'["w_soldier_blade"]'::jsonb),
  gear=(gear-'weapon_instance_id')||'{"weapon":true,"weapon_key":"w_soldier_blade","armor":true,"armor_key":"leather"}'::jsonb
 where id=cid;
 perform public.online_rebuild_instances(cid);
 if not exists(select 1 from public.online_characters a, lateral jsonb_array_elements(a.instances->'weapon') w
 where a.id=cid and w->>'key'='w_soldier_blade' and w->>'id'=a.gear->>'weapon_instance_id') then raise exception 'Starter gear not synced'; end if;
 if not exists(select 1 from public.online_characters a, lateral jsonb_array_elements(a.instances->'armor') item
 where a.id=cid and item->>'key'='leather' and item->>'id'=a.gear->>'armor_instance_id') then raise exception 'Starter armor not synced'; end if;
 return true;
end $$;
revoke all on function public.online_sanctuary(uuid,text) from public, anon;
grant execute on function public.online_sanctuary(uuid,text) to authenticated;
commit;
