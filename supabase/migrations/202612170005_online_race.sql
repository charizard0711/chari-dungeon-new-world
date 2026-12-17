begin;
set local lock_timeout='3s';
alter table public.online_characters add column race text not null default 'human'
 check (race in ('human','drake','lunar','prism','shade'));

-- Project the immutable creation choice in the same indexed reads as hair.
do $patch$
declare
 f regprocedure;
 d text;

begin
 foreach f in array array[
  'public.online_lobby_characters()'::regprocedure,
  'public.online_town_live(bigint,bigint)'::regprocedure,
  'public.online_town_metadata()'::regprocedure,
  'public.online_world_pre_arena_update(text,jsonb)'::regprocedure,
  'public.online_world_pre_resale(text,jsonb)'::regprocedure
 ] loop
  d:=pg_get_functiondef(f);
  if f='public.online_world_pre_resale(text,jsonb)'::regprocedure then
   d:=replace(d,'set hair_color=chosen where user_id=auth.uid() and not(id=any(before_ids))',
    $v$set hair_color=chosen, race=coalesce(payload->>'race','human') where user_id=auth.uid() and not(id=any(before_ids))$v$);
   d:=replace(d,$v$p||jsonb_build_object('hair_color',coalesce((
   select hair_color from public.online_characters$v$,
    $v$p||coalesce((
   select jsonb_build_object('hair_color',hair_color,'race',race) from public.online_characters$v$);
   d:=replace(d,$v$),'brown')) order by$v$,$v$),'{}'::jsonb) order by$v$);
   d:=replace(d,$v$result:=jsonb_set(result,'{active,hair_color}',to_jsonb(coalesce((select hair_color from public.online_characters where id=(result->'active'->>'id')::uuid),'brown')));$v$,
    $v$result:=jsonb_set(result,'{active}',(result->'active')||coalesce((select jsonb_build_object('race',race,'hair_color',hair_color) from public.online_characters where id=(result->'active'->>'id')::uuid),'{}'::jsonb));$v$);
   if strpos(d,'race=coalesce')=0 or strpos(d,'{active,hair_color}')>0 or strpos(d,'select hair_color from')>0 then raise exception 'Review race projection'; end if;

  else
   d:=regexp_replace(d,$v$'hair_color',\s*coalesce\(c.hair_color,$v$,$v$'race',c.race,'hair_color',coalesce(c.hair_color,$v$,'g');
   d:=replace(d,$v$'hair_color',ally.hair_color$v$,$v$'race',ally.race,'hair_color',ally.hair_color$v$);
  end if;
  if d=pg_get_functiondef(f) then raise exception 'Missing race projection for %',f; end if;
  execute d;
 end loop;

end
$patch$;
commit;
