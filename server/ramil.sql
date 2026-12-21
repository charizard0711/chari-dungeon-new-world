begin;
-- Only the floor-one room snapshot owns the Vesper encounter. Updates are
-- serialized on this row, including kills from delayed weapon echoes.
create or replace function zero_ramil_scene() returns trigger
language plpgsql set search_path=public,pg_temp as $$
declare
 prev jsonb:=old.snapshot->'bossEncounter';
 boss jsonb:=new.snapshot->'bossEncounter';
 stamp bigint; target record; party jsonb; amount int;
begin
 -- Broken tiles are encounter terrain, never persistent obstacles after a win or wipe.
 if boss->>'phase' in ('cleared','returning','waiting') then
  new.snapshot:=new.snapshot-'brokenFloors';
 end if;
 if boss->>'phase'='battle' then
  stamp:=(new.snapshot->>'realtimeAt')::bigint;
  if prev->>'phase'='battle' and prev ? 'heal' then
   boss:=boss||jsonb_build_object('heal',prev->'heal');
  end if;
  if stamp is not null and new.snapshot->>'realtimeAt' is distinct from old.snapshot->>'realtimeAt'
    and stamp>=coalesce((boss#>>'{heal,at}')::bigint+6000,(boss->>'at')::bigint+500) then
   select c.id,c.hp,online_character_hp_max(c.id) as cap into target
    from online_adventure_members m join online_presence p on p.character_id=m.character_id
    join online_characters c on c.id=m.character_id
    where m.room_id=new.id and m.finished_at is null and m.floor=1 and m.rail_trip is null
     and online_in_boss_room(m.x,m.y) and p.location='dungeon' and p.seen_at>clock_timestamp()-interval '5 seconds'
     and (boss->'participants') ? c.id::text and c.hp>0 and c.hp*2<online_character_hp_max(c.id)
    order by c.hp::numeric/greatest(1,online_character_hp_max(c.id)),c.id limit 1 for update of c skip locked;
   if found then
    amount:=least(56,target.cap-target.hp);
    update online_characters set hp=hp+amount where id=target.id;
    boss:=boss||jsonb_build_object('heal',jsonb_build_object('id',target.id,'at',stamp,'amount',amount,
      'count',coalesce((boss#>>'{heal,count}')::int,0)+1));
   end if;
  end if;
 elsif boss->>'phase'='cleared' and prev->>'phase'='battle' then
  select jsonb_agg(jsonb_build_object('id',m.character_id,'x',m.x,'y',m.y) order by m.character_id)
   into party from online_adventure_members m join online_presence p on p.character_id=m.character_id
   join online_characters c on c.id=m.character_id
   where m.room_id=new.id and m.finished_at is null and m.floor=1 and m.rail_trip is null
    and online_in_boss_room(m.x,m.y) and p.location='dungeon' and p.seen_at>clock_timestamp()-interval '5 seconds'
    and (prev->'participants') ? c.id::text and c.hp>0;
  if party is not null then
   boss:=boss||jsonb_build_object('captives',party,'untilMs',(boss->>'at')::bigint+22000);
  end if;
 elsif boss->>'phase'='cleared' and prev ? 'captives' then
  boss:=prev;
 else return new;
 end if;
 if boss is distinct from new.snapshot->'bossEncounter' then
  new.snapshot:=jsonb_set(new.snapshot,'{bossEncounter}',boss);
 end if;
 return new;
end $$;
revoke all on function zero_ramil_scene() from public;
drop trigger if exists zero_ramil on online_adventure_rooms;
create trigger zero_ramil before update of snapshot on online_adventure_rooms
 for each row when (new.snapshot#>>'{bossEncounter,phase}' in ('battle','cleared')
  or (new.snapshot ? 'brokenFloors' and new.snapshot#>>'{bossEncounter,phase}' in ('waiting','returning')))
 execute function zero_ramil_scene();

-- Rooms already cleared before this migration may be resumed from a save.
update online_adventure_rooms set snapshot=snapshot-'brokenFloors'
 where snapshot ? 'brokenFloors' and snapshot#>>'{bossEncounter,phase}' in ('cleared','returning','waiting');

create or replace function zero_ramil_locked(s jsonb,cid uuid,stamp bigint) returns boolean
language sql immutable as $$
 select coalesce(s#>>'{bossEncounter,phase}'='cleared' and stamp<(s#>>'{bossEncounter,untilMs}')::bigint
  and (s#>'{bossEncounter,captives}') @> jsonb_build_array(jsonb_build_object('id',cid)),false)
$$;
revoke all on function zero_ramil_locked(jsonb,uuid,bigint) from public;
do $patch$
declare f regprocedure;d text;hook text;owner_name name;
begin
 select pg_get_userbyid(proowner) into owner_name from pg_proc where oid='zero_lobby(text,text)'::regprocedure;
 foreach f in array array['zero_ramil_locked(jsonb,uuid,bigint)'::regprocedure,'zero_ramil_scene()'::regprocedure]
 loop execute format('alter function %s owner to %I',f,owner_name);end loop;
 d:=pg_get_functiondef('online_dungeon_walk(jsonb)'::regprocedure);
 hook:=$q$if m.floor=1 and online_in_boss_room(m.x,m.y)and s#>>'{bossEncounter,phase}'='opening'then$q$;
 if strpos(d,'zero_ramil_locked')=0 then
  if strpos(d,hook)=0 then raise exception 'walk hook missing';end if;
  execute replace(d,hook,$q$if m.floor=1 and zero_ramil_locked(s,c.id,nowms) then stopped:=true;exit;end if;
$q$||hook);
 end if;
 d:=pg_get_functiondef('online_world(text,jsonb)'::regprocedure);
 hook:=$q$if action in ('growth_save','growth_reset','forge_scroll','sell_batch') then$q$;
 if strpos(d,'zero_ramil_locked')=0 then
  if strpos(d,hook)=0 then raise exception 'action hook missing';end if;
  execute replace(d,hook,$q$if action in ('attack','move','skill','spirit_skill','wait','cast_panel_skill','use_item','interact',
    'room_stairs','room_teleport','drop_item','drop_equipment','room_return','room_finish','room_abandon') and exists(
    select 1 from online_presence p join online_adventure_members m on p.character_id=m.character_id
     join online_adventure_rooms r on r.id=m.room_id
    where p.user_id=auth.uid() and p.location='dungeon' and m.finished_at is null and m.floor=1
      and zero_ramil_locked(r.snapshot,m.character_id,online_adventure_now_ms())
  ) then action:='poll';end if;
 $q$||hook);
 end if;
end $patch$;
commit;
