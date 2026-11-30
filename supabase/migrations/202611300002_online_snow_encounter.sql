begin;

create or replace function public.online_snow_plan() returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select data from online_adventure_config where id='floor2'
$$;
update online_adventure_config set data=$snow_v2$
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
    {"id": "snow_board_boss","kind": "rail_board","x": 46,"y": 5},
    {"id": "snow_chest_7","kind": "chest","x": 13,"y": 43,"chestType": "common","size": 43},
    {"id": "snow_chest_8","kind": "chest","x": 10,"y": 28,"chestType": "common","size": 43},
    {"id": "snow_chest_9","kind": "chest","x": 29,"y": 36,"chestType": "common","size": 43},
    {"id": "snow_chest_10","kind": "chest","x": 27,"y": 14,"chestType": "common","size": 43},
    {"id": "snow_chest_11","kind": "chest","x": 63,"y": 55,"chestType": "common","size": 43}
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
    "key": "snow_behemoth",
    "name": "氷晶王ベヒーモス",
    "x": 35,
    "y": 15,
    "max": 420,
    "hp": 420,
    "atk": 20,
    "moveIntervalMs": 245,
    "attackIntervalMs": 1500,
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
  },
  "bossSquad": [
    {"id": "snow-guard-1","key": "snow_retainer","name": "氷晶の近衛","x": 32,"y": 18,"max": 88,"hp": 88,"atk": 12,"dir": "down","moveIntervalMs": 270,"attackIntervalMs": 1250,"retainer": true,"def": 2},
    {"id": "snow-guard-2","key": "snow_retainer","name": "氷晶の近衛","x": 35,"y": 19,"max": 100,"hp": 100,"atk": 12,"dir": "down","moveIntervalMs": 310,"attackIntervalMs": 1180,"retainer": true,"def": 2},
    {"id": "snow-guard-3","key": "snow_retainer","name": "氷晶の近衛","x": 38,"y": 18,"max": 82,"hp": 82,"atk": 11,"dir": "down","moveIntervalMs": 250,"attackIntervalMs": 1300,"retainer": true,"def": 2},
    {"id": "snow-healer","key": "snow_healer","name": "霜衣の癒術師","x": 39,"y": 12,"max": 72,"hp": 72,"atk": 0,"dir": "down","moveIntervalMs": 450,"attackIntervalMs": 1500,"retainer": true,"healer": true,"def": 1}
  ],
  "effectPanels": [
    {"id": "snow_panel_entry_heal","kind": "heal","x": 33,"y": 66},
    {"id": "snow_panel_pine_heal","kind": "heal","x": 39,"y": 50},
    {"id": "snow_panel_wind_heal","kind": "heal","x": 12,"y": 50},
    {"id": "snow_panel_lake_heal","kind": "heal","x": 50,"y": 54},
    {"id": "snow_panel_forge_heal","kind": "heal","x": 17,"y": 34},
    {"id": "snow_panel_vault_heal","kind": "heal","x": 54,"y": 33},
    {"id": "snow_panel_north_heal","kind": "heal","x": 32,"y": 33},
    {"id": "snow_panel_arena_heal","kind": "heal","x": 40,"y": 22},
    {"id": "snow_panel_arena_attack","kind": "attack_up","x": 28,"y": 21},
    {"id": "snow_panel_arena_defense","kind": "defense_up","x": 43,"y": 21},
    {"id": "snow_panel_north_speed","kind": "speed_up","x": 35,"y": 33}
  ]
}
$snow_v2$::jsonb where id='floor2';

create function public.online_snow_squad(cfg jsonb,s jsonb,rid uuid,stamp bigint) returns jsonb
language plpgsql stable set search_path=public,pg_temp as $$
declare squad jsonb:='[]'; soldier jsonb; x0 int; y0 int; cell record;
begin
 for soldier in select value from jsonb_array_elements(cfg->'bossSquad') loop
  x0:=(soldier->>'x')::int;y0:=(soldier->>'y')::int;
  select gx.x,gy.y into cell
   from generate_series(x0-2,x0+2) gx(x) cross join generate_series(y0-1,y0+1) gy(y)
   where online_snow_arena(gx.x,gy.y) and not online_snow_blocked(cfg,s,gx.x,gy.y)
    and not online_snow_enemy_at(jsonb_build_object('enemies',(s->'enemies')||squad),gx.x,gy.y)
    and not exists(select 1 from online_adventure_members m where m.room_id=rid and m.floor=2 and m.finished_at is null and m.x=gx.x and m.y=gy.y)
   order by abs(gx.x-x0)+abs(gy.y-y0),gy.y,gx.x limit 1;
  if found then
   squad:=squad||jsonb_build_array(soldier||jsonb_build_object('x',cell.x,'y',cell.y,'nextAttackAt',stamp+900,'nextMoveAt',stamp+400));
  end if;
 end loop;
 return squad;
end$$;

create function public.online_snow_support(s jsonb,stamp bigint) returns jsonb
language plpgsql immutable set search_path=public,pg_temp as $$
declare royal jsonb; mage jsonb; boss_index int; cast_info jsonb:=s->'snowHealing'; amount int;
begin
 if s#>>'{bossEncounter,phase}' is distinct from 'battle' then return s-'snowHealing'-'snowNextHealAt';end if;
 select e,(position-1)::int into royal,boss_index from jsonb_array_elements(s->'enemies') with ordinality t(e,position) where e->>'id'='glacio';
 select value into mage from jsonb_array_elements(s->'enemies') where value->>'id'='snow-healer' and (value->>'hp')::int>0;
 if mage is null or royal is null or (royal->>'hp')::int<=0 then return s-'snowHealing';end if;
 if cast_info is not null then
  if stamp<(cast_info->>'endsAt')::bigint then return s;end if;
  s:=s-'snowHealing';
  amount:=least((royal->>'max')::int-(royal->>'hp')::int,greatest(1,round((royal->>'max')::int*.06)::int));
  if amount<=0 then return s;end if;
  s:=jsonb_set(s,array['enemies',boss_index::text,'hp'],to_jsonb((royal->>'hp')::int+amount));
  return s||jsonb_build_object('snowHealed',jsonb_build_object(
   'at',stamp,'amount',amount,'x',(royal->>'x')::int,'y',(royal->>'y')::int));
 end if;
 if stamp<coalesce((s->>'snowNextHealAt')::bigint,0) or (royal->>'hp')::int>=(royal->>'max')::int then return s;end if;
 return s||jsonb_build_object('snowNextHealAt',stamp+7600,'snowHealing',jsonb_build_object(
  'startedAt',stamp,'endsAt',stamp+1150,'x',(mage->>'x')::int,'y',(mage->>'y')::int));
end$$;

create function public.online_snow_panel_land(s jsonb,cid uuid,px int,py int,stamp bigint) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare panel jsonb; kind text; pid text; used jsonb; own jsonb; rates jsonb;
begin
 select value into panel from jsonb_array_elements(s->'effectPanels') where (value->>'x')::int=px and (value->>'y')::int=py;
 if not found then return s;end if;
 kind:=panel->>'kind';pid:=panel->>'id';
 if kind='speed_up' then return online_speed_panel_land(s,cid,stamp);end if;
 if kind='heal' then
  used:=coalesce(s#>array['panelHealUsed',cid::text],'[]');
  if used?pid then return s;end if;
  update online_characters set hp=online_equipment_hp(gear) where id=cid and hp>0 and hp<online_equipment_hp(gear);
  if not found then return s;end if;
  return s||jsonb_build_object('panelHealUsed',coalesce(s->'panelHealUsed','{}')||jsonb_build_object(cid::text,used||jsonb_build_array(pid)));
 end if;
 if kind not in('attack_up','defense_up') or s->>'stairs'='true' then return s;end if;
 used:=coalesce(s#>array['panelBuffUsed',cid::text],'[]');
 if used?pid then return s;end if;
 rates:=coalesce(s->'panelBuffs','{}');
 own:=coalesce(rates->cid::text,'{}')||jsonb_build_object(kind,jsonb_build_object('source',pid,'rate',1.2));
 return s||jsonb_build_object('panelBuffs',rates||jsonb_build_object(cid::text,own),
  'panelBuffUsed',coalesce(s->'panelBuffUsed','{}')||jsonb_build_object(cid::text,used||jsonb_build_array(pid)));
end$$;

create or replace function public.online_panel_rate(cid uuid,stat text) returns numeric
language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce((select
  coalesce((b.buffs#>>array[cid::text,stat||'_up','rate'])::numeric,1)*
  coalesce((b.buffs#>>array[cid::text,stat||'_down','rate'])::numeric,1)
 from online_adventure_members m join online_presence p on p.character_id=m.character_id
 join online_adventure_rooms r on r.id=m.room_id
 left join online_adventure_snow snow on snow.room_id=m.room_id and m.floor=2
 cross join lateral (select case when m.floor=2 and snow.snapshot->>'stairs' is distinct from 'true' then snow.snapshot->'panelBuffs'
  when m.floor=1 and r.status='active' then r.snapshot->'panelBuffs' end as buffs) b
 where m.character_id=cid and m.finished_at is null and p.location='dungeon'),1)
$$;

do $$
declare d text; hook text;
begin
 select pg_get_functiondef('public.online_snow_state(uuid)'::regprocedure) into d;
 hook:='''bossEncounter'',''{"phase":"waiting","at":0}''::jsonb';
 if strpos(d,hook)=0 then raise exception 'Snow panel snapshot hook missing';end if;
 execute replace(d,hook,'''effectPanels'',online_snow_plan()->''effectPanels'','||hook);

 select pg_get_functiondef('public.online_snow_save(uuid,jsonb)'::regprocedure) into d;
 hook:='values(rid,s) on conflict';
 if strpos(d,hook)=0 then raise exception 'Snow clear hook missing';end if;
 execute replace(d,hook,$patch$values(rid,case when s->>'stairs'='true' then
  (s-'panelBuffs'-'snowHealing'-'snowNextHealAt')||jsonb_build_object('enemies',
   (select coalesce(jsonb_agg(e),'[]') from jsonb_array_elements(s->'enemies') e where e->>'retainer' is distinct from 'true'))
  else s end) on conflict$patch$);

 select pg_get_functiondef('public.online_snow_tick(uuid)'::regprocedure) into d;
 hook:='es:=es||jsonb_build_array(cfg->''boss''||jsonb_build_object(''nextAttackAt'',stamp+1300,''nextAreaAt'',stamp+1900));';
 if strpos(d,hook)=0 then raise exception 'Snow encounter start hook missing';end if;
 d:=replace(d,hook,hook||'es:=es||online_snow_squad(cfg,s||jsonb_build_object(''enemies'',es),rid,stamp);');
 d:=replace(d,'where v->>''id''<>''glacio''','where v->>''id''<>''glacio'' and v->>''retainer'' is distinct from ''true''');
 hook:='src:=e->>''id'';px:=';
 if strpos(d,hook)=0 then raise exception 'Snow healer AI hook missing';end if;
 d:=replace(d,hook,'if e->>''healer''=''true'' then continue;end if;'||hook);
 d:=replace(d,'when src=''glacio'' and pattern=1 then ''氷鐘の余韻''','when src=''glacio'' and pattern=1 then ''氷晶の嵐''');
 d:=replace(d,'when src=''glacio'' then ''鐘槌の衝撃''','when src=''glacio'' and pattern=2 then ''氷砕震'' when src=''glacio'' then ''氷牙の衝撃''');
 d:=replace(d,'case when src=''glacio'' then 6 else 3 end','case when src=''glacio'' then 7 else 3 end');
 d:=replace(d,'perform online_snow_save(rid,online_snow_bridge(rid,s,stamp));','perform online_snow_save(rid,online_snow_bridge(rid,online_snow_support(s,stamp),stamp));');
 execute d;

 select pg_get_functiondef('public.online_snow_walk(public.online_adventure_members,public.online_presence,uuid,int,jsonb)'::regprocedure) into d;
 hook:='perform online_explore_step(m.room_id,2,nx,ny,cfg);';
 if strpos(d,hook)=0 then raise exception 'Snow panel movement hook missing';end if;
 d:=replace(d,hook,hook||'s:=online_snow_panel_land(s,m.character_id,nx,ny,nowms);');
 d:=replace(d,'ms:=online_move_step_ms(m.character_id);','ms:=online_speed_panel_step(online_move_step_ms(m.character_id),s,m.character_id,nowms);');
 execute d;

 select pg_get_functiondef('public.online_snow_dynamite(public.online_adventure_members)'::regprocedure) into d;
 execute replace(d,'amount:=case when e->>''boss''','amount:=case when e->>''retainer''=''true'' then ceil((e->>''max'')::int*.30)::int when e->>''boss''');
end$$;

-- Existing rooms receive the new art roster and panel positions with their progress intact.
update public.online_adventure_snow s set snapshot=s.snapshot||jsonb_build_object(
 'effectPanels',online_snow_plan()->'effectPanels',
 'enemies',(select coalesce(jsonb_agg(case when e->>'id'='glacio' then e||jsonb_build_object(
  'key',online_snow_plan()#>>'{boss,key}','name',online_snow_plan()#>>'{boss,name}',
  'moveIntervalMs',(online_snow_plan()#>>'{boss,moveIntervalMs}')::int,
  'attackIntervalMs',(online_snow_plan()#>>'{boss,attackIntervalMs}')::int) else e end),'[]')
  from jsonb_array_elements(s.snapshot->'enemies') e))
where s.snapshot is not null;

update public.online_adventure_snow s set snapshot=jsonb_set(snapshot,'{enemies}',
 (snapshot->'enemies')||online_snow_squad(online_snow_plan(),snapshot,room_id,online_adventure_now_ms()))
where snapshot#>>'{bossEncounter,phase}'='battle';

revoke all on function public.online_snow_squad(jsonb,jsonb,uuid,bigint),public.online_snow_support(jsonb,bigint),
 public.online_snow_panel_land(jsonb,uuid,int,int,bigint) from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
