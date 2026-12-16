begin;
set local lock_timeout='3s';
-- Hair lookups run on every full update. Comparing id::text disables the UUID
-- primary key and an unordered hash join can also swap character slots.
do $patch$
declare
 src text:=pg_get_functiondef('public.online_world_pre_resale(text,jsonb)'::regprocedure);
 marker text:='result:=jsonb_set(result,''{players}'',coalesce((select jsonb_agg(p||jsonb_build_object(''hair_color''';
 start_at int:=strpos(src,marker);
 finish_at int:=strpos(src,'if result->''active'' is not null and result->''active''<>''null''::jsonb then');
begin
 if start_at=0 or finish_at<=start_at or strpos(src,'where id::text=result->''active''->>''id''')=0 then
  raise exception 'Review character hair projection';
 end if;
 src:=overlay(src placing $body$
 result:=jsonb_set(result,'{players}',coalesce((
  select jsonb_agg(p||jsonb_build_object('hair_color',coalesce((
   select hair_color from public.online_characters where id=(p->>'character_id')::uuid
  ),'brown')) order by idx)
  from jsonb_array_elements(coalesce(result->'players','[]')) with ordinality as items(p,idx)
 ),'[]'));
 result:=jsonb_set(result,'{characters}',coalesce((
  select jsonb_agg(p||jsonb_build_object('hair_color',coalesce((
   select hair_color from public.online_characters where id=(p->>'id')::uuid
  ),'brown')) order by (p->>'slot')::int)
  from jsonb_array_elements(coalesce(result->'characters','[]')) as items(p)
 ),'[]'));
 $body$ from start_at for finish_at-start_at);
 execute replace(src,'where id::text=result->''active''->>''id''','where id=(result->''active''->>''id'')::uuid');
end
$patch$;
commit;