begin;
-- Unmodified intervals in ms, shared by dungeons, training, and the equipment panel.
create or replace function public.online_attack_ms(typ text) returns int language sql immutable as $$
 select case typ when 'dagger' then 625 when 'twin_daggers' then 667 when 'dual_sword' then 769
 when 'katana' then 833 when 'longsword' then 1000 when 'lance' then 1111 when 'bow' then 1250
 when 'handgun' then 556 when 'greatsword' then 1538 else 1000 end
$$;
do $pace$
declare d text:=pg_get_functiondef('public.online_character_attack_ms(uuid)'::regprocedure);
begin
 if strpos(d,'/* pace_v1 */')>0 then return;end if;
 if strpos(d,'online_attack_ms(w.weapon_type)*1.15/')=0 or strpos(d,'growth[2]*.003')=0 then
  raise exception 'Unexpected character attack formula';end if;
 d:=replace(d,'online_attack_ms(w.weapon_type)*1.15/','online_attack_ms(w.weapon_type) /* pace_v1 */ /');
 d:=replace(d,'growth[2]*.003','growth[2]*.016');
 execute d;
 -- Update only first-floor regular monsters. Keep current HP fractions in saved rooms.
 update online_adventure_config set data=jsonb_set(data,'{enemies}',(
  select jsonb_agg(case when e?'boss' or e?'elite' then e else
    e||jsonb_build_object('hp',round((e->>'max')::int*.7),'max',round((e->>'max')::int*.7)) end order by i)
  from jsonb_array_elements(data->'enemies') with ordinality a(e,i))) where id='floor1';
 with stats as (
  select e->>'id' id,(e->>'max')::int hp from online_adventure_config c,
    jsonb_array_elements(c.data->'enemies') e where c.id='floor1' and not(e?'elite' or e?'boss')
 ), patched as (
  select r.id,jsonb_agg(case when stats.hp is null or (e->>'max')::int<=stats.hp then e
   else e||jsonb_build_object('max',stats.hp,'hp',case when (e->>'hp')::int<=0 then 0 else
    greatest(1,ceil(stats.hp*(e->>'hp')::numeric/(e->>'max')::int)) end) end order by i) enemies
  from online_adventure_rooms r cross join lateral jsonb_array_elements(r.snapshot->'enemies') with ordinality a(e,i)
  left join stats on stats.id=e->>'id' group by r.id
 )
 update online_adventure_rooms r set snapshot=jsonb_set(r.snapshot,'{enemies}',p.enemies)
 from patched p where r.id=p.id and r.snapshot->'enemies'<>p.enemies;
end $pace$;
commit;
