begin;
set local lock_timeout = '2s';
alter table public.online_characters add column if not exists sanctuary_pending boolean not null default false;
alter table public.online_characters alter column sanctuary_pending set default true;
create or replace function public.online_sanctuary(cid uuid, choice text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare c public.online_characters;
begin
 if auth.uid() is null or choice is null or choice not in ('check','finish','skip') then raise exception 'Invalid request'; end if;
 select * into strict c from public.online_characters where id=cid and user_id=auth.uid() for update;
 if not c.sanctuary_pending or choice='check' then return c.sanctuary_pending; end if;
 update public.online_characters set sanctuary_pending=false where id=cid;
 if choice='skip' or exists(select 1 from public.online_presence where character_id=cid)
   or c.gold<>300 or c.equipment->'weapon'<>'["w_iron_dagger"]'::jsonb
   or not(c.equipment->'armor' @> '["leather"]'::jsonb) then return false; end if;
 update public.online_characters set gold=gold+500,
  inventory=jsonb_set(inventory,'{potion}',to_jsonb(coalesce((inventory->>'potion')::int,0)+5)),
  equipment=jsonb_set(equipment,'{weapon}',(equipment->'weapon')||'["w_soldier_blade"]'::jsonb),
  gear=(gear-'weapon_instance_id')||'{"weapon":true,"weapon_key":"w_soldier_blade","armor":true,"armor_key":"leather"}'::jsonb
 where id=cid;
 perform public.online_rebuild_instances(cid);
 if not exists(select 1 from public.online_characters a, lateral jsonb_array_elements(a.instances->'weapon') w
 where a.id=cid and w->>'key'='w_soldier_blade' and w->>'id'=a.gear->>'weapon_instance_id') then raise exception 'Starter gear not synced'; end if;
 return true;
end $$;
revoke all on function public.online_sanctuary(uuid,text) from public, anon;
grant execute on function public.online_sanctuary(uuid,text) to authenticated;
commit;
