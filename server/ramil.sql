begin;
-- The room clock advances once for the whole party. Keep escort state separate
-- from bossEncounter, which is replaced when the group touches the start pad.
create or replace function zero_ramil_follow(rid uuid,host uuid,s jsonb,r jsonb,stamp bigint)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare
 leader record; patient record; cfg jsonb; busy jsonb; dest record;
 x0 int:=coalesce((r->>'x')::int,47); y0 int:=coalesce((r->>'y')::int,77);
 side_gap int; dist int; charge bigint:=(r->>'castAt')::bigint; amount int;
 last_heal bigint:=coalesce((r#>>'{heal,at}')::bigint,0);
begin
 if r is null then
  if coalesce((s->>'exitUnlocked')::boolean,false)
    or exists(select 1 from online_room_boss_clears c where c.room_id=rid and c.floor=1)
    or exists(select 1 from online_characters where id=host and 1=any(xp_bosses))
  then return '{"done":true}'::jsonb;end if;
  r:=jsonb_build_object('x',x0,'y',y0,'since',stamp,'at',stamp);
 end if;
 if stamp<coalesce((r->>'next')::bigint,0) then return r;end if;
 select m.x,m.y,m.character_id into leader from online_adventure_members m
 join online_presence p on p.character_id=m.character_id join online_characters c on c.id=m.character_id
 where m.room_id=rid and m.floor=1 and m.finished_at is null and m.rail_trip is null and c.hp>0
 and p.location='dungeon' and p.seen_at>statement_timestamp()-interval '5 seconds'
 order by (m.character_id=host) desc,m.character_id limit 1;
 if not found then return r;end if;
 side_gap:=case when online_in_boss_room(leader.x,leader.y) then 1 else 2 end;
 dist:=abs(leader.x-x0)+abs(leader.y-y0);
 r:=r||jsonb_build_object('next',stamp+145);
 if charge is not null and stamp-charge<1100 then return r;end if;
 if charge is null and (dist>8 or online_in_boss_room(x0,y0)<>online_in_boss_room(leader.x,leader.y)) then
  return r||jsonb_build_object('castAt',stamp);
 end if;
 if charge is null and dist=2 and side_gap=2 then
  select data into cfg from online_adventure_config where id='floor1';
  if not online_frame_los(leader.x,leader.y,x0,y0,s,cfg) then
   return r||jsonb_build_object('castAt',stamp);
  end if;
 end if;
 if charge is not null or dist>side_gap or dist=0 or exists(
   select 1 from online_adventure_members m where m.room_id=rid and m.floor=1 and m.finished_at is null and (m.x,m.y)=(x0,y0)
 ) or exists(select 1 from jsonb_array_elements(s->'enemies') e where (e->>'hp')::int>0 and ((e->>'x')::int,(e->>'y')::int)=(x0,y0)) then
  select data into cfg from online_adventure_config where id='floor1';
  select jsonb_object_agg(x||','||y,true) into busy from (
   select m.x,m.y from online_adventure_members m where m.room_id=rid and m.floor=1 and m.finished_at is null
   union all select (v->>'x')::int,(v->>'y')::int from jsonb_array_elements(s->'enemies') v where (v->>'hp')::int>0
  ) tiles;
  select x,y into dest from (
    select x0+dx as x,y0+dy as y from (values(0,1),(-1,0),(1,0),(0,-1)) d(dx,dy) where charge is null
    union all select leader.x+a,leader.y+b from generate_series(-3,3) a,generate_series(-3,3) b
     where charge is not null and abs(a)+abs(b) between 1 and 3
  ) candidates
  where (charge is not null or dist<=side_gap or abs(x-leader.x)+abs(y-leader.y)<dist)
    and not (busy ? (x||','||y)) and (x,y)<>(47,15)
    and online_in_boss_room(x,y)=online_in_boss_room(leader.x,leader.y)
    and (charge is null or online_frame_los(leader.x,leader.y,x,y,s,cfg))
    and not online_frame_blocked(x,y,1,s,cfg)
  order by abs(abs(x-leader.x)+abs(y-leader.y)-side_gap),abs(y-leader.y),y desc,x limit 1;
  if not found then
   if charge is not null then return r;end if;
   if stamp-coalesce((r->>'stuck')::bigint,stamp)>=750 then return r||jsonb_build_object('castAt',stamp);end if;
   return r||jsonb_build_object('stuck',coalesce((r->>'stuck')::bigint,stamp));
  end if;
  if charge is not null then r:=r||jsonb_build_object('warpAt',stamp);end if;
  x0:=dest.x;y0:=dest.y;
  r:=(r-'castAt')||jsonb_build_object('x',x0,'y',y0,'at',stamp);
 end if;
 r:=r-'stuck';
 if stamp-last_heal>=6000 and abs(x0-leader.x)+abs(y0-leader.y)<=6 then
  select c.id,c.hp,online_character_hp_max(c.id) cap into patient from online_adventure_members m
   join online_presence p on p.character_id=m.character_id join online_characters c on c.id=m.character_id
   where m.room_id=rid and m.finished_at is null and m.floor=1 and m.rail_trip is null
    and p.location='dungeon' and p.seen_at>statement_timestamp()-interval '5 seconds'
    and online_in_boss_room(m.x,m.y)=online_in_boss_room(x0,y0) and abs(m.x-x0)+abs(m.y-y0)<=6
    and c.hp>0 and c.hp<online_character_hp_max(c.id)
   order by c.hp::numeric/greatest(1,online_character_hp_max(c.id)),c.id limit 1 for update of c skip locked;
  if found then
   amount:=least(56,patient.cap-patient.hp);
   update online_characters set hp=hp+amount where id=patient.id;
   r:=r||jsonb_build_object('heal',jsonb_build_object('at',stamp,'id',patient.id,'amount',amount,
    'count',coalesce((r#>>'{heal,count}')::int,0)+1));
  end if;
 end if;
 return r;
end $$;
revoke all on function zero_ramil_follow(uuid,uuid,jsonb,jsonb,bigint) from public;

-- Remove only the left shrine. The blessing fountain keeps its roll and use history.
update online_adventure_config set data=jsonb_set(data,'{props}',
 (select jsonb_agg(v order by ord) from jsonb_array_elements(data->'props') with ordinality a(v,ord) where v->>'id'<>'spring'))
where id='floor1' and data->'props' @> '[{"id":"spring"}]'::jsonb;


-- Only the floor-one room snapshot owns the Vesper encounter. Updates are
-- serialized on this row, including kills from delayed weapon echoes.
create or replace function zero_ramil_scene() returns trigger
language plpgsql set search_path=public,pg_temp as $$
declare
 prev jsonb:=old.snapshot->'bossEncounter';
 boss jsonb:=new.snapshot->'bossEncounter';
 guided boolean; stamp bigint; target record; party jsonb; amount int;
begin
 -- One difficulty for the shared room. Freeze it at activation through the entire fight.
 if boss->>'phase' in ('opening','battle','cleared') then
  if prev->>'phase' in ('opening','battle','cleared') then
   guided:=coalesce((prev->>'tutorial')::boolean,false);
  else
   guided:=boss->>'phase'<>'cleared' and exists(
    select 1 from online_characters where id=new.creator and not (1=any(xp_bosses)))
    and not exists(select from online_room_boss_clears where room_id=new.id and floor=1);
  end if;
  if guided then boss:=boss||'{"tutorial":true}'::jsonb;end if;
 end if;
 -- Never halve an already scaled enemy on a subsequent room tick.
 if guided and boss->>'phase'='battle' and
  (prev->>'phase' is distinct from 'battle' or boss->'retainersSpawned' is distinct from prev->'retainersSpawned'
   or jsonb_array_length(new.snapshot->'enemies') is distinct from jsonb_array_length(old.snapshot->'enemies')) then
  new.snapshot:=jsonb_set(new.snapshot,'{enemies}',coalesce((
   select jsonb_agg(case when (e->>'id'='vesper' or e->>'retainer'='true') and not e?'lessonBase'
     then e||jsonb_build_object('lessonBase',jsonb_build_object('max',e->'max','atk',e->'atk'),
     'max',greatest(1,((e->>'max')::int+1)/2),'hp',((e->>'hp')::int+1)/2,'atk',greatest(1,((e->>'atk')::int+1)/2))
     else e end order by i) from jsonb_array_elements(new.snapshot->'enemies') with ordinality a(e,i)
  ),'[]'::jsonb));
 end if;
 if guided and boss->>'phase'='battle' and new.snapshot->'telegraphs' is distinct from old.snapshot->'telegraphs'
  and jsonb_array_length(new.snapshot->'telegraphs')>0 then
  new.snapshot:=jsonb_set(new.snapshot,'{telegraphs}',(
   select jsonb_agg(case when (v->>'source'='vesper' or v->>'source' like 'vesper-retainer-%')
    and v?'damage' and not v?'lessonScaled' then v||jsonb_build_object('lessonScaled',true,'damage',((v->>'damage')::int+1)/2)
    else v end order by n) from jsonb_array_elements(new.snapshot->'telegraphs') with ordinality a(v,n)));
 end if;
 if boss->>'phase' in ('waiting','returning') and prev->>'tutorial'='true' then
  new.snapshot:=jsonb_set(new.snapshot,'{enemies}',(
   select jsonb_agg(case when e?'lessonBase' then (e-'lessonBase')||(e->'lessonBase') else e end order by i)
   from jsonb_array_elements(new.snapshot->'enemies') with ordinality a(e,i)));
  new.snapshot:=jsonb_set(new.snapshot,'{bossEncounter}',boss-'tutorial');
 end if;
 -- Broken tiles are encounter terrain, never persistent obstacles after a win or wipe.
 if boss->>'phase' in ('cleared','returning','waiting') then
  new.snapshot:=new.snapshot-'brokenFloors';
 end if;
 if boss->>'phase'='cleared' then
  new.snapshot:=new.snapshot||'{"ramil":{"done":true}}'::jsonb;
 elsif boss->>'phase'='waiting' and old.snapshot#>>'{ramil,done}' is distinct from 'true'
  and new.snapshot->>'realtimeAt' is distinct from old.snapshot->>'realtimeAt' and new.snapshot->>'realtimeAt' is not null then
  new.snapshot:=jsonb_set(new.snapshot,'{ramil}',zero_ramil_follow(new.id,new.creator,new.snapshot,
    coalesce(new.snapshot->'ramil',old.snapshot->'ramil'),(new.snapshot->>'realtimeAt')::bigint));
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
     and (boss->'participants') ? c.id::text and c.hp>0 and c.hp<online_character_hp_max(c.id)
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
   boss:=boss||jsonb_build_object('captives',party,'untilMs',(boss->>'at')::bigint+case when guided then 33000 else 22000 end);
  end if;
 elsif boss->>'phase'='cleared' and prev ? 'captives' then
  boss:=prev;
 elsif boss->>'phase' is distinct from 'opening' then return new;
 end if;
 if boss is distinct from new.snapshot->'bossEncounter' then
  new.snapshot:=jsonb_set(new.snapshot,'{bossEncounter}',boss);
 end if;
 return new;
end $$;
revoke all on function zero_ramil_scene() from public;
drop trigger if exists zero_ramil on online_adventure_rooms;
create trigger zero_ramil before update of snapshot on online_adventure_rooms
 for each row when (new.snapshot#>>'{bossEncounter,phase}' in ('opening','battle','cleared')
  or old.snapshot#>>'{bossEncounter,tutorial}'='true'
  or (new.snapshot#>>'{bossEncounter,phase}'='waiting' and new.snapshot->>'realtimeAt' is distinct from old.snapshot->>'realtimeAt')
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
 foreach f in array array['zero_ramil_follow(uuid,uuid,jsonb,jsonb,bigint)'::regprocedure,'zero_ramil_locked(jsonb,uuid,bigint)'::regprocedure,'zero_ramil_scene()'::regprocedure]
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
