begin;
set local lock_timeout='5s';

-- Keep the original coordinate origins and widths so saved exploration bits,
-- members, loot, chests, and puzzle state still refer to the same tiles.
-- Floor plan data follows at the end of this migration.
create function public.online_deep_rail_plan(floor_no int) returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select case floor_no when 3 then online_magma_plan() when 4 then online_storm_plan() when 5 then online_dark_plan() end
$$;

create function public.online_deep_rail_prefix(floor_no int) returns text
language sql immutable parallel safe as $$
 select case floor_no when 3 then 'magma_' when 4 then 'storm_' when 5 then 'dark_' end
$$;

create function public.online_deep_rail_station(cfg jsonb,side text) returns jsonb
language sql immutable parallel safe as $$
 select value from jsonb_array_elements(cfg#>'{railway,stations}') where value->>'id'=side
$$;

create function public.online_deep_rail_passage(cfg jsonb,s jsonb,x int,y int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select online_snow_tile(cfg,x,y)='T' or
   online_magma_in_area(cfg#>'{railway,rear}',x,y)
   and (s#>>'{bossEncounter,phase}' in ('opening','battle') or
     not (s->>'magmaGateOpen' is not distinct from 'true' or
       s->>'stormGateOpen' is not distinct from 'true' or s->>'darkGateOpen' is not distinct from 'true'))
$$;

create function public.online_deep_rail_gate(cfg jsonb,gates jsonb,floor_no int,x int,y int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select exists(select 1 from jsonb_array_elements(cfg#>'{railway,stations}') st
  where y=(st->>'gateY')::int and x between (st->>'gateX')::int and (st->>'gateX')::int+1
   and gates->>(online_deep_rail_prefix(floor_no)||(st->>'id')) is distinct from 'true')
$$;

create function public.online_deep_rail_unlock(rid uuid,floor_no int,arena jsonb,people jsonb) returns void
language sql set search_path=public,pg_temp as $$
 insert into online_room_rail_unlocks(room_id,character_id,floor)
 select rid,person.id,floor_no from jsonb_to_recordset(people) person(id uuid,x int,y int)
 where online_magma_in_area(arena,person.x,person.y) on conflict do nothing
$$;

-- Interactions run under the same user/room lock as movement. At most one
-- boarding action can claim a member, and each trip has a single fare.
create function public.online_deep_rail_action(
 m online_adventure_members,cfg jsonb,keytext text
) returns boolean language plpgsql set search_path=public,pg_temp as $$
declare
 prefix text:=online_deep_rail_prefix(m.floor);
 side text;station jsonb;gate_x int;gate_y int;board boolean;
begin
 if keytext not in (prefix||'rail_entry',prefix||'rail_boss',prefix||'board_entry',prefix||'board_boss')
    or keytext is null then return false;end if;
 side:=case when right(keytext,5)='entry' then 'entry' else 'boss' end;
 board:=keytext=prefix||'board_'||side;
 station:=online_deep_rail_station(cfg,side);
 if m.rail_trip is not null then raise exception '乗車中です。';end if;
 if not exists(select 1 from online_room_rail_unlocks
   where room_id=m.room_id and character_id=m.character_id and floor=m.floor)
 then raise exception 'この冒険で、この層のボス戦に参加すると解放されます。';end if;
 if not board then
  gate_x:=(station->>'gateX')::int; gate_y:=(station->>'gateY')::int;
  if least(abs(m.x-gate_x),abs(m.x-gate_x-1))+abs(m.y-gate_y)>1 then
   raise exception '改札に近づいてください。';
  end if;
  if not exists(select 1 from online_characters where id=m.character_id and hp>0)
  then raise exception '今は操作できません。';end if;
  if not exists(select 1 from online_characters where id=m.character_id and gold>=(cfg#>>'{railway,fare}')::int)
  then raise exception '乗車には500Gが必要です。';end if;
  update online_adventure_members set rail_gates=coalesce(rail_gates,'{}')||jsonb_build_object(prefix||side,true)
  where id=m.id;
  return true;
 end if;
 if (m.x,m.y) is distinct from ((station->>'padX')::int,(station->>'padY')::int)
 then raise exception '光るパネルを踏んでください。';end if;
 if m.rail_gates->>(prefix||side) is distinct from 'true' then raise exception '先に改札を開いてください。';end if;
 update online_characters set gold=gold-(cfg#>>'{railway,fare}')::int
 where id=m.character_id and hp>0 and gold>=(cfg#>>'{railway,fare}')::int;
 if not found then raise exception '乗車には500Gが必要です。';end if;
 update online_adventure_members set rail_trip=jsonb_build_object('started',online_adventure_now_ms(),
  'duration',(cfg#>>'{railway,duration}')::int,'reverse',side='boss','floor',m.floor),
  rail_gates=coalesce(rail_gates,'{}')||jsonb_build_object(prefix||'entry',true,prefix||'boss',true)
 where id=m.id and rail_trip is null;
 if not found then raise exception '乗車中です。';end if;
 return true;
end$$;

create function public.online_deep_rail_arrivals(
 rid uuid,floor_no int,cfg jsonb,s jsonb,stamp bigint
) returns void language plpgsql set search_path=public,pg_temp as $$
declare rider online_adventure_members;station jsonb;px int;py int;landing record;
begin
 for rider in select * from online_adventure_members
  where room_id=rid and floor=floor_no and finished_at is null and rail_trip is not null
  and (rail_trip->>'started')::bigint+(rail_trip->>'duration')::int<=stamp
  order by character_id
 loop
  station:=online_deep_rail_station(cfg,case when rider.rail_trip->>'reverse'='true' then 'entry' else 'boss' end);
  px:=(station->>'padX')::int;py:=(station->>'padY')::int;
  select xx.x,yy.y into landing from generate_series(px-2,px+2) xx(x) cross join generate_series(py-1,py+1) yy(y)
  where online_magma_in_area(station,xx.x,yy.y) and online_snow_tile(cfg,xx.x,yy.y) not in ('#','M','T','R')
   and not online_boss_entry_blocked(floor_no,cfg,s,rider.x,rider.y,xx.x,yy.y)
   and not online_snow_enemy_at(s,xx.x,yy.y)
   and not exists(select 1 from online_adventure_members other join online_presence p on p.character_id=other.character_id
    where other.room_id=rid and other.floor=floor_no and other.character_id<>rider.character_id and other.finished_at is null
    and other.rail_trip is null and other.x=xx.x and other.y=yy.y and p.location='dungeon'
    and p.seen_at>clock_timestamp()-interval '8 seconds')
  order by abs(xx.x-px)+abs(yy.y-py),xx.x,yy.y limit 1;
  if found then
   update online_adventure_members set x=landing.x,y=landing.y,dir='down',rail_trip=null where id=rider.id;
   update online_presence set moved_at=clock_timestamp() where character_id=rider.character_id;
  end if;
 end loop;
end$$;

create function public.online_deep_at_entrance(floor_no int,px int,py int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select exists(select 1 from jsonb_array_elements(online_deep_rail_plan(floor_no)->'props') p
  where p->>'id'='entry_crystal' and abs(px-(p->>'x')::int)+abs(py-(p->>'y')::int)<=2)
$$;

do $install$
declare theme text;floor_no int;source text;hook text;proc oid;
begin
 for floor_no,theme in select * from (values(3,'magma'),(4,'storm'),(5,'dark')) floors(floor_no,theme) loop
  source:=pg_get_functiondef(format('public.online_%s_blocked(jsonb,jsonb,int,int)',theme)::regprocedure);
  hook:=$hook$select online_snow_tile(cfg,x,y) in ('#','M')$hook$;
  if strpos(source,hook)=0 then raise exception 'Deep railway collision hook missing for %',theme;end if;
  execute replace(source,hook,hook||' or online_deep_rail_passage(cfg,s,x,y)');

  source:=pg_get_functiondef(format('public.online_%s_interact(online_adventure_members,text)',theme)::regprocedure);
  hook:='select value into prop from jsonb_array_elements';
  if strpos(source,hook)=0 then raise exception 'Deep railway interaction hook missing for %',theme;end if;
  execute replace(source,hook,'if online_deep_rail_action(m,cfg,keytext) then return;end if; '||hook);

  source:=pg_get_functiondef(format('public.online_%s_walk(online_adventure_members,online_presence,uuid,int,jsonb)',theme)::regprocedure);
  hook:='for step in select value from jsonb_array_elements(payload->''steps'') limit available loop';
  if strpos(source,hook)=0 then raise exception 'Deep railway step hook missing for %',theme;end if;
  source:=replace(source,hook,hook||' if m.rail_trip is not null then stopped:=true;exit;end if;');
  hook:=format('or online_%s_blocked(cfg,s,nx,ny)',theme);
  if strpos(source,hook)=0 then raise exception 'Deep railway gate hook missing for %',theme;end if;
  source:=replace(source,hook,hook||' or online_deep_rail_gate(cfg,m.rail_gates,m.floor,nx,ny)');
  hook:=format('perform online_explore_step(m.room_id,%s,nx,ny,cfg);',floor_no);
  if strpos(source,hook)=0 then raise exception 'Deep railway boarding hook missing for %',theme;end if;
  source:=replace(source,hook,hook||$new$
  select st->>'id' into rail_side from jsonb_array_elements(cfg#>'{railway,stations}') st
  where (nx,ny)=((st->>'padX')::int,(st->>'padY')::int);
  if rail_side is not null and m.rail_gates->>(online_deep_rail_prefix(m.floor)||rail_side)='true' then
   if exists(select 1 from online_characters where id=m.character_id and hp>0 and gold>=(cfg#>>'{railway,fare}')::int) then
    perform online_deep_rail_action(m,cfg,online_deep_rail_prefix(m.floor)||'board_'||rail_side);
   end if;
   stopped:=true;exit;
  end if;
  $new$);
  hook:='accepted int:=0;';
  if strpos(source,hook)=0 then raise exception 'Deep railway boarding declaration missing for %',theme;end if;
  execute replace(source,hook,'rail_side text; '||hook);

  source:=pg_get_functiondef(format('public.online_%s_tick(uuid)',theme)::regprocedure);
  hook:='stamp:=online_adventure_now_ms();';
  if strpos(source,hook)=0 then raise exception 'Deep railway arrival hook missing for %',theme;end if;
  source:=replace(source,hook,hook||format(' perform online_deep_rail_arrivals(rid,%s,online_%s_plan(),s,stamp);',floor_no,theme));
  hook:=format('where m.room_id=rid and m.floor=%s and m.finished_at is null and p.location=',floor_no);
  if strpos(source,hook)=0 then raise exception 'Deep railway passenger protection hook missing for %',theme;end if;
  source:=replace(source,hook,replace(hook,'and p.location=','and m.rail_trip is null and p.location='));
  hook:='phase:=''battle'';';
  if strpos(source,hook)=0 then raise exception 'Deep railway participation hook missing for %',theme;end if;
  execute replace(source,hook,hook||format(' perform online_deep_rail_unlock(rid,%s,arena,people);',floor_no));
 end loop;

 source:=pg_get_functiondef('public.online_motion_state(uuid)'::regprocedure);
 hook:=$hook$m.rail_gates:='{}';$hook$;
 if strpos(source,hook)=0 then raise exception 'Deep railway gate serialization hook missing';end if;
 source:=replace(source,hook,$new$m.rail_gates:=jsonb_build_object(
   'entry',m.rail_gates->>(online_deep_rail_prefix(m.floor)||'entry') is not distinct from 'true',
   'boss',m.rail_gates->>(online_deep_rail_prefix(m.floor)||'boss') is not distinct from 'true');$new$);
 hook:=$hook$'railGates',m.rail_gates,$hook$;
 if strpos(source,hook)=0 then raise exception 'Deep railway motion flag hook missing';end if;
 execute replace(source,hook,hook||$new$'railUnlocked',exists(select 1 from online_room_rail_unlocks
  where room_id=m.room_id and character_id=m.character_id and floor=m.floor),$new$);

 source:=pg_get_functiondef('public.online_snow_packet(jsonb,online_adventure_members)'::regprocedure);
 hook:='character_id=m.character_id and floor=2';
 if strpos(source,hook)=0 then raise exception 'Deep railway full packet hook missing';end if;
 execute replace(source,hook,'character_id=m.character_id and floor=m.floor');

 select oid into strict proc from pg_proc where pronamespace='public'::regnamespace and proname like 'online_world%'
  and prosrc like $hook$%result:=jsonb_set(result,'{adventure,railUnlocked}','false'::jsonb);%$hook$;
 source:=pg_get_functiondef(proc);
 source:=replace(source,$hook$result:=jsonb_set(result,'{adventure,railUnlocked}','false'::jsonb);$hook$,'');
 source:=replace(source,'m.floor=3 and abs(m.x-33)+abs(m.y-47)>2','m.floor=3 and not online_deep_at_entrance(3,m.x,m.y)');
 for floor_no,theme in select * from (values(3,'magma'),(4,'storm'),(5,'dark')) floors(floor_no,theme) loop
  hook:=format($old$if p.location='dungeon' and m.floor=%s then$old$,floor_no);
  if strpos(source,hook)=0 then raise exception 'Deep railway active trip action hook missing for %',theme;end if;
  source:=replace(source,hook,hook||format($new$
    if m.rail_trip is not null then
     perform online_deep_rail_arrivals(rid,%s,online_%s_plan(),online_%s_state(rid),online_adventure_now_ms());
     select * into m from online_adventure_members where id=m.id;
     if m.rail_trip is not null then raise exception '乗車中です。到着までお待ちください。';end if;
    end if;
$new$,floor_no,theme,theme));
 end loop;
 execute source;

 source:=pg_get_functiondef('public.online_world_v7(text,jsonb)'::regprocedure);
 hook:='elsif m.floor=3 then cx:=33;cy:=47;';
 if strpos(source,hook)=0 then raise exception 'Deep railway F3 entrance hook missing';end if;
 execute replace(source,hook,$new$elsif m.floor=3 then
    select (value->>'x')::int,(value->>'y')::int into cx,cy
    from jsonb_array_elements(online_magma_plan()->'props') where value->>'id'='entry_crystal';$new$);

 -- F3 was the only deep floor whose entrance and recall were literal points.
 for proc in select oid from pg_proc where pronamespace='public'::regnamespace and proname like 'online_world%'
  and (prosrc like '%when m.floor=3 then 33%' or prosrc like '%when m.floor=3 then 46%'
    or prosrc like '%m.floor=3 and abs(m.x-33)+abs(m.y-47)>2%')
 loop
  source:=pg_get_functiondef(proc);
  source:=replace(source,'when m.floor=3 then 33','when m.floor=3 then (online_magma_plan()#>>''{spawn,x}'')::int');
  source:=replace(source,'when m.floor=3 then 46','when m.floor=3 then (online_magma_plan()#>>''{spawn,y}'')::int');
  source:=replace(source,'m.floor=3 and abs(m.x-33)+abs(m.y-47)>2','m.floor=3 and not online_deep_at_entrance(3,m.x,m.y)');
  execute source;
 end loop;
end$install$;

revoke all on function public.online_deep_rail_plan(int),public.online_deep_rail_prefix(int),
 public.online_deep_rail_station(jsonb,text),public.online_deep_rail_passage(jsonb,jsonb,int,int),
 public.online_deep_rail_gate(jsonb,jsonb,int,int,int),public.online_deep_rail_unlock(uuid,int,jsonb,jsonb),
 public.online_deep_rail_action(online_adventure_members,jsonb,text),
 public.online_deep_rail_arrivals(uuid,int,jsonb,jsonb,bigint),public.online_deep_at_entrance(int,int,int)
 from public,anon,authenticated;


-- Install the new map rows and rail plans while leaving unrelated config keys intact.
update public.online_adventure_config set data=data||$floor2$
{
  "height": 95,
  "spawn": {"x":35,"y":67},
  "rows": [
    "########################################################################",
    "########################################################################",
    "########################################################################",
    "#######################################RRRRRRRRRRR######################",
    "#######################################RRRRRRRRRRR######################",
    "#######################################RRRRRRRRRRR######################",
    "#######################################RRRRRRRRRRR######################",
    "#######################################RRRRRRRRRRR######################",
    "#######################################RRRRRRRRRRR######################",
    "##########################################RR############################",
    "##########################################RR############################",
    "########################AAAAAAAAAAAAAAAAAAAAAA##########################",
    "########################AAAAAAAAAAAAAAAAAAAAAA##########################",
    "########################AAAAAAAAAAAAAAAAAAAAAA##########################",
    "########################AAAAAAAAAAAAAA####AAAA##########################",
    "########################AAAAAAAAAAAAAAAAAAAAAA##########################",
    "########################AAAAAAAAAAAAAAAAAAAAAA##########################",
    "########################AAAAAAAAAAAAAAAAAAAAAA##########################",
    "########################AAAAAAAAAAAAAAAAAAAAAA##########################",
    "########################AAAAAAAAAAAAAAAAAAAAAA##########################",
    "########################AAAAAAAAAAAAAAAAAAAAAA##########################",
    "########################AAAAAAAAAAAAAAAAAAAAAA##########################",
    "########################AAAAAAAAAAAAAAAAAAAAAA##########################",
    "########################AAAAAAAAAAAAAAAAAAAAAA##########################",
    "########################AAAAAAAAAA..AAAAAAAAAA##########################",
    "##################################..####################################",
    "##################################..##############VVVVVVVVVVVVV#########",
    "#######FFFFFFFFFFFFF##############..##############VVVVVVVVVVVVV##VVVV###",
    "#######FFFFFFFFFFFFF##############..##############VVVVVVVVVVVVVBBVVVV###",
    "#######FFFFFFFFFFFFF##############..##############VVVVVVVVVVVVV##VVVV###",
    "#######FFFFFFFFFFFFF########HHHHHH..HHHHHH########VVVVVVVVVVVVV##VVVV###",
    "#######FFFFFFFFFFFFF########HHHHHHHHHHHHHH########VVVVVVVVVVVVV##VVVV###",
    "#######FFFFFFFFFFFF...........HHHHHHHHHHH...........VVVVVVVVVVV#########",
    "#######FFFFFFFFFFFF...........HHHHHHHHHHH...........VVVVVVVVVVV#########",
    "#######FFFFFFFFFFFFF########HHHHHHHHHHHHHH########VVVVVVVVVVVVV#########",
    "#######FFFFFFFFFFFFF########HHHHHHHHHHHHHH########VVVVVVVVVVVVV#########",
    "#######FFFF..FFFFFFF########HHHHHH..HHHHHH########VVVVV..VVVVVV#########",
    "#######FFFF..FFFFFFF##############..###################..###############",
    "###########..#####################..###################..###############",
    "###########..#####################..###################..###############",
    "###########..#####################..###################..###############",
    "###########..#####################..###################..###############",
    "########WWW..WWW##################..###################..###############",
    "########WWW..WWW########.....#####.........#######LLLLL..LLLLLLL########",
    "########WWW..WWW########.....#####.........#######LLLLL..LLLLLLL########",
    "########WWWWWWWW###########..#####....############L..LL..LLLLLLL########",
    "########WWWWWWWW###########..#####....############L..LLLLLL..LLL########",
    "########WWWWWWWW######................############LLLLLIIIL..LLL########",
    "########WWWWWWWW######................############LLLLLLLLLLLLLL########",
    "########WWWWWW..........#####..#####...............IIILLLLLLLLLL########",
    "########WWWWWW..........#####..#####.................LLLLLLLLLLL########",
    "########WWWWWWWW######..#####..#####..###..#######LLLLLLLLIIILLL########",
    "######################..#####..#####..###..#######LLLL..LLLLLLLL########",
    "######################..#####..#####..###..#######LLLL..LLLLL..L########",
    "##############..........#####..#####..###..#######LLLLLLLLLLL..L########",
    "######.#######..........#####..............#######LLLLLLLLLLLLLL########",
    "######.#######..#############..............#############################",
    "###.............#############.......####################################",
    "###.##########..##################..####################################",
    "###.##########............########..####################################",
    "###.######..........................####################################",
    "###.######.###########.##.##############################################",
    "###.######.###########.##.##HHHHHH..HHHHHH##############################",
    "###.######.###########.##.##HHHHHH..HHHHHH##############################",
    "###.######.###########....##HHHHHHHHHHHHHH##############################",
    "###.######.###########.#####HHHHHHHHHHHHHH##############################",
    "###.######.###########.#####HHHHHHHHHHHHHH##############################",
    "###........###########.#####HHHHHHHHHHHHHH##############################",
    "###..#####.....#######....##HHHHHHHHHHHHHH##############################",
    "###..####################.##H.HHHHHHHHHHHH##############################",
    "###..####################.###.####RR####################################",
    "###..####################.##..#RRRRRRRRRRRR#############################",
    "###..#######################..#RRRRRRRRRRRR#############################",
    "###..#######################..#RRRRRRRRRRRR#############################",
    "###..#######################..#RRRRRRRRRRRR#############################",
    "###..#######################..#RRRRRRRRRRRR#############################",
    "###.########################..#RRRRRRRRRRRR#############################",
    "###......###################..##########################################",
    "########.###################..##########################################",
    "########.###################..##########################################",
    "########.###################.........###################################",
    "########.####################.##########################################",
    "########.##############.......##########################################",
    "########.##############.################################################",
    "########.##############.################################################",
    "########.##############..###############################################",
    "########.##############..###############################################",
    "########.##############..###############################################",
    "########.................###############################################",
    "########.................###############################################",
    "#################.######################################################",
    "#################.######################################################",
    "#################.######################################################",
    "#################.######################################################",
    "#################.######################################################"
  ],
  "props": [
    {"id":"entry_crystal","kind":"portal","x":35,"y":68,"size":78},
    {"id":"snow_hearth","kind":"hearth","x":31,"y":65,"w":1.6,"h":1.7,"frame":6},
    {"id":"snow_furnace","kind":"furnace","x":38,"y":32,"w":1.25,"h":1.55,"frame":7},
    {"id":"snow_stairs","kind":"stairs","x":34,"y":13,"w":2.8,"h":2},
    {"id":"snow_bell","kind":"decor","x":35,"y":11,"w":4.2,"h":3.0,"frame":10},
    {"id":"snow_vent","kind":"decor","x":8,"y":46,"w":1.25,"h":1.3,"frame":3},
    {"id":"snow_pad","kind":"pad","x":61,"y":28,"w":0.88,"h":0.75,"frame":9},
    {"id":"snow_start","kind":"start","x":35,"y":22,"w":0.92,"h":0.75,"frame":9},
    {"id":"snow_chest_1","kind":"chest","x":24,"y":43,"size":43,"chestType":"common"},
    {"id":"snow_chest_2","kind":"chest","x":42,"y":43,"size":43,"chestType":"common"},
    {"id":"snow_chest_3","kind":"chest","x":20,"y":54,"size":43,"chestType":"common"},
    {"id":"snow_chest_4","kind":"chest","x":58,"y":30,"size":43,"chestType":"common"},
    {"id":"snow_chest_5","kind":"chest","x":61,"y":53,"size":43,"chestType":"common"},
    {"id":"snow_chest_6","kind":"chest","x":67,"y":29,"size":43,"chestType":"rare"},
    {"id":"snow_decor_0","kind":"decor","x":25,"y":44,"w":1.5,"h":2.25,"frame":0},
    {"id":"snow_decor_1","kind":"decor","x":28,"y":48,"w":1.5,"h":2.4,"frame":0},
    {"id":"snow_decor_2","kind":"decor","x":32,"y":52,"w":1.5,"h":2.35,"frame":0},
    {"id":"snow_decor_3","kind":"decor","x":40,"y":46,"w":1.4,"h":2.2,"frame":0},
    {"id":"snow_decor_4","kind":"decor","x":22,"y":53,"w":1.6,"h":2.1,"frame":0},
    {"id":"snow_decor_5","kind":"decor","x":48,"y":48,"w":1.5,"h":2.3,"frame":0},
    {"id":"snow_decor_6","kind":"decor","x":50,"y":45,"w":1.2,"h":1.35,"frame":1},
    {"id":"snow_decor_7","kind":"decor","x":61,"y":47,"w":1.2,"h":1.4,"frame":1},
    {"id":"snow_decor_8","kind":"decor","x":62,"y":52,"w":1.4,"h":1.5,"frame":1},
    {"id":"snow_decor_9","kind":"decor","x":18,"y":30,"w":1.4,"h":1.7,"frame":7},
    {"id":"snow_decor_10","kind":"decor","x":56,"y":27,"w":1.2,"h":1.4,"frame":1},
    {"id":"snow_decor_11","kind":"decor","x":11,"y":48,"w":1.45,"h":1,"frame":2},
    {"id":"snow_decor_12","kind":"decor","x":14,"y":45,"w":1.5,"h":1,"frame":2},
    {"id":"snow_decor_13","kind":"decor","x":30,"y":23,"w":1.3,"h":1.2,"frame":1},
    {"id":"snow_decor_14","kind":"decor","x":42,"y":15,"w":1.25,"h":1.3,"frame":1},
    {"id":"snow_rail_entry","kind":"rail","x":34,"y":70,"w":1.6,"h":1.45,"frame":4},
    {"id":"snow_board_entry","kind":"rail_board","x":40,"y":74},
    {"id":"snow_rail_boss","kind":"rail","x":42,"y":9,"w":1.6,"h":1.45,"frame":4},
    {"id":"snow_board_boss","kind":"rail_board","x":46,"y":5},
    {"id":"snow_chest_7","kind":"chest","x":13,"y":43,"chestType":"common","size":43},
    {"id":"snow_chest_8","kind":"chest","x":10,"y":28,"chestType":"common","size":43},
    {"id":"snow_chest_9","kind":"chest","x":29,"y":36,"chestType":"common","size":43},
    {"id":"snow_chest_10","kind":"chest","x":27,"y":14,"chestType":"common","size":43},
    {"id":"snow_chest_11","kind":"chest","x":63,"y":55,"chestType":"common","size":43},
    {"id":"snow_maze_chest_west","x":6,"y":55,"kind":"chest","chestType":"common","size":43},
    {"id":"snow_maze_chest_southwest","x":14,"y":68,"kind":"chest","chestType":"common","size":43},
    {"id":"snow_maze_chest_south","x":25,"y":71,"kind":"chest","chestType":"common","size":43},
    {"id":"snow_new_maze_chest_1","kind":"chest","x":36,"y":80},
    {"id":"snow_new_maze_chest_2","kind":"chest","x":17,"y":93},
    {"id":"snow_new_maze_chest_3","kind":"chest","x":7,"y":67}
  ],
  "areas": [
    {"id":"hearth","name":"入口・暖炉","x":28,"y":62,"w":14,"h":8},
    {"id":"pines","name":"雪松の迷路","x":21,"y":43,"w":23,"h":17},
    {"id":"wind","name":"風見の峠","x":8,"y":42,"w":8,"h":10},
    {"id":"lake","name":"鏡氷の湖","x":50,"y":43,"w":14,"h":13},
    {"id":"furnace","name":"炉跡","x":7,"y":27,"w":13,"h":11},
    {"id":"vault","name":"氷蔵","x":50,"y":26,"w":13,"h":11},
    {"id":"checkpoint","name":"北の検問所","x":28,"y":30,"w":14,"h":7},
    {"id":"boss","name":"氷鐘堂","x":24,"y":11,"w":22,"h":14},
    {"id":"approach_extension","name":"白樺の雪道","x":2,"y":58,"w":37,"h":36}
  ],
  "enemies": [
    {"id":"snow-wolf-0","key":"snow_wolf","name":"霜牙ウルフ","x":28,"y":47,"max":37,"hp":37,"atk":11,"moveIntervalMs":290,"attackIntervalMs":1100,"dir":"down","def":2},
    {"id":"snow-raven-1","key":"snow_raven","name":"つららガラス","x":37,"y":48,"max":28,"hp":28,"atk":8,"moveIntervalMs":420,"attackIntervalMs":1650,"dir":"down","def":1},
    {"id":"snow-hare-2","key":"snow_hare","name":"雪潜りウサギ","x":25,"y":43,"max":24,"hp":24,"atk":8,"moveIntervalMs":300,"attackIntervalMs":1450,"dir":"down","def":0},
    {"id":"snow-hare-3","key":"snow_hare","name":"雪潜りウサギ","x":23,"y":51,"max":24,"hp":24,"atk":8,"moveIntervalMs":300,"attackIntervalMs":1450,"dir":"down","def":0},
    {"id":"snow-wolf-4","key":"snow_wolf","name":"霜牙ウルフ","x":42,"y":49,"max":37,"hp":37,"atk":11,"moveIntervalMs":290,"attackIntervalMs":1100,"dir":"down","def":2},
    {"id":"snow-wolf-5","key":"snow_wolf","name":"霜牙ウルフ","x":11,"y":47,"max":37,"hp":37,"atk":11,"moveIntervalMs":290,"attackIntervalMs":1100,"dir":"down","def":2},
    {"id":"snow-raven-6","key":"snow_raven","name":"つららガラス","x":12,"y":42,"max":28,"hp":28,"atk":8,"moveIntervalMs":420,"attackIntervalMs":1650,"dir":"down","def":1},
    {"id":"snow-hare-7","key":"snow_hare","name":"雪潜りウサギ","x":14,"y":51,"max":24,"hp":24,"atk":8,"moveIntervalMs":300,"attackIntervalMs":1450,"dir":"down","def":0},
    {"id":"snow-hare-8","key":"snow_hare","name":"雪潜りウサギ","x":52,"y":51,"max":24,"hp":24,"atk":8,"moveIntervalMs":300,"attackIntervalMs":1450,"dir":"down","def":0},
    {"id":"snow-raven-9","key":"snow_raven","name":"つららガラス","x":56,"y":46,"max":28,"hp":28,"atk":8,"moveIntervalMs":420,"attackIntervalMs":1650,"dir":"down","def":1},
    {"id":"snow-wolf-10","key":"snow_wolf","name":"霜牙ウルフ","x":60,"y":47,"max":37,"hp":37,"atk":11,"moveIntervalMs":290,"attackIntervalMs":1100,"dir":"down","def":2},
    {"id":"snow-golem-11","key":"snow_golem","name":"氷殻ゴーレム","x":59,"y":53,"max":60,"hp":60,"atk":13,"moveIntervalMs":610,"attackIntervalMs":1450,"dir":"down","def":4},
    {"id":"snow-golem-12","key":"snow_golem","name":"氷殻ゴーレム","x":55,"y":42,"max":60,"hp":60,"atk":13,"moveIntervalMs":610,"attackIntervalMs":1450,"dir":"down","def":4},
    {"id":"snow-golem-13","key":"snow_golem","name":"氷殻ゴーレム","x":53,"y":31,"max":60,"hp":60,"atk":13,"moveIntervalMs":610,"attackIntervalMs":1450,"dir":"down","def":4},
    {"id":"snow-raven-14","key":"snow_raven","name":"つららガラス","x":60,"y":32,"max":28,"hp":28,"atk":8,"moveIntervalMs":420,"attackIntervalMs":1650,"dir":"down","def":1},
    {"id":"snow-wolf-15","key":"snow_wolf","name":"霜牙ウルフ","x":22,"y":32,"max":37,"hp":37,"atk":11,"moveIntervalMs":290,"attackIntervalMs":1100,"dir":"down","def":2},
    {"id":"snow-golem-16","key":"snow_golem","name":"氷殻ゴーレム","x":45,"y":32,"max":60,"hp":60,"atk":13,"moveIntervalMs":610,"attackIntervalMs":1450,"dir":"down","def":4},
    {"id":"snow-bear","key":"snow_bear","name":"炉喰らいの白熊","x":13,"y":30,"max":190,"hp":190,"atk":16,"moveIntervalMs":470,"attackIntervalMs":1850,"dir":"down","elite":true,"def":3},
    {"id":"snow_new_maze_mob_1","key":"snow_wolf","name":"霜牙ウルフ","x":29,"y":79,"max":37,"hp":37,"atk":11,"moveIntervalMs":290,"attackIntervalMs":1100,"dir":"down","def":2},
    {"id":"snow_new_maze_mob_2","key":"snow_raven","name":"つららガラス","x":20,"y":89,"max":28,"hp":28,"atk":8,"moveIntervalMs":420,"attackIntervalMs":1650,"dir":"down","def":1},
    {"id":"snow_new_maze_mob_3","key":"snow_hare","name":"雪潜りウサギ","x":3,"y":73,"max":24,"hp":24,"atk":8,"moveIntervalMs":300,"attackIntervalMs":1450,"dir":"down","def":0}
  ],
  "railway": {
    "route": [
      {"x":37,"y":75}, {"x":38,"y":75}, {"x":39,"y":75}, {"x":40,"y":75}, {"x":41,"y":75}, {"x":42,"y":75},
      {"x":43,"y":75}, {"x":44,"y":75}, {"x":45,"y":75}, {"x":46,"y":75}, {"x":47,"y":75}, {"x":48,"y":75},
      {"x":49,"y":75}, {"x":50,"y":75}, {"x":51,"y":75}, {"x":52,"y":75}, {"x":53,"y":75}, {"x":54,"y":75},
      {"x":55,"y":75}, {"x":56,"y":75}, {"x":57,"y":75}, {"x":58,"y":75}, {"x":59,"y":75}, {"x":60,"y":75},
      {"x":61,"y":75}, {"x":62,"y":75}, {"x":63,"y":75}, {"x":64,"y":75}, {"x":65,"y":75}, {"x":66,"y":75},
      {"x":67,"y":75}, {"x":68,"y":75}, {"x":69,"y":75}, {"x":70,"y":75}, {"x":70,"y":74}, {"x":70,"y":73},
      {"x":70,"y":72}, {"x":70,"y":71}, {"x":70,"y":70}, {"x":70,"y":69}, {"x":70,"y":68}, {"x":70,"y":67},
      {"x":70,"y":66}, {"x":70,"y":65}, {"x":70,"y":64}, {"x":70,"y":63}, {"x":70,"y":62}, {"x":70,"y":61},
      {"x":70,"y":60}, {"x":70,"y":59}, {"x":70,"y":58}, {"x":70,"y":57}, {"x":70,"y":56}, {"x":70,"y":55},
      {"x":70,"y":54}, {"x":70,"y":53}, {"x":70,"y":52}, {"x":70,"y":51}, {"x":70,"y":50}, {"x":70,"y":49},
      {"x":70,"y":48}, {"x":70,"y":47}, {"x":70,"y":46}, {"x":70,"y":45}, {"x":70,"y":44}, {"x":70,"y":43},
      {"x":70,"y":42}, {"x":70,"y":41}, {"x":70,"y":40}, {"x":70,"y":39}, {"x":70,"y":38}, {"x":70,"y":37},
      {"x":70,"y":36}, {"x":70,"y":35}, {"x":70,"y":34}, {"x":70,"y":33}, {"x":70,"y":32}, {"x":70,"y":31},
      {"x":70,"y":30}, {"x":70,"y":29}, {"x":70,"y":28}, {"x":70,"y":27}, {"x":70,"y":26}, {"x":70,"y":25},
      {"x":70,"y":24}, {"x":70,"y":23}, {"x":70,"y":22}, {"x":70,"y":21}, {"x":70,"y":20}, {"x":70,"y":19},
      {"x":70,"y":18}, {"x":70,"y":17}, {"x":70,"y":16}, {"x":70,"y":15}, {"x":70,"y":14}, {"x":70,"y":13},
      {"x":70,"y":12}, {"x":70,"y":11}, {"x":70,"y":10}, {"x":70,"y":9}, {"x":70,"y":8}, {"x":70,"y":7},
      {"x":70,"y":6}, {"x":70,"y":5}, {"x":70,"y":4}, {"x":69,"y":4}, {"x":68,"y":4}, {"x":67,"y":4},
      {"x":66,"y":4}, {"x":65,"y":4}, {"x":64,"y":4}, {"x":63,"y":4}, {"x":62,"y":4}, {"x":61,"y":4},
      {"x":60,"y":4}, {"x":59,"y":4}, {"x":58,"y":4}, {"x":57,"y":4}, {"x":56,"y":4}, {"x":55,"y":4},
      {"x":54,"y":4}, {"x":53,"y":4}, {"x":52,"y":4}, {"x":51,"y":4}, {"x":50,"y":4}, {"x":49,"y":4},
      {"x":48,"y":4}, {"x":47,"y":4}, {"x":46,"y":4}, {"x":45,"y":4}, {"x":44,"y":4}, {"x":43,"y":4}
    ],
    "stations": [
      {"id":"entry","name":"白嶺・入口駅","x":31,"y":70,"w":12,"h":7,"gateX":34,"gateY":70,"padX":40,"padY":74},
      {"id":"boss","name":"氷鐘堂・裏口駅","x":39,"y":3,"w":11,"h":7,"gateX":42,"gateY":9,"padX":46,"padY":5}
    ],
    "fare": 500,
    "duration": 20000
  }
}
$floor2$::jsonb where id='floor2';
update public.online_adventure_config set data=data||$floor3$
{
  "height": 91,
  "spawn": {"x":16,"y":81},
  "rows": [
    "##################################################################",
    "##################################################################",
    "##################################################################",
    "#########################AAAAAAAAAAAAAAAAA####HHHHHHHHHHHHHHHHHHH#",
    "#######################AAAAAAAAAAAAAAAAAAAAA##HHHHHHHHHHHHHHHHHHH#",
    "#######################AAAAAAAAAAAAAAAAAAAAA##HHHHHHHHHTTTTTTTTTTT",
    "#######################AAMMAAAAAAAAAAAAAMMAA##HHHHHHHHHHHHHHHHHHHT",
    "#######################AAMMAAAAAAAAAAAAAMMAA####RR###############T",
    "#######################AAAAAAAAAAAAAAAAAAAAARPPPPPP##############T",
    "#######################AAMMAAAAAAAAAAAAAMMAARPPPPPP##############T",
    "#######################AAMMAAAAAAAAAAAAAMMAA#####################T",
    "#######################AAAAAAAAAAAAAAAAAAAAA################..###T",
    "#######################AAAAAAAAAAAAAAAAAAAAA#########.........###T",
    "#####....##############AAAAAAAAAAAAAAAAAAAAA#########.........###T",
    "########.#################AAAAAAAAAAAAAAA############..##########T",
    "########.....###################RRR############VV####..##########T",
    "###########..###################PPP#######VVVVVVVV###..##########T",
    "###########.....VVVVVVVV#####...PPP..#####VVVVVVVV.....##########T",
    "##########......VVVVVVVV#####...PPP..#####VVVVVVVV.....##########T",
    "##########..###VVVVVVVVV#MMM#MMM...MMMMM##VVVVVVVV###############T",
    "##########..###VVVVVVVVV....PPP.....PPP...VVVVVVVV###############T",
    "##########..####VVVVVVVV....PPP.....PPP...VVVVVVVV###############T",
    "##########..#BBBB..##########.........#######...#################T",
    "##########.BBBBBBBBBMMMBBB####..##..#########...#################T",
    "##########.BBBBBBBBBBBBBBB####..##..#########...#################T",
    "##########.BBBBBBBBBBBBBBB......##..............########.....####T",
    "###########BBBBBBBBBBBBBBB......##..............#########..######T",
    "###########BBBBBBBBBBBBBBB#MMMM####MMMM..##..#..#########..######T",
    "###########BBBBBBBBBBBBBBB#MMMM####MMMM..##..#..#########..######T",
    "###########BBBBBBBBBBBBBBB#MMM#####MMMM..#####.............######T",
    "###########BBBBBBBBBBBBBBB.....########..#####.............######T",
    "###########BBBBBBBBBBBBBBB.....###.......#####..###..############T",
    "######.......####..#####..#BBBBBBBBBBBBB.#####..###..#..#########T",
    "######.......####..#####..#BMMMMPPPMMMMM######..###..#..#########T",
    "######..#########..#####..#BMMMMPPPMMMMMB#####BBBBBBBBBB#########T",
    "######..######BBBB.#####.BBBMMMMPPPMMMMMMMB###BBBMMMMBMM...######T",
    "######..#BBBBBBBBBBB.....BMMMMMMPPPMMMMMMMB###BBBMMMMBBB...######T",
    "######..#BBBBMMMBBBB.....BMMMMMMPPPMMMMMMMB###BBBMMMMMMB#..######T",
    "######...BBBBMMMBBBB##..#BMMMMMMPPPBBBBBBBB###BBBMMMMMMB#..######T",
    "######...BBBBBBBMMBB##..#BBBBBBBBBBBBBBBBBB###BBPPPPPPPB#..##.###T",
    "#######.#BBBBBBBMMBB##........................BBBBBBBBBB......###T",
    "#######.#BBBBBBBBBBB##........................BBBBBBBBBBBBB######T",
    "#######.#BBBBBBBBBBB##...#######...#########....###.BBBBBBB######T",
    "####....###############..####HHHHHHHHHHH####....MMMMBBBBBBB######T",
    "#######################..##HHHHHHHHHHHHHHH......MMMM#############T",
    "###########################HHHHHHHHHHHHHHH....###################T",
    "###########################HHHHHHHHHHHHHHH#######################T",
    "###########################HHHHHHHHHHHHHHH#######################T",
    "###########################HHHHHHHHHHHHHHH#######################T",
    "##############################HHHHH..HH##########################T",
    "###################################..############################T",
    "###################################..############################T",
    "###################################..############################T",
    "###########..........................############################T",
    "###########.........................#############################T",
    "###########..#######.############################################T",
    "###########..#######.############################################T",
    "###########..#######.############################################T",
    "###########..#######.############################################T",
    "###########..####################################################T",
    "###########..####################################################T",
    "###########.................#####################################T",
    "###########.................#####################################T",
    "##########################..#####################################T",
    "##########################..#####################################T",
    "##########################........###############################T",
    "##########################..#####################################T",
    "##########################..#####################################T",
    "##########################..#####################################T",
    "##########################..#####################################T",
    "##############..............#####################################T",
    "##############.............######################################T",
    "##############..#####.###########################################T",
    "##############..#####.###########################################T",
    "##############..#####.###########################################T",
    "##############..#####.###########################################T",
    "##############..#################################################T",
    "#########HHHHHHHHHHHHHHHH########################################T",
    "#########HHHHHHHHHHHHHHHH########################################T",
    "#########HHHHHHHHHHHHHHHH########################################T",
    "#########HHHHHHHHHHHHHHHH########################################T",
    "#########HHHHHHHHHHHHHHHH########################################T",
    "#########HHHHHHHHHHHHHHHH########################################T",
    "#########HHHHHHHHHHHHHHHH########################################T",
    "##################RR#############################################T",
    "###############HHHHHHHHHHHHH#####################################T",
    "###############HHHHHHHHHHHHH#####################################T",
    "###############HHHTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    "###############HHHHHHHHHHHHH######################################",
    "###############HHHHHHHHHHHHH######################################",
    "##################################################################"
  ],
  "props": [
    {"id":"entry_crystal","kind":"portal","x":15,"y":82,"size":80},
    {"id":"magma_hearth","kind":"hearth","x":37,"y":46,"size":76},
    {"id":"magma_valve_west","kind":"valve","x":20,"y":19,"size":65},
    {"id":"magma_valve_east","kind":"valve","x":45,"y":19,"size":65},
    {"id":"magma_gate","kind":"gate","x":33,"y":15},
    {"id":"magma_start","kind":"start","x":33,"y":13},
    {"id":"magma_chest_ash_end","kind":"chest","x":4,"y":43,"size":43,"chestType":"common"},
    {"id":"magma_chest_quarry","kind":"chest","x":7,"y":32,"size":43,"chestType":"common"},
    {"id":"magma_chest_burned_steps","kind":"chest","x":5,"y":13,"size":43,"chestType":"common"},
    {"id":"magma_chest_foundry","kind":"chest","x":24,"y":24,"size":43,"chestType":"common"},
    {"id":"magma_chest_west_end","kind":"chest","x":15,"y":19,"size":43,"chestType":"common"},
    {"id":"magma_chest_hotwell","kind":"chest","x":25,"y":38,"size":43,"chestType":"common"},
    {"id":"magma_chest_drain","kind":"chest","x":38,"y":39,"size":43,"chestType":"common"},
    {"id":"magma_chest_east_gallery","kind":"chest","x":61,"y":11,"size":43,"chestType":"common"},
    {"id":"magma_chest_chimney","kind":"chest","x":60,"y":25,"size":43,"chestType":"common"},
    {"id":"magma_chest_south_end","kind":"chest","x":61,"y":39,"size":43,"chestType":"common"},
    {"id":"magma_chest_arena","kind":"chest","x":39,"y":7,"size":43,"chestType":"rare"},
    {"id":"magma_reward","kind":"chest","x":35,"y":7,"size":60,"chestType":"rare"},
    {"id":"magma_exit","kind":"stairs","x":33,"y":4,"size":88},
    {"id":"magma_new_maze_chest_1","kind":"chest","x":20,"y":58},
    {"id":"magma_new_maze_chest_2","kind":"chest","x":33,"y":65},
    {"id":"magma_new_maze_chest_3","kind":"chest","x":21,"y":75},
    {"id":"magma_rail_entry","kind":"rail","x":18,"y":84,"w":1.6,"h":1.45},
    {"id":"magma_board_entry","kind":"rail_board","x":21,"y":86},
    {"id":"magma_rail_boss","kind":"rail","x":48,"y":7,"w":1.6,"h":1.45},
    {"id":"magma_board_boss","kind":"rail_board","x":57,"y":4}
  ],
  "areas": [
    {"id":"entry","name":"灰灯の詰所","x":27,"y":43,"w":15,"h":7,"sign":{"x":34,"y":44}},
    {"id":"ash","name":"灰の回廊","x":9,"y":36,"w":11,"h":7,"sign":{"x":13,"y":40}},
    {"id":"foundry","name":"焼鉄工房","x":11,"y":23,"w":15,"h":9,"sign":{"x":17,"y":25}},
    {"id":"kiln","name":"熔岩溜まり","x":25,"y":32,"w":18,"h":8,"sign":{"x":33,"y":38}},
    {"id":"east","name":"煤の水路","x":46,"y":34,"w":13,"h":10,"sign":{"x":51,"y":40}},
    {"id":"west_valve","name":"西の圧力室","x":15,"y":17,"w":9,"h":5,"sign":{"x":22,"y":20.6}},
    {"id":"east_valve","name":"東の圧力室","x":42,"y":15,"w":8,"h":7,"sign":{"x":48,"y":20.6}},
    {"id":"approach","name":"熔冠の大門","x":29,"y":16,"w":9,"h":7,"sign":{"x":33,"y":19}},
    {"id":"boss","name":"熔冠竜の間","x":23,"y":3,"w":21,"h":12,"sign":{"x":33,"y":4.45}},
    {"id":"approach_extension","name":"煤煙の搬送坑","x":10,"y":52,"w":26,"h":26,"sign":{"x":13,"y":60}}
  ],
  "enemies": [
    {"id":"magma_bat_1","key":"magma_bat","name":"火の粉の亡霊","x":30,"y":41,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_bat_2","key":"magma_bat","name":"火の粉の亡霊","x":40,"y":41,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_salamander_3","key":"magma_salamander","name":"熔岩トカゲ","x":17,"y":41,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_golem_4","key":"magma_golem","name":"熔岩核","x":10,"y":38,"max":76,"hp":76,"atk":19,"def":9,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"magma_bat_5","key":"magma_bat","name":"火の粉の亡霊","x":6,"y":35,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_bat_6","key":"magma_bat","name":"火の粉の亡霊","x":22,"y":36,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_salamander_7","key":"magma_salamander","name":"熔岩トカゲ","x":14,"y":28,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_golem_8","key":"magma_golem","name":"熔岩核","x":24,"y":29,"max":76,"hp":76,"atk":19,"def":9,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"magma_bat_9","key":"magma_bat","name":"火の粉の亡霊","x":11,"y":19,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_bat_10","key":"magma_bat","name":"火の粉の亡霊","x":23,"y":20,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_salamander_11","key":"magma_salamander","name":"熔岩トカゲ","x":30,"y":25,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_bat_12","key":"magma_bat","name":"火の粉の亡霊","x":36,"y":39,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_golem_13","key":"magma_golem","name":"熔岩核","x":33,"y":34,"max":76,"hp":76,"atk":19,"def":9,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"magma_salamander_14","key":"magma_salamander","name":"熔岩トカゲ","x":47,"y":38,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_bat_15","key":"magma_bat","name":"火の粉の亡霊","x":52,"y":41,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_golem_16","key":"magma_golem","name":"熔岩核","x":55,"y":42,"max":76,"hp":76,"atk":19,"def":9,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"magma_bat_17","key":"magma_bat","name":"火の粉の亡霊","x":58,"y":36,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_salamander_18","key":"magma_salamander","name":"熔岩トカゲ","x":56,"y":29,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_bat_19","key":"magma_bat","name":"火の粉の亡霊","x":46,"y":28,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_golem_20","key":"magma_golem","name":"熔岩核","x":47,"y":23,"max":76,"hp":76,"atk":19,"def":9,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"magma_salamander_21","key":"magma_salamander","name":"熔岩トカゲ","x":46,"y":18,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_bat_22","key":"magma_bat","name":"火の粉の亡霊","x":54,"y":16,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_salamander_23","key":"magma_salamander","name":"熔岩トカゲ","x":58,"y":13,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_sentinel","key":"magma_sentinel","name":"溶鉄番兵バルド","x":18,"y":27,"max":210,"hp":210,"atk":21,"def":11,"dir":"down","moveIntervalMs":330,"attackIntervalMs":1200,"elite":true},
    {"id":"magma_new_maze_mob_1","key":"magma_bat","name":"火の粉の亡霊","x":14,"y":53,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_new_maze_mob_2","key":"magma_bat","name":"火の粉の亡霊","x":25,"y":61,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_new_maze_mob_3","key":"magma_salamander","name":"熔岩トカゲ","x":16,"y":70,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950}
  ],
  "railway": {
    "route": [
      {"x":18,"y":87}, {"x":19,"y":87}, {"x":20,"y":87}, {"x":21,"y":87}, {"x":22,"y":87}, {"x":23,"y":87},
      {"x":24,"y":87}, {"x":25,"y":87}, {"x":26,"y":87}, {"x":27,"y":87}, {"x":28,"y":87}, {"x":29,"y":87},
      {"x":30,"y":87}, {"x":31,"y":87}, {"x":32,"y":87}, {"x":33,"y":87}, {"x":34,"y":87}, {"x":35,"y":87},
      {"x":36,"y":87}, {"x":37,"y":87}, {"x":38,"y":87}, {"x":39,"y":87}, {"x":40,"y":87}, {"x":41,"y":87},
      {"x":42,"y":87}, {"x":43,"y":87}, {"x":44,"y":87}, {"x":45,"y":87}, {"x":46,"y":87}, {"x":47,"y":87},
      {"x":48,"y":87}, {"x":49,"y":87}, {"x":50,"y":87}, {"x":51,"y":87}, {"x":52,"y":87}, {"x":53,"y":87},
      {"x":54,"y":87}, {"x":55,"y":87}, {"x":56,"y":87}, {"x":57,"y":87}, {"x":58,"y":87}, {"x":59,"y":87},
      {"x":60,"y":87}, {"x":61,"y":87}, {"x":62,"y":87}, {"x":63,"y":87}, {"x":64,"y":87}, {"x":65,"y":87},
      {"x":65,"y":86}, {"x":65,"y":85}, {"x":65,"y":84}, {"x":65,"y":83}, {"x":65,"y":82}, {"x":65,"y":81},
      {"x":65,"y":80}, {"x":65,"y":79}, {"x":65,"y":78}, {"x":65,"y":77}, {"x":65,"y":76}, {"x":65,"y":75},
      {"x":65,"y":74}, {"x":65,"y":73}, {"x":65,"y":72}, {"x":65,"y":71}, {"x":65,"y":70}, {"x":65,"y":69},
      {"x":65,"y":68}, {"x":65,"y":67}, {"x":65,"y":66}, {"x":65,"y":65}, {"x":65,"y":64}, {"x":65,"y":63},
      {"x":65,"y":62}, {"x":65,"y":61}, {"x":65,"y":60}, {"x":65,"y":59}, {"x":65,"y":58}, {"x":65,"y":57},
      {"x":65,"y":56}, {"x":65,"y":55}, {"x":65,"y":54}, {"x":65,"y":53}, {"x":65,"y":52}, {"x":65,"y":51},
      {"x":65,"y":50}, {"x":65,"y":49}, {"x":65,"y":48}, {"x":65,"y":47}, {"x":65,"y":46}, {"x":65,"y":45},
      {"x":65,"y":44}, {"x":65,"y":43}, {"x":65,"y":42}, {"x":65,"y":41}, {"x":65,"y":40}, {"x":65,"y":39},
      {"x":65,"y":38}, {"x":65,"y":37}, {"x":65,"y":36}, {"x":65,"y":35}, {"x":65,"y":34}, {"x":65,"y":33},
      {"x":65,"y":32}, {"x":65,"y":31}, {"x":65,"y":30}, {"x":65,"y":29}, {"x":65,"y":28}, {"x":65,"y":27},
      {"x":65,"y":26}, {"x":65,"y":25}, {"x":65,"y":24}, {"x":65,"y":23}, {"x":65,"y":22}, {"x":65,"y":21},
      {"x":65,"y":20}, {"x":65,"y":19}, {"x":65,"y":18}, {"x":65,"y":17}, {"x":65,"y":16}, {"x":65,"y":15},
      {"x":65,"y":14}, {"x":65,"y":13}, {"x":65,"y":12}, {"x":65,"y":11}, {"x":65,"y":10}, {"x":65,"y":9},
      {"x":65,"y":8}, {"x":65,"y":7}, {"x":65,"y":6}, {"x":65,"y":5}, {"x":64,"y":5}, {"x":63,"y":5},
      {"x":62,"y":5}, {"x":61,"y":5}, {"x":60,"y":5}, {"x":59,"y":5}, {"x":58,"y":5}, {"x":57,"y":5},
      {"x":56,"y":5}, {"x":55,"y":5}
    ],
    "stations": [
      {"id":"entry","name":"入口駅","x":15,"y":85,"w":13,"h":5,"gateX":18,"gateY":84,"padX":21,"padY":86},
      {"id":"boss","name":"ボス部屋・裏口駅","x":46,"y":3,"w":20,"h":7,"gateX":48,"gateY":7,"padX":57,"padY":4}
    ],
    "fare": 500,
    "duration": 8300,
    "rear": {"x":44,"y":8,"w":1,"h":2}
  }
}
$floor3$::jsonb where id='floor3';
update public.online_adventure_config set data=data||$floor4$
{
  "height": 90,
  "spawn": {"x":53,"y":80},
  "rows": [
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMM#######################MMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM###AAAAMMAAAAAAAAAMMAAAA###MHHHHHHHHHHHHHHHHHHM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAMMAAAAAAAAAMMAAAAA##MHHHHHHHHHHHHHHHHHHM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAA##MHHHHHHTTTTTTTTTTTTT",
    "MMMMMMMMMMMMMMMMMMMMM##AMMAAAAAAAAAAAAAAAAAMMA##MHHHHHHHHHHHHHHHHHHT",
    "MMMMMMMMMMMMMMMMMMMMM##AMMAAAAMAAAAAAAAAAAAMMA##MMMRRMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAAARPPPPPPMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM##AMMAAAAAAAAAAAAAAAAAMMAARPPPPPPMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM##AMMAAAAAAAAAAAAMAAAAMMA##MMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAA##MMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAA##MMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMM############AAAAAAAAAAAAAAAAAAAAAAA##MMMMMMMMMMMMM.MMMMMT",
    "MMMMMMMMMMM#VVVVVVVVV####AAAAAAAAAAAAAAAAAAA####MMMMMMMMMMMMM.MMMMMT",
    "MMMMM...MMM#VVVV#################RRR############M##########M..MMMMMT",
    "MMMMMMM.MMM#VVVVVVVVVVVVVMMM#####PPP######MMMMMMM#VVVVVVVV#M..MMMMMT",
    "MMMMMMM.MMM#VVVVVVVVVVVVVMMM#....PPP.....#MMMMMMM#VVV##VVV#M..MMMMMT",
    "MMMMMMM.....VVVVVVVVVVVVVMMM#.##.PPP..##.#MMMMMMMVVVVVVVVV....MMMMMT",
    "MMMMMMMMMM..VV#VVVVVVVVPPPPPPP.........PPPPPPPPPPPPVVVVVVV....MMMMMT",
    "MMMMMMMMMMM#VV#VVVVV##VPPPPPPP.........PPPPPPPPPPPPVV#VVVV#MMMMMMMMT",
    "MMMMMMMMMM##..########..###M#............#MMMMMMMVVVV#VVVV#MMMMMMMMT",
    "MMMMMMMMMM##BBBBBBBBBBBBB##MPPP.........PPPMMMMMM#VVVVVVVV#MMMMMMMMT",
    "MMMMMMMMMM##BBBBBB####BBB##MPPP.........PPPMMM########BBB#####...MMT",
    "MMMMMMMMMM##B##BBBBBBBBPPPPPPPP###...###PPPPPPPPBBBBBBBBBBBBB#MM.MMT",
    "MMMMMMMMMM##B##BBBBBBBBPPPPPPPPMM#...#MMPPPPPPPPBB##BBBBBBBBB....MMT",
    "MMMMMMMMMM#BBBBBBBBBBBBBBB#MMMMMM#...#MMMMMMMM#BBB##BBBBBB#BB....MMT",
    "MMMMMMMMMM#BBBBBBBBBB##BBB#MMMM###...####MMMMM#BBBBBBB##BB#BB#MM.MMT",
    "MMMMMMMMMM#BBBBBBBBBB##BBB#MMMM#........#MMMMM#BBBBBBB##BB#BB#MM.MMT",
    "MMMMMMMMMM#.BBBB##BBBBBBBB#MMMM#........#MMMMM#BBBBBBB##BB#BB#MM.MMT",
    "MMMMMMMMMM#.BBBB##BBBBBBBB###MM#........#######BBBBBBB##BBBBB#MMMMMT",
    "MMMMMMMMMM#.BBBB##BBBBBBBM....#.....##........#BBB###BBBBBBBB#MMMMMT",
    "MMMMMMMMMM#.BBBBBBBBBBBBPPP...#.....##.##.....#BBBBBBBBBBBBBB#MMMMMT",
    "MMMMMMMMMM#..BBBBBBBBBB.PPP............##...PPPPPPBBBBBBBBBBB...MMMT",
    "MMMMMMMMMM#..................##......MM.....PPPPPPBBBBBBBBB.....MMMT",
    "MMMMMMMMMM#...........PPPPPP.##.##......MMM...#..........#####M.MMMT",
    "MMMMMMMMMM#...........PPPPPP....##...##.......#..........###MMM.MMMT",
    "MMMMMMMMMM#............#M#...........##PPPPPPPPPP........###MMM.MMMT",
    "MMMMMMMM...............#M#.............PPPPPPPPPP........###MM..MMMT",
    "MMMMMMM.....############PPPPPPP##PPPP##########..........###MMMMMMMT",
    "MMMMMMM..MMMMMMMMMMMMMMMPPPPPPPPPPPPPMMMMMMMMM###......#####MMMMMMMT",
    "MMMMMMM..MMMMMMMMMMMMMMMMMMMMPPPPPPPPMMMMMMM#####......#####MMMMMMMT",
    "MMMMMM...MMMMMMMMMMMMMMMMMMMMM###PPPP#####MM###.........####MMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM##HHHPPPPHHHHH#####.........##MMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHPPPPPPPP.......##MMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHPPPPPPPP.......##MMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHH##...........##MMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHH###############MMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM##HHHHHH..HHHH##MMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM########..######MMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMM#######################..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMM#.........................#MMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMM#........................#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMM#..#######.##############MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMM#..#MMMMM#.#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMM#..#MMMMM#.#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMM#..#MMMMM#.#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMM#..#MMMMMM#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMM#..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMM#..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMM#..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMM#..######################MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMM#........................#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMM#........................#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMM####.#################..#MMMMMM#MMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMM#.#MMMMMMMMMMMMMMM#..#MMMMM#.#MMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMM#.#MMMMMMMMMMMMMMM#..#MMMMM#.#MMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMM#.#MMMMMMMMMMMMMMM#..#MMMMM#.#MMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMM#MMMMMMMMMMMMMMMM#..#MMMMM#.#MMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#..#######.##############MMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#........................#MMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#........................#MMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM######################..#MMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#########..####MMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHH#MMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHH#MMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHH#MMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHH#MMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHH#MMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM######RR########MMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHH#MMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHH#MMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHTTTTTTTTTTTTTT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHH#MMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHH#MMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#############MMMM"
  ],
  "props": [
    {"id":"entry_crystal","kind":"portal","x":52,"y":81,"size":80},
    {"id":"storm_hearth","kind":"hearth","x":38,"y":47,"size":77},
    {"id":"storm_relay_west","kind":"relay","x":18,"y":18,"size":65},
    {"id":"storm_relay_east","kind":"relay","x":51,"y":19,"size":65},
    {"id":"storm_gate","kind":"gate","x":34,"y":15},
    {"id":"storm_start","kind":"start","x":34,"y":13},
    {"id":"storm_chest_galleries","kind":"chest","x":6,"y":42,"size":43,"chestType":"common"},
    {"id":"storm_chest_watchpost","kind":"chest","x":5,"y":15,"size":43,"chestType":"common"},
    {"id":"storm_chest_conductor","kind":"chest","x":24,"y":23,"size":43,"chestType":"common"},
    {"id":"storm_chest_shorted_loop","kind":"chest","x":18,"y":29,"size":43,"chestType":"common"},
    {"id":"storm_chest_raised_square","kind":"chest","x":43,"y":31,"size":43,"chestType":"common"},
    {"id":"storm_chest_broken_rail","kind":"chest","x":44,"y":45,"size":43,"chestType":"common"},
    {"id":"storm_chest_upper_spire","kind":"chest","x":61,"y":13,"size":43,"chestType":"common"},
    {"id":"storm_chest_east_ledge","kind":"chest","x":62,"y":23,"size":43,"chestType":"common"},
    {"id":"storm_chest_pendulum_hook","kind":"chest","x":64,"y":29,"size":43,"chestType":"common"},
    {"id":"storm_chest_chain_end","kind":"chest","x":62,"y":38,"size":43,"chestType":"common"},
    {"id":"storm_chest_sky_altar","kind":"chest","x":41,"y":6,"size":43,"chestType":"common"},
    {"id":"storm_chest_sky_relic","kind":"chest","x":27,"y":9,"size":43,"chestType":"rare"},
    {"id":"storm_reward","kind":"chest","x":37,"y":7,"size":60,"chestType":"rare"},
    {"id":"storm_exit","kind":"stairs","x":34,"y":4,"size":88},
    {"id":"storm_new_maze_chest_1","kind":"chest","x":22,"y":60},
    {"id":"storm_new_maze_chest_2","kind":"chest","x":17,"y":71},
    {"id":"storm_new_maze_chest_3","kind":"chest","x":44,"y":69},
    {"id":"storm_rail_entry","kind":"rail","x":54,"y":83,"w":1.6,"h":1.45},
    {"id":"storm_board_entry","kind":"rail_board","x":57,"y":85},
    {"id":"storm_rail_boss","kind":"rail","x":51,"y":7,"w":1.6,"h":1.45},
    {"id":"storm_board_boss","kind":"rail_board","x":57,"y":4}
  ],
  "areas": [
    {"id":"entry","name":"空渡りの祭壇","x":29,"y":43,"w":14,"h":8,"sign":{"x":34,"y":45}},
    {"id":"court","name":"雷送の中庭","x":25,"y":30,"w":22,"h":10,"sign":{"x":35,"y":37}},
    {"id":"west","name":"避雷機関室","x":10,"y":21,"w":17,"h":14,"sign":{"x":19,"y":23}},
    {"id":"southwest","name":"鎖橋の迷路","x":8,"y":33,"w":16,"h":10,"sign":{"x":16,"y":36}},
    {"id":"east","name":"蓄電の回廊","x":46,"y":23,"w":16,"h":13,"sign":{"x":55,"y":32}},
    {"id":"east_lower","name":"風の桟橋","x":46,"y":38,"w":14,"h":9,"sign":{"x":53,"y":43}},
    {"id":"west_relay","name":"西の通電室","x":11,"y":13,"w":14,"h":9,"sign":{"x":21,"y":19.6}},
    {"id":"east_relay","name":"東の通電室","x":49,"y":15,"w":10,"h":9,"sign":{"x":56,"y":21}},
    {"id":"approach","name":"雷冠の大門","x":28,"y":16,"w":14,"h":9,"sign":{"x":34,"y":22}},
    {"id":"boss","name":"雷冠鳥の玉座","x":22,"y":3,"w":25,"h":12,"sign":{"x":34,"y":4.55}},
    {"id":"approach_extension","name":"雲海の渡り廊下","x":12,"y":54,"w":47,"h":24,"sign":{"x":35,"y":70}}
  ],
  "enemies": [
    {"id":"storm_wisp_1","key":"storm_wisp","name":"雷灯のウィスプ","x":35,"y":40,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_wisp_2","key":"storm_wisp","name":"雷灯のウィスプ","x":41,"y":32,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_hound_3","key":"storm_hound","name":"疾雷の猟犬","x":30,"y":37,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_4","key":"storm_wisp","name":"雷灯のウィスプ","x":28,"y":33,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_golem_5","key":"storm_golem","name":"蓄電ゴーレム","x":41,"y":31,"max":103,"hp":103,"atk":23,"def":11,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"storm_hound_6","key":"storm_hound","name":"疾雷の猟犬","x":21,"y":35,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_7","key":"storm_wisp","name":"雷灯のウィスプ","x":12,"y":36,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_golem_8","key":"storm_golem","name":"蓄電ゴーレム","x":14,"y":31,"max":103,"hp":103,"atk":23,"def":11,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"storm_wisp_9","key":"storm_wisp","name":"雷灯のウィスプ","x":13,"y":26,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_hound_10","key":"storm_hound","name":"疾雷の猟犬","x":23,"y":28,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_11","key":"storm_wisp","name":"雷灯のウィスプ","x":15,"y":17,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_hound_12","key":"storm_hound","name":"疾雷の猟犬","x":21,"y":17,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_13","key":"storm_wisp","name":"雷灯のウィスプ","x":25,"y":19,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_golem_14","key":"storm_golem","name":"蓄電ゴーレム","x":47,"y":27,"max":103,"hp":103,"atk":23,"def":11,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"storm_hound_15","key":"storm_hound","name":"疾雷の猟犬","x":53,"y":27,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_16","key":"storm_wisp","name":"雷灯のウィスプ","x":59,"y":30,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_golem_17","key":"storm_golem","name":"蓄電ゴーレム","x":54,"y":33,"max":103,"hp":103,"atk":23,"def":11,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"storm_hound_18","key":"storm_hound","name":"疾雷の猟犬","x":53,"y":44,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_19","key":"storm_wisp","name":"雷灯のウィスプ","x":51,"y":37,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_golem_20","key":"storm_golem","name":"蓄電ゴーレム","x":48,"y":35,"max":103,"hp":103,"atk":23,"def":11,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"storm_wisp_21","key":"storm_wisp","name":"雷灯のウィスプ","x":55,"y":22,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_hound_22","key":"storm_hound","name":"疾雷の猟犬","x":56,"y":18,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_23","key":"storm_wisp","name":"雷灯のウィスプ","x":60,"y":18,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_conductor","key":"storm_conductor","name":"雷導装甲ライゼン","x":19,"y":27,"max":285,"hp":285,"atk":27,"def":13,"dir":"down","moveIntervalMs":320,"attackIntervalMs":1130,"elite":true},
    {"id":"storm_new_maze_mob_1","key":"storm_wisp","name":"雷灯のウィスプ","x":16,"y":55,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_new_maze_mob_2","key":"storm_wisp","name":"雷灯のウィスプ","x":26,"y":66,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_new_maze_mob_3","key":"storm_hound","name":"疾雷の猟犬","x":50,"y":74,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890}
  ],
  "railway": {
    "route": [
      {"x":54,"y":86}, {"x":55,"y":86}, {"x":56,"y":86}, {"x":57,"y":86}, {"x":58,"y":86}, {"x":59,"y":86},
      {"x":60,"y":86}, {"x":61,"y":86}, {"x":62,"y":86}, {"x":63,"y":86}, {"x":64,"y":86}, {"x":65,"y":86},
      {"x":66,"y":86}, {"x":67,"y":86}, {"x":67,"y":85}, {"x":67,"y":84}, {"x":67,"y":83}, {"x":67,"y":82},
      {"x":67,"y":81}, {"x":67,"y":80}, {"x":67,"y":79}, {"x":67,"y":78}, {"x":67,"y":77}, {"x":67,"y":76},
      {"x":67,"y":75}, {"x":67,"y":74}, {"x":67,"y":73}, {"x":67,"y":72}, {"x":67,"y":71}, {"x":67,"y":70},
      {"x":67,"y":69}, {"x":67,"y":68}, {"x":67,"y":67}, {"x":67,"y":66}, {"x":67,"y":65}, {"x":67,"y":64},
      {"x":67,"y":63}, {"x":67,"y":62}, {"x":67,"y":61}, {"x":67,"y":60}, {"x":67,"y":59}, {"x":67,"y":58},
      {"x":67,"y":57}, {"x":67,"y":56}, {"x":67,"y":55}, {"x":67,"y":54}, {"x":67,"y":53}, {"x":67,"y":52},
      {"x":67,"y":51}, {"x":67,"y":50}, {"x":67,"y":49}, {"x":67,"y":48}, {"x":67,"y":47}, {"x":67,"y":46},
      {"x":67,"y":45}, {"x":67,"y":44}, {"x":67,"y":43}, {"x":67,"y":42}, {"x":67,"y":41}, {"x":67,"y":40},
      {"x":67,"y":39}, {"x":67,"y":38}, {"x":67,"y":37}, {"x":67,"y":36}, {"x":67,"y":35}, {"x":67,"y":34},
      {"x":67,"y":33}, {"x":67,"y":32}, {"x":67,"y":31}, {"x":67,"y":30}, {"x":67,"y":29}, {"x":67,"y":28},
      {"x":67,"y":27}, {"x":67,"y":26}, {"x":67,"y":25}, {"x":67,"y":24}, {"x":67,"y":23}, {"x":67,"y":22},
      {"x":67,"y":21}, {"x":67,"y":20}, {"x":67,"y":19}, {"x":67,"y":18}, {"x":67,"y":17}, {"x":67,"y":16},
      {"x":67,"y":15}, {"x":67,"y":14}, {"x":67,"y":13}, {"x":67,"y":12}, {"x":67,"y":11}, {"x":67,"y":10},
      {"x":67,"y":9}, {"x":67,"y":8}, {"x":67,"y":7}, {"x":67,"y":6}, {"x":67,"y":5}, {"x":66,"y":5},
      {"x":65,"y":5}, {"x":64,"y":5}, {"x":63,"y":5}, {"x":62,"y":5}, {"x":61,"y":5}, {"x":60,"y":5},
      {"x":59,"y":5}, {"x":58,"y":5}, {"x":57,"y":5}, {"x":56,"y":5}, {"x":55,"y":5}
    ],
    "stations": [
      {"id":"entry","name":"入口駅","x":51,"y":84,"w":13,"h":5,"gateX":54,"gateY":83,"padX":57,"padY":85},
      {"id":"boss","name":"ボス部屋・裏口駅","x":49,"y":3,"w":19,"h":7,"gateX":51,"gateY":7,"padX":57,"padY":4}
    ],
    "fare": 500,
    "duration": 8300,
    "rear": {"x":47,"y":8,"w":1,"h":2}
  }
}
$floor4$::jsonb where id='floor4';
update public.online_adventure_config set data=data||$floor5$
{
  "height": 98,
  "spawn": {"x":31,"y":88},
  "rows": [
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMM#######################MMMMHHHHHHHHHHHHHHHHHHM",
    "MMMMMMMMMMMMMMMMMMMMM####AAAAAAAAAAAAAAAAAAAAA####MHHHHHHHHHHHHHHHHHHM",
    "MMMMMMMMMMMMMMMMMMMMM##A#AAAAAAAAAAAAAAAAAAAAA#A##MHHHHHTTTTTTTTTTTTTT",
    "MMMMMMMMMMMMMMMMMMMMM##A#AMMAAMMAAAAAAAAMMAMMA#A##MHHHHHHHHHHHHHHHHHHT",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAAAA##MMMRRMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAAAAARPPPPPPMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAMAAAAAAAAAAAAAAAAARPPPPPPMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAMAAAAAAAAAAAAAAAA##MMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM##AAMMAAAAAAAAAAAAMAAAAMMAA##MMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAMAAAAAAAA##MMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM####AAAAAAAAAAAAAAAAAAAAA####MMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM####AAAAAAAAAAAAAAAAAAAAA####MMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAA##AAAAAAAAA##AAAAAA##MMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAA##AAAAAAAAA##AAAAAA##MMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAAAA##MMMMMMMMMMMMMMMMMMMT",
    "MMMMMM.MMMMMMMMMMMMMM#####AAAAAAAAAAAAAAAAAAA#####MMMMMMMMMMMM...MMMMT",
    "MMMMMM.MMMMMMMMMMMMMM#############RRR#############MMMMMMMMMMMMMM.MMMMT",
    "MMMMMM.MM..############MMMMMMMMM##...##MMMMMMMMMMMMMMMMMMMMMMMMM.MMMMT",
    "MMMMMM..............##############...#######################..PPPMMMMT",
    "MMMMMMMMM...........###########VVVVVVVVV####################..PPPMMMMT",
    "MMMMMMMMM##VVVVVVVV############VVVVVV##V###########VVVVVVVPPPPPPPMMMMT",
    "MMMMMMMMM#.VVVVVV#VVV#........#VVVVVVVVV###...#####VV##VVVPPPPMMMMMMMT",
    "MMMMMMMMM#.VVVV###VVV#........#VV##VVVVV###........VV##VVVVV#MMMMMMMMT",
    "MMMMMMMMM#.VVVVVVVVVV....######VVVVVVVVV###........VVVVVV#VV#MMMMMMMMT",
    "MMMMMMMMM#.V#VVVVVVVV......#######.....PPPPPP.P.###VVVVVVVVV#MMMMMMMMT",
    "MMMMMMMMM#.V#VVVVVV........##########..PPPPPP.P.###VVVV#VVVV.MMMMMMMMT",
    "MMMMMMMMM#....#...#######..##########.........P.###VVVV#VVVV.MMMMMMMMT",
    "MMMMMMMM##....#...#######.PPPPP..#####...#####P....VVVVVVVVV.MMMM..MMT",
    "MMMMMMMM##....PPPPPP##....PPPPP..#####...#####........#VVVVV.###M..MMT",
    "MMMMMMMM##...##...P###...#####...####....##################..###M..MMT",
    "MMMMMMMM##...##..#P##BBBBB####...#...........#######..........##M.MMMT",
    "MMMMMMMM##...##..#P##BBBBB####...PPPPPP......#######..###..PP..PPPMMMT",
    "MMMMMMMM##......BBPBBBBBBMM###.MM#...###......###.##.......PP..PPPMMMT",
    "MMMMMMMM##...###BBB##BBBBB####...#..PPPPPP..........MMMMM##PP..#MMMMMT",
    "MMMMMMMM##......BBB##BBBBB########...#######........MMMMM##PP..#MMMMMT",
    "MMMMMMMM##......BBBBBBBBBB########...#######....MM..MMMMM####.M#MMMMMT",
    "MMMMMMMM##...###BBBBBBBBBBBB######...########PPPP...MMMMM####.M#MMMMMT",
    "MMMMMMMM#....###BBBBBBBB##BB######..............##.............#MMMMMT",
    "MMMMMMM......###BBBBBBBBBBMM##..#....MM.........###....##PPPPP.#MMMMMT",
    "MMMMMMM.##...########..BBBBB##..#...............#........PPPPP.PPPPMMT",
    "MMMMMMM.##....................###.......###....PP..............PPPPMMT",
    "MMMMMM..#####...........PPP...##...............PP......#########MM.MMT",
    "MMMMMMMM################PPP..................MMPP.M....#########MM.MMT",
    "MMMMMMMMMMMMMMM##################PPPPP#########PP......###MMMMMM...MMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM##PPPPP####.....PP##......#MMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM##PPPPP####...............#MMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM##PPPPP##M###########.....#MMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM######HHHHH############.PP....#MMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM###HHHHHHHHHHHH########.PP#####MMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHHH#MMMMM.PPMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHHH#MMMMM.PP...MMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHHH#MMMMM........MMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM###HHHHH..HHHHH###MMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM########..########MMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#..#####################MMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#.......................#MMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#.......................#MMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM############.########..#MMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#.#MMMMMM#..#MMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#MMMMMMM#..#MMMMMMMMMMT",
    "MMMMMMMMMMMMMMMM##############################MMMMMMMMM#..#MMMMMMMMMMT",
    "MMMMMMMMMMMMMMM#..............................#MMMMMMMM#..#MMMMMMMMMMT",
    "MMMMMMMMMMMMMMM#..............................#MMMMMMMM#..#MMMMMMMMMMT",
    "MMMMMMMMMMMMMMM#..#########.################..##########..#MMMMMMMMMMT",
    "MMMMMMMMMMMMMMM#..#MMMMMMM#.#MMMMMMMMMMMMMM#..............#MMMMMMMMMMT",
    "MMMMMMMMMMMMMMM#..#MMMMMMM#.#MMMMMMMMMMMMMM#.............#MMMMMMMMMMMT",
    "MMMMMMMMMMMMMMM#..#MMMMMMM#.#MMMMMMMMMMMMMMM#############MMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMM#..#MMMMMMMM#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMM#..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMM#..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMM#..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMM#..#################MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMM#...................#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMM#...................#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMM####.############..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMM#.#MMMMMMMMMM#..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMM#.#MMMMMMMMMM#..#MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMM#.#MMM########..#####MMMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMM#MMM#HHHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMM########RR########MMMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMMT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#############MMMMMMMMMMMMMMMMMMMMMMMMMMM"
  ],
  "props": [
    {"id":"entry_crystal","kind":"portal","x":30,"y":89,"size":80},
    {"id":"dark_hearth","kind":"hearth","x":39,"y":53,"size":76},
    {"id":"dark_seal_west","kind":"seal","x":14,"y":25,"size":72},
    {"id":"dark_seal_east","kind":"seal","x":55,"y":26,"size":72},
    {"id":"dark_seal_north","kind":"seal","x":35,"y":23,"size":72},
    {"id":"dark_gate","kind":"gate","x":35,"y":18},
    {"id":"dark_start","kind":"start","x":35,"y":16},
    {"id":"dark_brazier_nw","kind":"brazier","x":27,"y":7,"size":66},
    {"id":"dark_brazier_ne","kind":"brazier","x":43,"y":7,"size":66},
    {"id":"dark_brazier_sw","kind":"brazier","x":27,"y":13,"size":66},
    {"id":"dark_brazier_se","kind":"brazier","x":43,"y":13,"size":66},
    {"id":"dark_chest_burial_vault","kind":"chest","x":6,"y":43,"size":43,"chestType":"common"},
    {"id":"dark_chest_sealed_scriptorium","kind":"chest","x":6,"y":17,"size":43,"chestType":"rare"},
    {"id":"dark_chest_iron_gallery","kind":"chest","x":24,"y":23,"size":43,"chestType":"common"},
    {"id":"dark_chest_watch_cistern","kind":"chest","x":26,"y":42,"size":43,"chestType":"common"},
    {"id":"dark_chest_dark_artery","kind":"chest","x":43,"y":32,"size":43,"chestType":"common"},
    {"id":"dark_chest_west_annex","kind":"chest","x":11,"y":32,"size":43,"chestType":"common"},
    {"id":"dark_chest_widow_ledge","kind":"chest","x":62,"y":17,"size":43,"chestType":"common"},
    {"id":"dark_chest_riven_stairs","kind":"chest","x":66,"y":29,"size":43,"chestType":"common"},
    {"id":"dark_chest_forgotten_vestry","kind":"chest","x":64,"y":45,"size":43,"chestType":"rare"},
    {"id":"dark_chest_lost_quarry","kind":"chest","x":57,"y":53,"size":43,"chestType":"common"},
    {"id":"dark_chest_occult_aisle","kind":"chest","x":48,"y":29,"size":43,"chestType":"common"},
    {"id":"dark_exit","kind":"stairs","x":35,"y":4,"size":88},
    {"id":"dark_reward","kind":"chest","x":39,"y":8,"size":62,"chestType":"rare"},
    {"id":"dark_new_maze_chest_1","kind":"chest","x":47,"y":65},
    {"id":"dark_new_maze_chest_2","kind":"chest","x":27,"y":73},
    {"id":"dark_new_maze_chest_3","kind":"chest","x":20,"y":84},
    {"id":"dark_rail_entry","kind":"rail","x":33,"y":91,"w":1.6,"h":1.45},
    {"id":"dark_board_entry","kind":"rail_board","x":36,"y":93},
    {"id":"dark_rail_boss","kind":"rail","x":53,"y":6,"w":1.6,"h":1.45},
    {"id":"dark_board_boss","kind":"rail_board","x":58,"y":3}
  ],
  "areas": [
    {"id":"entry","name":"黒曜の拠点","x":27,"y":49,"w":18,"h":10,"sign":{"x":35,"y":51}},
    {"id":"south","name":"沈黙の回廊","x":24,"y":40,"w":23,"h":9,"sign":{"x":35,"y":42}},
    {"id":"west_lower","name":"追憶の地下墓所","x":6,"y":28,"w":21,"h":17,"sign":{"x":13,"y":40}},
    {"id":"warden","name":"封印守の間","x":15,"y":31,"w":17,"h":15,"sign":{"x":22,"y":35}},
    {"id":"west","name":"西の封印廊","x":9,"y":19,"w":16,"h":11,"sign":{"x":19,"y":23.4}},
    {"id":"north","name":"北の封印廊","x":28,"y":19,"w":13,"h":11,"sign":{"x":39,"y":23}},
    {"id":"east","name":"東の封印廊","x":50,"y":20,"w":13,"h":15,"sign":{"x":53,"y":29.6}},
    {"id":"east_lower","name":"落日の礼拝堂","x":40,"y":30,"w":27,"h":24,"sign":{"x":53,"y":41.8}},
    {"id":"gate","name":"冥王の大門","x":32,"y":18,"w":7,"h":4,"sign":{"x":35,"y":20}},
    {"id":"arena","name":"冥王の玉座","x":21,"y":3,"w":29,"h":15,"sign":{"x":35,"y":5.5}},
    {"id":"approach_extension","name":"古き墓守の路","x":15,"y":61,"w":43,"h":24,"sign":{"x":27,"y":69}}
  ],
  "enemies": [
    {"id":"dark_wraith_1","key":"dark_wraith","name":"黒霧のレイス","x":34,"y":46,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_hound_2","key":"dark_hound","name":"冥府の猟犬","x":37,"y":43,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_knight_3","key":"dark_knight","name":"黒曜の衛兵","x":28,"y":43,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_wraith_4","key":"dark_wraith","name":"黒霧のレイス","x":17,"y":42,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_hound_5","key":"dark_hound","name":"冥府の猟犬","x":11,"y":35,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_knight_6","key":"dark_knight","name":"黒曜の衛兵","x":18,"y":37,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_wraith_7","key":"dark_wraith","name":"黒霧のレイス","x":16,"y":31,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_knight_8","key":"dark_knight","name":"黒曜の衛兵","x":22,"y":34,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_hound_9","key":"dark_hound","name":"冥府の猟犬","x":23,"y":32,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_wraith_10","key":"dark_wraith","name":"黒霧のレイス","x":18,"y":26,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_hound_11","key":"dark_hound","name":"冥府の猟犬","x":16,"y":22,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_wraith_12","key":"dark_wraith","name":"黒霧のレイス","x":26,"y":27,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_knight_13","key":"dark_knight","name":"黒曜の衛兵","x":31,"y":31,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_wraith_14","key":"dark_wraith","name":"黒霧のレイス","x":35,"y":26,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_hound_15","key":"dark_hound","name":"冥府の猟犬","x":36,"y":22,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_knight_16","key":"dark_knight","name":"黒曜の衛兵","x":43,"y":25,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_hound_17","key":"dark_hound","name":"冥府の猟犬","x":51,"y":26,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_wraith_18","key":"dark_wraith","name":"黒霧のレイス","x":59,"y":28,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_knight_19","key":"dark_knight","name":"黒曜の衛兵","x":57,"y":32,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_wraith_20","key":"dark_wraith","name":"黒霧のレイス","x":53,"y":32,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_hound_21","key":"dark_hound","name":"冥府の猟犬","x":60,"y":39,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_knight_22","key":"dark_knight","name":"黒曜の衛兵","x":50,"y":39,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_hound_23","key":"dark_hound","name":"冥府の猟犬","x":52,"y":47,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_wraith_24","key":"dark_wraith","name":"黒霧のレイス","x":56,"y":48,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_hound_25","key":"dark_hound","name":"冥府の猟犬","x":46,"y":40,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_wraith_26","key":"dark_wraith","name":"黒霧のレイス","x":61,"y":23,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_knight_27","key":"dark_knight","name":"黒曜の衛兵","x":65,"y":32,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_warden","key":"dark_warden","name":"黒廟の番人","x":22,"y":37,"max":375,"hp":375,"atk":31,"def":15,"dir":"down","moveIntervalMs":301,"attackIntervalMs":1100,"elite":true},
    {"id":"dark_new_maze_mob_1","key":"dark_wraith","name":"黒霧のレイス","x":48,"y":62,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_new_maze_mob_2","key":"dark_hound","name":"冥府の猟犬","x":39,"y":68,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_new_maze_mob_3","key":"dark_knight","name":"黒曜の衛兵","x":26,"y":79,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180}
  ],
  "railway": {
    "route": [
      {"x":33,"y":94}, {"x":34,"y":94}, {"x":35,"y":94}, {"x":36,"y":94}, {"x":37,"y":94}, {"x":38,"y":94},
      {"x":39,"y":94}, {"x":40,"y":94}, {"x":41,"y":94}, {"x":42,"y":94}, {"x":43,"y":94}, {"x":44,"y":94},
      {"x":45,"y":94}, {"x":46,"y":94}, {"x":47,"y":94}, {"x":48,"y":94}, {"x":49,"y":94}, {"x":50,"y":94},
      {"x":51,"y":94}, {"x":52,"y":94}, {"x":53,"y":94}, {"x":54,"y":94}, {"x":55,"y":94}, {"x":56,"y":94},
      {"x":57,"y":94}, {"x":58,"y":94}, {"x":59,"y":94}, {"x":60,"y":94}, {"x":61,"y":94}, {"x":62,"y":94},
      {"x":63,"y":94}, {"x":64,"y":94}, {"x":65,"y":94}, {"x":66,"y":94}, {"x":67,"y":94}, {"x":68,"y":94},
      {"x":69,"y":94}, {"x":69,"y":93}, {"x":69,"y":92}, {"x":69,"y":91}, {"x":69,"y":90}, {"x":69,"y":89},
      {"x":69,"y":88}, {"x":69,"y":87}, {"x":69,"y":86}, {"x":69,"y":85}, {"x":69,"y":84}, {"x":69,"y":83},
      {"x":69,"y":82}, {"x":69,"y":81}, {"x":69,"y":80}, {"x":69,"y":79}, {"x":69,"y":78}, {"x":69,"y":77},
      {"x":69,"y":76}, {"x":69,"y":75}, {"x":69,"y":74}, {"x":69,"y":73}, {"x":69,"y":72}, {"x":69,"y":71},
      {"x":69,"y":70}, {"x":69,"y":69}, {"x":69,"y":68}, {"x":69,"y":67}, {"x":69,"y":66}, {"x":69,"y":65},
      {"x":69,"y":64}, {"x":69,"y":63}, {"x":69,"y":62}, {"x":69,"y":61}, {"x":69,"y":60}, {"x":69,"y":59},
      {"x":69,"y":58}, {"x":69,"y":57}, {"x":69,"y":56}, {"x":69,"y":55}, {"x":69,"y":54}, {"x":69,"y":53},
      {"x":69,"y":52}, {"x":69,"y":51}, {"x":69,"y":50}, {"x":69,"y":49}, {"x":69,"y":48}, {"x":69,"y":47},
      {"x":69,"y":46}, {"x":69,"y":45}, {"x":69,"y":44}, {"x":69,"y":43}, {"x":69,"y":42}, {"x":69,"y":41},
      {"x":69,"y":40}, {"x":69,"y":39}, {"x":69,"y":38}, {"x":69,"y":37}, {"x":69,"y":36}, {"x":69,"y":35},
      {"x":69,"y":34}, {"x":69,"y":33}, {"x":69,"y":32}, {"x":69,"y":31}, {"x":69,"y":30}, {"x":69,"y":29},
      {"x":69,"y":28}, {"x":69,"y":27}, {"x":69,"y":26}, {"x":69,"y":25}, {"x":69,"y":24}, {"x":69,"y":23},
      {"x":69,"y":22}, {"x":69,"y":21}, {"x":69,"y":20}, {"x":69,"y":19}, {"x":69,"y":18}, {"x":69,"y":17},
      {"x":69,"y":16}, {"x":69,"y":15}, {"x":69,"y":14}, {"x":69,"y":13}, {"x":69,"y":12}, {"x":69,"y":11},
      {"x":69,"y":10}, {"x":69,"y":9}, {"x":69,"y":8}, {"x":69,"y":7}, {"x":69,"y":6}, {"x":69,"y":5},
      {"x":69,"y":4}, {"x":68,"y":4}, {"x":67,"y":4}, {"x":66,"y":4}, {"x":65,"y":4}, {"x":64,"y":4},
      {"x":63,"y":4}, {"x":62,"y":4}, {"x":61,"y":4}, {"x":60,"y":4}, {"x":59,"y":4}, {"x":58,"y":4},
      {"x":57,"y":4}, {"x":56,"y":4}
    ],
    "stations": [
      {"id":"entry","name":"入口駅","x":30,"y":92,"w":13,"h":5,"gateX":33,"gateY":91,"padX":36,"padY":93},
      {"id":"boss","name":"ボス部屋・裏口駅","x":51,"y":2,"w":19,"h":7,"gateX":53,"gateY":6,"padX":58,"padY":3}
    ],
    "fare": 500,
    "duration": 8300,
    "rear": {"x":49,"y":7,"w":1,"h":2}
  }
}
$floor5$::jsonb where id='floor5';

-- Old raids keep all health, kills, chest discoveries, and cached actor IDs.
-- New side routes get only their own new, stable enemy spawn IDs.
do $maps$
declare floor_no int;theme text;new_mobs jsonb;
begin
 for floor_no,theme in select * from (values(2,'snow'),(3,'magma'),(4,'storm'),(5,'dark')) floors(floor_no,theme) loop
  select jsonb_agg(enemy) into new_mobs
  from online_adventure_config c cross join jsonb_array_elements(c.data->'enemies') enemy
  where c.id='floor'||floor_no and enemy->>'id' like theme||'\_new\_maze\_mob\_%';
  execute format('update public.online_adventure_%I set snapshot=jsonb_set(snapshot,''{enemies}'',
    coalesce(snapshot->''enemies'',''[]''::jsonb)||$1) where jsonb_array_length($1)>0
    and not exists(select 1 from jsonb_array_elements(snapshot->''enemies'') existing
      cross join jsonb_array_elements($1) added where existing->>''id''=added->>''id'')',theme) using new_mobs;
 end loop;
end$maps$;

-- This is a height-only extension. Zero-pad instead of letting the next
-- exploration write replace the existing explored tiles.
update public.online_adventure_maps e
set tiles=e.tiles||decode(repeat('00',((c.data->>'width')::int*(c.data->>'height')::int+7)/8-length(e.tiles)),'hex'),
 revision=e.revision+1
from public.online_adventure_config c
where c.id='floor'||e.floor and e.floor between 2 and 5
 and length(e.tiles)<((c.data->>'width')::int*(c.data->>'height')::int+7)/8;

-- The previous snow shortcut is sealed at two tiles. Protect saves on the seam
-- while keeping nearby members, treasure and saved combat state in place.
do $snow_seam$
declare member online_adventure_members; landing record; cfg jsonb:=online_snow_plan();
begin
 for member in select * from online_adventure_members where floor=2 and y=61 and x between 34 and 35 loop
  select xx.x,yy.y into landing from generate_series(32,37) xx(x) cross join generate_series(62,64) yy(y)
  where not online_snow_blocked(cfg,online_snow_state(member.room_id),xx.x,yy.y,member.rail_gates)
   and not exists(select 1 from online_adventure_members other where other.room_id=member.room_id
    and other.floor=2 and other.finished_at is null and other.character_id<>member.character_id
    and other.x=xx.x and other.y=yy.y)
  order by abs(xx.x-member.x)+abs(yy.y-member.y),xx.x,yy.y limit 1;
  update online_adventure_members set x=coalesce(landing.x,member.x),y=coalesce(landing.y,62) where id=member.id;
 end loop;
end$snow_seam$;
update online_adventure_loot set y=62 where floor=2 and y=61 and x between 34 and 35;

-- Existing verified battle participants can ride without re-entering the fight.
-- Current in-combat saves can prove presence just as at an ordinary battle start.
do $existing_unlocks$
declare floor_no int;theme text;
begin
 for floor_no,theme in select * from (values(3,'magma'),(4,'storm'),(5,'dark')) floors(floor_no,theme) loop
  execute format('insert into online_room_rail_unlocks(room_id,character_id,floor)
   select f.room_id,m.character_id,$1 from public.online_adventure_%I f
   join online_adventure_members m on m.room_id=f.room_id and m.finished_at is null
   where (f.snapshot#>>''{bossEncounter,phase}'' in (''battle'',''cleared'')
     and (coalesce(f.snapshot#>''{bossEncounter,participants}'',''[]''::jsonb)?m.character_id::text
       or exists(select 1 from jsonb_array_elements(f.snapshot->''enemies'') enemy
        where enemy->>''id''=online_area_boss_id($1) and (enemy->>''hp'')::int<=0
         and coalesce(enemy->''contributors'',''{}''::jsonb)?m.character_id::text)))
    or (f.snapshot#>>''{bossEncounter,phase}''=''battle'' and m.floor=$1 and m.rail_trip is null
     and online_magma_in_area(online_deep_rail_plan($1)->''arena'',m.x,m.y) and exists(
      select 1 from online_presence p join online_characters c on c.id=p.character_id
      where p.character_id=m.character_id and p.location=''dungeon'' and c.hp>0
      and p.seen_at>clock_timestamp()-interval ''8 seconds''))
   on conflict do nothing',theme) using floor_no;
 end loop;
end$existing_unlocks$;

commit;
