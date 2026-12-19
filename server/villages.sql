begin;
alter table zero_towns add column if not exists resident uuid unique references online_characters(id) on delete cascade,
 add column if not exists access text default 'private' not null,
 add column if not exists offline boolean not null default false,
 add column if not exists capacity int not null default 10 check(capacity between 1 and 10),
 add column if not exists intro text not null default '',
 add column if not exists facilities boolean not null default true,
 add column if not exists levels jsonb not null default '{}',
 add column if not exists interior jsonb not null default '{}',
 add column if not exists music text,
 add column if not exists decor jsonb not null default '{}';
alter table zero_towns add column if not exists proceeds bigint not null default 0,add column if not exists visits bigint not null default 0;
create table if not exists zero_ledger (village uuid references zero_towns on delete cascade, who text, event text, amount bigint, stamp timestamptz default now());
create index if not exists zero_ledger_recent on zero_ledger(village,stamp desc);
create table if not exists zero_bans(village uuid references zero_towns on delete cascade, account uuid references auth.users on delete cascade, label text,primary key(village,account));
create table if not exists zero_stars (account uuid references auth.users on delete cascade, village uuid references zero_towns on delete cascade,primary key(account,village));
create table if not exists zero_invites(id uuid primary key default gen_random_uuid(),sender uuid references online_characters on delete cascade,recipient uuid references online_characters on delete cascade,kind text,destination uuid,expires timestamptz, unique(sender,recipient));
create index if not exists zero_invite_target on zero_invites(recipient,expires);
create or replace function zero_friendly(u uuid,v uuid) returns boolean language sql stable security definer set search_path=public as $$
 select exists(select from online_friendships where status='accepted' and ((requester=u and recipient=v) or (requester=v and recipient=u)))
$$;
revoke all on function zero_friendly from public;
create or replace function zero_lobby(mode text,target text default '') returns jsonb language plpgsql security definer set search_path=public as $$
declare u uuid:=auth.uid(); r zero_towns; cid uuid; pwd text:=coalesce(current_setting('zero.town_secret',true),''); owner_here boolean; n int;
begin
 if u is null then raise exception '要ログイン';end if;
 if mode='current' then
 select * into r from zero_towns where id=zero_here();
 return (select jsonb_build_object('id',r.id,'host',r.owner_id=u,'race',c.race,'interior',r.interior,'music',r.music,'title',r.title,'intro',r.intro,'access',r.access,'offline',r.offline,'capacity',r.capacity,'facilities',r.facilities,'levels',r.levels,'decor',r.decor,'resident',r.resident,'visits',r.visits,'proceeds',case when r.owner_id=u then r.proceeds end,'storage',300+50*coalesce((select (levels->>'warehouse')::int-1 from zero_towns where resident=coalesce(nullif(current_setting('zero.character',true),'')::uuid,(select character_id from online_presence where user_id=u))),0),'locked',r.passhash is not null) from online_characters c where c.id=r.resident);
 elsif mode='list' then
 return coalesce((select jsonb_agg(q order by q.star desc,q.members desc) from (
 select z.id,z.title,z.intro,c.name as host,c.race,z.capacity,z.access='key' locked,g.members,
 exists(select from zero_stars where account=u and village=z.id) star,zero_friendly(u,z.owner_id) friend
 from zero_towns z join online_characters c on c.id=z.resident
 cross join lateral (select count(*) members,bool_or(user_id=z.owner_id) present from zero_guests where town=z.id and seen>now()-interval '90 seconds') g
 where z.owner_id<>u and not exists(select from zero_bans where village=z.id and account=u) and (z.offline or g.present) and (z.access in ('public','key') or z.access='friends' and zero_friendly(u,z.owner_id))
 )q),'[]');
 end if;
 perform pg_advisory_xact_lock(hashtextextended('zero-town-membership',0));
 delete from zero_guests where seen<now()-interval '90 seconds' or (user_id=u and mode='leave');
 if mode='leave' then return '{}';end if;
 select id into cid from online_characters where user_id=u and id=current_setting('zero.character',true)::uuid;
 if cid is null then raise exception '要ログイン';end if;
 if mode in ('solo','public') then
 insert into zero_towns(owner_id,resident,kind,title,access) values(u,cid,'solo',(select name||'の村' from online_characters where id=cid),'private')
 on conflict(resident) do nothing;
 select * into r from zero_towns where resident=cid for update;
 elsif mode='join' then
 select * into r from zero_towns where id=target::uuid and resident is not null for update;
 if not found or r.owner_id=u or exists(select from zero_bans where village=r.id and account=u) then raise exception '入場できません。';end if;
 select count(*),coalesce(bool_or(user_id=r.owner_id),false) into n,owner_here from zero_guests where town=r.id and user_id<>u;
 if n>=r.capacity then raise exception '満員です。';end if;
 if not r.offline and not owner_here then raise exception '入場できません。';end if;
 if not exists(select from zero_invites where sender=r.resident and recipient=cid and kind='village' and destination=r.id and expires>now()) then
 if r.access='private' or r.access='friends' and not zero_friendly(u,r.owner_id) then raise exception '入場できません。';end if;
 if r.access='key' and crypt(encode(sha256(convert_to(pwd,'UTF8')),'hex'),r.passhash) is distinct from r.passhash then raise exception 'パスワードが違います。';end if;
 end if;
 if r.id is distinct from zero_here() then
 update zero_towns set visits=visits+1 where id=r.id;
 insert into zero_ledger values(r.id,(select name from online_characters where id=cid),'visit',0,now());
 end if;
 delete from zero_invites where recipient=cid and destination=r.id;
 else raise exception '入場できません。';end if;
 if r.owner_id=u and (select count(*) from zero_guests where town=r.id and user_id<>u)>=r.capacity then raise exception '満員です。';end if;
 insert into zero_guests(user_id,town) values(u,r.id) on conflict(user_id) do update set town=r.id,seen=now(),entered=now();
 return zero_lobby('current');
end $$;
create or replace function zero_village(op text,p jsonb) returns jsonb language plpgsql security definer set search_path=public as $$
declare u uuid:=auth.uid(); cid uuid; r zero_towns; dest uuid; other uuid; k text:=p->>'key'; lv int; price int;
begin
 if u is null then raise exception '要ログイン';end if;
 if op='star' then
 insert into zero_stars values(u,(p->>'id')::uuid) on conflict do nothing;
 if not found then delete from zero_stars where account=u and village=(p->>'id')::uuid;end if;
 return '{}';end if;
 select character_id into cid from online_presence where user_id=u;
 if cid is null then raise exception '要ログイン';end if;
 if op='inbox' then
 if zero_here()=u and exists(select from online_presence where user_id=u and location='town') then return '{"departed":true}';end if;
 return (select jsonb_build_object('id',i.id,'kind',i.kind,'target',destination,'name',c.name,'ms',extract(epoch from expires-clock_timestamp())*1000) from zero_invites i join online_characters c on c.id=i.sender where recipient=cid and expires>now() order by expires limit 1);
 elsif op='dismiss' then delete from zero_invites where recipient=cid and id=(p->>'id')::uuid;return '{}';
 elsif op='invite' then
 select id into other from online_characters where name=p->>'name' and user_id<>u and (zero_friendly(u,user_id) or exists(select from online_guild_members a join online_guild_members b using(guild_id) where a.character_id=cid and b.character_id=online_characters.id));
 if other is null then raise exception '招待できません。';end if;
 if k='village' then select id into dest from zero_towns where resident=cid and id=zero_here();
 elsif k='dungeon' then select room_id into dest from online_adventure_members where exists(select from online_adventure_rooms a where a.id=room_id and a.creator=cid and a.board_managed) and character_id=cid and finished_at is null and exists(select from online_presence where user_id=u and location='dungeon') order by joined_at desc limit 1;end if;
 if dest is null then raise exception '招待できません。';end if;
 delete from zero_invites where sender=cid and expires<=now();
 insert into zero_invites(sender,recipient,kind,destination,expires) values(cid,other,k,dest,now()+interval '30 seconds');
 return '{}';end if;
 select * into r from zero_towns where id=zero_here() and resident=cid and owner_id=u for update;
 if not found then raise exception '自分の村で操作してください。';end if;
 if op='visitors' then
 return jsonb_build_object('blocked',coalesce((select jsonb_agg(jsonb_build_object('label',label,'id',account)) from zero_bans where village=r.id),'[]'),
 'guests',coalesce((select jsonb_agg(jsonb_build_object('label',c.name,'id',g.user_id)) from zero_guests g join online_presence pr on pr.user_id=g.user_id join online_characters c on c.id=pr.character_id where g.town=r.id and g.user_id<>u and g.seen>now()-interval '90 seconds'),'[]'));
 elsif op='unblock' then
 delete from zero_bans where village=r.id and account=(p->>'id')::uuid;
 elsif op in ('kick','block') then
 other:=(p->>'id')::uuid;
 delete from zero_guests where town=r.id and user_id=other and user_id<>u;
 if not found then raise exception '入場できません。';end if;
 if op='block' then
 insert into zero_bans select r.id,other,c.name from online_presence pr join online_characters c on c.id=pr.character_id where pr.user_id=other on conflict do nothing;
 end if;
 delete from zero_invites where sender=cid and destination=r.id and recipient in (select id from online_characters where user_id=other);
 elsif op='place' then
 lv:=coalesce((r.levels->>'house')::int,1);
 if k is null or k not in ('none','tea','stool','couch','chair','hearth','library','telescope','globe','fish','bonsai','fern','fountain','lamp','harp','cake','dragon') or p->>'slot' is null or (p->>'slot')::int not between 0 and 99 or (p->>'slot')::int%10>=5+lv or (p->>'slot')::int/10>=3+lv then raise exception '入力内容を確認してください。';end if;
 update zero_towns set interior=coalesce((select jsonb_object_agg(key,value) from jsonb_each_text(r.interior) where value<>k and key<>p->>'slot'),'{}')||case when k='none' then '{}'::jsonb else jsonb_build_object(((p->>'slot')::int)::text,k) end where id=r.id;
 elsif op='shop' then
 if r.levels ? 'shop' then raise exception '購入済みです。';end if;
 update online_characters set gold=gold-10000 where id=cid and gold>=10000;
 if not found then raise exception 'ゴールドが足りません。';end if;
 update zero_towns set levels=levels||jsonb_build_object('shop',1) where id=r.id;
 elsif op='records' then
 return coalesce((select jsonb_agg(t) from (select who,event,amount,stamp from zero_ledger where village=r.id order by stamp desc limit 40)t),'[]');
 elsif op='collect' then
 if r.proceeds>0 then
 update online_characters set gold=gold+r.proceeds where id=cid and gold+r.proceeds<=2000000000;
 if not found then raise exception '所持金の上限です。';end if;
 update zero_towns set proceeds=0 where id=r.id;
 insert into zero_ledger values(r.id,'','collect',r.proceeds,now());
 end if;
 elsif op='decorate' then
 if k not in ('flowers','lamp','banner','tree','none') or (p->>'slot')::int not between 0 and 7 then raise exception '入力内容を確認してください。';end if;
 update zero_towns set decor=decor||jsonb_build_object(((p->>'slot')::int)::text,k) where id=r.id;
 elsif op='save' then
 if p->>'access' not in ('public','private','friends','key') or length(p->>'title')>24 or length(p->>'intro')>80 or length(p->>'password')>64 or (p->>'access'='key' and coalesce(p->>'password','')='' and r.passhash is null) then raise exception '入力内容を確認してください。';end if;
 if (p->>'capacity')::int<(select count(*) from zero_guests where town=r.id and seen>now()-interval '90 seconds') then raise exception '満員です。';end if;
 update zero_towns set music=case when p->>'music' in ('human','drake','lunar','prism','shade') then p->>'music' end,title=coalesce(nullif(trim(p->>'title'),''),r.title),intro=p->>'intro',access=p->>'access',capacity=(p->>'capacity')::int,offline=(p->>'offline')::boolean,facilities=(p->>'facilities')::boolean,
 passhash=case when p->>'access'='key' then case when coalesce(p->>'password','')='' then r.passhash else crypt(encode(sha256(convert_to(p->>'password','UTF8')),'hex'),gen_salt('bf',10)) end end where id=r.id;
 elsif op='upgrade' then
 if k is null or k not in ('house','smith','barber','market','warehouse') then raise exception '入力内容を確認してください。';end if;
 lv:=coalesce((r.levels->>k)::int,1);price:=50000*lv;
 if lv>=5 or lv is distinct from (p->>'level')::int then raise exception '強化できません。';end if;
 update online_characters set gold=gold-price where id=cid and gold>=price;
 if not found then raise exception 'ゴールドが足りません。';end if;
 update zero_towns set levels=levels||jsonb_build_object(k,lv+1) where id=r.id;
 end if;
 return zero_lobby('current');
end $$;
revoke all on function zero_village from public;
grant execute on function zero_village to authenticated;
-- Invitations are scoped to the playing character and to the current dungeon host.
do $upgrade$
declare d text;
begin
 select pg_get_functiondef(oid) into d from pg_proc where proname='online_world_pre_placed_panels' and pronamespace='public'::regnamespace;
 if strpos(d,'zero_invites')=0 then
 d:=replace(d,'if not found or r.creator=p.character_id or online_board_listing(r) is null then', $code$
  if not found then raise exception '募集は終了しました。';end if;
  if exists(select from zero_invites where recipient=p.character_id and sender=r.creator and destination=r.id and kind='dungeon' and expires>clock_timestamp()) then
   select m2.floor into r.recruit_floor from online_adventure_members m2 join online_presence p2 on p2.character_id=m2.character_id
   where m2.room_id=r.id and m2.character_id=r.creator and m2.finished_at is null and p2.location='dungeon';
   if not found then raise exception '募集は終了しました。';end if;
   perform set_config('zero.accepted_invite',p.character_id::text,true);
   r.recruit_goal:='explore';r.recruit_limit:=4;r.password_hash:=null;
   delete from zero_invites where recipient=p.character_id and destination=r.id;
  end if;
  if r.creator=p.character_id or online_board_listing(r) is null then $code$);
 if strpos(d,'zero_invites')=0 then raise exception 'invite hook';end if;
 execute d;
 end if;
 for d in select pg_get_functiondef(oid) from pg_proc where proname in ('online_world_pre_board','online_world_v7') and pronamespace='public'::regnamespace loop
 if strpos(d,'zero.accepted_invite')=0 then
 execute replace(d,'abs(p.x-13)+abs(p.y-9)>3','(abs(p.x-13)+abs(p.y-9)>3 and current_setting(''zero.accepted_invite'',true) is distinct from p.character_id::text)');
 end if;
 end loop;
 select pg_get_functiondef(oid) into d from pg_proc where proname='online_enforce_inventory_capacity' and pronamespace='public'::regnamespace;
 if strpos(d,'pieces>300')>0 then
 d:=replace(d,'pieces>300','pieces>300+50*coalesce((select (levels->>''warehouse'')::int-1 from zero_towns where resident=new.id),0)');
 execute replace(d,'倉庫の装備上限は300個です。','倉庫の装備上限です。');
 end if;
 select pg_get_functiondef(oid) into d from pg_proc where proname='online_town_commerce' and pronamespace='public'::regnamespace;
 if strpos(d,'''residentListings''')>0 and strpos(d,'z.levels')=0 then
 execute replace(d,'where z.id=zero_here() and ml.status','where z.id=zero_here() and z.levels ? ''shop'' and ml.status');
 elsif strpos(d,'''residentListings''')=0 then
 d:=replace(d,'''total'',(select count(*)from online_market_listings', $code$'residentListings',coalesce((select jsonb_agg(jsonb_build_object('id',ml.id,'seller_id',ml.seller_id,'seller_name',c2.name,'category',category,'item_key',item_key,'item_state',item_state,'price',ml.price,'mine',seller_user_id=uid)) from online_market_listings ml join online_characters c2 on c2.id=ml.seller_id join zero_towns z on z.resident=ml.seller_id where z.id=zero_here() and z.levels ? 'shop' and ml.status='active'),'[]'),'total',(select count(*)from online_market_listings$code$);
 execute d;
 end if;
end $upgrade$;
create or replace function zero_service_allowed() returns boolean language sql stable security definer set search_path=public as $$
 select not exists(select from zero_towns where id=zero_here() and owner_id<>auth.uid() and not facilities)
$$;
revoke all on function zero_service_allowed from public;
grant execute on function zero_service_allowed to authenticated;
create or replace function zero_facility_fee() returns trigger language plpgsql security definer set search_path=public as $$
declare r zero_towns; fee bigint; a text:=current_setting('zero.purchase',true);
begin
 if new.gold>=old.gold or coalesce(a,'')='' or new.user_id<>auth.uid() then return new;end if;
 select * into r from zero_towns where id=zero_here() and owner_id<>auth.uid() for update;
 if not found then return new;end if;
 if not r.facilities then raise exception '施設は利用できません。';end if;
 fee:=floor((old.gold-new.gold)::numeric*coalesce((r.levels->>'market')::int,1)/100);
 if fee>0 then
 update zero_towns set proceeds=proceeds+fee where id=r.id;
 insert into zero_ledger values(r.id,new.name,a,fee,now());
 end if;
 return new;
end $$;
drop trigger if exists village_income on online_characters;
create trigger village_income after update of gold on online_characters for each row when(new.gold<old.gold) execute function zero_facility_fee();
commit;