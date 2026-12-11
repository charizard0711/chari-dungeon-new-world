begin;
set local lock_timeout = '5s';

-- A single deterministic layout per adventure and floor. Read paths do not
-- create state rows or modify the existing combat snapshots.
create table public.online_side_event_layouts (
 floor integer primary key check (floor between 1 and 5),
 kind text not null check (kind in ('A', 'B', 'C', 'D', 'E')),
 candidates jsonb not null check (jsonb_typeof(candidates) = 'array' and jsonb_array_length(candidates) = 3)
);
create table public.online_side_event_states (
 room_id uuid not null references public.online_adventure_rooms(id) on delete cascade,
 floor integer not null references public.online_side_event_layouts(floor) on delete cascade,
 state jsonb not null default '{}',
 primary key (room_id, floor)
);
create table public.online_side_event_receipts (
 room_id uuid not null references public.online_adventure_rooms(id) on delete cascade,
 floor integer not null references public.online_side_event_layouts(floor) on delete cascade,
 character_id uuid not null references public.online_characters(id) on delete cascade,
 reward text not null,
 primary key (room_id, floor, character_id, reward)
);
alter table public.online_side_event_layouts enable row level security;
alter table public.online_side_event_states enable row level security;
alter table public.online_side_event_receipts enable row level security;
revoke all on public.online_side_event_layouts, public.online_side_event_states, public.online_side_event_receipts
 from public, anon, authenticated;

create function public.online_side_event_layout(rid uuid, floor_no integer) returns jsonb
language sql stable set search_path = public, pg_temp as $$
 select candidates -> (get_byte(decode(md5(rid::text || ':' || floor_no), 'hex'), 0) % 3)
 from online_side_event_layouts where floor = floor_no;
$$;

create function public.online_side_event_distance(x integer, y integer, tile jsonb) returns integer
language sql immutable parallel safe as $$
 select abs(x - (tile->>'x')::integer) + abs(y - (tile->>'y')::integer);
$$;

create function public.online_side_event_people(rid uuid, floor_no integer) returns jsonb
language sql stable set search_path = public, pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object('character_id',m.character_id,'x',m.x,'y',m.y)), '[]')
 from online_adventure_members m
 join online_presence p on p.character_id = m.character_id
 join online_characters c on c.id = m.character_id
 where m.room_id = rid and m.floor = floor_no and m.finished_at is null
   and p.location = 'dungeon' and p.seen_at > statement_timestamp() - interval '5 seconds'
   and m.rail_trip is null and c.hp > 0;
$$;

create function public.online_side_event_plate_state(layout jsonb, s jsonb, people jsonb) returns jsonb
language sql immutable parallel safe set search_path = public, pg_temp as $$
 select jsonb_build_object(
 'plateA', exists(select 1 from jsonb_array_elements(people) p where
    online_side_event_distance((p->>'x')::int,(p->>'y')::int,layout#>'{nodes,plateA}')=0),
 'plateB', coalesce((s->>'weighted')::boolean,false) or
  exists(select 1 from jsonb_array_elements(people) p where
    online_side_event_distance((p->>'x')::int,(p->>'y')::int,layout#>'{nodes,plateB}')=0)
 );
$$;

create function public.online_side_event_mole_state(layout jsonb, s jsonb, stamp bigint) returns jsonb
language sql immutable parallel safe set search_path = public, pg_temp as $$
 with path as (
  select layout->'route' route, (s->>'startedAt')::bigint started, coalesce(s->>'phase','idle') phase
 ), travel as (
  select route, phase, jsonb_array_length(route) length,
   case when phase='won' then coalesce((s->>'stoppedAt')::int,0)
    when started is null then 0 else greatest(0,least(jsonb_array_length(route),((stamp-started)/500)::int)) end step
  from path
 )
 select s || jsonb_build_object(
  'phase',case when phase='active' and step>=length then 'escaped' else phase end,
  'mole',case when phase in ('idle','active') and step<length then route->step else null end,
  'trail',coalesce((select jsonb_agg(tile order by ordinal)
    from jsonb_array_elements(route) with ordinality t(tile,ordinal)
    where ordinal<=step and ordinal%2=1 and ordinal<length),'[]'::jsonb)
 ) - 'stoppedAt' from travel;
$$;

create function public.online_side_event_snapshot(rid uuid, floor_no integer, cid uuid, stamp bigint)
returns jsonb language plpgsql stable set search_path = public, pg_temp as $$
declare
 layout jsonb := online_side_event_layout(rid, floor_no);
 event_kind text;
 s jsonb;
 rewards text[];
begin
 if layout is null then return null; end if;
 select kind into event_kind from online_side_event_layouts where floor = floor_no;
 select state into s from online_side_event_states where room_id=rid and floor=floor_no;
 s:=coalesce(s,'{}');
 if event_kind='A' then s:='{"hits":0,"open":false}'::jsonb||s;
 elsif event_kind='C' then s:='{"phase":"idle","hp":3,"warning":[]}'::jsonb||s;
 elsif event_kind='D' then s:='{"open":false,"weighted":false}'::jsonb||s||
   online_side_event_plate_state(layout,s,online_side_event_people(rid,floor_no));
 elsif event_kind='E' then s:=online_side_event_mole_state(layout,s,stamp);
 end if;
 select coalesce(array_agg(reward order by reward),'{}') into rewards from online_side_event_receipts
 where room_id=rid and floor=floor_no and character_id=cid;
 return jsonb_build_object('id','side-'||floor_no,'kind',event_kind,'layout',layout,'state',s-'nextAt',
  'claimed','claim'=any(rewards),'bought',to_jsonb(array(select substring(r from 5) from unnest(rewards) r where r like 'buy:%')),
  'picked',to_jsonb(array(select substring(r from 5)::int from unnest(rewards) r where r like 'gem:%')));
end$$;

create function public.online_side_event_closed_tiles(rid uuid, floor_no integer) returns jsonb
language sql stable set search_path = public, pg_temp as $$
 with event as (select online_side_event_layout(rid,floor_no) layout)
 select case when layout is null or exists(select 1 from online_side_event_states
    where room_id=rid and floor=floor_no and state->>'open'='true') then '[]'
   when floor_no=3 then jsonb_build_array(layout#>'{nodes,mimic}')
   else coalesce(layout->'blocked','[]') end from event;
$$;

create function public.online_side_event_tile_blocked(closed jsonb, nx integer, ny integer, x integer, y integer) returns boolean
language sql immutable parallel safe as $$
 -- A returning player already in an optional pocket can still walk out.
 select closed @> jsonb_build_array(jsonb_build_object('x',nx,'y',ny)) and
  not closed @> jsonb_build_array(jsonb_build_object('x',x,'y',y));
$$;

create function public.online_side_event_mimic_tick(rid uuid, stamp bigint) returns void
language plpgsql set search_path = public, pg_temp as $$
declare
 s jsonb;
 layout jsonb;
 people jsonb;
 target jsonb;
 tiles jsonb;
 mx int;
 my int;
 dx int;
 dy int;
 deadline bigint;
begin
 select state into s from online_side_event_states where room_id=rid and floor=3;
 if s->>'phase' is distinct from 'active' then return; end if;
 deadline:=(s->>'resolveAt')::bigint;
 if deadline is not null and stamp<deadline then return; end if;
 if deadline is null and stamp<coalesce((s->>'nextAt')::bigint,0) then return; end if;
 if deadline is not null then
  tiles:=coalesce(s->'warning','[]');
  update online_characters c set hp=greatest(1,c.hp-8)
  from online_adventure_members m join online_presence p on p.character_id=m.character_id
  where c.id=m.character_id and m.room_id=rid and m.floor=3 and m.finished_at is null and m.rail_trip is null
    and p.location='dungeon' and p.seen_at>statement_timestamp()-interval '5 seconds'
    and c.hp>1 and (c.invulnerable_until is null or c.invulnerable_until<=statement_timestamp())
    and tiles @> jsonb_build_array(jsonb_build_object('x',m.x,'y',m.y));
  update online_side_event_states set state=(s-'resolveAt')||jsonb_build_object('warning','[]'::jsonb,'nextAt',stamp+1050)
   where room_id=rid and floor=3;
  return;
 end if;
 layout:=online_side_event_layout(rid,3);
 mx:=(layout#>>'{nodes,mimic,x}')::int;
 my:=(layout#>>'{nodes,mimic,y}')::int;
 people:=online_side_event_people(rid,3);
 select p into target from jsonb_array_elements(people) p
 where abs((p->>'x')::int-mx)+abs((p->>'y')::int-my) between 1 and 3
 order by abs((p->>'x')::int-mx)+abs((p->>'y')::int-my),p->>'character_id' limit 1;
 if not found then return; end if;
 dx:=(target->>'x')::int-mx; dy:=(target->>'y')::int-my;
 if abs(dx)>=abs(dy) then dx:=sign(dx);dy:=0;else dy:=sign(dy);dx:=0;end if;
 tiles:=jsonb_build_array(jsonb_build_object('x',mx+dx,'y',my+dy),jsonb_build_object('x',mx+2*dx,'y',my+2*dy));
 update online_side_event_states set state=s||jsonb_build_object('warning',tiles,'resolveAt',stamp+1000)
 where room_id=rid and floor=3;
end$$;

create function public.online_side_event_plate_step(rid uuid, px int, py int, layout jsonb, stamp bigint) returns boolean
language plpgsql set search_path = public, pg_temp as $$
declare s jsonb; plates jsonb;
begin
 if coalesce(online_side_event_distance(px,py,layout#>'{nodes,plateA}'),99)<>0
    and coalesce(online_side_event_distance(px,py,layout#>'{nodes,plateB}'),99)<>0 then return false; end if;
 select state into s from online_side_event_states where room_id=rid and floor=4;
 if s->>'open'='true' then return false; end if;
 s:=coalesce(s,'{}');
 plates:=online_side_event_plate_state(layout,s,online_side_event_people(rid,4));
 if not plates @> '{"plateA":true,"plateB":true}' then return false; end if;
 insert into online_side_event_states values(rid,4,s||jsonb_build_object('open',true,'openedAt',stamp))
 on conflict(room_id,floor) do update set state=excluded.state;
 return true;
end$$;

create function public.online_side_events(action text, payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
 uid uuid:=auth.uid();
 member online_adventure_members;
 character online_characters;
 layout jsonb;
 event_kind text;
 s jsonb;
 original jsonb;
 people jsonb;
 plates jsonb;
 personal jsonb;
 item_key text:=payload->>'key';
 reward_key text;
 node jsonb;
 stamp bigint;
 msg text:='';
 coin int:=0;
 price int;
 hit_count int;
 gem_index int;
 changed_inventory boolean:=false;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then
  raise exception 'ログインしてください。';
 end if;
 if action is null or action not in ('list','interact','strike','claim','buy','push','catch','gem') then
  raise exception '仕掛けの操作を確認してください。';
 end if;
 perform set_config('lock_timeout','800ms',true);
 if not pg_try_advisory_xact_lock(hashtextextended(uid::text,0)) then return '{"deferred":true}'; end if;
 select m.* into member from online_adventure_members m join online_presence p on p.character_id=m.character_id
 where p.user_id=uid and p.location='dungeon' and m.finished_at is null;
 if not found or member.floor not between 1 and 5 then raise exception 'ダンジョン内で使えます。'; end if;
 if not pg_try_advisory_xact_lock(hashtextextended('online-room:'||member.room_id::text,0)) then
  return '{"deferred":true}';
 end if;
 if action<>'list' and ((payload->>'id') is distinct from 'side-'||member.floor or
    payload->>'roomId' is distinct from member.room_id::text or payload->>'floor' is distinct from member.floor::text) then
  raise exception 'エリアが変わりました。';
 end if;
 select m.* into member from online_adventure_members m join online_presence p on p.character_id=m.character_id
 where m.id=member.id and m.finished_at is null and p.user_id=uid and p.location='dungeon';
 if not found then raise exception 'エリアが変わりました。'; end if;
 select * into character from online_characters where id=member.character_id and user_id=uid;
 if character.id is null or character.hp<=0 or member.rail_trip is not null then
  raise exception '今は仕掛けを操作できません。';
 end if;
 layout:=online_side_event_layout(member.room_id,member.floor);
 if layout is null then return jsonb_build_object('sideEvent',null); end if;
 select kind into event_kind from online_side_event_layouts where floor=member.floor;
 stamp:=online_adventure_now_ms();
 select state into s from online_side_event_states where room_id=member.room_id and floor=member.floor;
 s:=coalesce(s,'{}');
 original:=s;
 people:=case when event_kind='D' then online_side_event_people(member.room_id,member.floor) else '[]'::jsonb end;

 if action='list' then
  null;
 elsif action='strike' and event_kind in ('A','C') then
  node:=layout#>array['nodes',case when event_kind='A' then 'wall' else 'mimic' end];
  if online_side_event_distance(member.x,member.y,node) is null or
     online_side_event_distance(member.x,member.y,node)>1 then raise exception '仕掛けの隣で攻撃してください。'; end if;
  if (event_kind='A' and s->>'open'='true') or (event_kind='C' and s->>'phase'='won') then
   raise exception '奥の宝箱を開けられます。';
  end if;
  if event_kind='C' and s->>'phase' is distinct from 'active' then raise exception '宝箱を調べてください。'; end if;
  if stamp-coalesce((s->>'hitAt')::bigint,0)<350 then raise exception '少し待って攻撃してください。'; end if;
  if event_kind='A' then
   hit_count:=coalesce((s->>'hits')::int,0)+1;
   s:=s||jsonb_build_object('hits',hit_count,'hitAt',stamp,'open',hit_count=3);
   if hit_count=3 then s:=s||jsonb_build_object('openedAt',stamp);msg:='石壁が崩れ、宝箱が現れた！';
    else msg:='ひびが広がった。あと'||(3-hit_count)||'回。'; end if;
  else
   hit_count:=greatest(0,coalesce((s->>'hp')::int,3)-1);
   s:=s||jsonb_build_object('hp',hit_count,'hitAt',stamp);
   if hit_count=0 then
    s:=(s-'resolveAt'-'nextAt')||jsonb_build_object('phase','won','open',true,'openedAt',stamp,'warning','[]'::jsonb);
    msg:='ミミックを倒した！ 残った宝箱を開けよう。';
   else msg:='ミミックに攻撃が当たった。'; end if;
  end if;
 elsif action='interact' and event_kind='B' then
  if coalesce(online_side_event_distance(member.x,member.y,layout#>'{nodes,merchant}'),99)>1 then
   raise exception '商人に近づいてください。'; end if;
  msg:='旅商人が品物を並べた。';
 elsif action='interact' and event_kind='C' then
  if coalesce(online_side_event_distance(member.x,member.y,layout#>'{nodes,mimic}'),99)>1 then
   raise exception '宝箱に近づいてください。'; end if;
  if coalesce(s->>'phase','idle')='idle' then
   s:=s||jsonb_build_object('phase','active','hp',3,'nextAt',stamp+350,'startedAt',stamp);
   msg:='ミミックだ！ 予告マスをよけて攻撃しよう。';
  end if;
 elsif action in ('interact','push') and event_kind='D' then
  if s->>'open'='true' then msg:='封印扉は開いている。';
  else
   if action='push' then
    if s->>'weighted'='true' then raise exception '重しは設置済みです。'; end if;
    if member.x is distinct from 2*(layout#>>'{nodes,weight,x}')::int-(layout#>>'{nodes,plateB,x}')::int
       or member.y is distinct from 2*(layout#>>'{nodes,weight,y}')::int-(layout#>>'{nodes,plateB,y}')::int then
     raise exception 'パネルと反対側から重しを押してください。'; end if;
    if jsonb_array_length(people)>1 then raise exception '仲間と二枚のパネルを踏んでください。'; end if;
    s:=s||jsonb_build_object('weighted',true);
    msg:='重しを右のパネルに置いた。';
   elsif least(coalesce(online_side_event_distance(member.x,member.y,layout#>'{nodes,plateA}'),99),
     coalesce(online_side_event_distance(member.x,member.y,layout#>'{nodes,plateB}'),99))>0 then
    raise exception 'パネルを踏んでください。';
   end if;
   plates:=online_side_event_plate_state(layout,s,people);
   if plates @> '{"plateA":true,"plateB":true}' then
    s:=s||jsonb_build_object('open',true,'openedAt',stamp);
    msg:='二枚の光がつながり、封印扉が開いた！';
   elsif msg='' then msg:='片方が点灯。あとはもう一枚。'; end if;
  end if;
 elsif action='interact' and event_kind='E' then
  if coalesce(s->>'phase','idle')='idle' then
   if coalesce(online_side_event_distance(member.x,member.y,layout#>'{nodes,mole}'),99)>2 then
    raise exception '宝石モグラに近づいてください。'; end if;
   s:=s||jsonb_build_object('phase','active','startedAt',stamp);
   msg:='宝石モグラが逃げ出した！ 落とした宝石を追おう。';
  end if;
 elsif action='catch' and event_kind='E' then
  personal:=online_side_event_mole_state(layout,s,stamp);
  if personal->>'phase' is distinct from 'active' then raise exception 'モグラは捕まえられません。'; end if;
  if stamp-(s->>'startedAt')::bigint<1000 then raise exception 'もう少し追いかけてください。'; end if;
  if coalesce(online_side_event_distance(member.x,member.y,personal->'mole'),99)>1 then
   raise exception '宝石モグラに追いついてください。'; end if;
  s:=s||jsonb_build_object('phase','won','stoppedAt',greatest(0,((stamp-(s->>'startedAt')::bigint)/500)::int),
    'openedAt',stamp);
  reward_key:='catch'; coin:=180;
  msg:='宝石モグラに追いついた！ 大きな宝石で180 Gを獲得。';
 elsif action='gem' and event_kind='E' then
  if coalesce(payload->>'index','') !~ '^[0-9]$' then raise exception '宝石を確認してください。'; end if;
  gem_index:=(payload->>'index')::int;
  personal:=online_side_event_mole_state(layout,s,stamp);
  if coalesce(online_side_event_distance(member.x,member.y,personal->'trail'->gem_index),99)>0 then
   raise exception '落ちた宝石のマスに立ってください。'; end if;
  reward_key:='gem:'||gem_index; coin:=25;
  msg:='宝石を拾い、25 Gを獲得した。';
 elsif action='buy' and event_kind='B' then
  if coalesce(online_side_event_distance(member.x,member.y,layout#>'{nodes,merchant}'),99)>1 then
   raise exception '商人に近づいてください。'; end if;
  price:=case item_key when 'potion' then 80 when 'warp' then 130 when 'map' then 90 end;
  if price is null then raise exception '品物を確認してください。'; end if;
  if character.gold<price then raise exception '所持金が足りません。'; end if;
  reward_key:='buy:'||item_key;
  coin:=-price;
  msg:=case item_key when 'potion' then '回復ポーションを購入した。'
   when 'warp' then 'リコールベルを購入した。'
   else '宝の地図を購入した。光る宝箱を探そう。' end;
 elsif action='claim' and event_kind in ('A','B','C','D') then
  if event_kind='B' then
   if not exists(select 1 from online_side_event_receipts where room_id=member.room_id and floor=member.floor
     and character_id=character.id and reward='buy:map') then raise exception '旅商人から宝の地図を購入してください。'; end if;
  elsif s->>'open' is distinct from 'true' then raise exception '先に仕掛けを解いてください。';
  end if;
  if coalesce(online_side_event_distance(member.x,member.y,layout#>'{nodes,reward}'),99)>1 then
   raise exception '宝箱に近づいてください。'; end if;
  reward_key:='claim';
  msg:='宝箱を開けた。報酬を獲得！';
 else
  raise exception 'この仕掛けには使えません。';
 end if;

 if reward_key is not null then
  insert into online_side_event_receipts values(member.room_id,member.floor,character.id,reward_key)
  on conflict do nothing;
  if not found then raise exception '受け取り済みです。'; end if;
  if coin<>0 then
   update online_characters set gold=least(2147483647,gold::bigint+coin) where id=character.id;
  end if;
  if action='buy' and item_key<>'map' then
   perform online_give_equipment(character.id,item_key,false);
   changed_inventory:=true;
  elsif action='claim' then
   perform online_floor_chest(character.id,event_kind in ('C','D'));
   changed_inventory:=true;
  end if;
 end if;
 if s is distinct from original then
  insert into online_side_event_states values(member.room_id,member.floor,s)
  on conflict(room_id,floor) do update set state=excluded.state;
 end if;
 if coin<>0 or changed_inventory then
  select * into character from online_characters where id=character.id;
  personal:=jsonb_build_object('hp',character.hp,'gold',character.gold,'inventory',character.inventory,
   'equipment',character.equipment,'instances',character.instances);
 else personal:=null; end if;
 return jsonb_build_object('roomId',member.room_id,'floor',member.floor,'characterId',character.id,'serverTime',stamp,
  'sideEvent',online_side_event_snapshot(member.room_id,member.floor,character.id,stamp),
  'message',msg,'active',personal);
end$$;

-- Preserve the existing verified move routes. Read the two optional gates
-- once per walk batch and prevent entering their closed dead-end pockets.
do $install$
declare d text;
begin
 d:=replace(pg_get_functiondef('public.online_dungeon_walk(jsonb)'::regprocedure),chr(13),'');
 if strpos(d,'declare opened_chests jsonb;')=0 or
    strpos(d,'or online_frame_blocked(nx,ny,m.floor,s,cfg,opened_chests)')=0 or
    strpos(d,'pending_chest:=online_pending_boss_chest_position(m.room_id,m.floor,m.character_id,s);')=0 then
  raise exception 'Missing floor 1 side event collision hook';
 end if;
 d:=replace(d,'declare opened_chests jsonb;', 'declare side_closed jsonb;opened_chests jsonb;');
 d:=replace(d,'pending_chest:=online_pending_boss_chest_position(m.room_id,m.floor,m.character_id,s);',
  'side_closed:=case when m.floor=1 then online_side_event_closed_tiles(m.room_id,1) else ''[]''::jsonb end;'||
  'pending_chest:=online_pending_boss_chest_position(m.room_id,m.floor,m.character_id,s);');
 d:=replace(d,'or online_frame_blocked(nx,ny,m.floor,s,cfg,opened_chests)',
   'or online_side_event_tile_blocked(side_closed,nx,ny,m.x,m.y) or online_frame_blocked(nx,ny,m.floor,s,cfg,opened_chests)');
 execute d;

 d:=replace(pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure),chr(13),'');
 if strpos(d,'online_frame_blocked(nx,ny,member.floor,s,cfg,s#>array[''personalChests'',c.id::text])')=0 then
  raise exception 'Missing legacy floor 1 side event collision hook';
 end if;
 d:=replace(d,'online_frame_blocked(nx,ny,member.floor,s,cfg,s#>array[''personalChests'',c.id::text])',
  '(member.floor=1 and online_side_event_tile_blocked(online_side_event_closed_tiles(room.id,1),nx,ny,member.x,member.y))'||
  ' or online_frame_blocked(nx,ny,member.floor,s,cfg,s#>array[''personalChests'',c.id::text])');
 execute d;

 d:=replace(pg_get_functiondef('public.online_storm_walk(online_adventure_members,online_presence,uuid,int,jsonb)'::regprocedure),chr(13),'');
 if strpos(d,'declare opened_chests jsonb;')=0 or
    strpos(d,'or online_storm_blocked(cfg,s,nx,ny,opened_chests)')=0 or
    strpos(d,'pending_chest:=online_pending_boss_chest_position(m.room_id,m.floor,m.character_id,s);')=0 or
    strpos(d,'accepted:=accepted+1;')=0 then
  raise exception 'Missing floor 4 side event movement hooks';
 end if;
 d:=replace(d,'declare opened_chests jsonb;', 'declare side_closed jsonb;side_layout jsonb;opened_chests jsonb;');
 d:=replace(d,'pending_chest:=online_pending_boss_chest_position(m.room_id,m.floor,m.character_id,s);',
  'side_closed:=online_side_event_closed_tiles(m.room_id,4);side_layout:=online_side_event_layout(m.room_id,4);'||
  'pending_chest:=online_pending_boss_chest_position(m.room_id,m.floor,m.character_id,s);');
 d:=replace(d,'or online_storm_blocked(cfg,s,nx,ny,opened_chests)',
   'or online_side_event_tile_blocked(side_closed,nx,ny,m.x,m.y) or online_storm_blocked(cfg,s,nx,ny,opened_chests)');
 d:=replace(d,'accepted:=accepted+1;',
  'accepted:=accepted+1; if side_closed<>''[]'' and online_side_event_plate_step(m.room_id,m.x,m.y,side_layout,nowms) then side_closed:=''[]''; end if;');
 execute d;

 d:=replace(pg_get_functiondef('public.online_magma_walk(online_adventure_members,online_presence,uuid,int,jsonb)'::regprocedure),chr(13),'');
 if strpos(d,'return online_motion_state(m.character_id)||ack;')=0 or
    strpos(d,'declare opened_chests jsonb;')=0 or
    strpos(d,'or online_magma_blocked(cfg,s,nx,ny,opened_chests)')=0 or
    strpos(d,'pending_chest:=online_pending_boss_chest_position(m.room_id,m.floor,m.character_id,s);')=0 then
  raise exception 'Missing floor 3 side event movement hook';
 end if;
 d:=replace(d,'declare opened_chests jsonb;', 'declare side_closed jsonb;opened_chests jsonb;');
 d:=replace(d,'pending_chest:=online_pending_boss_chest_position(m.room_id,m.floor,m.character_id,s);',
  'side_closed:=online_side_event_closed_tiles(m.room_id,3);pending_chest:=online_pending_boss_chest_position(m.room_id,m.floor,m.character_id,s);');
 d:=replace(d,'or online_magma_blocked(cfg,s,nx,ny,opened_chests)',
  'or online_side_event_tile_blocked(side_closed,nx,ny,m.x,m.y) or online_magma_blocked(cfg,s,nx,ny,opened_chests)');
 d:=replace(d,'return online_motion_state(m.character_id)||ack;',
  'perform online_side_event_mimic_tick(m.room_id,online_adventure_now_ms()); return online_motion_state(m.character_id)||ack;');
 execute d;

 d:=replace(pg_get_functiondef('public.online_combat_pulse()'::regprocedure),chr(13),'');
 if strpos(d,'perform online_magma_tick(m.room_id);')=0 then raise exception 'Missing side event timeline hook'; end if;
 d:=replace(d,'perform online_magma_tick(m.room_id);',
  'perform online_magma_tick(m.room_id);perform online_side_event_mimic_tick(m.room_id,online_adventure_now_ms());');
 execute d;

 d:=replace(pg_get_functiondef('public.online_motion_state(uuid)'::regprocedure),chr(13),'');
 if strpos(d,'''positions'',actors,''drops'',loot,''serverTime''')=0 then raise exception 'Missing side event compact reply hook'; end if;
 d:=replace(d,'''positions'',actors,''drops'',loot,''serverTime''',
  '''positions'',actors,''drops'',loot,''sideEvent'',online_side_event_snapshot(m.room_id,m.floor,cid,online_adventure_now_ms()),''serverTime''');
 execute d;

 d:=replace(pg_get_functiondef('public.online_world(text,jsonb)'::regprocedure),chr(13),'');
 if strpos(d,' return result;')=0 then raise exception 'Missing side event full reply hook'; end if;
 d:=replace(d,' return result;',$reply$
 if result#>>'{adventure,inside}'='true' then
  result:=result||jsonb_build_object('sideEvent',online_side_event_snapshot(
   (result#>>'{adventure,id}')::uuid,(result#>>'{adventure,floor}')::int,(result#>>'{active,id}')::uuid,
   online_adventure_now_ms()));
 end if;
 return result;$reply$);
 execute d;
end$install$;

revoke all on function public.online_side_event_layout(uuid,integer),
 public.online_side_event_distance(integer,integer,jsonb), public.online_side_event_people(uuid,integer),
 public.online_side_event_plate_state(jsonb,jsonb,jsonb), public.online_side_event_mole_state(jsonb,jsonb,bigint),
 public.online_side_event_snapshot(uuid,integer,uuid,bigint), public.online_side_event_closed_tiles(uuid,integer),
 public.online_side_event_tile_blocked(jsonb,integer,integer,integer,integer),
 public.online_side_event_mimic_tick(uuid,bigint),public.online_side_event_plate_step(uuid,integer,integer,jsonb,bigint)
 from public,anon,authenticated;
revoke all on function public.online_side_events(text,jsonb) from public,anon,authenticated;
grant execute on function public.online_side_events(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
