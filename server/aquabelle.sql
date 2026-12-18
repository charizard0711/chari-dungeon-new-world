begin;
create extension if not exists pgcrypto;
alter table zero_towns add column if not exists title text not null default '', add column if not exists passhash text;
alter table zero_guests add column if not exists entered timestamptz not null default clock_timestamp();
alter table zero_towns alter column code drop default;

create or replace function zero_lobby(mode text,target text default '') returns jsonb language plpgsql security definer set search_path=public as $$
declare u uuid:=auth.uid(); r zero_towns; pw text:=coalesce(current_setting('zero.town_secret',true),'');
 label text:=trim(coalesce(current_setting('zero.town_label',true),''));
begin
 if u is null then raise exception '要ログイン'; end if;
 if mode='current' then
  select * into r from zero_towns where id=zero_here();
  return jsonb_build_object('id',r.id,'host',r.owner_id=u,'title',r.title,'locked',r.passhash is not null);
 end if;
 if mode not in ('solo','public','join','list','leave') then raise exception '町を選び直してください。';end if;
 if char_length(label)>24 or label~'[[:cntrl:]]' or char_length(pw)>64 then raise exception '町の名前は24文字、パスワードは64文字までです。';end if;
 if pw<>'' then pw:=encode(sha256(convert_to(pw,'UTF8')),'hex');end if;
 perform pg_advisory_xact_lock(hashtextextended('zero-town-membership',0));
 delete from zero_guests where seen<clock_timestamp()-interval '90 seconds' or (mode='leave' and user_id=u);
 if mode='solo' then
  insert into zero_towns(owner_id,kind) values(u,'solo') returning * into r;
 elsif mode='public' then
  insert into zero_towns(owner_id,kind,title,passhash) values(u,'public',label,case when pw<>'' then crypt(pw,gen_salt('bf',10)) end) returning * into r;
 elsif mode='join' then
  select * into r from zero_towns where id::text=target and kind='public' for update;
  if not found or not exists(select from zero_guests where town=r.id) then raise exception '町が見つかりません。';end if;
  if (select count(*) from zero_guests where town=r.id and user_id<>u)>=4 then raise exception '満員です。';end if;
  if r.passhash is not null and crypt(pw,r.passhash)<>r.passhash then raise exception 'パスワードが違います。';end if;
 end if;
 if r.id is not null then
  insert into zero_guests(user_id,town) values(u,r.id) on conflict(user_id) do update set town=excluded.town,seen=clock_timestamp(),entered=case when zero_guests.town=excluded.town then zero_guests.entered else clock_timestamp() end;
 end if;
 delete from zero_towns z where not exists(select from zero_guests where town=z.id);
 update zero_towns z set owner_id=(select user_id from zero_guests where town=z.id order by entered,user_id limit 1)
 where not exists(select from zero_guests where town=z.id and user_id=z.owner_id);
 if mode='list' then
  return coalesce((select jsonb_agg(t) from (
   select z.id,z.title,z.passhash is not null as locked,coalesce(c.name,'冒険者') as host,count(*) as members
   from zero_towns z join zero_guests g on g.town=z.id
   left join online_presence p on p.user_id=z.owner_id left join online_characters c on c.id=p.character_id
   where z.kind='public' and z.id<>zero_here() group by z.id,c.name having count(*)<4 order by z.created_at desc
  ) t),'[]');
 end if;
 return zero_lobby('current');
end $$;

create or replace function public.online_town_blocked(x integer,y integer) returns boolean language sql immutable as $$
 select coalesce(substr((array[
 '0001100000011111000000000','1111111111110011111111100','0011111111111111111111110',
 '0000000000111111000000000','0000000000001100000000000','0000000000001100000000000',
 '1000001000011110100100000','1111011111111111101111111','1111111111111111111111111',
 '0000000000001100000000000'])[y-7],x+1,1)<>'1',true)
$$;
do $$
declare f record; s text;
begin
 for f in select proname,pg_get_functiondef(oid) as def from pg_proc where pronamespace='public'::regnamespace and proname like 'online_%' and prokind='f' loop
 s:=f.def;
 if f.proname='online_free_town_tile' then
  s:=replace(replace(s,'generate_series(-35,59)','generate_series(0,24)'),'generate_series(-35,53)','generate_series(8,17)');
 end if;
 s:=replace(s,'nx=8 and ny=9','nx=5 and ny=8');
 s:=replace(s,'tile_x=8 and tile_y=9','tile_x=5 and tile_y=8');
 s:=replace(s,'dx:=8-r.x;dy:=9-r.y','dx:=5-r.x;dy:=8-r.y');
 s:=replace(s,'online_free_town_tile(12,14,uid)','online_free_town_tile(12,10,uid)');
 s:=replace(s,'abs(r.x-18)+abs(r.y-4)','abs(r.x-4)+abs(r.y-15)');
 s:=replace(s,'abs(r.x-2)+abs(r.y-13)','abs(r.x-20)+abs(r.y-14)');
 s:=replace(s,'abs(p.x-22)+abs(p.y-7)','abs(p.x-22)+abs(p.y-8)');
 s:=replace(s,'abs(p.x-17)+abs(p.y-18)','abs(p.x-17)+abs(p.y-17)');
 s:=replace(s,'abs(pres.x-7)+abs(pres.y-18)','abs(pres.x-7)+abs(pres.y-17)');
 s:=replace(s,'abs(x-9)+abs(y+19)','abs(x-2)+abs(y-17)');
 s:=replace(s,'p.y<4 or abs(p.x-3)+abs(p.y-3)','p.y<8 or abs(p.x-3)+abs(p.y-7)');
 s:=replace(s,'online_free_town_tile(3,4,uid)','online_free_town_tile(3,8,uid)');
 s:=replace(s,'abs(p.x-3)+abs(p.y-9)','abs(p.x-13)+abs(p.y-9)');
 s:=replace(s,'町の冒険掲示板','冒険のクリスタル');
 s:=replace(s,'when ''guide'' then 16 when ''merchant'' then 18','when ''guide'' then 17 when ''merchant'' then 4');
 s:=replace(s,'when ''guide'' then 11 when ''merchant'' then 4','when ''guide'' then 15 when ''merchant'' then 15');
 s:=replace(s,'abs(r.x-22)+abs(r.y-3)>2 or r.y<3','abs(r.x-22)+abs(r.y-17)>2');
 if f.proname='online_world_warehouse' then
  s:=replace(s,'abs(x-22)+abs(y-4)','abs(x-22)+abs(y-16)');
  s:=replace(s,'from public.online_presence p where p.user_id<>uid','from public.zero_local_presence p where p.user_id<>uid');
 end if;
 if s<>f.def then execute s;end if;
 end loop;
end $$;
commit;
