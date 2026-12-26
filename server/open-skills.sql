-- Apply after skill-books.sql. To restore progression change true to false
-- in zero_skills_open and run this file again. No learned IDs or ranks are granted.
begin;
set local search_path=public,pg_temp;
create or replace function zero_skills_open() returns boolean language sql stable as $$
 select true
$$;

create or replace function zero_skill_known(w jsonb,known jsonb,ranks jsonb,k text)
returns boolean language sql stable set search_path=public,pg_temp as $$
 select coalesce(k='base' or
   (zero_master_shareable(k) and (zero_skills_open() or known?k)) or
   (zero_master_six_pool(f) is not null
     and k=any(array['second','ultimate']||zero_master_six_pool(f))
     and (zero_skills_open() or (ranks->>(f||'/'||k))::int>0)),false)
 from (select w#>>'{master,family}' f) weapon
$$;

-- Retain the original checks and trigger bodies. Fail atomically on an unknown schema.
do $open$
declare x record; d text; caller name; helper regprocedure;
begin
 revoke all on function zero_skills_open() from public,anon,authenticated;
 for caller in select distinct pg_get_userbyid(proowner) from pg_proc where pronamespace='public'::regnamespace
   and proname in ('zero_master_gear','zero_master_assign_six','zero_skill_known','online_place_panel',
    'zero_master_cast','zero_master_manage','zero_book_reward','online_world','online_world_adventures',
    'online_world_pre_target_turns','online_world_equipment','online_snow_interact','online_magma_interact',
    'online_storm_interact','online_dark_interact','online_sakura_interact','online_element_interact') loop
  if caller in ('anon','authenticated') then raise exception 'Unexpected function owner';end if;
  foreach helper in array array['zero_skills_open()'::regprocedure,'zero_skill_known(jsonb,jsonb,jsonb,text)'::regprocedure] loop
   if not has_function_privilege(caller,helper,'execute') then
    execute format('grant execute on function %s to %I',helper,caller);
   end if;
  end loop;
 end loop;
 for x in select * from (values
  ('zero_master_assign_six()',
   $a$coalesce(k='base' or (zero_master_shareable(k) and new.learned_skills?k) or new.weapon_skills?(f||'/'||k),false)$a$,
   $a$zero_skill_known(w,new.learned_skills,new.weapon_skills,k)$a$),
  ('zero_master_gear()', $a$'learnedSkills',new.learned_skills$a$, $a$'skillsOpen',zero_skills_open(),'learnedSkills',new.learned_skills$a$),
  ('zero_master_gear()', 'n>=10 and t?', '(zero_skills_open() or n>=10) and t?'),
  ('zero_master_gear()', 'n>=20 and w->>', '(zero_skills_open() or n>=20) and w->>'),
  ('zero_master_gear()', 'n>=30 and t?', '(zero_skills_open() or n>=30) and t?'),
  ('zero_master_cast(online_characters,online_adventure_members,jsonb)',
   $a$l>=50 and (m->'traits')?$a$, $a$(zero_skills_open() or l>=50) and (m->'traits')?$a$),
  ('online_place_panel(text)', 'if 1+character.adventure_xp/20<required_level then',
   'if not zero_skills_open() and 1+character.adventure_xp/20<required_level then'),
  ('zero_master_manage(jsonb)', $a$if c.learned_skills?k then$a$, $a$if zero_skills_open() or c.learned_skills?k then$a$),
  ('zero_book_reward(uuid,numeric)', 'if random()>=chance then', 'if zero_skills_open() or random()>=chance then')
 ) as hooks(sig,original,replacement) loop
  d:=pg_get_functiondef(x.sig::regprocedure);
  if strpos(d,x.replacement)>0 then continue;end if;
  if strpos(d,x.original)=0 then raise exception 'Skill access hook missing in %',x.sig;end if;
  execute replace(d,x.original,x.replacement);
 end loop;
end $open$;

update online_catalog set shop_price=case when zero_skills_open() then null else price end
 from (values ('heal',300),('burst',600),('line',600),('nova',1200),('pierce',900),('surge',900),('great_heal',1500)) prices(k,price)
 where key='book_'||k;

-- Refresh cached gear and passive bonuses once when switching modes.
update online_characters set gear=gear where gear->'skillsOpen' is distinct from to_jsonb(zero_skills_open());
commit;
