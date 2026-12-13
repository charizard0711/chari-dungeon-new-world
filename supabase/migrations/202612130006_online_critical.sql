-- Resolve critical hits on the server. Other clients display the result of the same roll.
begin;

create function public.online_critical_chance(weapon_type text, passive jsonb) returns integer
language sql immutable set search_path=public,pg_temp as $$
 select case when weapon_type is null or weapon_type='unarmed' then 0 else
   case when weapon_type='dagger' then 10 else 5 end
   + case when passive->>'code'='C' then online_weapon_passive_value(passive,3,8) else 0 end
 end
$$;
create function public.online_critical_damage(amount integer, weapon_type text) returns integer
language sql immutable as $$
 select case when weapon_type='greatsword' then amount*2 else round(amount*1.5)::integer end
$$;
revoke all on function public.online_critical_chance(text,jsonb), public.online_critical_damage(int,text)
 from public,anon,authenticated;

-- Update the installed action handlers in place, keeping earlier floor, gear and skill rules.
-- Every hook must match exactly once, otherwise the whole migration rolls back.
create function pg_temp.critical_patch(fn regprocedure, variadic edits text[]) returns void
language plpgsql as $$
declare def text:=pg_get_functiondef(fn); i int; hook text; pos int;
begin
 for i in 1..cardinality(edits) by 2 loop
  hook:=edits[i];pos:=strpos(def,hook);
  if pos=0 or strpos(substr(def,pos+length(hook)),hook)>0 then
   raise exception 'Critical hit migration: expected one match in % for %',fn,hook;
  end if;
  def:=replace(def,hook,edits[i+1]);
 end loop;
 execute def;
end
$$;

-- Passive C now adds percentage points to the shared roll. Do not roll it a second time.
select pg_temp.critical_patch(
 'public.online_weapon_hit(online_characters,online_adventure_members,jsonb,text,int,jsonb,boolean,timestamptz,bigint)',
 $old$when 'C' then if normal and first_hit and random()<online_weapon_passive_value(passive,3,8)/100.0 then percent:=50;end if;$old$,
 $new$when 'C' then null;$new$);

-- One roll per normal action, even for a piercing lance. Apply the multiplier before
-- phase limits. If a phase gate absorbs the entire hit, carry the roll forward to
-- the first actual damage tile. Skill, spirit and delayed echo code never roll.
select pg_temp.critical_patch('public.online_world_adventures(text,jsonb)',
 $old$passive_first boolean;passive_echo int;$old$,
 $new$passive_first boolean;passive_echo int;
    critical_roll boolean;critical_amount int:=0;$new$,
 $old$enemy:=enemy||jsonb_build_object('hitTurn',$old$,
 $new$if action='attack' and n>0 and cat.weapon_type is not null and critical_amount=0 then
     if critical_roll is null then
      critical_roll:=random()*100 < online_critical_chance(cat.weapon_type,c.weapon_passive);
     end if;
     if critical_roll then n:=online_critical_damage(n,cat.weapon_type);end if;
    end if;
    enemy:=enemy||jsonb_build_object('hitTurn',$new$,
 $old$impact_cells:=impact_cells||jsonb_build_array(jsonb_build_object('x',(enemy->>'x')::int,'y',(enemy->>'y')::int));$old$,
 $new$if critical_roll and critical_amount=0 then critical_amount:=n;end if;
     impact_cells:=impact_cells||jsonb_build_array(jsonb_build_object('x',(enemy->>'x')::int,'y',(enemy->>'y')::int));$new$,
 $old$||case when action='spirit_skill' then jsonb_build_object('spirit_hits',spirit_hits) else '{}'::jsonb end$old$,
 $new$||case when critical_amount>0 then jsonb_build_object('critical',true,'critical_damage',critical_amount)
       when action='spirit_skill' then jsonb_build_object('spirit_hits',spirit_hits) else '{}'::jsonb end$new$);

-- Keep the outcome with the existing short-lived training event for live and full polls.
alter table public.online_training_hits add column critical boolean not null default false;
select pg_temp.critical_patch('public.online_world_core(text,jsonb)',
 $old$training_damage integer;$old$,
 $new$training_damage integer;training_critical boolean:=false;$new$,
 $old$insert into public.online_training_hits(user_id,character_id,damage,dir,weapon_key,origin_x,origin_y,action_kind,skill_type,hit_target) values(uid,c.id,training_damage,n,$old$,
 $new$if not is_skill and hit_target and training_damage>0 and combat.weapon_type is not null then
      training_critical:=random()*100 < online_critical_chance(combat.weapon_type,c.weapon_passive);
      if training_critical then training_damage:=online_critical_damage(training_damage,combat.weapon_type);end if;
     end if;
     insert into public.online_training_hits(user_id,character_id,damage,dir,weapon_key,origin_x,origin_y,action_kind,skill_type,hit_target,critical) values(uid,c.id,training_damage,n,$new$,
 $old$case when is_skill then skill_kind else null end,hit_target);$old$,
 $new$case when is_skill then skill_kind else null end,hit_target,training_critical);$new$,
 $old$h.skill_type,h.hit_target from public.online_training_hits$old$,
 $new$h.skill_type,h.hit_target,h.critical from public.online_training_hits$new$);
select pg_temp.critical_patch('public.online_town_live(bigint,bigint)',
 $old$action_kind,skill_type,hit_target$old$,
 $new$action_kind,skill_type,hit_target,critical$new$);
drop function pg_temp.critical_patch(regprocedure,text[]);
commit;
