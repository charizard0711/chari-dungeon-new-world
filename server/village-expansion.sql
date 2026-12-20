begin;
alter table zero_towns add column if not exists shops jsonb not null default '{}';
-- Preserve facilities that were explicitly upgraded/purchased. Unpurchased
-- starter facilities are no longer automatically installed in a new village.
update zero_towns set shops=shops
 ||case when coalesce((levels->>'smith')::int,1)>1 then '{"0":"smith"}'::jsonb else '{}' end
 ||case when coalesce((levels->>'barber')::int,1)>1 then '{"1":"barber"}'::jsonb else '{}' end
 ||case when levels?'shop' then '{"3":"resident"}'::jsonb else '{}' end
 where not shops<>'{}' and not levels?'shopLayoutV2';
update zero_towns set levels=levels||'{"shopLayoutV2":1}' where not levels?'shopLayoutV2';

do $patch$ declare d text;begin
 d:=pg_get_functiondef('zero_lobby(text,text)'::regprocedure);
 if strpos(d,'''shops'',r.shops')=0 then
  if strpos(d,'''levels'',r.levels')=0 then raise exception 'village snapshot hook missing';end if;
  execute replace(d,'''levels'',r.levels','''levels'',r.levels,''shops'',r.shops');
 end if;
 if to_regprocedure('online_town_blocked_before_south(int,int)') is null then
  alter function online_town_blocked(int,int) rename to online_town_blocked_before_south;
 end if;
end $patch$;
create or replace function online_town_blocked(x int,y int) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select case when y>=26 then x<0 or x>24 or y>34 or
 (y between 27 and 29 and (x between 1 and 3 or x between 6 and 8 or x between 16 and 18 or x between 21 and 23)) or
 (y in(28,32) and x in(9,15)) else online_town_blocked_before_south(x,y) end
$$;
revoke all on function online_town_blocked(int,int) from public,anon,authenticated;

create or replace function zero_shop_near(kind text,px int,py int,reach int) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select exists(select from zero_towns z cross join lateral jsonb_each_text(z.shops) s where z.id=zero_here() and s.value=$1 and
 greatest(abs(px-(array[2,7,17,22])[(s.key)::int+1]),abs(py-29))<=reach)
$$;
revoke all on function zero_shop_near(text,int,int,int) from public,anon,authenticated;

-- Reuse the established private-house movement, chat and presence machinery.
-- Village houses have their own persistent ID and never require a house purchase.
alter table online_house_owners drop constraint if exists online_house_owners_character_id_key;
create or replace function zero_home_shape(v zero_towns) returns jsonb language sql stable set search_path=public,pg_temp as $$
 select jsonb_build_object('id','village:'||(v).id,'name','マイハウス','village',true,
 'width',7+coalesce(((v).levels->>'house')::int,1),'height',6+coalesce(((v).levels->>'house')::int,1),
 'tier',case when coalesce(((v).levels->>'house')::int,1)>=5 then 9 when coalesce(((v).levels->>'house')::int,1)>=3 then 5 else 1 end,
 'doorX',3,'doorY',7,'price',1,'x',1,'y',4,'w',5,'h',4,
 'furnishings',coalesce((select jsonb_agg(jsonb_build_object('id','village:'||key,'key',value,'x',1+key::int%10,'y',1+key::int/10)) from jsonb_each_text((v).interior)),'[]'::jsonb))
$$;
create or replace function zero_home_sync(tid uuid) returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare v zero_towns;hid text;begin
 select * into v from zero_towns where id=tid;
 if v.resident is null then raise exception '村が見つかりません。';end if;
 hid:='village:'||v.id;
 insert into online_house_catalog(id,data)values(hid,zero_home_shape(v))on conflict(id)do update set data=excluded.data;
 insert into online_house_owners(house_id,character_id)values(hid,v.resident)on conflict(house_id)do update set character_id=excluded.character_id;
 return hid;
end $$;
create or replace function zero_home_prepare() returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare p online_presence;tid uuid;begin
 select * into p from online_presence where user_id=auth.uid();tid:=zero_here();
 if p.character_id is null or p.location<>'town' or abs(p.x-3)+abs(p.y-7)>2 or not exists(select from zero_towns where id=tid and resident is not null) then raise exception '家の扉に近づいてください。';end if;
 return zero_home_sync(tid);
end $$;
revoke all on function zero_home_shape(zero_towns),zero_home_sync(uuid),zero_home_prepare() from public,anon,authenticated;
grant execute on function zero_home_prepare() to authenticated;

do $patch$begin
 if to_regprocedure('online_house_allowed_before_village(uuid,text)') is null then alter function online_house_allowed(uuid,text) rename to online_house_allowed_before_village;end if;
 if to_regprocedure('online_house_blocked_before_village(int,int,jsonb)') is null then alter function online_house_blocked(int,int,jsonb) rename to online_house_blocked_before_village;end if;
 if to_regprocedure('online_furniture_at_before_village(text,int,int)') is null then alter function online_furniture_at(text,int,int) rename to online_furniture_at_before_village;end if;
end $patch$;
create or replace function online_house_allowed(ch uuid,hid text) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select case when hid like 'village:%' then exists(select from online_characters c join zero_towns v on 'village:'||v.id=hid
 where c.id=ch and zero_here(c.user_id)=v.id and not exists(select from zero_bans where village=v.id and account=c.user_id)) else online_house_allowed_before_village(ch,hid) end
$$;
create or replace function online_house_blocked(px int,py int,d jsonb) returns boolean language sql immutable set search_path=public,pg_temp as $$
 select case when d->>'village'='true' then px<1 or py<1 or px>=(d->>'width')::int-1 or py>=(d->>'height')::int-1 or
 exists(select from jsonb_array_elements(coalesce(d->'furnishings','[]')) f where (f->>'x')::int=px and (f->>'y')::int=py)
 else online_house_blocked_before_village(px,py,d) end
$$;
create or replace function online_furniture_at(hid text,px int,py int) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select case when hid like 'village:%' then false else online_furniture_at_before_village(hid,px,py) end
$$;
revoke all on function online_house_allowed(uuid,text),online_house_blocked(int,int,jsonb),online_furniture_at(text,int,int) from public,anon,authenticated;

do $patch$ declare d text;needle text;begin
 d:=pg_get_functiondef('online_world_pre_gardens(text,jsonb)'::regprocedure);
 if strpos(d,'/* village_home_snapshot */')=0 then
  needle:='result:=jsonb_set(result,''{players}'',';
  if strpos(d,needle)=0 then raise exception 'house snapshot hook missing';end if;
  d:=replace(d,needle,'/* village_home_snapshot */ if d->>''village''=''true'' then result:=jsonb_set(result,''{house,furnishings}'',coalesce(d->''furnishings'',''[]''));end if; '||needle);
  d:=replace(d,'left join online_characters ch on ch.id=ow.character_id),','left join online_characters ch on ch.id=ow.character_id where cat.id not like ''village:%''),');
  execute d;
 end if;
 d:=pg_get_functiondef('zero_village(text,jsonb)'::regprocedure);
 if strpos(d,'/* village_shop_plots */')=0 then
  needle:='if op=''visitors'' then';
  if strpos(d,needle)=0 then raise exception 'village edit hook missing';end if;
  d:=replace(d,needle,$code$
  /* village_shop_plots */
  if op='build_shop' then
   if k is null or k not in ('smith','barber','lottery','resident','none') or p->>'slot' is null or p->>'slot' !~ '^[0-3]$' then raise exception '入力内容を確認してください。';end if;
   if k<>'none' and exists(select from jsonb_each_text(r.shops) where value=k and key<>p->>'slot') then raise exception '設置済みです。';end if;
   if k='resident' and not r.levels?'shop' then
    update online_characters set gold=gold-10000 where id=cid and gold>=10000;
    if not found then raise exception 'ゴールドが足りません。';end if;
    update zero_towns set levels=levels||'{"shop":1}' where id=r.id;
   end if;
   update zero_towns set shops=(shops-(p->>'slot'))||case when k='none' then '{}'::jsonb else jsonb_build_object(p->>'slot',k) end where id=r.id;
  elsif op='visitors' then$code$);
  d:=replace(d,'lv:=coalesce((r.levels->>k)::int,1);price:=50000*lv;',$code$
   if k in ('smith','barber') and not exists(select from jsonb_each_text(r.shops) where value=k) then raise exception '店舗を追加してください。';end if;
   lv:=coalesce((r.levels->>k)::int,1);price:=50000*lv;$code$);
  d:=replace(d,'update zero_towns set interior=',$code$
   if exists(select from online_house_visits vis join online_presence pr on pr.character_id=vis.character_id where vis.house_id='village:'||r.id and pr.location='house' and pr.seen_at>now()-interval '20 seconds' and vis.x=1+(p->>'slot')::int%10 and vis.y=1+(p->>'slot')::int/10) then raise exception 'そこには人がいます。';end if;
   update zero_towns set interior=$code$);
  d:=replace(d,'return zero_lobby(''current'');','if op in (''place'',''upgrade'') and exists(select from online_house_catalog where id=''village:''||r.id) then perform zero_home_sync(r.id);end if; return zero_lobby(''current'');');
  execute d;
 end if;
end $patch$;

-- Validate proximity against installed stores rather than the old starter facades.
do $patch$ declare f record;d text;begin
 for f in select * from (values
 ('online_town_commerce','greatest(abs(p.x-17),abs(p.y-21))>1','not zero_shop_near(''lottery'',p.x,p.y,1)'),
 ('online_world_pre_resale','greatest(abs(pres.x-7),abs(pres.y-21))>1','not zero_shop_near(''barber'',pres.x,pres.y,1)'),
 ('online_weapon_fusion','greatest(abs(x-2),abs(y-21))<=1','zero_shop_near(''smith'',x,y,1)'),
 ('online_town_commerce','greatest(abs(p.x-22),abs(p.y-8))>1','greatest(abs(p.x-22),abs(p.y-8))>1 and not zero_shop_near(''resident'',p.x,p.y,1)')
 ) v(name,old_text,new_text) loop
  select pg_get_functiondef(oid)into strict d from pg_proc where pronamespace='public'::regnamespace and proname=f.name;
  if strpos(d,f.new_text)>0 then continue;end if;
  if strpos(d,f.old_text)=0 then raise exception 'service position hook missing in %: %',f.name,f.old_text;end if;
  execute replace(d,f.old_text,f.new_text);
 end loop;
end $patch$;
-- Production migrations run as postgres, while existing security-definer
-- routines run as the schema owner. New private helpers must share that owner.
do $ownership$ declare f regprocedure;owner_name name;begin
 select pg_get_userbyid(proowner) into owner_name from pg_proc where oid='zero_lobby(text,text)'::regprocedure;
 foreach f in array array[
  'online_town_blocked(int,int)'::regprocedure,
  'zero_shop_near(text,int,int,int)'::regprocedure,
  'zero_home_shape(zero_towns)'::regprocedure,
  'zero_home_sync(uuid)'::regprocedure,
  'zero_home_prepare()'::regprocedure,
  'online_house_allowed(uuid,text)'::regprocedure,
  'online_house_blocked(int,int,jsonb)'::regprocedure,
  'online_furniture_at(text,int,int)'::regprocedure
 ] loop execute format('alter function %s owner to %I',f,owner_name);end loop;
end $ownership$;
commit;
