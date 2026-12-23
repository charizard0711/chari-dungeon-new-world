begin;
alter table public.online_guilds drop constraint online_guilds_flag_check,
 add constraint online_guilds_flag_check check (flag between 1 and 30);

-- Keep existing IDs, memberships and RPCs. Only update messages in installed functions.
do $patch$
declare fn record; definition text; found_validator boolean := false;
begin
 for fn in
  select oid, prosrc from pg_proc
  where pronamespace='public'::regnamespace and proname ~ '^online_'
    and prokind='f' and (prosrc like '%ギルド%' or prosrc like '%chosen not between 1 and 10%')
 loop
  definition := replace(pg_get_functiondef(fn.oid),'ギルド','クラン');
  if fn.prosrc like '%chosen not between 1 and 10%' then
   definition := replace(definition,'chosen not between 1 and 10','chosen not between 1 and 30');
   definition := replace(definition,'旗は10種類','旗は30種類');
   found_validator := true;
  end if;
  execute definition;
 end loop;
 if not found_validator then raise exception 'Missing clan flag validator'; end if;
end $patch$;
commit;
