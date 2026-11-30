begin;

create table public.online_adventure_snow (
 room_id uuid primary key references public.online_adventure_rooms(id) on delete cascade,
 snapshot jsonb not null
);
alter table public.online_adventure_snow enable row level security;
revoke all on public.online_adventure_snow from public,anon,authenticated;
insert into public.online_adventure_config(id,data) values('floor2',$snow$
{
  "width": 72,
  "height": 80,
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
    "########################AAAAAAAAAAAAAAAAAAAAAA##########################",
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
    "####################....#####..#####..###..#######LLLLLLLLLLL..L########",
    "####################....#####..............#######LLLLLLLLLLLLLL########",
    "#############################..............#############################",
    "#############################.......####################################",
    "##################################..####################################",
    "##################################..####################################",
    "##################################..####################################",
    "##################################..####################################",
    "############################HHHHHH..HHHHHH##############################",
    "############################HHHHHH..HHHHHH##############################",
    "############################HHHHHHHHHHHHHH##############################",
    "############################HHHHHHHHHHHHHH##############################",
    "############################HHHHHHHHHHHHHH##############################",
    "############################HHHHHHHHHHHHHH##############################",
    "############################HHHHHHHHHHHHHH##############################",
    "############################HHHHHHHHHHHHHH##############################",
    "##################################RR####################################",
    "###############################RRRRRRRRRRRR#############################",
    "###############################RRRRRRRRRRRR#############################",
    "###############################RRRRRRRRRRRR#############################",
    "###############################RRRRRRRRRRRR#############################",
    "###############################RRRRRRRRRRRR#############################",
    "###############################RRRRRRRRRRRR#############################",
    "########################################################################",
    "########################################################################",
    "########################################################################"
  ],
  "spawn": {
    "x": 35,
    "y": 67
  },
  "arena": {
    "x": 24,
    "y": 11,
    "w": 22,
    "h": 14
  },
  "props": [
    {"id": "entry_crystal","kind": "portal","x": 35,"y": 68,"size": 78},
    {"id": "snow_hearth","kind": "hearth","x": 31,"y": 65,"w": 1.6,"h": 1.7,"frame": 6},
    {"id": "snow_furnace","kind": "furnace","x": 38,"y": 32,"w": 1.25,"h": 1.55,"frame": 7},
    {"id": "snow_stairs","kind": "stairs","x": 34,"y": 13,"w": 2.8,"h": 2},
    {"id": "snow_bell","kind": "decor","x": 35,"y": 11,"w": 4.2,"h": 3.0,"frame": 10},
    {"id": "snow_vent","kind": "decor","x": 8,"y": 46,"w": 1.25,"h": 1.3,"frame": 3},
    {"id": "snow_pad","kind": "pad","x": 61,"y": 28,"w": 0.88,"h": 0.75,"frame": 9},
    {"id": "snow_start","kind": "start","x": 35,"y": 22,"w": 0.92,"h": 0.75,"frame": 9},
    {"id": "snow_chest_1","kind": "chest","x": 24,"y": 43,"size": 43,"chestType": "common"},
    {"id": "snow_chest_2","kind": "chest","x": 42,"y": 43,"size": 43,"chestType": "common"},
    {"id": "snow_chest_3","kind": "chest","x": 20,"y": 54,"size": 43,"chestType": "common"},
    {"id": "snow_chest_4","kind": "chest","x": 58,"y": 30,"size": 43,"chestType": "common"},
    {"id": "snow_chest_5","kind": "chest","x": 61,"y": 53,"size": 43,"chestType": "common"},
    {"id": "snow_chest_6","kind": "chest","x": 67,"y": 29,"size": 43,"chestType": "rare"},
    {"id": "snow_decor_0","kind": "decor","x": 25,"y": 44,"w": 1.5,"h": 2.25,"frame": 0},
    {"id": "snow_decor_1","kind": "decor","x": 28,"y": 48,"w": 1.5,"h": 2.4,"frame": 0},
    {"id": "snow_decor_2","kind": "decor","x": 32,"y": 52,"w": 1.5,"h": 2.35,"frame": 0},
    {"id": "snow_decor_3","kind": "decor","x": 40,"y": 46,"w": 1.4,"h": 2.2,"frame": 0},
    {"id": "snow_decor_4","kind": "decor","x": 22,"y": 53,"w": 1.6,"h": 2.1,"frame": 0},
    {"id": "snow_decor_5","kind": "decor","x": 48,"y": 48,"w": 1.5,"h": 2.3,"frame": 0},
    {"id": "snow_decor_6","kind": "decor","x": 50,"y": 45,"w": 1.2,"h": 1.35,"frame": 1},
    {"id": "snow_decor_7","kind": "decor","x": 61,"y": 47,"w": 1.2,"h": 1.4,"frame": 1},
    {"id": "snow_decor_8","kind": "decor","x": 62,"y": 52,"w": 1.4,"h": 1.5,"frame": 1},
    {"id": "snow_decor_9","kind": "decor","x": 18,"y": 30,"w": 1.4,"h": 1.7,"frame": 7},
    {"id": "snow_decor_10","kind": "decor","x": 56,"y": 27,"w": 1.2,"h": 1.4,"frame": 1},
    {"id": "snow_decor_11","kind": "decor","x": 11,"y": 48,"w": 1.45,"h": 1,"frame": 2},
    {"id": "snow_decor_12","kind": "decor","x": 14,"y": 45,"w": 1.5,"h": 1,"frame": 2},
    {"id": "snow_decor_13","kind": "decor","x": 30,"y": 23,"w": 1.3,"h": 1.2,"frame": 1},
    {"id": "snow_decor_14","kind": "decor","x": 42,"y": 15,"w": 1.25,"h": 1.3,"frame": 1},
    {"id": "snow_rail_entry","kind": "rail","x": 34,"y": 70,"w": 1.6,"h": 1.45,"frame": 4},
    {"id": "snow_board_entry","kind": "rail_board","x": 40,"y": 74},
    {"id": "snow_rail_boss","kind": "rail","x": 42,"y": 9,"w": 1.6,"h": 1.45,"frame": 4},
    {"id": "snow_board_boss","kind": "rail_board","x": 46,"y": 5}
  ],
  "enemies": [
    {"id": "snow-wolf-0","key": "snow_wolf","name": "霜牙ウルフ","x": 28,"y": 47,"max": 37,"hp": 37,"atk": 11,"moveIntervalMs": 290,"attackIntervalMs": 1100,"dir": "down","def": 2},
    {"id": "snow-raven-1","key": "snow_raven","name": "つららガラス","x": 37,"y": 48,"max": 28,"hp": 28,"atk": 8,"moveIntervalMs": 420,"attackIntervalMs": 1650,"dir": "down","def": 1},
    {"id": "snow-hare-2","key": "snow_hare","name": "雪潜りウサギ","x": 25,"y": 43,"max": 24,"hp": 24,"atk": 8,"moveIntervalMs": 300,"attackIntervalMs": 1450,"dir": "down","def": 0},
    {"id": "snow-hare-3","key": "snow_hare","name": "雪潜りウサギ","x": 23,"y": 51,"max": 24,"hp": 24,"atk": 8,"moveIntervalMs": 300,"attackIntervalMs": 1450,"dir": "down","def": 0},
    {"id": "snow-wolf-4","key": "snow_wolf","name": "霜牙ウルフ","x": 42,"y": 49,"max": 37,"hp": 37,"atk": 11,"moveIntervalMs": 290,"attackIntervalMs": 1100,"dir": "down","def": 2},
    {"id": "snow-wolf-5","key": "snow_wolf","name": "霜牙ウルフ","x": 11,"y": 47,"max": 37,"hp": 37,"atk": 11,"moveIntervalMs": 290,"attackIntervalMs": 1100,"dir": "down","def": 2},
    {"id": "snow-raven-6","key": "snow_raven","name": "つららガラス","x": 12,"y": 42,"max": 28,"hp": 28,"atk": 8,"moveIntervalMs": 420,"attackIntervalMs": 1650,"dir": "down","def": 1},
    {"id": "snow-hare-7","key": "snow_hare","name": "雪潜りウサギ","x": 14,"y": 51,"max": 24,"hp": 24,"atk": 8,"moveIntervalMs": 300,"attackIntervalMs": 1450,"dir": "down","def": 0},
    {"id": "snow-hare-8","key": "snow_hare","name": "雪潜りウサギ","x": 52,"y": 51,"max": 24,"hp": 24,"atk": 8,"moveIntervalMs": 300,"attackIntervalMs": 1450,"dir": "down","def": 0},
    {"id": "snow-raven-9","key": "snow_raven","name": "つららガラス","x": 56,"y": 46,"max": 28,"hp": 28,"atk": 8,"moveIntervalMs": 420,"attackIntervalMs": 1650,"dir": "down","def": 1},
    {"id": "snow-wolf-10","key": "snow_wolf","name": "霜牙ウルフ","x": 60,"y": 47,"max": 37,"hp": 37,"atk": 11,"moveIntervalMs": 290,"attackIntervalMs": 1100,"dir": "down","def": 2},
    {"id": "snow-golem-11","key": "snow_golem","name": "氷殻ゴーレム","x": 59,"y": 53,"max": 60,"hp": 60,"atk": 13,"moveIntervalMs": 610,"attackIntervalMs": 1450,"dir": "down","def": 4},
    {"id": "snow-golem-12","key": "snow_golem","name": "氷殻ゴーレム","x": 55,"y": 42,"max": 60,"hp": 60,"atk": 13,"moveIntervalMs": 610,"attackIntervalMs": 1450,"dir": "down","def": 4},
    {"id": "snow-golem-13","key": "snow_golem","name": "氷殻ゴーレム","x": 53,"y": 31,"max": 60,"hp": 60,"atk": 13,"moveIntervalMs": 610,"attackIntervalMs": 1450,"dir": "down","def": 4},
    {"id": "snow-raven-14","key": "snow_raven","name": "つららガラス","x": 60,"y": 32,"max": 28,"hp": 28,"atk": 8,"moveIntervalMs": 420,"attackIntervalMs": 1650,"dir": "down","def": 1},
    {"id": "snow-wolf-15","key": "snow_wolf","name": "霜牙ウルフ","x": 22,"y": 32,"max": 37,"hp": 37,"atk": 11,"moveIntervalMs": 290,"attackIntervalMs": 1100,"dir": "down","def": 2},
    {"id": "snow-golem-16","key": "snow_golem","name": "氷殻ゴーレム","x": 45,"y": 32,"max": 60,"hp": 60,"atk": 13,"moveIntervalMs": 610,"attackIntervalMs": 1450,"dir": "down","def": 4},
    {"id": "snow-bear","key": "snow_bear","name": "炉喰らいの白熊","x": 13,"y": 30,"max": 190,"hp": 190,"atk": 16,"moveIntervalMs": 470,"attackIntervalMs": 1850,"dir": "down","elite": true,"def": 3}
  ],
  "boss": {
    "id": "glacio",
    "key": "snow_glacio",
    "name": "氷鐘の騎士グラシオ",
    "x": 35,
    "y": 15,
    "max": 420,
    "hp": 420,
    "atk": 20,
    "moveIntervalMs": 490,
    "attackIntervalMs": 1750,
    "dir": "down",
    "boss": true,
    "def": 3
  },
  "gateTiles": [
    {"x": 34,"y": 26}, {"x": 35,"y": 26}, {"x": 34,"y": 39}, {"x": 35,"y": 39}
  ],
  "wind": [
    {"x": 9,"y": 46}, {"x": 10,"y": 46}, {"x": 11,"y": 46}
  ],
  "wallTiles": [
    {"x": 30,"y": 19}, {"x": 31,"y": 19}, {"x": 32,"y": 19}, {"x": 35,"y": 19}, {"x": 36,"y": 19}, {"x": 37,"y": 19}
  ],
  "bridge": {
    "x": 63,
    "y": 28,
    "w": 2,
    "h": 1,
    "pad": {
      "x": 61,
      "y": 28
    },
    "island": {
      "x": 65,
      "y": 27,
      "w": 4,
      "h": 5
    }
  },
  "areas": [
    {"id": "hearth","name": "入口・暖炉","x": 28,"y": 62,"w": 14,"h": 8},
    {"id": "pines","name": "雪松の迷路","x": 21,"y": 43,"w": 23,"h": 17},
    {"id": "wind","name": "風見の峠","x": 8,"y": 42,"w": 8,"h": 10},
    {"id": "lake","name": "鏡氷の湖","x": 50,"y": 43,"w": 14,"h": 13},
    {"id": "furnace","name": "炉跡","x": 7,"y": 27,"w": 13,"h": 11},
    {"id": "vault","name": "氷蔵","x": 50,"y": 26,"w": 13,"h": 11},
    {"id": "checkpoint","name": "北の検問所","x": 28,"y": 30,"w": 14,"h": 7},
    {"id": "boss","name": "氷鐘堂","x": 24,"y": 11,"w": 22,"h": 14}
  ],
  "railway": {
    "route": [
      {"x": 40,"y": 75}, {"x": 41,"y": 75}, {"x": 42,"y": 75}, {"x": 43,"y": 75}, {"x": 44,"y": 75}, {"x": 45,"y": 75},
      {"x": 46,"y": 75}, {"x": 47,"y": 75}, {"x": 48,"y": 75}, {"x": 49,"y": 75}, {"x": 50,"y": 75}, {"x": 51,"y": 75},
      {"x": 52,"y": 75}, {"x": 53,"y": 75}, {"x": 54,"y": 75}, {"x": 55,"y": 75}, {"x": 56,"y": 75}, {"x": 57,"y": 75},
      {"x": 58,"y": 75}, {"x": 59,"y": 75}, {"x": 60,"y": 75}, {"x": 61,"y": 75}, {"x": 62,"y": 75}, {"x": 63,"y": 75},
      {"x": 64,"y": 75}, {"x": 65,"y": 75}, {"x": 66,"y": 75}, {"x": 67,"y": 75}, {"x": 68,"y": 75}, {"x": 69,"y": 75},
      {"x": 70,"y": 75}, {"x": 70,"y": 74}, {"x": 70,"y": 73}, {"x": 70,"y": 72}, {"x": 70,"y": 71}, {"x": 70,"y": 70},
      {"x": 70,"y": 69}, {"x": 70,"y": 68}, {"x": 70,"y": 67}, {"x": 70,"y": 66}, {"x": 70,"y": 65}, {"x": 70,"y": 64},
      {"x": 70,"y": 63}, {"x": 70,"y": 62}, {"x": 70,"y": 61}, {"x": 70,"y": 60}, {"x": 70,"y": 59}, {"x": 70,"y": 58},
      {"x": 70,"y": 57}, {"x": 70,"y": 56}, {"x": 70,"y": 55}, {"x": 70,"y": 54}, {"x": 70,"y": 53}, {"x": 70,"y": 52},
      {"x": 70,"y": 51}, {"x": 70,"y": 50}, {"x": 70,"y": 49}, {"x": 70,"y": 48}, {"x": 70,"y": 47}, {"x": 70,"y": 46},
      {"x": 70,"y": 45}, {"x": 70,"y": 44}, {"x": 70,"y": 43}, {"x": 70,"y": 42}, {"x": 70,"y": 41}, {"x": 70,"y": 40},
      {"x": 70,"y": 39}, {"x": 70,"y": 38}, {"x": 70,"y": 37}, {"x": 70,"y": 36}, {"x": 70,"y": 35}, {"x": 70,"y": 34},
      {"x": 70,"y": 33}, {"x": 70,"y": 32}, {"x": 70,"y": 31}, {"x": 70,"y": 30}, {"x": 70,"y": 29}, {"x": 70,"y": 28},
      {"x": 70,"y": 27}, {"x": 70,"y": 26}, {"x": 70,"y": 25}, {"x": 70,"y": 24}, {"x": 70,"y": 23}, {"x": 70,"y": 22},
      {"x": 70,"y": 21}, {"x": 70,"y": 20}, {"x": 70,"y": 19}, {"x": 70,"y": 18}, {"x": 70,"y": 17}, {"x": 70,"y": 16},
      {"x": 70,"y": 15}, {"x": 70,"y": 14}, {"x": 70,"y": 13}, {"x": 70,"y": 12}, {"x": 70,"y": 11}, {"x": 70,"y": 10},
      {"x": 70,"y": 9}, {"x": 70,"y": 8}, {"x": 70,"y": 7}, {"x": 70,"y": 6}, {"x": 70,"y": 5}, {"x": 70,"y": 4},
      {"x": 69,"y": 4}, {"x": 68,"y": 4}, {"x": 67,"y": 4}, {"x": 66,"y": 4}, {"x": 65,"y": 4}, {"x": 64,"y": 4},
      {"x": 63,"y": 4}, {"x": 62,"y": 4}, {"x": 61,"y": 4}, {"x": 60,"y": 4}, {"x": 59,"y": 4}, {"x": 58,"y": 4},
      {"x": 57,"y": 4}, {"x": 56,"y": 4}, {"x": 55,"y": 4}, {"x": 54,"y": 4}, {"x": 53,"y": 4}, {"x": 52,"y": 4},
      {"x": 51,"y": 4}, {"x": 50,"y": 4}, {"x": 49,"y": 4}, {"x": 48,"y": 4}, {"x": 47,"y": 4}, {"x": 46,"y": 4}
    ],
    "stations": [
      {"id": "entry","name": "白嶺・入口駅","x": 31,"y": 70,"w": 12,"h": 7,"gateX": 34,"gateY": 70,"padX": 40,"padY": 74},
      {"id": "boss","name": "氷鐘堂・裏口駅","x": 39,"y": 3,"w": 11,"h": 7,"gateX": 42,"gateY": 9,"padX": 46,"padY": 5}
    ],
    "fare": 500,
    "duration": 20000
  }
}
$snow$::jsonb) on conflict(id) do update set data=excluded.data;

create function public.online_snow_plan() returns jsonb language sql stable set search_path=public,pg_temp as $$
 select data from online_adventure_config where id='floor2'
$$;

create function public.online_snow_state(rid uuid) returns jsonb language sql stable set search_path=public,pg_temp as $$
 select coalesce(
  (select snapshot from online_adventure_snow where room_id=rid),
  jsonb_build_object('enemies',online_snow_plan()->'enemies','keys','["depth2"]'::jsonb,'opened','[]'::jsonb,
   'discovered','["hearth","depth2"]'::jsonb,'events','[]'::jsonb,'messages','[]'::jsonb,
   'goldChests','["snow_chest_6"]'::jsonb,'telegraphs','[]'::jsonb,'stairs',false,'version',1,'tick',0,'seq',0,'trapDisabled',false,
   'bossEncounter','{"phase":"waiting","at":0}'::jsonb,'bridge','{"phase":"down","at":0}'::jsonb)
 )
$$;

create function public.online_snow_arena(x int,y int) returns boolean language sql immutable as $$
 select x between 24 and 45 and y between 11 and 24
$$;

create function public.online_snow_tile(cfg jsonb,x int,y int) returns text language sql immutable as $$
 select case when x<0 or y<0 then '#' else coalesce(nullif(substr(cfg->'rows'->>y,x+1,1),''),'#') end
$$;

create function public.online_snow_blocked(cfg jsonb,s jsonb,x int,y int,gates jsonb default '{}')
returns boolean language sql stable set search_path=public,pg_temp as $$
 select online_snow_tile(cfg,x,y)='#'
 or (online_snow_tile(cfg,x,y)='B' and s#>>'{bridge,phase}' is distinct from 'up')
 or (not coalesce((s->>'snowGateOpen')::boolean,false) and (cfg->'gateTiles') @> jsonb_build_array(jsonb_build_object('x',x,'y',y)))
 or coalesce((s->'iceWalls') @> jsonb_build_array(jsonb_build_object('x',x,'y',y)),false)
 or (coalesce(s#>>'{bossEncounter,phase}','waiting') in('opening','battle') and (y=25 and x in(34,35) or y=10 and x in(42,43)))
 or exists(select 1 from jsonb_array_elements(cfg#>'{railway,stations}') as a
  where y=(a->>'gateY')::int and x between (a->>'gateX')::int and (a->>'gateX')::int+1
   and not coalesce((gates->>('snow_'||(a->>'id')))::boolean,false))
 or (online_snow_tile(cfg,x,y)='R' and cfg#>'{railway,route}' @> jsonb_build_array(jsonb_build_object('x',x,'y',y)))
 or exists(select 1 from jsonb_array_elements(cfg->'props') p
   where (p->>'x')::int=x and (p->>'y')::int=y and (p->>'kind' in('chest','portal','hearth','furnace') or p->>'kind'='decor' and p->>'frame'<>'10' or p->>'kind'='stairs' and s->>'stairs'='true'))
$$;

create function public.online_snow_blocked_at(x int,y int,s jsonb) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select online_snow_blocked(online_snow_plan(),s,x,y)
$$;

create function public.online_snow_enemy_at(s jsonb,x int,y int) returns boolean language sql immutable as $$
 select exists(select 1 from jsonb_array_elements(s->'enemies') e
 where (e->>'hp')::int>0 and (e->>'x')::int=x and (e->>'y')::int=y)
$$;

create function public.online_snow_save(rid uuid,s jsonb) returns void language sql set search_path=public,pg_temp as $$
 insert into online_adventure_snow values(rid,s) on conflict(room_id) do update set snapshot=excluded.snapshot
 where online_adventure_snow.snapshot is distinct from excluded.snapshot
$$;

create function public.online_snow_cast(id text,n text,stamp bigint,ms int,dmg int,shape jsonb,pat int,kind text default 'hit')
returns jsonb language sql immutable as $$
 select jsonb_build_object('id',id||':'||stamp,'source',id,'name',n,'castAt',stamp,'resolvesAt',stamp+ms,
  'durationMs',ms,'remaining',ceil(ms/1000.0),'damage',dmg,'tiles',shape,'pattern',pat,'kind',kind)
$$;

create function public.online_snow_bridge(rid uuid,s jsonb,stamp bigint) returns jsonb
language plpgsql stable set search_path=public,pg_temp as $$
declare held boolean; using_bridge boolean;
begin
 select coalesce(bool_or(a.x=61 and a.y=28),false),
        coalesce(bool_or(a.y=28 and a.x in(63,64) or a.x between 65 and 68 and a.y between 27 and 31),false)
 into held,using_bridge
 from online_adventure_members a join online_presence p on p.character_id=a.character_id
 join online_characters c on c.id=a.character_id
 where a.room_id=rid and a.floor=2 and a.finished_at is null and p.location='dungeon'
 and p.seen_at>clock_timestamp()-interval '8 seconds' and c.hp>0;
 if (held or using_bridge) is distinct from (s#>>'{bridge,phase}'='up') then
  s:=s||jsonb_build_object('bridge',jsonb_build_object('phase',case when held or using_bridge then 'up' else 'down' end,'at',stamp));
 end if;
 return s;
end$$;

create function public.online_snow_station(cfg jsonb,side text) returns jsonb language sql immutable as $$
 select value from jsonb_array_elements(cfg#>'{railway,stations}') where value->>'id'=side
$$;

create function public.online_snow_board(m online_adventure_members,cfg jsonb,side text,stamp bigint)
returns boolean language plpgsql set search_path=public,pg_temp as $$
begin
 if m.rail_trip is not null or side not in('entry','boss')
  or not coalesce((m.rail_gates->>('snow_'||side))::boolean,false)
  or m.attack_at>clock_timestamp()-interval '2 seconds'
  or not exists(select 1 from online_room_rail_unlocks where room_id=m.room_id and character_id=m.character_id and floor=2)
 then return false;end if;
 update online_characters set gold=gold-(cfg#>>'{railway,fare}')::int
 where id=m.character_id and hp>0 and gold>=(cfg#>>'{railway,fare}')::int;
 if not found then return false;end if;
 update online_adventure_members set rail_trip=jsonb_build_object('started',stamp,'duration',(cfg#>>'{railway,duration}')::int,
  'reverse',side='boss','floor',2),rail_gates=rail_gates||'{"snow_entry":true,"snow_boss":true}' where id=m.id;
 return true;
end$$;

create function public.online_snow_unlock(rid uuid,at_ms bigint) returns void language sql set search_path=public,pg_temp as $$
 insert into online_room_rail_unlocks(room_id,character_id,floor)
 select a.room_id,a.character_id,2 from online_adventure_members a
 join online_presence p on a.character_id=p.character_id
 join online_characters c on c.id=a.character_id
 where a.room_id=rid and a.floor=2 and a.finished_at is null and a.rail_trip is null
 and p.location='dungeon' and p.seen_at>clock_timestamp()-interval '8 seconds'
 and c.hp>0 and online_snow_arena(a.x,a.y)
 on conflict do nothing
$$;

create function public.online_snow_tick(rid uuid) returns void language plpgsql
security definer set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_snow_plan(); s jsonb:=online_snow_state(rid);
 stamp bigint:=online_adventure_now_ms(); last_stamp bigint:=coalesce((s->>'realtimeAt')::bigint,0);
 phase text:=s#>>'{bossEncounter,phase}'; people jsonb; target record; step record; warning_record jsonb; e jsonb;
 src text; es jsonb; warnings jsonb:='[]'; tiles jsonb; boss jsonb; station jsonb;
 px int;py int;vx int;vy int;dist int;idx int;pattern int;next_wind bigint;
begin
 if stamp-last_stamp<110 and not exists(select 1 from jsonb_array_elements(s->'telegraphs') w where (w->>'resolvesAt')::bigint<=stamp)
 then return;end if;
 -- Trips have fixed endpoints; completion also recovers a disconnected passenger.
 for target in select * from online_adventure_members where room_id=rid and floor=2 and finished_at is null and rail_trip is not null
  and (rail_trip->>'started')::bigint+(rail_trip->>'duration')::int<=stamp loop
  station:=online_snow_station(cfg,case when target.rail_trip->>'reverse'='true' then 'entry' else 'boss' end);
  update online_adventure_members set x=(station->>'padX')::int,y=(station->>'padY')::int,dir='down',rail_trip=null where id=target.id;
 end loop;
 select coalesce(jsonb_agg(jsonb_build_object('id',a.character_id,'x',a.x,'y',a.y,'hidden',coalesce(c.invisible_until>clock_timestamp(),false))),'[]')
 into people from online_adventure_members a join online_presence p on p.character_id=a.character_id
 join online_characters c on c.id=a.character_id where a.room_id=rid and a.floor=2 and a.finished_at is null
 and a.rail_trip is null and p.location='dungeon' and p.seen_at>clock_timestamp()-interval '8 seconds' and c.hp>0;
 if jsonb_array_length(people)=0 and phase not in('opening','battle') then return;end if;
 if stamp-last_stamp>2500 then s:=s||'{"telegraphs":[]}'::jsonb;end if;
 es:=s->'enemies';
 for warning_record in select value from jsonb_array_elements(s->'telegraphs') loop
  src:=warning_record->>'source';
  if src<>'snow-wind' and not exists(select 1 from jsonb_array_elements(es) x where x->>'id'=src and (x->>'hp')::int>0) then continue;end if;
  if (warning_record->>'resolvesAt')::bigint>stamp then warnings:=warnings||jsonb_build_array(warning_record);continue;end if;
  for target in select p.* from jsonb_to_recordset(people) p(id uuid,x int,y int)
   where warning_record->'tiles' @> jsonb_build_array(jsonb_build_object('x',p.x,'y',p.y)) loop
   if src='snow-wind' then
    if not online_snow_blocked(cfg,s,target.x+1,target.y) and not online_snow_enemy_at(s,target.x+1,target.y) then
     update online_adventure_members set x=target.x+1 where room_id=rid and character_id=target.id and finished_at is null;
     perform online_explore_step(rid,2,target.x+1,target.y,cfg);
     people:=(select jsonb_agg(case when v->>'id'=target.id::text then v||jsonb_build_object('x',target.x+1) else v end) from jsonb_array_elements(people) v);
    end if;
   else
    update online_characters set hp=greatest(0,hp-greatest(1,(warning_record->>'damage')::int-online_adventure_defence(id)))
    where id=target.id and coalesce(invulnerable_until,'epoch')<=clock_timestamp();
   end if;
  end loop;
 end loop;
 -- Clear dead avatars to the floor entrance. If the arena is empty, re-arm the gate.
 for target in select a.id,a.character_id from online_adventure_members a
  join online_characters c on c.id=a.character_id where a.room_id=rid and a.floor=2 and a.finished_at is null and c.hp<=0 loop
  update online_adventure_members set x=(cfg#>>'{spawn,x}')::int,y=(cfg#>>'{spawn,y}')::int,dir='down',rail_trip=null where id=target.id;
  update online_characters set hp=least(50,online_equipment_hp(gear)) where id=target.character_id;
  s:=s||jsonb_build_object('deaths',coalesce(s->'deaths','{}')||
   jsonb_build_object(target.character_id::text,coalesce((s#>>array['deaths',target.character_id::text])::int,0)+1));
  people:=(select coalesce(jsonb_agg(v),'[]') from jsonb_array_elements(people) v where v->>'id'<>target.character_id::text);
 end loop;
 if phase in('opening','battle') and not exists(select 1 from jsonb_to_recordset(people) p(id uuid,x int,y int) where online_snow_arena(p.x,p.y)) then
  phase:='waiting';
  s:=(s-'iceWallUsed'-'iceWallUntil')||'{"iceWalls":[],"bossEncounter":{"phase":"waiting","at":0}}'::jsonb;
  es:=(select coalesce(jsonb_agg(v),'[]') from jsonb_array_elements(es) v where v->>'id'<>'glacio');
  warnings:=(select coalesce(jsonb_agg(v),'[]') from jsonb_array_elements(warnings) v where v->>'source'<>'glacio');
 elsif phase='opening' and stamp>=(s#>>'{bossEncounter,at}')::bigint+2400 then
  phase:='battle';
  es:=es||jsonb_build_array(cfg->'boss'||jsonb_build_object('nextAttackAt',stamp+1300,'nextAreaAt',stamp+1900));
  s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase','battle','at',stamp));
  perform online_snow_unlock(rid,stamp);
 end if;
 if coalesce((s->>'iceWallUntil')::bigint,0)<=stamp then s:=s-'iceWalls'-'iceWallUntil';end if;
 boss:=(select value from jsonb_array_elements(es) where value->>'id'='glacio');
 if phase='battle' and not coalesce((s->>'iceWallUsed')::boolean,false) and (boss->>'hp')::int <= (boss->>'max')::int/2 and (boss->>'hp')::int>0 then
  select coalesce(jsonb_agg(t),'[]') into tiles from jsonb_array_elements(cfg->'wallTiles') t
   where not exists(select 1 from jsonb_to_recordset(people) p(id uuid,x int,y int) where p.x=(t->>'x')::int and p.y=(t->>'y')::int)
   and not online_snow_enemy_at(s,(t->>'x')::int,(t->>'y')::int);
  s:=s||jsonb_build_object('iceWallUsed',true,'iceWalls',tiles,'iceWallUntil',stamp+8000);
 end if;
 next_wind:=coalesce((s->>'windAt')::bigint,0);
 if stamp>=next_wind and exists(select 1 from jsonb_to_recordset(people) p(id uuid,x int,y int) where p.x between 7 and 16 and p.y between 42 and 51) then
  warnings:=warnings||jsonb_build_array(online_snow_cast('snow-wind','横風',stamp,2000,0,cfg->'wind',3,'wind'));
  s:=s||jsonb_build_object('windAt',stamp+7000);
 end if;
 for idx in 0..jsonb_array_length(es)-1 loop
  e:=es->idx;
  if (e->>'hp')::int<=0 then continue;end if;
  src:=e->>'id';px:=(e->>'x')::int;py:=(e->>'y')::int;
  if stamp<coalesce((e->>'nextMoveAt')::bigint,0) and stamp<coalesce((e->>'nextAttackAt')::bigint,0) then continue;end if;
  select p.* into target from jsonb_to_recordset(people) p(id uuid,x int,y int)
  where not coalesce((select (v->>'hidden')::boolean from jsonb_array_elements(people) v where v->>'id'=p.id::text),false)
  and abs(p.x-px)+abs(p.y-py)<=8 and p.y<62 and p.y>=11 and online_snow_arena(px,py)=online_snow_arena(p.x,p.y)
   and not (p.y<=10)
  order by abs(p.x-px)+abs(p.y-py),p.id limit 1;
  if not found then continue;end if;
  dist:=abs(target.x-px)+abs(target.y-py);
  vx:=case when abs(target.x-px)>abs(target.y-py) then sign(target.x-px) else 0 end;
  vy:=case when vx=0 then sign(target.y-py) else 0 end;
  if e->>'key'='snow_hare' then
   e:=e||jsonb_build_object('hidden',dist>1 and (stamp/1100)%3=0);
  end if;
  if exists(select 1 from jsonb_array_elements(warnings) w where w->>'source'=src) then
   es:=jsonb_set(es,array[idx::text],e);continue;
  end if;
  if stamp>=coalesce((e->>'nextAreaAt')::bigint,0) and (src='glacio' or src='snow-bear' or (e->>'key'='snow_wolf' and dist between 2 and 4)) then
   pattern:=coalesce((e->>'areaPattern')::int,0);
   if (src='glacio' or src='snow-bear') and pattern=1 then
    with targets as (
     select distinct p.x,p.y from jsonb_to_recordset(people) p(id uuid,x int,y int)
     where online_snow_arena(p.x,p.y)=(src='glacio') and abs(p.x-px)+abs(p.y-py)<=10
     order by p.y,p.x limit case when src='glacio' then 2 else 1 end
    ), squares as (select distinct t.x+ox x,t.y+oy y from targets t cross join generate_series(-1,1)ox cross join generate_series(-1,1)oy)
    select coalesce(jsonb_agg(jsonb_build_object('x',a.x,'y',a.y)),'[]') into tiles from squares a
     where online_snow_tile(cfg,a.x,a.y)<>'#' and online_snow_arena(a.x,a.y)=(src='glacio');
   elsif src='glacio' and pattern=2 then
    select coalesce(jsonb_agg(jsonb_build_object('x',px+i,'y',py+j)),'[]') into tiles
    from generate_series(-2,2)i cross join generate_series(-2,2)j
    where abs(i)+abs(j) in(2,3) and online_snow_arena(px+i,py+j);
   else
    select coalesce(jsonb_agg(jsonb_build_object('x',px+vx*g+vy*l,'y',py+vy*g+vx*l)),'[]') into tiles
    from generate_series(1,case when src='glacio' then 6 else 3 end) g
    cross join generate_series(case when src like 'snow-wolf-%' then 0 else -1 end,case when src like 'snow-wolf-%' then 0 else 1 end) l
    where online_snow_tile(cfg,px+vx*g+vy*l,py+vy*g+vx*l)<>'#'
     and online_snow_arena(px+vx*g+vy*l,py+vy*g+vx*l)=(src='glacio');
   end if;
   if jsonb_array_length(tiles)>0 then
    warnings:=warnings||jsonb_build_array(online_snow_cast(src,case when src='glacio' and pattern=1 then '氷鐘の余韻'
     when src='glacio' then '鐘槌の衝撃' when src='snow-bear' then '白熊のなぎ払い' else '霜牙の突進' end,
     stamp,case when src='glacio' then 1850 else 1100 end,(e->>'atk')::int+4,tiles,pattern));
   end if;
   e:=e||jsonb_build_object('nextAreaAt',stamp+case when src='glacio' then 3600 when src='snow-bear' then 5200 else 6000 end,
    'areaPattern',(pattern+1)%case when src='glacio' then 3 when src='snow-bear' then 2 else 1 end,
    'dir',case when vx<0 then 'left' when vx>0 then 'right' when vy<0 then 'up' else 'down' end);
  elsif dist=1 or (e->>'key'='snow_raven' and (px=target.x or py=target.y) and dist<=4
    and not exists(select 1 from generate_series(1,dist-1) k where online_snow_blocked(cfg,s,px+vx*k,py+vy*k))) then
   if stamp>=coalesce((e->>'nextAttackAt')::bigint,0) then
    update online_characters set hp=greatest(0,hp-greatest(1,(e->>'atk')::int-online_adventure_defence(id)))
    where id=target.id and coalesce(invulnerable_until,'epoch')<=clock_timestamp();
    e:=e||jsonb_build_object('attackBeat',coalesce((e->>'attackBeat')::int,0)+1,'rangedAttack',dist>1,'target',target.id,
     'nextAttackAt',stamp+(e->>'attackIntervalMs')::int,
     'dir',case when vx<0 then 'left' when vx>0 then 'right' when vy<0 then 'up' else 'down' end);
   end if;
  elsif stamp>=coalesce((e->>'nextMoveAt')::bigint,0) then
   select v.x,v.y into step from (values(px+1,py),(px-1,py),(px,py+1),(px,py-1)) v(x,y)
   where abs(v.x-target.x)+abs(v.y-target.y)<=dist+1
    and (abs(v.x-target.x)+abs(v.y-target.y)<dist or not(v.x=coalesce((e->>'previousX')::int,-1) and v.y=coalesce((e->>'previousY')::int,-1)))
    and online_snow_arena(v.x,v.y)=online_snow_arena(px,py)
    and v.y between 11 and 61 and not online_snow_blocked(cfg,s,v.x,v.y)
    and not exists(select 1 from jsonb_array_elements(es) a where (a->>'hp')::int>0 and (a->>'x')::int=v.x and (a->>'y')::int=v.y)
    and not exists(select 1 from jsonb_to_recordset(people) p(id uuid,x int,y int) where p.x=v.x and p.y=v.y)
   order by abs(v.x-target.x)+abs(v.y-target.y),v.y,v.x limit 1;
   if found then
    e:=e||jsonb_build_object('x',step.x,'y',step.y,'movedAt',stamp,'previousX',px,'previousY',py,
     'dir',case when step.x<px then 'left' when step.x>px then 'right' when step.y<py then 'up' else 'down' end);
   end if;
   e:=e||jsonb_build_object('nextMoveAt',stamp+(e->>'moveIntervalMs')::int);
  end if;
  es:=jsonb_set(es,array[idx::text],e);
 end loop;
 s:=s||jsonb_build_object('enemies',es,'telegraphs',warnings,'realtimeAt',stamp);
 perform online_snow_save(rid,online_snow_bridge(rid,s,stamp));
end$$;

create function public.online_snow_walk(m online_adventure_members,p online_presence,session uuid,seq int,payload jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare cfg jsonb:=online_snow_plan(); s jsonb;stamp timestamptz;nowms bigint;credit_at timestamptz;ms int;available int;
 step jsonb;path jsonb:='[]';ack jsonb;side text;heading text;
 accepted int:=0;stopped boolean:=false;nx int;ny int;dx int;dy int;slide int;
begin
 perform online_snow_tick(m.room_id);
 select * into m from online_adventure_members where id=m.id;
 s:=online_snow_state(m.room_id);stamp:=clock_timestamp();nowms:=online_adventure_now_ms();ms:=online_move_step_ms(m.character_id);
 credit_at:=greatest(p.moved_at,stamp-make_interval(secs=>3*ms/1000.0));
 available:=greatest(0,least(3,floor(extract(epoch from(stamp-credit_at))*1000/ms)::int));
 for step in select value from jsonb_array_elements(payload->'steps') limit available loop
  if m.rail_trip is not null or (s#>>'{bossEncounter,phase}'='opening' and online_snow_arena(m.x,m.y))
    or not exists(select 1 from online_characters where id=m.character_id and hp>0) then stopped:=true;exit;end if;
  nx:=(step->>'x')::int;ny:=(step->>'y')::int;dx:=nx-m.x;dy:=ny-m.y;
  if nx is null or ny is null or abs(dx)+abs(dy)<>1 or online_snow_blocked(cfg,s,nx,ny,m.rail_gates) or online_snow_enemy_at(s,nx,ny)
  then stopped:=true;exit;end if;
  heading:=case when dx<0 then 'left' when dx>0 then 'right' when dy<0 then 'up' else 'down' end;
  accepted:=accepted+1;
  slide:=0;
  loop
   update online_adventure_members set x=nx,y=ny,dir=heading where id=m.id returning * into m;
   path:=path||jsonb_build_array(jsonb_build_object('x',nx,'y',ny));
   perform online_explore_step(m.room_id,2,nx,ny,cfg);
   if online_snow_tile(cfg,nx,ny)<>'I' or slide=2 or online_snow_blocked(cfg,s,nx+dx,ny+dy,m.rail_gates) or online_snow_enemy_at(s,nx+dx,ny+dy) then exit;end if;
   slide:=slide+1;nx:=nx+dx;ny:=ny+dy;
  end loop;
  s:=online_snow_bridge(m.room_id,s,nowms);
  if nx=35 and ny=22 and s->>'snowGateOpen'='true' and s#>>'{bossEncounter,phase}'='waiting' then
   s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase','opening','at',nowms));
   stopped:=true;exit;
  end if;
  select st->>'id' into side from jsonb_array_elements(cfg#>'{railway,stations}') st
   where nx=(st->>'padX')::int and ny=(st->>'padY')::int;
  if side is not null and online_snow_board(m,cfg,side,nowms) then stopped:=true;exit;end if;
  if slide>0 then stopped:=true;exit;end if;
 end loop;
 if accepted>0 then
  update online_characters set skill_steps_remaining=greatest(0,skill_steps_remaining-accepted) where id=m.character_id;
 end if;
 update online_presence set seen_at=stamp,moved_at=case when accepted=0 then moved_at else credit_at+make_interval(secs=>accepted*ms/1000.0) end where user_id=p.user_id;
 if accepted>0 then perform online_snow_save(m.room_id,s);end if;
 ack:=jsonb_build_object('ack',jsonb_build_object('sequence',seq,'accepted',accepted,'route',path,
  'stopped',stopped,'retryAfterMs',case when available=0 then greatest(1,ms-floor(extract(epoch from(stamp-credit_at))*1000)::int) else 0 end));
 insert into online_motion_channels values(m.character_id,session,seq,ack)
 on conflict(character_id) do update set session_id=excluded.session_id,sequence=excluded.sequence,reply=excluded.reply;
 return online_motion_state(m.character_id)||ack;
end$$;

create function public.online_snow_gear(weapon_only boolean) returns online_catalog
language plpgsql volatile set search_path=public,pg_temp as $$
declare reward online_catalog; tier text:=case when random()<.10 then 'B' else 'C' end;
begin
 select * into reward from online_catalog where grade=tier
  and (case when weapon_only then category='weapon' else category in('weapon','armor','shield','necklace','boots','gloves') end)
 order by random() limit 1;
 return reward;
end$$;

create function public.online_snow_interact(m online_adventure_members,t text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare cfg jsonb:=online_snow_plan();s jsonb:=online_snow_state(m.room_id);prop jsonb;kind text;used jsonb;
 stamp bigint:=online_adventure_now_ms();side text;roll numeric;reward online_catalog;gold_chest boolean;
begin
 select value into prop from jsonb_array_elements(cfg->'props') where value->>'id'=t;
 if prop is null or abs(m.x-(prop->>'x')::int)+abs(m.y-(prop->>'y')::int)>2 then raise exception '対象の近くで操作してください。';end if;
 kind:=prop->>'kind';
 if m.rail_trip is not null then raise exception '乗車中です。';end if;
 if kind='portal' or kind in('decor','pad','start') then return;
 elsif kind='hearth' then
  used:=coalesce(s->'snowHearthUsed','[]');
  if used?m.character_id::text then raise exception 'この暖炉は使用済みです。';end if;
  if not exists(select 1 from online_characters where id=m.character_id and hp<online_equipment_hp(gear)) then raise exception '体力は満タンです。';end if;
  update online_characters set hp=online_equipment_hp(gear) where id=m.character_id;
  s:=s||jsonb_build_object('snowHearthUsed',used||jsonb_build_array(m.character_id::text));
 elsif kind='furnace' then
  if s->>'snowCore' is distinct from 'true' then raise exception '白熊を倒して炉心を手に入れてください。';end if;
  s:=s||'{"snowGateOpen":true}'::jsonb;
 elsif kind='chest' then
  gold_chest:=prop->>'chestType'='rare';
  if gold_chest and not (m.x between 65 and 68 and m.y between 27 and 31) then raise exception '協力橋を渡ってください。';end if;
  used:=coalesce(s#>array['personalChests',m.character_id::text],'[]');
  if used?t then raise exception 'この宝箱は開封済みです。';end if;
  roll:=random();
  if roll<(case when gold_chest then .30 else .01 end) then
   reward:=online_snow_gear(true);perform online_give_equipment(m.character_id,reward.key,random()<.01);
  elsif roll<(case when gold_chest then .40 else .02 end) then
   perform online_give_equipment(m.character_id,online_floor_rare_item(),false);
  else perform online_give_equipment(m.character_id,online_floor_consumable(),false);end if;
  s:=s||jsonb_build_object('personalChests',coalesce(s->'personalChests','{}')||
   jsonb_build_object(m.character_id::text,used||jsonb_build_array(t)));
 elsif kind='rail' then
  side:=replace(t,'snow_rail_','');
  if not exists(select 1 from online_room_rail_unlocks where room_id=m.room_id and character_id=m.character_id and floor=2)
  then raise exception 'この冒険の第2層でボス戦に参加すると改札が解放されます。';end if;
  update online_adventure_members set rail_gates=rail_gates||jsonb_build_object('snow_'||side,true) where id=m.id;
 elsif kind='rail_board' then
  if abs(m.x-(prop->>'x')::int)+abs(m.y-(prop->>'y')::int)>1 then raise exception '光るパネルに近づいてください。';end if;
  if not online_snow_board(m,cfg,replace(t,'snow_board_',''),stamp) then raise exception '乗車には開いた改札と500Gが必要です。';end if;
 elsif kind='stairs' then
  if s->>'stairs' is distinct from 'true' then raise exception '氷鐘の騎士を倒してください。';end if;
  s:=s||'{"depth3":true}'::jsonb;
  if not s->'discovered'?'depth3' then s:=jsonb_set(s,'{discovered}',s->'discovered'||'"depth3"'::jsonb);end if;
  update online_adventure_rooms set snapshot=jsonb_set(snapshot,'{discovered}',
   case when snapshot->'discovered'?'depth3' then snapshot->'discovered' else snapshot->'discovered'||'"depth3"'::jsonb end) where id=m.room_id;
  update online_adventure_members set floor=3,x=5,y=8,dir='down' where id=m.id;
 end if;
 perform online_snow_save(m.room_id,s);
end$$;

create function public.online_snow_dynamite(m online_adventure_members) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare s jsonb:=online_snow_state(m.room_id);e jsonb;es jsonb:=s->'enemies';i int;hp int;amount int;stamp bigint:=online_adventure_now_ms();
begin
 update online_characters set inventory=jsonb_set(inventory,'{dynamite}',to_jsonb((inventory->>'dynamite')::int-1))
 where id=m.character_id and hp>0 and coalesce((inventory->>'dynamite')::int,0)>0;
 if not found then raise exception 'ダイナマイトを持っていません。';end if;
 for i in 0..jsonb_array_length(es)-1 loop
  e:=es->i;hp:=(e->>'hp')::int;
  if hp<=0 or online_snow_arena(m.x,m.y)<>online_snow_arena((e->>'x')::int,(e->>'y')::int)
   or greatest(abs(m.x-(e->>'x')::int),abs(m.y-(e->>'y')::int))>2 then continue;end if;
  amount:=case when e->>'boss'='true' or e->>'elite'='true' then ceil((e->>'max')::int*.10)::int else hp end;
  e:=e||jsonb_build_object('hp',greatest(0,hp-amount),'hidden',false,
   'contributors',coalesce(e->'contributors','{}')||jsonb_build_object(m.character_id::text,true));
  es:=jsonb_set(es,array[i::text],e);
  if (e->>'hp')::int=0 then
   perform online_floor_kill(m.room_id,2,m.character_id,e);
   if e->>'id'='snow-bear' then s:=s||'{"snowCore":true}';end if;
   if e->>'id'='glacio' then
    s:=s||jsonb_build_object('stairs',true,'telegraphs','[]'::jsonb,'iceWalls','[]'::jsonb,
     'bossEncounter',jsonb_build_object('phase','cleared','at',stamp));
   end if;
  end if;
 end loop;
 perform online_snow_save(m.room_id,s||jsonb_build_object('enemies',es,'blasts',
  jsonb_build_array(jsonb_build_object('at',stamp,'x',m.x,'y',m.y,'floor',2,'actor',m.character_id))));
end$$;

-- Use the existing motion receipt, room lock, and exploration transport on both playable floors.
do $$
declare d text;hook text;
begin
 select pg_get_functiondef('public.online_dungeon_walk(jsonb)'::regprocedure) into d;
 hook:='if m.floor=1 then perform online_adventure_tick(m.room_id);end if;';
 if strpos(d,hook)=0 then raise exception 'Snow movement hook missing';end if;
 d:=replace(d,hook,'if m.floor=2 then return online_snow_walk(m,p,session,seq,payload);end if;'||hook);
 execute d;
 select pg_get_functiondef('public.online_combat_pulse()'::regprocedure) into d;
 hook:='if m.floor=1 then perform online_adventure_tick(m.room_id);end if;';
 if strpos(d,hook)=0 then raise exception 'Snow pulse hook missing';end if;
 execute replace(d,hook,'if m.floor=2 then perform online_snow_tick(m.room_id);elsif m.floor=1 then perform online_adventure_tick(m.room_id);end if;');
 select pg_get_functiondef('public.online_motion_state(uuid)'::regprocedure) into d;
 hook:='select snapshot into s from online_adventure_rooms where id=m.room_id;';
 if strpos(d,hook)=0 then raise exception 'Snow state hook missing';end if;
 d:=replace(d,hook,hook||$patch$
  if m.floor=2 then s:=online_snow_state(m.room_id)||jsonb_build_object('messages',coalesce(s->'messages','[]'));
   m.rail_gates:=jsonb_build_object('entry',coalesce((m.rail_gates->>'snow_entry')::boolean,false),'boss',coalesce((m.rail_gates->>'snow_boss')::boolean,false));
  elsif m.floor=3 then s:=s||'{"enemies":[],"telegraphs":[],"events":[]}'::jsonb;end if;$patch$);
 execute d;

 select pg_get_functiondef('public.online_explore_step(uuid,int,int,int,jsonb)'::regprocedure) into d;
 if strpos(d,'case when f=2 then 13')=0 then raise exception 'Snow exploration hook missing';end if;
 d:=replace(replace(d,'case when f=2 then 13','case when f=3 then 13'),'case when f=2 then 11','case when f=3 then 11');
 d:=replace(d,'if f=1 and exists','if f in (1,2) and exists');
 d:=replace(d,'if bits is null then bits:=','if bits is null or length(bits)<>(w*h+7)/8 then bits:=');
 execute d;

 select pg_get_functiondef('public.online_frame_blocked(int,int,int,jsonb,jsonb)'::regprocedure) into d;
 hook:='begin';
 execute regexp_replace(d,'\mbegin\M',hook||' if f=2 then return online_snow_blocked_at(px,py,s);elsif f=3 then return px<1 or py<1 or px>11 or py>9 or (px,py)=(5,6);end if;');
 select pg_get_functiondef('public.online_adventure_blocked(int,int,int,jsonb)'::regprocedure) into d;
 hook:='select (f=1 and exists';
 if strpos(d,hook)=0 then raise exception 'Snow collision hook missing';end if;
 d:=replace(d,hook,'select case when f=2 then online_snow_blocked_at(px,py,s)
  when f=3 then px<1 or py<1 or px>11 or py>9 or (px,py)=(5,6) else (f=1 and exists');
 execute replace(d,'online_adventure_blocked_pre_cinematic(px,py,f,s)','online_adventure_blocked_pre_cinematic(px,py,f,s) end');

 select pg_get_functiondef('public.online_floor_kill(uuid,int,uuid,jsonb)'::regprocedure) into d;
 hook:='if floor_no<>1 then return;end if;';
 if strpos(d,hook)=0 then raise exception 'Snow reward hook missing';end if;
 d:=replace(d,hook,'if floor_no not in(1,2) then return;end if;');
 execute replace(d,'reward:=online_floor_gear(false);','if floor_no=2 then reward:=online_snow_gear(false);else reward:=online_floor_gear(false);end if;');

 -- The floor 1 arrival pass only completes its own rail journeys.
 select pg_get_functiondef('public.online_world_pre_latency(text,jsonb)'::regprocedure) into d;
 hook:='where room_id=m.room_id and rail_trip is not null and finished_at is null';
 if strpos(d,hook)=0 then raise exception 'Snow train arrival hook missing';end if;
 d:=replace(d,hook,'where room_id=m.room_id and floor=1 and rail_trip is not null and finished_at is null');
 execute replace(d,'if trip is not null then','if trip is not null and coalesce(trip->>''floor'',''1'')=''1'' then');
end$$;

-- Use the established equipment, reach, charge and combat event calculations.
do $$
declare d text;hook text;
begin
 select pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure) into d;
 hook:='if member.floor<>1 then raise exception ''ここは安全な準備地です。'';end if;';
 if strpos(d,hook)=0 then raise exception 'Snow attack hook missing';end if;
 d:=replace(d,hook,$patch$
 if member.floor=2 then
  s:=online_snow_state(member.room_id);
  if s#>>'{bossEncounter,phase}'='opening' and online_snow_arena(member.x,member.y) then raise exception '登場演出中は行動できません。';end if;
 elsif member.floor<>1 then raise exception 'ここは安全な準備地です。';end if;$patch$);
 d:=replace(d,'nx:=5;ny:=8;else select value','nx:=35;ny:=67;else select value');
 d:=replace(d,',1,s) then body_hit:=false',',member.floor,s) then body_hit:=false');
 d:=replace(d,'n:=online_turn_damage(n,enemy,kind);', $patch$
 if member.floor=2 and enemy->>'key'='snow_golem' and (enemy->>'dir',kind) in (('up','down'),('down','up'),('left','right'),('right','left'))
 then n:=greatest(1,n/2);end if;
 n:=online_turn_damage(n,enemy,kind);$patch$);
 d:=replace(d,'and coalesce((s#>>''{bossEncounter,smashCount}'')::int,0)<2 then','and member.floor=1 and coalesce((s#>>''{bossEncounter,smashCount}'')::int,0)<2 then');
 hook:='perform online_floor_kill(room.id,member.floor,c.id,enemy);';
 d:=replace(d,hook,hook||$patch$
 if member.floor=2 and enemy->>'id'='snow-bear' then s:=s||'{"snowCore":true}'::jsonb;end if;
 if member.floor=2 and enemy->>'id'='glacio' then
  s:=s||jsonb_build_object('stairs',true,'telegraphs','[]'::jsonb,'iceWalls','[]'::jsonb,
   'bossEncounter',jsonb_build_object('phase','cleared','at',online_adventure_now_ms()));
 end if;$patch$);
 d:=replace(d,'if coalesce((enemy->>''boss'')::boolean,false) then','if member.floor=1 and coalesce((enemy->>''boss'')::boolean,false) then');
 hook:='update online_adventure_rooms set snapshot=s where id=room.id;';
 if strpos(d,hook)=0 then raise exception 'Snow state save hook missing';end if;
 d:=replace(d,hook,'if member.floor=2 and action in(''attack'',''skill'') then perform online_snow_save(room.id,s);else '||hook||'end if;');

 -- Keep the existing stairs checks and arrival choice, then use snow's entrance coordinates.
 d:=replace(d,'generate_series(3,8) gx(x) cross join generate_series(5,9) gy(y)','generate_series(32,38) gx(x) cross join generate_series(65,69) gy(y)');
 d:=replace(d,'abs(x-5)+abs(y-8)','abs(x-35)+abs(y-67)');
 d:=replace(d,'floor=2,x=coalesce(wx,5),y=coalesce(wy,8)','floor=2,x=coalesce(wx,35),y=coalesce(wy,67)');
 hook:='perform public.online_adventure_tick(member.room_id);';
 if strpos(d,hook)=0 then raise exception 'Snow state tick hook missing';end if;
 d:=replace(d,hook,'if member.floor=2 then perform online_snow_tick(member.room_id);elsif member.floor=1 then '||hook||'end if;');
 execute d;

 select pg_get_functiondef('public.online_world_v7(text,jsonb)'::regprocedure) into d;
 hook:='if m.floor=2 then cx:=5;cy:=6;end if;';
 if strpos(d,hook)=0 then raise exception 'Snow crystal interaction hook missing';end if;
 execute replace(d,hook,'if m.floor=2 then cx:=35;cy:=68;elsif m.floor=3 then cx:=5;cy:=6;end if;');

 select pg_get_functiondef('public.online_world_pre_recall(text,jsonb)'::regprocedure) into d;
 -- That function is the predecessor of recall; patch the actual outer recall implementation below.
 for hook in select oid::regprocedure::text from pg_proc where pronamespace='public'::regnamespace and proname like 'online_world%' and prosrc like '%quantity:=coalesce((c.inventory->>''warp'')%' loop
  select pg_get_functiondef(hook::regprocedure) into d;
  d:=replace(d,'else 5 end;','when m.floor=2 then 35 else 5 end;');
  d:=replace(d,'else 8 end;','when m.floor=2 then 67 else 8 end;');
  d:=replace(d,'where id=m.room_id for update;','where id=m.room_id for update; if m.floor=2 then s:=online_snow_state(m.room_id);end if;');
  execute d;
 end loop;

 -- All existing exploration callers supply the configuration for the active floor.
 for hook in select oid::regprocedure::text from pg_proc where pronamespace='public'::regnamespace and proname like 'online_world%'
  and prosrc like '%perform online_explore_step(m.room_id,m.floor,m.x,m.y,cfg);%' loop
  select pg_get_functiondef(hook::regprocedure) into d;
  execute replace(d,'perform online_explore_step(m.room_id,m.floor,m.x,m.y,cfg);',
   'perform online_explore_step(m.room_id,m.floor,m.x,m.y,case when m.floor=2 then online_snow_plan() else cfg end);');
 end loop;
end$$;

create function public.online_snow_packet(result jsonb,m online_adventure_members) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare motion jsonb:=online_motion_state(m.character_id);people jsonb;
begin
 select coalesce(jsonb_agg(a||coalesce(p,'{}')),'[]') into people
 from jsonb_array_elements(result->'players') a
 left join jsonb_array_elements(motion->'positions') p on p->>'character_id'=a->>'character_id';
 return result||jsonb_build_object('players',people,'trainingHits',motion#>'{snapshot,events}',
  'adventure',(result->'adventure')||jsonb_build_object('x',m.x,'y',m.y,'snapshot',motion->'snapshot',
   'railGates',motion->'railGates','railTrip',motion->'railTrip','exploration',motion->'exploration',
   'railUnlocked',exists(select 1 from online_room_rail_unlocks where room_id=m.room_id and character_id=m.character_id and floor=2)));
end$$;

alter function public.online_world(text,jsonb) rename to online_world_pre_snow;
create function public.online_world(action text,payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;m online_adventure_members;p online_presence;rid uuid;s jsonb;target_floor int;
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'ログインしてください。';end if;
 if action in('interact','attack','skill','room_stairs','use_item','room_return','room_teleport','room_enter','move') then
  select * into p from online_presence where user_id=auth.uid();
  select * into m from online_adventure_members where character_id=p.character_id and finished_at is null;
  target_floor:=case when action in('room_teleport','room_enter') then (payload->>'floor')::int end;
  if m.id is not null and (target_floor=3 or p.location='dungeon' and m.floor=2) then
   perform online_lock_action(action);
   select * into m from online_adventure_members where id=m.id and finished_at is null;
   if not found then raise exception '冒険の所属を確認してください。';end if;
   rid:=m.room_id;
   if p.location='dungeon' and m.floor=2 then
    perform online_snow_tick(rid); select * into m from online_adventure_members where id=m.id;
    s:=online_snow_state(rid);
    if m.rail_trip is not null then raise exception '乗車中です。到着までお待ちください。';end if;
    if online_snow_arena(m.x,m.y) and
     (s#>>'{bossEncounter,phase}'='opening' or s#>>'{bossEncounter,phase}'='battle' and
      (action in('room_return','room_teleport','room_enter') or action='use_item' and payload->>'kind'='warp'))
     then raise exception 'ボス戦中はここから移動できません。';end if;
    if action='interact' or action='room_stairs' then
     perform online_snow_interact(m,case when action='room_stairs' then 'snow_stairs' else payload->>'id' end);
     action:='poll';payload:='{}';
    elsif action='use_item' and payload->>'kind'='dynamite' then
     perform online_snow_dynamite(m);action:='poll';payload:='{}';
    elsif action='move' then
     perform online_snow_walk(m,p,gen_random_uuid(),1,jsonb_build_object('steps',jsonb_build_array(payload)));
     action:='poll';payload:='{}';
    end if;
   end if;
   if target_floor=3 then
    if p.location='dungeon' and (m.floor=2 and abs(m.x-35)+abs(m.y-68)>2 or m.floor=1 and abs(m.x-49)+abs(m.y-74)>2 or m.floor=3 and abs(m.x-5)+abs(m.y-6)>2)
    then raise exception '入口クリスタルの近くで操作してください。';end if;
    if not exists(select 1 from online_adventure_rooms where id=rid and snapshot->'discovered'?'depth3') then raise exception 'その層にはまだ到達していません。';end if;
    update online_adventure_members set floor=3,x=5,y=8,dir='down',rail_trip=null where id=m.id;
    update online_presence set location='dungeon',seen_at=clock_timestamp() where user_id=auth.uid();
    action:='poll';payload:='{}';
   end if;
  end if;
 end if;

 result:=online_world_pre_snow(action,payload);
 if result#>>'{adventure,inside}'='true' then
  if result#>>'{adventure,floor}'='2' then
   select * into m from online_adventure_members where character_id=(result#>>'{active,id}')::uuid and finished_at is null;
   if action in('room_enter','room_teleport','room_stairs','interact','use_item') then perform online_explore_step(m.room_id,2,m.x,m.y,online_snow_plan());end if;
   result:=online_snow_packet(result,m);
  elsif result#>>'{adventure,floor}'='3' then
   result:=jsonb_set(result,'{adventure,snapshot}',(result#>'{adventure,snapshot}')||'{"enemies":[],"telegraphs":[],"events":[]}'::jsonb);
   result:=jsonb_set(result,'{trainingHits}','[]');
  end if;
 end if;
 return result;
end$$;

-- Move saved characters out of the old 13x11 checkpoint; keep their room and progression.
update online_adventure_members set x=35,y=67 where floor=2 and x between 1 and 11 and y between 1 and 9;

revoke all on function public.online_world_pre_snow(text,jsonb) from public,anon,authenticated;
revoke all on function public.online_world(text,jsonb) from public,anon;
grant execute on function public.online_world(text,jsonb) to authenticated;
do $$declare f record;begin
 for f in select oid::regprocedure as signature from pg_proc where pronamespace='public'::regnamespace and proname like 'online_snow_%'
 loop execute format('revoke all on function %s from public,anon,authenticated',f.signature);end loop;
end$$;
notify pgrst,'reload schema';
commit;
