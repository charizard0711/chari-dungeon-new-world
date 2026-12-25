-- Apply after mastery.sql. Rolls live on the weapon, shared skills on the character.
begin;
set local search_path=public,pg_temp;

create or replace function zero_master_six_pool(family text) returns text[] language sql immutable as $$
 select case family
  when 'longsword'    then array['mirror_tide','flash_point','dawn_blade']
  when 'greatsword'   then array['mountain_split','frost_heave','inferno_fall']
  when 'katana'       then array['ibis_return','haze_double','thunder_draw']
  when 'dagger'       then array['shadow_pin','crimson_oath','time_maelstrom']
  when 'lance'        then array['glacier_pike','thunder_cross','lance_shower']
  when 'bow'          then array['frost_bloom','thunder_trio','fallen_star']
  when 'handgun'      then array['ricochet','incendiary','rail_cannon']
  when 'dual_sword'   then array['tidal_return','flame_cross','gale_dance']
  when 'twin_daggers' then array['ice_knives','phantom_fang','black_feathers']
  when 'hammer'       then array['bell_chime','thunder_maul','tectonic_crash']
 end
$$;

create or replace function zero_master_six_weapon(w jsonb) returns jsonb
language plpgsql volatile set search_path=public,pg_temp as $$
declare
 m jsonb:=coalesce(w->'master',zero_master_new());
 pool text[]; six jsonb:=m->'six'; variants jsonb:=m->'variants';
 lvl int:=zero_master_level(m);
begin
 if six is null then
  select zero_master_six_pool(case when starts_with(key,'w_hammer_') then 'hammer' else weapon_type end)
   into pool from online_catalog where key=regexp_replace(w->>'key','^star_','') and category='weapon';
  if pool is null then raise exception 'Unknown weapon family for %',w->>'key';end if;

  -- Keep previously learnt skills at their original unlock levels. Shuffle
  -- all remaining slots independently, without replacement, on first grant.
  select jsonb_agg(skill order by case
    when lvl>=5 and skill='second' then -1
    when lvl=100 and skill='ultimate' then 1
    else 0 end,random())
   into six from unnest(array['second','ultimate']||pool) t(skill);
  -- A tab opened before the migration only knows 'second'. Keep that
  -- placeholder until the player edits E, and resolve it for new clients.
  if lvl<5 and m#>>'{bar,1}'='second' then m:=m||'{"autoE":true}'::jsonb;end if;
 end if;
 if variants is null then
  select coalesce(jsonb_agg(skill order by skill),'[]'::jsonb) into variants
   from jsonb_array_elements_text('["base"]'::jsonb||six) t(skill) where random()<.10;
 end if;
 return w||jsonb_build_object('master',m||jsonb_build_object('six',six,'variants',variants));
end$$;

-- Same timing as zero_master_gear, alphabetically earlier, so a newly awarded
-- weapon is initialized before collecting skills, even on the first INSERT.
create or replace function zero_master_assign_six() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
 if exists(select from jsonb_array_elements(new.instances->'weapon')
           where not coalesce((value->'master')?&array['six','variants'],false)) then
  new.instances:=jsonb_set(new.instances,'{weapon}',(
   select jsonb_agg(case when (value->'master')?&array['six','variants'] then value
                    else zero_master_six_weapon(value) end order by ordinality)
   from jsonb_array_elements(new.instances->'weapon') with ordinality
  ));
 end if;
 return new;
end$$;
drop trigger if exists zero_master_assign_six on online_characters;
create trigger zero_master_assign_six before insert or update of instances on online_characters
for each row execute function zero_master_assign_six();

create or replace function zero_master_book(w jsonb) returns jsonb language sql immutable as $$
 select jsonb_build_object('base',1,'heal',5,'force',10,'guard',30,'grace',50)
 ||coalesce((select jsonb_object_agg(value,(array[5,15,30,50,100])[ordinality])
             from jsonb_array_elements_text(w#>'{master,six}') with ordinality),
            '{"second":5,"ultimate":100}'::jsonb)
 ||case when jsonb_array_length(w#>'{master,roll}')=3 then
   jsonb_build_object('burst',15,'line',20,w#>>'{master,roll,0}',30,w#>>'{master,roll,1}',50,w#>>'{master,roll,2}',75)
 else jsonb_build_object(w#>>'{master,roll,0}',15,w#>>'{master,roll,1}',30,w#>>'{master,roll,2}',50,w#>>'{master,roll,3}',75) end
 ||case when w->>'key' like 'star_%' then '{"prism":20}'::jsonb else '{}' end
 ||case when w#>>'{master,legacy}' is not null then jsonb_build_object(w#>>'{master,legacy}',1) else '{}' end
$$;

create or replace function zero_master_shareable(k text) returns boolean language sql immutable as $$
 select coalesce(k in ('heal','burst','line','nova','pierce','drain','surge','starfall','eclipse'),false)
$$;
create or replace function zero_master_available(w jsonb,known jsonb,k text) returns boolean language sql immutable as $$
 select coalesce((zero_master_shareable(k) and known?k) or
        (zero_master_book(w)->>k)::int<=zero_master_level(w->'master'),false)
$$;

-- Only shared skills can be inherited. The client supplies a slot, never
-- the skill's colour or bonus. Keep the original cooldown and healing logic.
do $hooks$
declare d text; hook text;
begin
 d:=pg_get_functiondef('zero_master_manage(jsonb)'::regprocedure);
 if strpos(d,'not zero_master_shareable(k)')=0 then
  hook:=$q$k in ('base','second','ultimate','force','guard','grace','prism') or m?'legacy'$q$;
  if strpos(d,hook)=0 then raise exception 'Missing mastery inheritance hook';end if;
  d:=replace(d,hook,$q$not zero_master_shareable(k) or m?'legacy'$q$);
 end if;
 if strpos(d,'autoE')=0 then
  hook:=$q$old:=m->b->>pos;$q$;
  if strpos(d,hook)=0 then raise exception 'Missing mastery binding hook';end if;
  d:=replace(d,hook,$q$if b='bar' and m->'autoE'='true'::jsonb
     and (pos=1 or k='second' or k=m#>>'{six,0}') then
   -- Swapping the auto-assigned skill to Q/R also edits E. Materialize
   -- exactly what the caller saw before running the existing swap.
   if p->'six'='true'::jsonb and m#>>'{bar,1}'='second' then
    m:=jsonb_set(m,'{bar,1}',m#>'{six,0}');
   end if;
   m:=m-'autoE';
  end if;
  $q$||hook);
 end if;
 execute d;
 d:=pg_get_functiondef('zero_master_cast(online_characters,online_adventure_members,jsonb)'::regprocedure);
 if strpos(d,$q$'variant',coalesce((m->'variants')?k,false)$q$)=0 then
  hook:=$q$'code',k,'family',family,'wake',m->'wake'$q$;
  if strpos(d,hook)=0 then raise exception 'Missing mastery cast hook';end if;
  d:=replace(d,hook,hook||$q$,'variant',coalesce((m->'variants')?k,false)$q$);
 end if;
 if strpos(d,'autoE')=0 then
  hook:=$q$k:=m->'bar'->>pos;$q$;
  if strpos(d,hook)=0 then raise exception 'Missing mastery slot hook';end if;
  d:=replace(d,hook,hook||$q$
 if pos=1 and k='second' and m->'autoE'='true'::jsonb then
  -- A client that cannot display this slot must not cast a different
  -- unlocked technique or gain an additional binding by omitting 'six'.
  if p->'six' is distinct from 'true'::jsonb and m#>>'{six,0}'<>k then
   raise exception '未解放です。';
  end if;
  k:=m#>>'{six,0}';
 end if;$q$);
 end if;
 execute d;
end $hooks$;

do $grants$
declare h regprocedure; owner_name name;
begin
 select pg_get_userbyid(proowner) into owner_name from pg_proc where oid='online_world(text,jsonb)'::regprocedure;
 for h in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
    and proname in ('zero_master_six_pool','zero_master_six_weapon','zero_master_assign_six','zero_master_shareable') loop
  execute format('alter function %s owner to %I',h,owner_name);
  execute format('revoke all on function %s from public,anon,authenticated',h);
 end loop;
end $grants$;

update online_characters set instances=instances where exists(
 select from jsonb_array_elements(instances->'weapon')
 where not coalesce((value->'master')?&array['six','variants'],false)
);

do $check$
begin
 if exists(select from online_characters c cross join lateral jsonb_array_elements(c.instances->'weapon') w
           where jsonb_array_length(w#>'{master,six}') is distinct from 5
              or jsonb_typeof(w#>'{master,variants}') is distinct from 'array')
   or has_function_privilege('authenticated','zero_master_six_weapon(jsonb)','EXECUTE')
   or has_function_privilege('anon','zero_master_cast(online_characters,online_adventure_members,jsonb)','EXECUTE')
 then raise exception 'Weapon skill migration verification failed';end if;
end $check$;
commit;
