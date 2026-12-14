begin;
set local lock_timeout='5s';
do $$
declare f record; d text;
begin
 for f in select oid,proname from pg_proc where pronamespace='public'::regnamespace and proname in ('online_town_blocked','online_weapon_fusion') loop
  d:=pg_get_functiondef(f.oid);
  if f.proname='online_town_blocked' then
   d:=replace(d,'x between 11 and 13 and y between 1 and 3','x between 8 and 9 and y between -20 and -19');
  else
   d:=replace(d,'abs(x-12)+abs(y-3)<=2','abs(x-9)+abs(y+19)<=2');
  end if;
  if d=pg_get_functiondef(f.oid) then raise exception 'unexpected definition %',f.proname; end if;
  execute d;
 end loop;
 if not public.online_town_blocked(8,-20) or not public.online_town_blocked(9,-19) or public.online_town_blocked(9,-18) or public.online_town_blocked(12,3) then raise exception 'forge footprint mismatch'; end if;
end$$;
commit;
select online_town_blocked(9,-19) as forge,online_town_blocked(9,-18) as entrance,online_town_blocked(12,3) as old_site;
