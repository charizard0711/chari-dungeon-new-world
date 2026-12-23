begin;
-- Preserve other live layout changes and chest IDs in existing expeditions.
update public.online_adventure_config c
set data=jsonb_set(data,'{props}',(
 select jsonb_agg(p order by ord) from jsonb_array_elements(c.data->'props') with ordinality a(p,ord)
 where p->>'id' not in ('shrine','treasure')
)) where id='floor1';

-- Extend the lamp collision list used by both movement paths.
do $camp$
declare fn regprocedure; src text; n int:=0;
begin
 for fn in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
 and (proname='online_adventure_blocked_pre_cinematic' or (proname='online_frame_blocked' and pronargs=6))
 loop
  n:=n+1;
  src:=pg_get_functiondef(fn);
  if position('/* entry_camp */' in src)>0 then continue;end if;
  if position('(47,71),(52,71)' in src)=0 then raise exception 'Missing entrance lamps in %',fn;end if;
  execute replace(src,'(47,71),(52,71)','(47,71),(52,71),/* entry_camp */(45,72),(46,72),(53,73),(54,73)');
 end loop;
 if n<>2 then raise exception 'Expected two movement functions';end if;
end $camp$;
commit;
