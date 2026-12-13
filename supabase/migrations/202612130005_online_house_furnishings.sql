begin;

-- Purchased furnishings belong to the character. x,y anchor the top left of a footprint;
-- both are null while the item is in storage. The fixed layout is still online_house_blocked().
create table public.online_furnishing_catalog (
 key text primary key,
 price integer not null check (price > 0),
 w integer not null check (w > 0),
 h integer not null check (h > 0)
);
insert into public.online_furnishing_catalog(key,price,w,h) values
 ('tea',1800,2,1),
 ('stool',550,1,1),
 ('couch',4200,3,1),
 ('chair',1600,1,1),
 ('hearth',6500,2,1),
 ('library',3600,2,1),
 ('telescope',4800,1,1),
 ('globe',2800,1,1),
 ('fish',7200,2,1),
 ('bonsai',2200,1,1),
 ('fern',650,1,1),
 ('fountain',8200,2,2),
 ('lamp',1100,1,1),
 ('harp',5100,1,1),
 ('cake',1900,1,1),
 ('dragon',3400,1,1);

create table public.online_furnishings (
 id uuid primary key default gen_random_uuid(),
 character_id uuid not null references public.online_characters(id) on delete cascade,
 key text not null references public.online_furnishing_catalog(key),
 x integer,
 y integer,
 bought_at timestamptz not null default clock_timestamp(),
 check ((x is null) = (y is null)),
 check (x > 0 and y > 0)
);
create index online_furnishings_by_owner on public.online_furnishings(character_id,bought_at,id);
alter table public.online_furnishing_catalog enable row level security;
alter table public.online_furnishings enable row level security;
revoke all on public.online_furnishing_catalog,public.online_furnishings from public,anon,authenticated;

create function public.online_store_sold_house() returns trigger language plpgsql
 set search_path=public,pg_temp as $$
begin
 update online_furnishings set x=null,y=null where character_id=old.character_id and x is not null;
 return old;
end$$;
create trigger online_store_sold_house after delete on public.online_house_owners
 for each row execute function public.online_store_sold_house();

-- Only check a single square while moving. Static collisions and movement rates are unchanged.
create function public.online_furniture_at(hid text,px integer,py integer) returns boolean
 language sql stable set search_path=public,pg_temp as $$
 select exists(
  select from online_house_owners o
  join online_furnishings f on f.character_id=o.character_id
  join online_furnishing_catalog i on i.key=f.key
  where o.house_id=hid and px>=f.x and px<f.x+i.w and py>=f.y and py<f.y+i.h
 );
$$;

-- Flood fill is only run when placing an object or entering a house. Ignore people here:
-- they can move, but cannot be covered when placing furniture or picking a spawn square.
create function public.online_furnished_floor(hid text,d jsonb) returns table(x int,y int,reachable boolean)
 language sql stable set search_path=public,pg_temp as $$
 with recursive occupied as (
  select tx,ty from online_house_owners o join online_furnishings f on f.character_id=o.character_id
  join online_furnishing_catalog i on i.key=f.key
  cross join lateral generate_series(f.x,f.x+i.w-1) tx
  cross join lateral generate_series(f.y,f.y+i.h-1) ty
  where o.house_id=hid and f.x is not null
 ), free as materialized (
  select px,py from generate_series(1,(d->>'width')::int-2) px
  cross join generate_series(1,(d->>'height')::int-2) py
  where not online_house_blocked(px,py,d)
  and not exists(select from occupied where tx=px and ty=py)
 ), visited as (
  select px,py from free where px=(d->>'width')::int/2 and py=(d->>'height')::int-3
  union
  select f.px,f.py from visited v
  cross join (values(-1,0),(0,-1),(1,0),(0,1)) as n(dx,dy)
  join free f on f.px=v.px+n.dx and f.py=v.py+n.dy
 )
 select f.px,f.py,v.px is not null from free f left join visited v using(px,py);
$$;

create function public.online_edit_furnishings(action text,payload jsonb) returns void language plpgsql
 set search_path=public,pg_temp as $$
declare
 visitor online_house_visits;
 room jsonb;
 item online_furnishings;
 spec online_furnishing_catalog;
 width int; height int; px int; py int;
begin
 -- The housing action dispatcher has already authenticated and acquired online_lock_action.
 select v.* into visitor from online_presence p
 join online_house_visits v on v.character_id=p.character_id
 join online_house_owners o on o.house_id=v.house_id and o.character_id=v.character_id
 where p.user_id=auth.uid() and p.location='house' for update of o;
 if not found then raise exception '自分の家でのみ家具を購入・配置できます。'; end if;
 select data into strict room from online_house_catalog where id=visitor.house_id;
 width:=(room->>'width')::int;
 height:=(room->>'height')::int;

 if action='house_furniture_buy' then
  if abs(visitor.x-(width-3))+abs(visitor.y-2)>2 then raise exception '室内の水晶に近づいてください。'; end if;
  select * into spec from online_furnishing_catalog where key=payload->>'key';
  if not found then raise exception '購入する家具を選んでください。'; end if;
  if (select count(*) from online_furnishings where character_id=visitor.character_id)>=100 then
   raise exception '家具は配置中のものを含めて100個までです。';
  end if;
  update online_characters set gold=gold-spec.price
   where id=visitor.character_id and user_id=auth.uid() and gold>=spec.price;
  if not found then raise exception '所持金が足りません。'; end if;
  insert into online_furnishings(character_id,key) values(visitor.character_id,spec.key);
  return;
 end if;

 select * into item from online_furnishings
  where character_id=visitor.character_id and id::text=payload->>'id' for update;
 if not found then raise exception '所持している家具を選んでください。'; end if;
 if action='house_furniture_store' then
  update online_furnishings set x=null,y=null where id=item.id;
  return;
 end if;
 if action is distinct from 'house_furniture_place' then raise exception '家具の操作を選んでください。'; end if;
 if jsonb_typeof(payload->'x') is distinct from 'number' or jsonb_typeof(payload->'y') is distinct from 'number'
    or payload->>'x' !~ '^[1-9][0-9]?$' or payload->>'y' !~ '^[1-9][0-9]?$' then
  raise exception '室内のマスを選んでください。';
 end if;
 px:=(payload->>'x')::int;
 py:=(payload->>'y')::int;
 select * into strict spec from online_furnishing_catalog where key=item.key;

 if exists(
  select from generate_series(px,px+spec.w-1) tx cross join generate_series(py,py+spec.h-1) ty
  where online_house_blocked(tx,ty,room)
   or (tx=width-3 and ty=3)
   or (tx=width/2 and ty in (height-3,height-2))
 ) then raise exception '家具・入口・水晶の前には置けません。'; end if;
 if exists(
  select from online_house_visits v join online_presence p on p.character_id=v.character_id
  where v.house_id=visitor.house_id and p.location='house'
    and v.x>=px and v.x<px+spec.w and v.y>=py and v.y<py+spec.h
 ) then raise exception 'そのマスには人がいます。'; end if;
 if exists(
  select from online_furnishings f join online_furnishing_catalog i on i.key=f.key
  where f.character_id=visitor.character_id and f.id<>item.id
    and f.x<px+spec.w and px<f.x+i.w and f.y<py+spec.h and py<f.y+i.h
 ) then raise exception '他の家具と重なっています。'; end if;

 -- A failure rolls back the relocation, preserving the previous placement.
 update online_furnishings set x=px,y=py where id=item.id;
 if exists(select from online_furnished_floor(visitor.house_id,room) where not reachable) then
  raise exception '通り道をふさいでしまいます。入口から歩けるように配置してください。';
 end if;
end$$;

revoke all on function public.online_store_sold_house(),public.online_furniture_at(text,int,int),
 public.online_furnished_floor(text,jsonb),public.online_edit_furnishings(text,jsonb)
 from public,anon,authenticated;

-- Extend the existing housing dispatcher so town and dungeon polls pay no extra queries.
-- The same code path builds the state for a move, a purchase, an entry or a visitor's poll.
do $migration$
declare
 src text:=pg_get_functiondef('public.online_world_pre_gardens(text,jsonb)'::regprocedure);
 hook text;
begin
 hook:=$old$if action='house_buy'then$old$;
 if strpos(src,hook)=0 then raise exception 'Missing house action dispatcher'; end if;
 src:=replace(src,hook,$new$if action in ('house_furniture_buy','house_furniture_store','house_furniture_place') then
  perform public.online_edit_furnishings(action,payload);
 elsif action='house_buy'then$new$);

 hook:=$old$public.online_house_blocked(nx,ny,d)$old$;
 if strpos(src,hook)=0 then raise exception 'Missing house movement check'; end if;
 src:=replace(src,hook,hook||' or public.online_furniture_at(v.house_id,nx,ny) ');

 hook:=$old$from generate_series(1,(d->>'width')::int-2)gx(x)cross join generate_series(1,(d->>'height')::int-2)gy(y)where not public.online_house_blocked(x,y,d)and$old$;
 if strpos(src,hook)=0 or strpos(src,$old$a.x=gx.x and a.y=gy.y)order by abs(x-(d->>'width')$old$)=0 then raise exception 'Missing house spawn check'; end if;
 src:=replace(src,hook,'from public.online_furnished_floor(hid,d) tile where tile.reachable and');
 src:=replace(src,$old$a.x=gx.x and a.y=gy.y)order by abs(x-(d->>'width')$old$,
  $new$a.x=tile.x and a.y=tile.y)order by abs(x-(d->>'width')$new$);

 hook:=$old$'allowGuild',o.allow_guild,'x',v.x,'y',v.y$old$;
 if strpos(src,hook)=0 then raise exception 'Missing house snapshot'; end if;
 src:=replace(src,hook,hook||$new$,
   'furnishings',coalesce((select jsonb_agg(jsonb_build_object(
    'id',f.id,'key',f.key,'x',f.x,'y',f.y
   ) order by f.bought_at,f.id) from online_furnishings f
   where f.character_id=o.character_id and (o.character_id=c.id or f.x is not null)),'[]'::jsonb)$new$);
 execute src;
end$migration$;

notify pgrst,'reload schema';
commit;
