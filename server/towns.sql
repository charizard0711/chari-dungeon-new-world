-- Installed only on the isolated ZERO server. Existing market, guilds and friends stay global.
begin;
create table zero_towns (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users,
 kind text not null check(kind in ('public','invite','solo')),
 code text unique default upper(left(replace(gen_random_uuid()::text,'-',''),10)),
 created_at timestamptz not null default now()
);
create table zero_guests (
 user_id uuid primary key references auth.users, town uuid not null references zero_towns on delete cascade,
 seen timestamptz not null default clock_timestamp()
);
create index on zero_guests(town,seen);
create function zero_here(u uuid default auth.uid()) returns uuid language sql stable security definer set search_path=public as $$
 select coalesce((select town from zero_guests where user_id=u and seen>now()-interval '90 seconds'),u)
$$;
create function zero_lobby(mode text, target text default '') returns jsonb language plpgsql security definer set search_path=public as $$
declare u uuid:=auth.uid(); r zero_towns; n int;
begin
 if u is null then raise exception '要ログイン'; end if;
 if mode='list' then
 return coalesce((select jsonb_agg(t) from (
  select z.id,coalesce(c.name,'冒険者') as host,count(*) as members
  from zero_towns z join zero_guests g on g.town=z.id and g.seen>now()-interval '90 seconds'
  join zero_guests h on h.user_id=z.owner_id and h.town=z.id and h.seen>now()-interval '90 seconds'
  join online_presence p on p.user_id=z.owner_id and p.location='town' and p.seen_at>now()-interval '20 seconds'
  join online_characters c on c.id=p.character_id
  where z.kind='public' and z.owner_id<>u group by z.id,c.name having count(*)<4 order by z.created_at desc limit 60)t),'[]');
 end if;
 if mode='current' then
  select * into r from zero_towns where id=zero_here();
  return jsonb_build_object('kind',coalesce(r.kind,'solo'),'code',case when r.kind='invite' and r.owner_id=u then r.code end);
 end if;
 perform pg_advisory_xact_lock(hashtextextended('town-user:'||u,0));
 if mode in ('public','invite','solo') then
  delete from zero_towns z where z.owner_id=u and not exists
    (select from zero_guests g where g.town=z.id and g.user_id<>u and g.seen>now()-interval '90 seconds');
  insert into zero_towns(owner_id,kind) values(u,mode) returning * into r;
 elsif mode in ('join','code') then
  select * into r from zero_towns where (mode='join' and kind='public' and id::text=target)
    or (mode='code' and kind='invite' and code=upper(trim(target))) for update;
  if not found or not exists(select from zero_guests g join online_presence p using(user_id)
    where g.user_id=r.owner_id and g.town=r.id and g.seen>now()-interval '90 seconds' and p.location='town' and p.seen_at>now()-interval '20 seconds')
    then raise exception '町が見つかりません。招待コードとホストの接続を確認してください。';end if;
  select count(*) into n from zero_guests where town=r.id and user_id<>u and seen>now()-interval '90 seconds';
  if n>=4 then raise exception '満員です。別の町を選んでください。';end if;
 else raise exception '不明な入場方法です。';end if;
 insert into zero_guests(user_id,town) values(u,r.id) on conflict(user_id) do update set town=excluded.town,seen=clock_timestamp();
 return zero_lobby('current');
end $$;
create function zero_channel() returns uuid language sql stable security definer set search_path=public as $$
 select coalesce((select m.room_id from online_presence p join online_adventure_members m on m.character_id=p.character_id
 where p.user_id=auth.uid() and m.finished_at is null and p.location='dungeon' order by m.joined_at desc limit 1),zero_here())
$$;
revoke all on function zero_channel() from public;
alter table online_messages add column zero_room uuid default zero_channel();
alter table online_training_hits add column zero_room uuid default zero_here();
alter table online_ground_items add column zero_room uuid default zero_here();
create index on online_ground_items(zero_room);
create index on online_messages(zero_room,id);
create index on online_training_hits(zero_room,id);
create view zero_local_presence as select * from online_presence p where p.location='town' and zero_here(p.user_id)=zero_here();
create view zero_local_messages as select id,name,message,character_id,user_id,created_at from online_messages where zero_room=zero_channel();
create view zero_local_hits as select * from online_training_hits where zero_room=zero_here();
create view zero_local_drops as select * from online_ground_items where zero_room=zero_here();
do $$
declare f record; s text;
begin
 for f in select proname,pg_get_functiondef(oid) as def from pg_proc where pronamespace='public'::regnamespace and proname in
 ('online_town_live','online_world_core','online_free_town_tile','online_town_drops','online_world_equipment','online_world_social') loop
 s:=regexp_replace(f.def,'from (public\.)?online_presence (other|pres|p) ','from public.zero_local_presence \2 ','gi');
 s:=regexp_replace(s,'from (public\.)?online_ground_items(\s+)where (id=\(payload|expires_at)','from public.zero_local_drops\2where \3','gi');
 s:=regexp_replace(s,'from (public\.)?online_messages(\s+)(order by|where id>)','from public.zero_local_messages\2\3','gi');
 s:=regexp_replace(s,'from (public\.)?online_training_hits (h order by|where id>)','from public.zero_local_hits \2','gi');
 if s=f.def then raise exception 'scope not applied to %',f.proname;end if;
 execute s;
 end loop;
end $$;
revoke all on zero_towns,zero_guests,zero_local_presence,zero_local_messages,zero_local_hits,zero_local_drops from public,anon,authenticated;
revoke all on function zero_lobby(text,text),zero_here(uuid) from public;
grant execute on function zero_lobby(text,text) to authenticated;
create function zero_touch() returns void language sql security definer set search_path=public as $$
 update zero_guests set seen=clock_timestamp() where user_id=auth.uid() and seen between now()-interval '90 seconds' and now()-interval '12 seconds'
$$;
revoke all on function zero_touch() from public;
grant execute on function zero_touch() to authenticated;
commit;
