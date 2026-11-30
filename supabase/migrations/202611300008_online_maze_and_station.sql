begin;

-- The west maze adds paths around the existing floor and keeps every saved tile valid.
update online_adventure_config set data=$snow_maze$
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
    "##############..........#####..#####..###..#######LLLLLLLLLLL..L########",
    "######.#######..........#####..............#######LLLLLLLLLLLLLL########",
    "######.#######..#############..............#############################",
    "######..........#############.......####################################",
    "##############..##################..####################################",
    "##############............########..####################################",
    "##########..........................####################################",
    "##########.###########.##.########..####################################",
    "##########.###########.##.##HHHHHH..HHHHHH##############################",
    "##########.###########.##.##HHHHHH..HHHHHH##############################",
    "##########.###########....##HHHHHHHHHHHHHH##############################",
    "##########.###########.#####HHHHHHHHHHHHHH##############################",
    "##########.###########.#####HHHHHHHHHHHHHH##############################",
    "##########.###########.#####HHHHHHHHHHHHHH##############################",
    "##########.....#######....##HHHHHHHHHHHHHH##############################",
    "#########################.##HHHHHHHHHHHHHH##############################",
    "#########################.########RR####################################",
    "#########################.#####RRRRRRRRRRRR#############################",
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
    {"id": "snow_chest_11","kind": "chest","x": 63,"y": 55,"chestType": "common","size": 43},
    {"id":"snow_maze_chest_west","x":6,"y":55,"kind":"chest","chestType":"common","size":43},
    {"id":"snow_maze_chest_southwest","x":14,"y":68,"kind":"chest","chestType":"common","size":43},
    {"id":"snow_maze_chest_south","x":25,"y":71,"kind":"chest","chestType":"common","size":43}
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
      {"x": 37,"y": 75}, {"x": 38,"y": 75}, {"x": 39,"y": 75},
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
      {"x": 51,"y": 4}, {"x": 50,"y": 4}, {"x": 49,"y": 4}, {"x": 48,"y": 4}, {"x": 47,"y": 4}, {"x": 46,"y": 4},
      {"x": 45,"y": 4}, {"x": 44,"y": 4}, {"x": 43,"y": 4}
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
$snow_maze$::jsonb where id='floor2';

-- Horizontal covered sidings extend the same route used by the client.
update online_adventure_config
set data=jsonb_set(data,'{railway,route}',
 '[{"x":55,"y":101},{"x":54,"y":101},{"x":53,"y":101}]'::jsonb || (data#>'{railway,route}') ||
 '[{"x":58,"y":-4},{"x":59,"y":-4},{"x":60,"y":-4}]'::jsonb)
where id='floor1';

-- Keep a saved adventurer off a siding that was formerly part of the platform.
do $$
declare cfg jsonb:=online_snow_plan(); passenger record; landing record;
begin
 for passenger in select * from online_adventure_members
  where floor=2 and finished_at is null and rail_trip is null
    and (y=75 and x between 37 and 39 or y=4 and x between 43 and 45)
  order by id
 loop
  select gx.x,gy.y into landing
  from generate_series(passenger.x-3,passenger.x+3) gx(x)
  cross join generate_series(passenger.y-2,passenger.y+2) gy(y)
  where not online_snow_blocked(cfg,online_snow_state(passenger.room_id),gx.x,gy.y,passenger.rail_gates)
   and not exists(select 1 from online_adventure_members other
    where other.room_id=passenger.room_id and other.floor=2 and other.finished_at is null
     and other.id<>passenger.id and other.x=gx.x and other.y=gy.y)
  order by abs(gx.x-passenger.x)+abs(gy.y-passenger.y),gy.y,gx.x limit 1;
  if found then
   update online_adventure_members set x=landing.x,y=landing.y where id=passenger.id;
  end if;
 end loop;
end$$;

-- Let simultaneous arrivals disembark next to the pad when it is occupied.
do $$
declare definition text; old_arrival text; new_arrival text;
begin
 select pg_get_functiondef('public.online_snow_tick(uuid)'::regprocedure) into definition;
 old_arrival:=$old$  update online_adventure_members set x=(station->>'padX')::int,y=(station->>'padY')::int,dir='down',rail_trip=null where id=target.id;$old$;
 new_arrival:=$new$
  select cell.x,cell.y into px,py
  from generate_series((station->>'padX')::int-1,(station->>'padX')::int+1) gx(x)
  cross join generate_series((station->>'padY')::int-1,(station->>'padY')::int+1) gy(y)
  cross join lateral (select gx.x,gy.y) cell
  where not online_snow_blocked(cfg,s,cell.x,cell.y,target.rail_gates)
   and not exists(select 1 from online_adventure_members other
    join online_presence presence on presence.character_id=other.character_id
    join online_characters adventurer on adventurer.id=other.character_id
    where other.room_id=rid and other.floor=2 and other.id<>target.id and other.finished_at is null
     and other.rail_trip is null and other.x=cell.x and other.y=cell.y and adventurer.hp>0
     and presence.location='dungeon' and presence.seen_at>clock_timestamp()-interval '30 seconds')
  order by abs(cell.x-(station->>'padX')::int)+abs(cell.y-(station->>'padY')::int),cell.y,cell.x
  limit 1;
  if px is not null then
   update online_adventure_members set x=px,y=py,dir='down',rail_trip=null where id=target.id;
  end if;
 $new$;
 if position(old_arrival in definition)=0 then raise exception 'Snow train arrival hook missing'; end if;
 execute replace(definition,old_arrival,new_arrival);
end$$;

commit;
