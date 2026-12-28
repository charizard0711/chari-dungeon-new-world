begin;
-- Select an item only AFTER the existing equipment check. NULL delegates to
-- the original pool, including the separate weapon reroll.
create or replace function public.zero_f1_specialty(enemy jsonb, source_roll float8, grade_roll float8)
returns text language plpgsql immutable strict set search_path=public,pg_temp as $$
declare pool text[];
begin
 if source_roll >= 0.95 or enemy->>'boss'='true' or enemy->>'retainer'='true'
    or enemy->>'escort'='true' then return null; end if;

 pool:=case enemy->>'key'
  when 'm_jelly' then case when enemy->>'fragment'='true'
   then array['gloves_weave_light_d','gloves_weave_light_c']
   else array['gloves_leather','gloves_chain'] end
  when 'm_bat' then case enemy->>'name'
   when '遺跡コウモリ' then array['boots_weave_light_d','boots_weave_light_c']
   when '結晶コウモリ' then array['w_hunter_bow','w_composite_bow','w_blackwood_bow'] end
  when 'm_moss' then array['armor_weave_heavy_d','armor_weave_heavy_c']
  when 'm_ghost' then array['n_ash','n_jade']
  when 'm_guard' then array['s_iron_round','s_mirror_silver']
  when 'm_wisp' then array['w_katana_iron','w_katana_mist','w_katana_fire']
  when 'm_mush' then array['w_iron_dagger','w_shadow_stiletto','w_sawtooth_dirk']
  when 'm_golem' then case when enemy->>'id'='guardian'
   then array['w_hammer_0','w_hammer_1','w_hammer_2'] end
 end;
 -- Armor D/C 90/10. Weapons D/C/B 60/38/2.
 if cardinality(pool)=3 then
  return pool[case when grade_roll<0.60 then 1 when grade_roll<0.98 then 2 else 3 end];
 end if;
 return pool[case when grade_roll<0.90 then 1 else 2 end];
end $$;
revoke all on function public.zero_f1_specialty(jsonb,float8,float8) from public,anon,authenticated;

-- Keep gold, XP, the equipment rate, prismatic roll, consumables and chests intact.
do $patch$
declare
 caller name;
 fn regprocedure:='public.online_floor_kill(uuid,int,uuid,jsonb)'::regprocedure;
 src text:=replace(pg_get_functiondef(fn),chr(13),'');
 first_line text:='if floor_no between 5 and 30 then reward:=online_dark_gear(false);';
 last_line text:='reward:=online_ranked_reward(floor_no,reward,false);';
begin
 for caller in select distinct pg_get_userbyid(proowner) from pg_proc
  where pronamespace='public'::regnamespace and proname in ('online_world','online_world_core',
   'online_world_adventures','online_adventure_tick','online_floor_kill','online_weapon_echo_tick') loop
  if caller in ('anon','authenticated') then raise exception 'Unexpected game owner';end if;
  if not has_function_privilege(caller,'public.zero_f1_specialty(jsonb,float8,float8)','execute') then
   execute format('grant execute on function public.zero_f1_specialty(jsonb,float8,float8) to %I',caller);
  end if;
 end loop;
 if strpos(src,'zero_f1_specialty(')=0 then
  if cardinality(string_to_array(src,first_line))<>2 or cardinality(string_to_array(src,last_line))<>2
    or strpos(src,first_line)>strpos(src,last_line) then
   raise exception 'Unexpected floor equipment logic';
  end if;
  src:=replace(src,first_line,$hook$if floor_no=1 then
   select * into reward from online_catalog
    where key=(select zero_f1_specialty(enemy,random(),random()));
  end if;
  if floor_no<>1 or reward.key is null then
   $hook$||first_line);
  execute replace(src,last_line,last_line||chr(10)||'  end if;');
 end if;
end $patch$;

-- Check the actual floor configuration and every reachable gear tier before commit.
do $verify$
declare
 mobs jsonb; mob jsonb; rec record; k text; types_seen text[]:='{}';
begin
 select data->'enemies' into strict mobs from online_adventure_config where id='floor1';
 mobs:=mobs||'[{"key":"m_jelly","fragment":true}]'::jsonb;
 for mob in select value from jsonb_array_elements(mobs)
  where value->>'boss' is distinct from 'true' and value->>'retainer' is distinct from 'true'
   and value->>'escort' is distinct from 'true' loop
  if zero_f1_specialty(mob,0.95,0) is not null then raise exception 'Legacy roll mismatch';end if;
  for rec in select * from (values (0.0,'D','D'),(0.60,'D','C'),(0.90,'C','C'),(0.98,'C','B')) v(r,armor,weapon) loop
   k:=zero_f1_specialty(mob,0.94999,rec.r);
   if k is null then continue;end if;
   if not exists(select from online_catalog c where c.key=k and
     c.grade=case when c.category='weapon' then rec.weapon else rec.armor end)
   then raise exception 'Missing or incorrectly ranked specialty: %',k;end if;
   types_seen:=array_append(types_seen,k);
  end loop;
 end loop;
 if (select count(distinct item) from unnest(types_seen) t(item))<>24
    or strpos(pg_get_functiondef('public.online_floor_kill(uuid,int,uuid,jsonb)'::regprocedure),'zero_f1_specialty(')=0
    or has_function_privilege('anon','public.zero_f1_specialty(jsonb,float8,float8)','execute')
    or has_function_privilege('authenticated','public.zero_f1_specialty(jsonb,float8,float8)','execute')
 then raise exception 'Floor one specialty verification failed';end if;
end $verify$;
commit;
