begin;

alter table public.online_adventure_rooms
 add column board_managed boolean not null default false,
 add column recruit_goal text check(recruit_goal in ('explore','treasure','boss')),
 add column recruit_floor smallint check(recruit_floor in (1,2)),
 add column recruit_limit smallint check(recruit_limit between 2 and 4),
 add column recruited_at timestamptz;
alter table public.online_adventure_members add column board_parked boolean not null default false;
create unique index online_one_parked_adventure on public.online_adventure_members(character_id) where board_parked;
create index online_board_recruit_recent on public.online_adventure_rooms(recruited_at desc) where recruit_goal is not null;
create index online_board_live_members on public.online_adventure_members(room_id) where finished_at is null;

create function public.online_board_room_floor(s jsonb) returns int
language sql immutable as $$
 select case when s->'discovered' ? 'depth3' then 3 when s->'discovered' ? 'depth2' then 2 else 1 end
$$;

-- A public listing exposes only the room name, purpose, destination, and vacancies.
create function public.online_board_listing(r public.online_adventure_rooms) returns jsonb
language plpgsql stable set search_path=public,pg_temp as $function$
declare
 occupied int;
 phase text;
begin
 if r.recruit_goal is null or r.status='abandoned' or r.recruit_floor>online_board_room_floor(r.snapshot) then return null;end if;
 if not exists(
  select 1 from online_adventure_members m join online_presence p on p.character_id=m.character_id
  where m.room_id=r.id and m.character_id=r.creator and m.finished_at is null
  and p.location in ('town','dungeon') and p.seen_at>now()-interval '20 seconds'
 )then return null;end if;
 if r.recruit_floor=2 then
  select snapshot#>>'{bossEncounter,phase}' into phase from online_adventure_snow where room_id=r.id;
 else phase:=r.snapshot#>>'{bossEncounter,phase}';end if;
 if phase in ('opening','battle','returning') then return null;end if;
 select count(*) into occupied from online_adventure_members where room_id=r.id and finished_at is null;
 if occupied>=r.recruit_limit or occupied>=4 then return null;end if;
 return jsonb_build_object('id',r.id,'name',r.name,'goal',r.recruit_goal,'floor',r.recruit_floor,
  'remaining',r.recruit_limit-occupied,'locked',r.password_hash is not null);
end$function$;
revoke all on function public.online_board_room_floor(jsonb),public.online_board_listing(public.online_adventure_rooms) from public,anon,authenticated;

create function public.online_adventure_board() returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $function$
declare
 uid uuid:=auth.uid();
 cid uuid;
 own_room jsonb;
 guest_room jsonb;
 listings jsonb;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then raise exception 'ログインしてください。';end if;
 select p.character_id into cid from online_presence p join online_characters c on c.id=p.character_id
 where p.user_id=uid and c.user_id=uid and p.location in ('town','dungeon');
 if cid is null then raise exception '町に入場してください。';end if;
 select jsonb_build_object('id',r.id,'name',r.name,'maxFloor',online_board_room_floor(r.snapshot),
  'parked',m.board_parked,'goal',r.recruit_goal,'floor',r.recruit_floor,
  'remaining',greatest(0,r.recruit_limit-(select count(*) from online_adventure_members a where a.room_id=r.id and a.finished_at is null)),
  'available',greatest(0,4-(select count(*) from online_adventure_members a where a.room_id=r.id and a.finished_at is null)),
  'recruiting',online_board_listing(r) is not null,'locked',r.password_hash is not null)
 into own_room from online_adventure_members m join online_adventure_rooms r on r.id=m.room_id
 where m.character_id=cid and (m.finished_at is null or m.board_parked) and r.creator=cid and r.status<>'abandoned';
 select jsonb_build_object('id',r.id,'name',r.name,'floor',m.floor,'maxFloor',online_board_room_floor(r.snapshot))
 into guest_room from online_adventure_members m join online_adventure_rooms r on r.id=m.room_id
 where m.character_id=cid and m.finished_at is null and r.creator<>cid and r.status<>'abandoned';
 select coalesce(jsonb_agg(q.info order by q.recruited_at desc),'[]')
 into listings from (
  select online_board_listing(r) info,r.recruited_at from online_adventure_rooms r
  where r.recruit_goal is not null and r.creator<>cid and r.status<>'abandoned'
  order by r.recruited_at desc
 ) q where q.info is not null;
 return jsonb_build_object('own',own_room,'guest',guest_room,'listings',listings);
end$function$;
revoke all on function public.online_adventure_board() from public,anon;
grant execute on function public.online_adventure_board() to authenticated;

-- Keep managed rooms out of the legacy lobby list, which is built on every world poll.
do $migration$
declare
 definition text:=pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure);
 hook text:=$old$from online_adventure_rooms r where r.status='active'),'[]'),$old$;
 close_guard text:=$old$where m.room_id=room.id and p.location='dungeon' and p.seen_at>now()-interval '3 seconds') then raise exception '全員が町へ戻ってから断念してください。'$old$;
begin
 if strpos(definition,hook)=0 or strpos(definition,close_guard)=0 then raise exception 'Adventure board hooks missing';end if;
 definition:=replace(definition,hook,$new$from online_adventure_rooms r where r.status='active' and not r.board_managed),'[]'),$new$);
 definition:=replace(definition,close_guard,$new$where m.room_id=room.id and m.finished_at is null and p.location='dungeon' and p.seen_at>now()-interval '3 seconds') then raise exception '探索中の仲間が町へ戻ると、この冒険を閉じられます。'$new$);
 definition:=replace(definition,'作成者だけが冒険を断念できます。','冒険を閉じられるのは部屋主だけです。');
 execute definition;
end$migration$;

alter function public.online_world(text,jsonb) rename to online_world_pre_board;
create function public.online_world(action text,payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $function$
declare
 uid uuid:=auth.uid();
 p online_presence;
 m online_adventure_members;
 r online_adventure_rooms;
 saved online_adventure_members;
 target_id uuid;
 goal text;
 floor_no int;
 vacancies int;
 occupied int;
 result jsonb;
begin
 if action='room_join' and exists(
  select 1 from online_adventure_rooms where id=(payload->>'room_id')::uuid and board_managed
 ) then action:='room_board_join';end if;
 if action not in ('room_board_create','room_board_recruit','room_board_join','room_board_leave','room_board_resume') then
  return online_world_pre_board(action,payload);
 end if;
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then raise exception 'ログインしてください。';end if;
 perform online_lock_action(action);
 select * into p from online_presence where user_id=uid;
 if p.character_id is null or p.location not in ('town','dungeon') then raise exception '町に入場してください。';end if;
 select * into m from online_adventure_members where character_id=p.character_id and finished_at is null;
 select a.* into saved from online_adventure_members a join online_adventure_rooms room on room.id=a.room_id
 where a.character_id=p.character_id and a.board_parked and room.creator=p.character_id and room.status<>'abandoned';

 if action='room_board_create' then
  if saved.id is not null then raise exception '保存中の冒険を再開してください。';end if;
  result:=online_world_pre_board('room_create',payload);
  update online_adventure_rooms set board_managed=true where id=(result#>>'{adventure,id}')::uuid;
  return result;
 elsif action='room_board_join' then
  if p.location<>'town' then raise exception '町から助っ人で参加できます。';end if;
  target_id:=(payload->>'room_id')::uuid;
  perform pg_advisory_xact_lock(hashtextextended('online-room:'||locked_id::text,0))
  from (select target_id locked_id union select m.room_id) rooms where locked_id is not null order by locked_id;
  select * into r from online_adventure_rooms where id=target_id for update;
  if not found or r.creator=p.character_id or online_board_listing(r) is null then raise exception '募集は終了しました。';end if;
  if r.password_hash is not null and (char_length(coalesce(payload->>'password',''))>64
   or r.password_hash<>sha256(convert_to(r.id::text||':'||coalesce(payload->>'password',''),'UTF8'))) then
   raise exception '合言葉が違います。';
  end if;
  if m.room_id=r.id then return online_world_pre_board('room_enter',jsonb_build_object('floor',r.recruit_floor));end if;
  if m.id is not null then
   if not exists(select 1 from online_adventure_rooms where id=m.room_id and creator=p.character_id)
    then raise exception '今の同行をやめてから参加してください。';end if;
   update online_adventure_members set board_parked=true,finished_at=clock_timestamp() where id=m.id;
  end if;
  insert into online_adventure_members(room_id,character_id,floor)
  values(r.id,p.character_id,r.recruit_floor)
  on conflict(room_id,character_id) do update set finished_at=null,joined_at=clock_timestamp(),rail_trip=null;
  return online_world_pre_board('room_enter',jsonb_build_object('floor',r.recruit_floor));
 elsif action='room_board_leave' then
  if m.id is null or exists(select 1 from online_adventure_rooms where id=m.room_id and creator=p.character_id) then
   raise exception '同行中の冒険がありません。';
  end if;
  if p.location='dungeon' then perform online_world_pre_board('room_return','{}');end if;
  update online_adventure_members set finished_at=clock_timestamp(),rail_trip=null where id=m.id;
  if saved.id is not null then update online_adventure_members set board_parked=false,finished_at=null where id=saved.id;end if;
  return online_world_pre_board('poll','{}');
 elsif action='room_board_resume' then
  if p.location<>'town' then raise exception '町から自分の冒険を再開してください。';end if;
  if m.id is null and saved.id is not null then
   perform pg_advisory_xact_lock(hashtextextended('online-room:'||saved.room_id::text,0));
   update online_adventure_members set board_parked=false,finished_at=null where id=saved.id returning * into m;
  end if;
  if m.id is null or not exists(select 1 from online_adventure_rooms where id=m.room_id and creator=p.character_id) then
   raise exception '今の同行をやめてから再開してください。';
  end if;
  return online_world_pre_board('room_enter',payload);
 end if;

 -- Only the host can publish or close a recruitment.
 if m.id is null then raise exception '先に自分の冒険を始めてください。';end if;
 perform pg_advisory_xact_lock(hashtextextended('online-room:'||m.room_id::text,0));
 select * into r from online_adventure_rooms where id=m.room_id and creator=p.character_id and status<>'abandoned' for update;
 if not found then raise exception '募集を操作できるのは部屋主だけです。';end if;
 goal:=payload->>'goal';
 if goal is null then
  update online_adventure_rooms set board_managed=true,recruit_goal=null,recruit_floor=null,recruit_limit=null,recruited_at=null where id=r.id;
 else
  floor_no:=(payload->>'floor')::int;
  vacancies:=(payload->>'vacancies')::int;
  select count(*) into occupied from online_adventure_members where room_id=r.id and finished_at is null;
  if goal not in ('explore','treasure','boss') or floor_no is null or floor_no not between 1 and least(2,online_board_room_floor(r.snapshot))
   or vacancies is null or vacancies not between 1 and (4-occupied) then raise exception '階層・募集人数を確認してください。';end if;
  update online_adventure_rooms set board_managed=true,recruit_goal=goal,recruit_floor=floor_no,
   recruit_limit=occupied+vacancies,recruited_at=clock_timestamp() where id=r.id;
 end if;
 return online_world_pre_board('poll','{}');
end$function$;
revoke all on function public.online_world_pre_board(text,jsonb) from public,anon,authenticated;
revoke all on function public.online_world(text,jsonb) from public,anon;
grant execute on function public.online_world(text,jsonb) to authenticated;
notify pgrst,'reload schema';

commit;
