begin;
alter table online_characters add column if not exists weapon_ready_at timestamptz;
create or replace function zero_seconds(t timestamptz) returns int language sql volatile as $$
 select greatest(0,ceil(extract(epoch from t-clock_timestamp()))::int)
$$;
do $$
declare f record; d text;
begin
 for f in select oid,proname from pg_proc where pronamespace='public'::regnamespace and proname in ('online_world_core','online_world_adventures','online_world_equipment','online_motion_state','online_town_metadata') loop
 d:=pg_get_functiondef(f.oid);
 if strpos(d,'zero_seconds(')>0 then continue;end if;
 d:=replace(d,'c.skill_steps_remaining','zero_seconds(c.weapon_ready_at)');
 d:=replace(d,'''skillStepsRemaining'',skill_steps_remaining','''skillStepsRemaining'',zero_seconds(weapon_ready_at)');
 d:=replace(d,'スキルはあと%歩','スキルはあと%秒');
 d:=replace(d,'set skill_steps_remaining=(skill->>''chargeSteps'')::integer,','set weapon_ready_at=clock_timestamp()+make_interval(secs=>greatest(1,(skill->>''chargeSteps'')::int/5.0)),');
 d:=replace(d,'set skill_steps_remaining=greatest(0,coalesce((cat.skill->>''chargeSteps'')::int,100)-passive_charge),','set weapon_ready_at=clock_timestamp()+make_interval(secs=>greatest(1,(coalesce((cat.skill->>''chargeSteps'')::int,100)-passive_charge)/5.0)),');
 d:=replace(d,'set skill_steps_remaining=0 where id=c.id','set weapon_ready_at=null,skill_steps_remaining=0 where id=c.id');
 d:=replace(d,'''name'',q.name,''inside''','''name'',q.name,''hp'',q.hp,''inside''');
 if strpos(d,'zero_seconds(')=0 or (f.proname in ('online_world_core','online_world_adventures') and strpos(d,'weapon_ready_at=clock_timestamp()')=0) then raise exception 'missing timer hook %',f.proname;end if;
 execute d;
 end loop;
end $$;
commit;