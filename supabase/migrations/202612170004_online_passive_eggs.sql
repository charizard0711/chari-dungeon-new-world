begin;
set local lock_timeout='4s';
create function public.online_egg_affinity(bag jsonb) returns text language sql immutable parallel safe as $$
 select case when bag ?| array['spirit-egg-fire','spirit-egg-water','spirit-egg-ice','spirit-egg-thunder','spirit-egg-wind','spirit-egg-light','spirit-egg-dark'] then
 (select string_agg(e,',' order by e) from unnest(array['fire','water','ice','thunder','wind','light','dark']) e
 where (bag->>('spirit-egg-'||e))::int>0) end
$$;
revoke all on function public.online_egg_affinity(jsonb) from public,anon,authenticated;
create or replace function public.online_spirit_damage(base_damage int,spirit text,attack_element text)
returns int language sql immutable parallel safe as $$
 select case when base_damage<=0 or spirit is null or attack_element is null then base_damage
 else least(2147483647,greatest(1,(base_damage::bigint*(5
 -coalesce((attack_element=any(el))::int,0)
 +coalesce(((case attack_element when 'water' then 'fire' when 'thunder' then 'water'
 when 'wind' then 'thunder' when 'ice' then 'wind' when 'fire' then 'ice'
 when 'dark' then 'light' when 'light' then 'dark' end)=any(el))::int,0)
 )+2)/5))::int end from (select string_to_array(spirit,',') el) a
$$;
do $m$
declare f regprocedure; d text; n int:=0;
begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
 and proname=any(array['online_turn_enemy_pre_cinematic','online_world_pre_railway','online_adventure_tick',
 'online_enemy_step_state','online_enemy_step_cached','online_snow_tick','online_magma_tick',
 'online_storm_tick','online_storm_walk','online_dark_tick','online_dark_walk','online_sakura_tick','online_element_tick'])
 and prosrc like '%spirit_element%' loop
 d:=pg_get_functiondef(f);
 d:=replace(d,'ch.spirit_element','online_egg_affinity(ch.inventory)');
 execute replace(d,'spirit_element','online_egg_affinity(inventory)');
 n:=n+1;
 end loop;
 if n<>13 then raise exception 'Check damage paths %',n;end if;
 d:=pg_get_functiondef('public.online_world_pre_placed_panels(text,jsonb)'::regprocedure);
 if strpos(d,'perform online_spirit_imprint(')=0 or strpos(d,$x$perform online_world_adventures('spirit_skill'$x$)=0 then raise exception 'Check legacy routes';end if;
 d:=replace(d,$x$perform online_spirit_imprint(payload->>'kind',online_spirit_item_element(payload->>'kind'),payload);$x$,$x$raise exception '精霊の卵は所持中に自動で発動します。';$x$);
 d:=replace(d,$x$perform online_world_adventures('spirit_skill','{}');$x$,$x$raise exception '精霊の卵は所持中に自動で発動します。';$x$);
 if strpos(d,'perform online_spirit_imprint(')>0 or strpos(d,$x$perform online_world_adventures('spirit_skill'$x$)>0 then raise exception 'Old routes';end if;
 execute d;
 d:=pg_get_functiondef('public.online_room_hud_roster(uuid)'::regprocedure);
 execute replace(d,$x$'spiritElement',c.spirit_element$x$,$x$'eggBuffs',online_egg_affinity(c.inventory)$x$);
end $m$;
-- Restore the consumed item exactly once, preserving reservations for ordinary drops.
update public.online_characters set inventory=jsonb_set(inventory,array['spirit-egg-'||spirit_element],
 to_jsonb(coalesce((inventory->>('spirit-egg-'||spirit_element))::int,0)+1)),
 spirit_element=null,spirit_imprint_test=false,spirit_skill_steps_remaining=0 where spirit_element is not null;
update public.online_spirit_reservations set location='inventory' where location='imprint';
commit;
