begin;
-- Store only normalized 96x96 RGBA pixels. No image files, HTML or external URLs.
alter table public.online_guilds add column crest uuid unique, add column pixels bytea,
 add constraint clan_pixels check ((crest is null) = (pixels is null) and octet_length(pixels)=36864);
create table public.online_crest_reports(
 crest uuid references public.online_guilds(crest) on update cascade on delete cascade,
 reporter uuid references auth.users(id) on delete cascade,
 reported_at timestamptz not null default now(), primary key(crest,reporter));
alter table public.online_crest_reports enable row level security;
revoke all on public.online_crest_reports from public,anon,authenticated;

-- A preset replaces the custom flag. Never attach old reports to a new design.
create function public.online_crest_reset() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 if old.crest is not null then delete from online_crest_reports where crest=old.crest; end if;
 return new;
end $$;
create trigger reset_reports before update of crest on public.online_guilds
 for each row execute function public.online_crest_reset();

create function public.online_crest(action text,payload jsonb) returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare cid uuid:=(payload->>'crest')::uuid; img bytea; result jsonb; uid uuid:=auth.uid();
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then raise exception 'ログインしてください。';end if;
 if action='crest_set' then
  if length(payload->>'pixels') is distinct from 49152 then raise exception '画像を確認してください。';end if;
  img:=decode(payload->>'pixels','base64');
  if octet_length(img)<>36864 then raise exception '画像を確認してください。';end if;
  update online_guilds g set crest=gen_random_uuid(),pixels=img
   from online_presence p join online_characters c on c.id=p.character_id
   where p.user_id=uid and c.user_id=uid and g.owner_character_id=c.id and g.id=(payload->>'guild')::uuid
   returning g.crest into cid;
  if not found then raise exception 'クランマスターだけが旗を変更できます。';end if;
  return jsonb_build_object('crest',cid);
 elsif action='crest_get' then
  select pixels into img from online_guilds where crest=cid;
  return jsonb_build_object('pixels',translate(encode(img,'base64'),chr(10),''));
 elsif action='crest_report' then
  perform 1 from online_guilds where crest=cid for key share;
  if not found then raise exception '旗が変更されました。';end if;
  insert into online_crest_reports values(cid,uid,now()) on conflict do nothing;
 elsif not coalesce((select super_account from online_profiles where user_id=uid),false) then
  raise exception '管理権限が必要です。';
 elsif action='admin_crest_list' then
  select jsonb_agg(item) into result from (
   select g.crest,g.name,count(r.reporter) as reports from online_guilds g left join online_crest_reports r using(crest)
   where g.crest is not null group by g.id order by count(r.reporter) desc,g.id limit 20 offset greatest(0,(payload->>'offset')::int)
  ) item;
  return coalesce(result,'[]');
 elsif action='admin_crest_remove' then
  update online_guilds set pixels=null,crest=null where crest=cid;
  if not found then raise exception '旗が変更されました。';end if;
 elsif action='admin_crest_dismiss' then
  delete from online_crest_reports where crest=cid;
 else raise exception 'Unknown crest action';
 end if;
 return '{}'::jsonb;
end $$;
revoke all on function public.online_crest(text,jsonb), public.online_crest_reset() from public,anon,authenticated;

-- Preserve existing gateway routes and grants. Only the UUID travels with motion snapshots.
do $patch$
declare f record; def text; patched int:=0;
begin
 for f in select oid,proname,prosrc from pg_proc where pronamespace='public'::regnamespace and prokind='f'
 and (proname in ('online_inbox','online_guild_state','online_social_inspection','online_town_live')
 or prosrc like '%update online_guilds set flag=chosen%') loop
  def:=pg_get_functiondef(f.oid);
  if f.proname='online_inbox' then
   def:=replace(def,'if action in (''send'',''admin_send'',''admin_save'') then',
    $q$if action ~ '^(admin_)?crest_' then return online_crest(action,payload); end if;
    if action in ('send','admin_send','admin_save') then$q$);
  elsif f.proname='online_guild_state' then
   def:=replace(def,'''id'',own.id','''crest'',own.crest,''id'',own.id');
  elsif f.proname='online_social_inspection' then
   def:=replace(def,'''id'',targetguild.id','''crest'',targetguild.crest,''id'',targetguild.id');
  else
   def:=replace(def,'''guild_flag'',g.flag','''guild_crest'',g.crest,''guild_flag'',g.flag');
   def:=replace(def,'update online_guilds set flag=chosen','update online_guilds set flag=chosen,crest=null,pixels=null');
  end if;
  if def=pg_get_functiondef(f.oid) then raise exception 'Missing crest hook %',f.proname;end if;
  execute def;
  patched:=patched+1;
 end loop;
 if patched<>5 then raise exception 'Expected five crest hooks, got %',patched;end if;
end $patch$;
commit;
