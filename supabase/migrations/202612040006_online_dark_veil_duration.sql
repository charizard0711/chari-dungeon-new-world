begin;
set local lock_timeout='5s';

create or replace function public.online_dark_targetable(s jsonb,enemy jsonb,stamp bigint) returns boolean
language sql immutable set search_path=public,pg_temp as $$
 select enemy->>'id' is distinct from 'dark_lord' or (
  s#>>'{bossEncounter,phase}' is not distinct from 'battle'
  and (not coalesce(jsonb_typeof(s->'darkKingVeil')='object',false)
   or (s#>>'{darkKingVeil,until}')::bigint<=stamp and s#>>'{darkKingVeil,revealedAt}' is not null)
 )
$$;

do $veil$
declare
 definition text:=replace(pg_get_functiondef('public.online_dark_tick(uuid)'::regprocedure),chr(13),'');
 window_hook constant text:=$old$'until',stamp+3000$old$;
 cooldown_hook constant text:=$old$'nextAttackAt',stamp+3000,'nextMoveAt',stamp+3000$old$;
 missing_target_hook constant text:=$old$if not found then continue;end if;$old$;
begin
 if strpos(definition,window_hook)=0 or strpos(definition,cooldown_hook)=0
  or array_length(string_to_array(definition,missing_target_hook),1)<>2
 then raise exception 'Dark veil timing hooks missing or ambiguous';end if;

 definition:=replace(definition,window_hook,$new$'until',stamp+1000$new$);
 definition:=replace(definition,cooldown_hook,$new$'nextAttackAt',stamp+1000,'nextMoveAt',stamp+1000$new$);

 -- If everyone is concealed, surface at the current tile and skip the ambush.
 definition:=replace(definition,missing_target_hook,$new$if not found then
   if rose and veil is not null and not veil?'revealedAt' then
    s:=jsonb_set(s,'{darkKingVeil,revealedAt}',to_jsonb(stamp));
    enemies:=jsonb_set(enemies,array[idx::text],enemy||jsonb_build_object('rosePattern',0));
   end if;
   continue;
  end if;$new$);
 execute replace(definition,chr(13),'');
end$veil$;

notify pgrst,'reload schema';
commit;
