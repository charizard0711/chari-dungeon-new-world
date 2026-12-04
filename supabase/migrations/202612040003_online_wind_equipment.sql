begin;
set local lock_timeout='5s';

alter table public.online_catalog add column element text
 check (element in ('fire','ice','thunder','wind','water','dark','light'));

-- Standard floor drops and paid chest pools filter by grade. Eligible items
-- also take part in the existing gacha and SUPER catalog without a new source.
insert into public.online_catalog(
 key,category,grade,dur_max,attack_min,attack_max,attack_range,weapon_type,def_bonus,gacha_pool,skill,element
)
select 'w_wind_'||lower(tier), 'weapon',tier,0,min_power,max_power,1,'longsword',0,true,
 (select skill from online_catalog where key='w_soldier_blade'),'wind'
from (values ('D',6,14),('C',9,18),('B',11,22),('A',13,26),('S',15,30),('SS',17,33),('SSS',19,36))
 as weapons(tier,min_power,max_power)
union all
select 's_wind_'||lower(tier),'shield',tier,0,null,null,null,null,defence,true,null,'wind'
from (values ('D',2),('C',4),('B',6),('A',8),('S',10),('SS',12),('SSS',16)) as shields(tier,defence);

create function public.online_wind_shield_equipped(gear jsonb) returns boolean
language sql immutable parallel safe as $$
 select coalesce(gear->>'shield'='true' and gear->>'shield_key'~'^(star_)?s_wind_(d|c|b|a|s|ss|sss)$',false)
$$;

create function public.online_affinity_warning_element(warning jsonb,enemies jsonb) returns text
language sql immutable parallel safe set search_path=public,pg_temp as $$
 select case
  when warning?'element' then warning->>'element'
  when warning->>'kind' in ('fire','magma') then 'fire'
  when warning->>'kind' in ('thunder','lightning','storm') then 'thunder'
  when warning->>'kind' in ('dark','eclipse') then 'dark'
  when warning->>'kind' in ('water','ice','light','wind','physical') then warning->>'kind'
  else (select online_enemy_attack_element(e) from jsonb_array_elements(enemies) e
    where e->>'id'=warning->>'source' limit 1)
 end
$$;

create or replace function public.online_spirit_warning_damage(base_damage int,spirit text,warning jsonb,enemies jsonb)
returns int language sql immutable parallel safe set search_path=public,pg_temp as $$
 select case when spirit is null or base_damage<=0 then base_damage else
  online_spirit_damage(base_damage,spirit,online_affinity_warning_element(warning,enemies)) end
$$;

create function public.online_wind_received_damage(base_damage int,spirit text,attack_element text,gear jsonb)
returns int language sql immutable parallel safe set search_path=public,pg_temp as $$
 select online_spirit_damage(case
  when base_damage>0 and online_wind_shield_equipped(gear) then
   case attack_element
    when 'wind' then greatest(1,(base_damage::bigint*3/4)::int)
    when 'ice' then least(2147483647::bigint,base_damage::bigint*3/2)::int
    else base_damage end
  else base_damage end,spirit,attack_element)
$$;

create function public.online_wind_warning_damage(base_damage int,spirit text,warning jsonb,enemies jsonb,gear jsonb)
returns int language sql immutable parallel safe set search_path=public,pg_temp as $$
 select case when spirit is null and not online_wind_shield_equipped(gear) then base_damage else
  online_wind_received_damage(base_damage,spirit,online_affinity_warning_element(warning,enemies),gear) end
$$;

do $install$
declare definition text; patch record; hook text;
begin
 definition:=pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure);
 hook:='n:=online_turn_damage(n,enemy,kind);';
 if strpos(definition,hook)=0 then raise exception 'Wind equipment attack hook missing';end if;
 execute replace(definition,hook,hook||$text$
    if action<>'spirit_skill' and n>0 and cat.element='wind' then
     n:=online_spirit_skill_damage(n,cat.element,online_enemy_attack_element(enemy));
    end if;
 $text$);

 for patch in select * from (values
  ('online_enemy_step_state(uuid,text,uuid,jsonb)',$old$hp-case when spirit_element is null then dmg else online_spirit_damage(dmg,spirit_element,online_enemy_attack_element(e)) end$old$,
   $new$hp-case when spirit_element is null and not online_wind_shield_equipped(gear) then dmg else online_wind_received_damage(dmg,spirit_element,online_enemy_attack_element(e),gear) end$new$),
  ('online_enemy_step_cached(uuid,text,uuid,jsonb,jsonb)',$old$hp-case when spirit_element is null then dmg else online_spirit_damage(dmg,spirit_element,online_enemy_attack_element(e)) end$old$,
   $new$hp-case when spirit_element is null and not online_wind_shield_equipped(gear) then dmg else online_wind_received_damage(dmg,spirit_element,online_enemy_attack_element(e),gear) end$new$),
  ('online_turn_enemy_pre_cinematic(uuid,text,uuid)',$old$hp-case when spirit_element is null then dmg else online_spirit_damage(dmg,spirit_element,online_enemy_attack_element(e)) end$old$,
   $new$hp-case when spirit_element is null and not online_wind_shield_equipped(gear) then dmg else online_wind_received_damage(dmg,spirit_element,online_enemy_attack_element(e),gear) end$new$),
  ('online_adventure_tick(uuid)',$old$online_spirit_warning_damage(greatest(2,(t->>'damage')::int-online_adventure_defence(id)),spirit_element,t,s->'enemies')$old$,
   $new$online_wind_warning_damage(greatest(2,(t->>'damage')::int-online_adventure_defence(id)),spirit_element,t,s->'enemies',gear)$new$),
  ('online_snow_tick(uuid)',$old$online_spirit_warning_damage(greatest(1,(warning_record->>'damage')::int-online_adventure_defence(id)),spirit_element,warning_record,es)$old$,
   $new$online_wind_warning_damage(greatest(1,(warning_record->>'damage')::int-online_adventure_defence(id)),spirit_element,warning_record,es,gear)$new$),
  ('online_snow_tick(uuid)',$old$hp-case when spirit_element is null then greatest(1,(e->>'atk')::int-online_adventure_defence(id))
    else online_spirit_damage(greatest(1,(e->>'atk')::int-online_adventure_defence(id)),spirit_element,online_enemy_attack_element(e)) end$old$,
   $new$hp-case when spirit_element is null and not online_wind_shield_equipped(gear) then greatest(1,(e->>'atk')::int-online_adventure_defence(id))
    else online_wind_received_damage(greatest(1,(e->>'atk')::int-online_adventure_defence(id)),spirit_element,online_enemy_attack_element(e),gear) end$new$),
  ('online_magma_tick(uuid)',$old$online_spirit_warning_damage(greatest(1,(warning->>'damage')::int-online_adventure_defence(id)),spirit_element,warning,enemies)$old$,
   $new$online_wind_warning_damage(greatest(1,(warning->>'damage')::int-online_adventure_defence(id)),spirit_element,warning,enemies,gear)$new$),
  ('online_storm_tick(uuid)',$old$online_spirit_warning_damage(greatest(1,(warning->>'damage')::int-online_adventure_defence(id)),spirit_element,warning,enemies)$old$,
   $new$online_wind_warning_damage(greatest(1,(warning->>'damage')::int-online_adventure_defence(id)),spirit_element,warning,enemies,gear)$new$),
  ('online_dark_tick(uuid)',$old$online_spirit_warning_damage(greatest(1,(warning->>'damage')::int-online_adventure_defence(id)),spirit_element,warning,enemies)$old$,
   $new$online_wind_warning_damage(greatest(1,(warning->>'damage')::int-online_adventure_defence(id)),spirit_element,warning,enemies,gear)$new$),
  ('online_world_pre_railway(text,jsonb)',$old$online_spirit_damage(case when g='shatter' then 3 else 5 end,spirit_element,online_enemy_attack_element(e))$old$,
   $new$online_wind_received_damage(case when g='shatter' then 3 else 5 end,spirit_element,online_enemy_attack_element(e),gear)$new$)
 ) as hooks(signature,before_text,after_text)
 loop
  definition:=pg_get_functiondef(('public.'||patch.signature)::regprocedure);
  if strpos(definition,patch.before_text)=0 then raise exception 'Wind equipment reaction hook missing: %',patch.signature;end if;
  execute replace(definition,patch.before_text,patch.after_text);
 end loop;
end$install$;

revoke all on function public.online_wind_shield_equipped(jsonb),public.online_affinity_warning_element(jsonb,jsonb),
 public.online_wind_received_damage(int,text,text,jsonb),public.online_wind_warning_damage(int,text,jsonb,jsonb,jsonb)
 from public,anon,authenticated;

notify pgrst,'reload schema';
commit;
