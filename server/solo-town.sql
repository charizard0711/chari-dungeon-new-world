-- Existing Aquabelle installations only.
begin;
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

commit;
