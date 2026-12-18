-- Bake the lamp bases into both hot movement checks at migration time.
-- No extra JSON scan or query per step.
begin;
do $lamps$
declare positions text; fn record; changed int:=0;
begin
 select string_agg(format('(%s,%s)',(obj->>'x')::int,(obj->>'y')::int),',' order by (obj->>'y')::int,(obj->>'x')::int)
 into positions
 from online_adventure_config cfg cross join lateral jsonb_array_elements(cfg.data->'objects') obj
 where cfg.id='floor1' and obj->>'atlas'='detail' and obj->>'frame'='4' and obj->>'ground'='false';
 if positions is null then raise exception 'Missing floor 1 lamp layout'; end if;
 for fn in select pg_get_functiondef(oid) as body from pg_proc
 where pronamespace='public'::regnamespace and proname in ('online_adventure_blocked_pre_cinematic','online_frame_blocked')
 and position('f=1 and py=4 and px in (44,55)' in prosrc)>0 loop
  execute replace(fn.body,'f=1 and py=4 and px in (44,55)',format('f=1 and (px,py) in (%s)',positions));
  changed:=changed+1;
 end loop;
 if changed<>2 then raise exception 'Unexpected floor 1 lamp collision functions (%)',changed; end if;
end $lamps$;
commit;
