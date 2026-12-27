begin;
-- A hit is one damaged enemy, including a killing blow. Round once per swing.
create or replace function zero_arc_absorb(cap int, current_hp int, hits int)
returns int language sql immutable strict as $$
 select greatest(0, least(cap-current_hp, round(cap::numeric * least(3,hits) * .03)::int))
$$;
revoke all on function zero_arc_absorb(int,int,int) from public,anon,authenticated;

do $apply$
declare d text; hook text; old_bonus text;
begin
 d:=pg_get_functiondef('online_world_adventures(text,jsonb)'::regprocedure);
 hook:=$q$elsif action='skill' and mastery_fx->>'code'='base' then update online_characters set weapon_ready_at=$q$;
 old_bonus:=$q$hp+six_heal+case when six_family='longsword' then 70+5*six_bonus else 0 end$q$;
 if strpos(d,'zero_arc_absorb(')=0 then
  if strpos(d,hook)=0 or strpos(d,old_bonus)=0 or strpos(d,'impact_cells:=impact_cells||')=0 then
   raise exception 'Arc Slash adventure hooks missing';
  end if;
  d:=replace(d,old_bonus,'hp+six_heal');
  -- Read HP after passive heals. The last event belongs to this swing.
  d:=replace(d,hook,$q$elsif action='skill' and mastery_fx->>'code'='base' then
    if six_family='longsword' then
     select zero_arc_absorb(online_equipment_hp(gear)+online_growth_hp(adventure_xp,growth),hp,jsonb_array_length(impact_cells))
      into strict six_heal from online_characters where id=c.id;
     s:=jsonb_set(s,'{events,-1,mastery,absorbed}',to_jsonb(six_heal));
    end if;
    update online_characters set weapon_ready_at=$q$);
  execute d;
 end if;

 d:=pg_get_functiondef('online_world_core(text,jsonb)'::regprocedure);
 hook:=$q$when skill_kind='longsword' then 70$q$;
 if strpos(d,'zero_arc_absorb(')=0 then
  if strpos(d,hook)=0 then raise exception 'Arc Slash practice hook missing'; end if;
  execute replace(d,hook,$q$when skill_kind='longsword' and hit_target then zero_arc_absorb(max_hp,hp,1)$q$);
 end if;

 -- Both colours restore the same percentage. The variant boosts the slash instead.
 d:=pg_get_functiondef('zero_six_scale(jsonb,jsonb,int,int,numeric)'::regprocedure);
 hook:=$q$when 'hammer' then 160+v*8$q$;
 if strpos(d,$q$when 'longsword' then 130+v*7$q$)=0 then
  if strpos(d,hook)=0 then raise exception 'Arc Slash variant hook missing'; end if;
  execute replace(d,hook,$q$when 'longsword' then 130+v*7 $q$||hook);
 end if;
end $apply$;

update online_catalog set skill=jsonb_set(skill,'{description}',to_jsonb('正面・斜め前の3マスを斬り、命中した敵1体につき自分の最大HPの3%を吸収'::text))
 where weapon_type='longsword' and skill->>'type'='longsword'
 and skill->>'description'='正面・斜め前の3マスを斬り、HPを70回復';
commit;
