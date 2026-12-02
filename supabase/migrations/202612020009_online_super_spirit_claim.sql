begin;
set local lock_timeout = '5s';

-- The dedicated egg menu uses the ordinary SUPER claim path. It does not
-- unlock the general item catalog or permit claims by regular accounts.
do $migration$
declare
 definition text := pg_get_functiondef('public.online_world_equipment(text,jsonb)'::regprocedure);
 previous_guard text := 'if not p.super_account or not c.catalog_unlocked then';
 direct_egg_guard text := $guard$if not coalesce(p.super_account,false) or
   (not coalesce(c.catalog_unlocked,false) and public.online_spirit_item_element(payload->>'key') is null) then$guard$;
begin
 if strpos(definition,direct_egg_guard)>0 then return;end if;
 if strpos(definition,previous_guard)=0 then raise exception 'SUPER egg claim guard hook missing';end if;
 if strpos(definition,'perform online_spirit_claim_grant(c.id,payload->>''key'')')=0 then
  raise exception 'SUPER egg reservation hook missing';
 end if;
 execute replace(definition,previous_guard,direct_egg_guard);
end$migration$;

commit;
