begin;
set local lock_timeout='5s';

-- A first-floor attack builds a full world twice. The dungeon tick replaces
-- the first reply, so defer serialization until that tick finishes. Keep
-- the first poll if it can repair legacy quick slots before combat advances.
do $install$
declare
 definition text:=replace(pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure),chr(13),'');
 previous constant text:=$hook$if result is null then result:=public.online_world_warehouse(case when c.id is null then 'list' else 'poll' end,'{}');end if;$hook$;
begin
 if strpos(definition,'/* floor1_attack_single_poll */')>0 then return;end if;
 if array_length(string_to_array(definition,previous),1)<>2 then
  raise exception 'Dungeon world serialization hook missing or ambiguous';
 end if;
 execute replace(definition,previous,$patch$
  /* floor1_attack_single_poll */
  if result is null and not (
   action='attack' and member.floor=1 and member.id is not null and pres.location='dungeon'
   and not exists (
    select 1 from public.online_characters ch where ch.user_id=uid and (
     jsonb_array_length(ch.quick_slots)<>20 or exists (
      select 1 from jsonb_array_elements(ch.quick_slots) as slot(entry)
      where slot.entry->>'category'='item' and coalesce((ch.inventory->>(slot.entry->>'key'))::int,0)<=0
     )
    )
   )
  ) then
   result:=public.online_world_warehouse(case when c.id is null then 'list' else 'poll' end,'{}');
  end if;$patch$);
end$install$;

commit;
