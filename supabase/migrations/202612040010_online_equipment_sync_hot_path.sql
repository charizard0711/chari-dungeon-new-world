begin;
set local lock_timeout='5s';

-- List and join still normalize saved inventory. Movement and heartbeat calls
-- reuse the normalized instances. A depleted consumable may arrive through a
-- wrapper that returns a poll response, so repair its shortcut if needed.
do $equipment_sync$
declare
 definition text:=replace(pg_get_functiondef('public.online_world_equipment(text,jsonb)'::regprocedure),chr(13),'');
 sync_hook constant text:=$old$for character_id in select id from public.online_characters where user_id=uid loop perform public.online_sync_instances(character_id);end loop;$old$;
begin
 if array_length(string_to_array(definition,sync_hook),1)<>2 then
  raise exception 'Equipment sync hook missing or ambiguous';
 end if;
 execute replace(definition,sync_hook,$new$for character_id in
  select ch.id from public.online_characters ch where ch.user_id=uid and (
   action not in ('poll','move','wait','chat') or jsonb_array_length(ch.quick_slots)<>20 or exists (
    select 1 from jsonb_array_elements(ch.quick_slots) as slot(entry)
    where slot.entry->>'category'='item' and coalesce((ch.inventory->>(slot.entry->>'key'))::int,0)<=0
   )
  )
 loop
  perform public.online_sync_instances(character_id);
 end loop;$new$);
end$equipment_sync$;

commit;
