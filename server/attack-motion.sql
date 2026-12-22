begin;
-- Keep the interval on the event. A later equipment swap or passive change
-- must not retime a swing in another player's pending snapshot.
alter table public.online_training_hits add column if not exists attack_ms integer;
create or replace view public.zero_local_hits as
 select * from public.online_training_hits where zero_room=public.zero_here();

do $patch$
declare d text; item record; old text;
begin
 for item in select * from (values
  ('public.online_world_adventures(text,jsonb)',array[
   $q$declare sig record;$q$, $q$declare swing_ms integer; sig record;$q$,
   $q$if member.attack_at>clock_timestamp()-(online_attack_duration(c.id)*interval$q$,
   $q$swing_ms:=online_attack_duration(c.id);
    if member.attack_at>clock_timestamp()-(swing_ms*interval$q$,
   $q$'action_kind',action,'skill_type'$q$,
   $q$'action_kind',action,'attack_ms',swing_ms,'skill_type'$q$
  ]),
  ('public.online_world_core(text,jsonb)',array[
   $q$training_damage integer;$q$, $q$swing_ms integer;training_damage integer;$q$,
   $q$if exists(select 1 from public.online_training_hits where user_id=uid and action_kind<>'wait'$q$,
   $q$swing_ms:=online_character_attack_ms(c.id);
     if exists(select 1 from public.online_training_hits where user_id=uid and action_kind<>'wait'$q$,
   $q$secs=>online_character_attack_ms((select character_id from online_presence where user_id=auth.uid()))/1000.0$q$,
   $q$secs=>swing_ms/1000.0$q$,
   $q$hit_target,critical) values(uid,c.id,training_damage$q$,
   $q$hit_target,critical,attack_ms) values(uid,c.id,training_damage$q$,
   $q$hit_target,training_critical);$q$, $q$hit_target,training_critical,swing_ms);$q$,
   $q$h.hit_target,h.critical from public.zero_local_hits$q$,
   $q$h.hit_target,h.critical,h.attack_ms from public.zero_local_hits$q$
  ]),
  ('public.online_town_live(bigint,bigint)',array[
   $q$action_kind,skill_type,hit_target,critical$q$,
   $q$action_kind,skill_type,hit_target,critical,attack_ms$q$
  ])
 ) as changes(signature,edits) loop
  d:=pg_get_functiondef(item.signature::regprocedure);
  if strpos(d,'/* swing_clock_v1 */')>0 then continue;end if;
  for i in 1..array_length(item.edits,1) by 2 loop
   old:=item.edits[i];
   if array_length(string_to_array(d,old),1)<>2 then
    raise exception 'Unexpected attack clock hook in %: %',item.signature,old;
   end if;
   d:=replace(d,old,item.edits[i+1]);
  end loop;
  execute replace(d,'AS $function$','AS $function$/* swing_clock_v1 */');
 end loop;
end $patch$;
commit;
