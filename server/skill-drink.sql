-- Apply after mastery.sql and cooldown.sql. Keep the existing item check,
-- inventory debit, location rules and combat action handling.
begin;
set local search_path=public,pg_temp;
do $drink$
declare
 d text:=pg_get_functiondef('online_world_equipment(text,jsonb)'::regprocedure);
 old_branch text:=$old$if k='skill_drink' then if zero_seconds(c.weapon_ready_at)=0 then raise exception 'スキルは使用可能です。';end if;update public.online_characters set weapon_ready_at=null,skill_steps_remaining=0 where id=c.id;$old$;
 new_branch text:=$new$if k='skill_drink' then
   -- A zero panel deadline explicitly clears the timer in partial world updates.
   update public.online_characters as hero
   set weapon_ready_at=null,skill_steps_remaining=0,mastery_ready='{}',
       character_skill_ready='{"panel":0}',spirit_skill_steps_remaining=0
   where hero.id=c.id and coalesce((hero.inventory->>'skill_drink')::int,0)>0
    and (hero.weapon_ready_at>clock_timestamp()
     or hero.spirit_skill_steps_remaining>0
     or exists(select from jsonb_each_text(hero.mastery_ready) as mastery_timer where mastery_timer.value::bigint>online_adventure_now_ms())
     or exists(select from jsonb_each_text(hero.character_skill_ready) as character_timer where character_timer.value::bigint>online_adventure_now_ms()));
   if not found then raise exception 'スキルは使用可能です。';end if;$new$;
begin
 if strpos(d,new_branch)>0 then return;end if;
 if strpos(d,old_branch)=0 then raise exception 'Unexpected skill drink handler';end if;
 execute replace(d,old_branch,new_branch);
end $drink$;
commit;
