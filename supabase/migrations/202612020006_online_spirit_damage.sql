begin;
set local lock_timeout='5s';

-- Apply affinity after defence and the ordinary floor-specific damage floor.
-- HP remains integral, and a damaging hit still takes at least one HP.
create function public.online_spirit_damage(base_damage int, spirit text, attack_element text)
returns int language sql immutable parallel safe as $$
 select case
  when base_damage<=0 or spirit is null or attack_element is null then base_damage
  when spirit=attack_element and spirit in ('fire','water','thunder','wind','ice','light','dark')
   then greatest(1,((base_damage::bigint+5)/10)::int)
  when attack_element=case spirit
   when 'fire' then 'water' when 'water' then 'thunder' when 'thunder' then 'wind'
   when 'wind' then 'ice' when 'ice' then 'fire' when 'light' then 'dark' when 'dark' then 'light' end
   then least(2147483647::bigint,base_damage::bigint*3)::int
  else base_damage
 end
$$;

create function public.online_enemy_attack_element(enemy jsonb)
returns text language sql immutable parallel safe as $$
 select case
  when enemy?'element' then enemy->>'element'
  when starts_with(enemy->>'key','snow_') then 'ice'
  when starts_with(enemy->>'key','magma_') then 'fire'
  when starts_with(enemy->>'key','storm_') then 'thunder'
  when starts_with(enemy->>'key','dark_') then 'dark'
  else '{
   "m_mush":"fire", "m_mole":"thunder", "m_jelly":"water", "m_ghost":"ice",
   "m_gear":"thunder", "m_vine":"water", "m_mud":"water", "m_moss":"water",
   "m_bat":"ice", "m_imp":"thunder", "m_snake":"water", "m_skel":"ice", "m_archer":"thunder",
   "m_ember_drake":"fire", "m_frost_wyrm":"ice", "m_storm_wyvern":"thunder", "m_brass_dragon":"fire",
   "m_void_drake":"thunder", "m_bone_dragon":"ice", "m_horn_demon":"fire", "m_chain_demon":"thunder",
   "m_flame_gargoyle":"fire", "m_abyss_hound":"ice", "m_mask_fiend":"thunder", "m_archdemon":"fire",
   "m_bone_hound":"thunder", "m_skeleton_mage":"ice", "m_death_knight":"thunder", "m_lich":"ice",
   "m_bone_colossus":"fire", "m_grave_crawler":"water", "m_cerberus":"fire", "m_hydra":"water",
   "m_crystal_crab":"ice", "m_blood_moth":"fire", "m_clockwork_chimera":"thunder", "m_slime":"thunder",
   "m_beetle":"thunder", "m_wisp":"fire", "m_spider":"water", "m_golem":"thunder", "m_eye":"thunder",
   "m_wraith":"ice", "m_reaper":"fire", "m_dark_ninja":"thunder", "m_obsidian_shogun":"fire",
   "m_storm_minotaur":"thunder", "m_star_griffin":"ice", "m_lucky_rabbit":"fire", "m_guard":"ice",
   "m_watcher":"thunder"
  }'::jsonb->>(enemy->>'key')
 end
$$;

create function public.online_spirit_warning_damage(base_damage int, spirit text, warning jsonb, enemies jsonb)
returns int language sql immutable parallel safe set search_path=public,pg_temp as $$
 select case when spirit is null or base_damage<=0 then base_damage else
  online_spirit_damage(base_damage,spirit,case
   when warning?'element' then warning->>'element'
   when warning->>'kind' in ('fire','magma') then 'fire'
   when warning->>'kind' in ('thunder','lightning','storm') then 'thunder'
   when warning->>'kind' in ('dark','eclipse') then 'dark'
   when warning->>'kind' in ('water','ice','light','wind','physical') then warning->>'kind'
   else (select online_enemy_attack_element(e) from jsonb_array_elements(enemies) e
    where e->>'id'=warning->>'source' limit 1)
  end)
 end
$$;

revoke all on function public.online_spirit_damage(int,text,text),
 public.online_enemy_attack_element(jsonb),public.online_spirit_warning_damage(int,text,jsonb,jsonb)
 from public,anon,authenticated;

-- Keep the existing target selection, invulnerability, warning deadlines, and
-- damage floor in their current routines. The hit expressions see the affinity
-- directly on the character row, so normal attacks introduce no extra table reads.
do $install$
declare hook record; definition text;
begin
 for hook in select * from (values
  ('online_enemy_step_state(uuid,text,uuid,jsonb)',$old$hp-dmg$old$,
   $new$hp-case when spirit_element is null then dmg else online_spirit_damage(dmg,spirit_element,online_enemy_attack_element(e)) end$new$),
  ('online_enemy_step_cached(uuid,text,uuid,jsonb,jsonb)',$old$hp-dmg$old$,
   $new$hp-case when spirit_element is null then dmg else online_spirit_damage(dmg,spirit_element,online_enemy_attack_element(e)) end$new$),
  ('online_turn_enemy_pre_cinematic(uuid,text,uuid)',$old$hp-dmg$old$,
   $new$hp-case when spirit_element is null then dmg else online_spirit_damage(dmg,spirit_element,online_enemy_attack_element(e)) end$new$),
  ('online_adventure_tick(uuid)',$old$hp-greatest(2,(t->>'damage')::int-online_adventure_defence(id))$old$,
   $new$hp-online_spirit_warning_damage(greatest(2,(t->>'damage')::int-online_adventure_defence(id)),spirit_element,t,s->'enemies')$new$),
  ('online_snow_tick(uuid)',$old$hp-greatest(1,(warning_record->>'damage')::int-online_adventure_defence(id))$old$,
   $new$hp-online_spirit_warning_damage(greatest(1,(warning_record->>'damage')::int-online_adventure_defence(id)),spirit_element,warning_record,es)$new$),
  ('online_snow_tick(uuid)',$old$hp-greatest(1,(e->>'atk')::int-online_adventure_defence(id))$old$,
   $new$hp-case when spirit_element is null then greatest(1,(e->>'atk')::int-online_adventure_defence(id))
    else online_spirit_damage(greatest(1,(e->>'atk')::int-online_adventure_defence(id)),spirit_element,online_enemy_attack_element(e)) end$new$),
  ('online_magma_tick(uuid)',$old$hp-greatest(1,(warning->>'damage')::int-online_adventure_defence(id))$old$,
   $new$hp-online_spirit_warning_damage(greatest(1,(warning->>'damage')::int-online_adventure_defence(id)),spirit_element,warning,enemies)$new$),
  ('online_storm_tick(uuid)',$old$hp-greatest(1,(warning->>'damage')::int-online_adventure_defence(id))$old$,
   $new$hp-online_spirit_warning_damage(greatest(1,(warning->>'damage')::int-online_adventure_defence(id)),spirit_element,warning,enemies)$new$),
  ('online_dark_tick(uuid)',$old$hp-greatest(1,(warning->>'damage')::int-online_adventure_defence(id))$old$,
   $new$hp-online_spirit_warning_damage(greatest(1,(warning->>'damage')::int-online_adventure_defence(id)),spirit_element,warning,enemies)$new$),
  ('online_world_pre_railway(text,jsonb)',$old$hp-case when g='shatter'then 3 else 5 end$old$,
   $new$hp-online_spirit_damage(case when g='shatter' then 3 else 5 end,spirit_element,online_enemy_attack_element(e))$new$),
  ('online_storm_walk(public.online_adventure_members,public.online_presence,uuid,int,jsonb)',$old$greatest(1,hp-4)$old$,
   $new$greatest(1,hp-online_spirit_damage(4,spirit_element,'thunder'))$new$),
  ('online_dark_walk(public.online_adventure_members,public.online_presence,uuid,int,jsonb)',$old$greatest(1,hp-5)$old$,
   $new$greatest(1,hp-online_spirit_damage(5,spirit_element,'dark'))$new$)
 ) as hooks(signature,before_text,after_text)
 loop
  definition:=pg_get_functiondef(('public.'||hook.signature)::regprocedure);
  if strpos(definition,hook.before_text)=0 then
   raise exception 'Spirit damage hook missing: % (%)',hook.signature,hook.before_text;
  end if;
  execute replace(definition,hook.before_text,hook.after_text);
 end loop;
end$install$;

commit;
