begin;

do $$
declare
 definition text;
 guard_start integer;
 core_call integer;
 guard_end integer;
begin
 select replace(pg_get_functiondef('public.online_world_equipment(text,jsonb)'::regprocedure),chr(13),'')
 into definition;
 guard_start:=strpos(definition,'  if action in(''attack'',''skill'',''train'') and coalesce');
 core_call:=strpos(definition,'  result:=public.online_world_core(action,payload);');
 guard_end:=strpos(definition,concat(' end if;',chr(10),' if c.id is not null and action not in'));
 if guard_start=0 or core_call<=guard_start or guard_end<=core_call
    or strpos(substr(definition,guard_start,core_call-guard_start),'修理してください。')=0 then
  raise exception 'Town attack durability guard missing';
 end if;

 -- Combat still goes through the normal range, equipped gear and cooldown handling.
 execute substr(definition,1,guard_start-1)
  || '  result:=public.online_world_core(action,payload);' || chr(10)
  || substr(definition,guard_end);
end$$;

commit;
