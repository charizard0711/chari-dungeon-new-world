begin;
-- Install after nox-defense.sql. Keep collision/terrain identical to the browser.
do $map$
declare cfg jsonb:=$layout${"width":144,"height":112,"rows":["################################################################################################################################################","################################################################################################################################################","################################################################################################################################################","################################################################################################################################################","################################################################################################################################################","###############AAAAAAAAAAAAAAAAAAAAAAA##########################################################################################################","##############AAAAAAAAAAAAAAAAAAAAAAAA##########################################################################################################","##############AAAAAAAAAAAAAAAAAAAAAAAA##ttttttttttt#############################################################################################","#############AAAAAAAAAAAAAAAAAAAAAAAAA##ttttDDDtttt#############################################################################################","#############AAAAAAAAAAAAAAAAAAAAAAAAA##ttttDDDtttt#############################################################################################","#############AAAAAAAAAAAAAAAAAAAAAAAAA##tttttRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR#######","#############AAAAAAAAAAAAAAAAAAAAAAAAA##ttttttttttt##########IIIIIIIIII#################################################################R#######","#############AAAAAAAAAAAAAAAAAAAAAAAAA##ttttttttttt########IIIIIIIIIIII#################################################################R#######","#############AAAAAADAAAAAAAAAAAAADAAAA####tt###############IIIIIIIIIIIIII###############################################################R#######","#############AAAAAAAAAAAAAAAAAAAAAAAAAppppppp#############IIIIIIIIIIIIIII###############################################################R#######","#############AAAAAAAAAAAAAAAAAAAAAAAAAppppppp#############IIIIIIIIIIIIIII###############################################################R#######","#############AAAAAAAAAAAAAAAAAAAAAAAAA####################IIIIIIIIIIIIIII###############################################################R#######","#############AAAAAAAADAAAAAAAAADAAAAAA####################IIIIIIIIIIIIIII###############################################################R#######","#############AAAAAAAAAAAAAAAAAAAAAAAAAAA##################IIIIIIIIIIIIIII###############################################################R#######","#############AAAAAAAAAAAAAAAAAAAAAAAAAAA##################IIIIIIIIIIIIIII###############################################################R#######","#############AAAAAAAAAAAAAAAAAAAAAAAAAAA##################IIIIIIIIIIIIIII###############################################################R#######","#############AAAAAAAAAAAAAAAAAAAAAAAAAAA##################IIIIIIIIIIIIIII###############################################################R#######","#############AAAAAAAAAAAAAAAAAAAAAAAAAAA###################IIIIIIIIIIII#################################################################R#######","##############AAAAAAAAAAAAAAAAAAAAAAAAAA###################I#IIIIIIIIIII################################################################R#######","##############AAAAAAAAAAAAAAAAAAAAAAAA#A########################sss#####################################################################R#######","###############AAAAAAAAAApppAAAAAAAAA###########################sss#####################################################################R#######","#########################ppp####################################sss#####################################################################R#######","########################sppps###################################sss#####################################################################R#######","########################sppps###################################sss#####################################################################R#######","########################DpppD###################################sss#####################################################################R#######","########################sppps###################################sss#####################################################################R#######","########################sppps###################################sss#####################################################################R#######","########################sppps###################################sss#####################################################################R#######","########################sppps###################################sss#############################tttttttttttttttttttttt##################R#######","########################sppps######################I#IIIIIIIIIIIIIIIIIIIIIIIIIII################ttttttttDtttDttttttttt##################R#######","#################sssssssspppsssssssss#############IIIIIIIIIIIIIIIIIIIIIIIIIIIIIII###############tttttttttttttttttttttttt################R#######","################ssssssssDpppDssssssss#############IIIIIIIIIIIIIIIIIIIIIIIIIIIIII#############t##tttttttttttttttttttttttt################R#######","################ssssssssspppssssssssss############IIIIIIIIIIIIIIIIIIIIIIIIIIIIIII############t##tttttttttttttttttttttttt################R#######","###############sssssssssspppssssssssss############IIIIIDDDIDDDDDDIIDDDIDDDDDIIIII############t##tttttttttttttttttttttttt################R#######","###############sssssssssspppssssssssss############IIsssIIIsssIIIsssIIIsssIIIsssII############t##tttttttttDDDtttttttttttt################R#######","###############sssssssssspppssssssssss############IIsssIIIsDsIIIsssIIssDsIIIsssII############t##ttttttDtttttttDttttttttt################R#######","###############ssssssssDspppsssssssssssssDssssssssDIIIIIIIIIIIIIIIIIIIIIIIIIIIIDIssssssssDssst##tttttttttttttttttttttttt################R#######","###############sssssssssspppDpppppppppppppppppppppIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIppppppppppppppppppppppppppptttttttttttt################R#######","###############sssssssssspppppppppppppppppppppppppIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIppppppppppppppppppppppppppptttttttttttt################R#######","###############ssssssssssppppDppppppppppppppppppppIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIppppppppppppppppppppppppppptttttttttttt################R#######","###############ssssssssssssssssssssssssssDssssssssDIIIIIIIIIIIIIIIIIIIIIIIIIIIIDIssssssssDssst##tttttttttppptttttttttttt################R#######","###############sssssssssssssssssssssss############IIIIsssIIIsssssIsssIIIssssIIsss############t##ttttttDttpppttDttttttttt################R#######","###############sssssssssssssssssssssss############IIIIsssIIIsssIIIsDsIIIsssIIIsss############t##tttttttttppptttttttttttt################R#######","###############sssssssssssssssssssssss############IIIIIIIIIIIIIIIIIIIIIIIIIIIIIII############t##tttttttttppptttttttttttt################R#######","###############sssssssssssssssssssssss############IIIIIDDDIDDDDDDIIDDDIDDDDDIIIII############t##tttttttttppptttttttttttt################R#######","###############s#sssssssssssssssssss#s############IIIIIIIIIIIIIIIIIIIIIIIIIIIIII#############t##tttttttttppptttttttttttt################R#######","#################sssssssssssssssssss################IIIIIIIIIIIIIIIIIIIIIIIIIIII################tttttttttppptttttttttttt################R#######","####################################################IIIIIIIIIIIIIIIIIIIIIIIIIII#################tttttttttppptttttttttt#t################R#######","################################################################################################tttttttttpppttttttttt###################R#######","########################################################################################################sppps###########################R#######","########################################################################################################DpppD###########################R#######","########################################################################################################sppps###########################R#######","########################################################################################################sppps###########################R#######","########################################################################################################sppps###########################R#######","########################################################################################################sppps###########################R#######","########################################################################################################sppps###########################R#######","###############sssssssssssssssssssssss#########################################################sssssssssspppssssssssss##################R#######","#############sssssssssssDsssDsssssssssss############sssssssssssssssssssssss##ss##############sssssssssssDpppDsssssssssss################R#######","#############sssssssssssssssssssssssssss############sssssssssssssssssssssss##ss##############sssssssssssspppssssssssssss################R#######","#############sssssssssssssssssssssssssss###########ssssssssssssssssssssssss##ss##############sssssssssssspppssssssssssss################R#######","#############sssssssssssssssssssssssssss###########ssssssDsssDsssDDssDDsDDs##sss#############sssssssssssspppssssssssssss################R#######","#############sssssssssssssssssssssssssss###########sssssDssDDssDDsssDssssss##sss#############sssssssssssspppssssssssssss################R#######","#############ssssssssssssssssssssssssssssssssDsssssssDsssssssssssssssssssss##DssppppssssssDsssssssssssssspppssssssssssss################R#######","#############ssssssssssssppppppppppppppppppppppppppppsssssssssssssssssssssssspppppppppppppppppppppppppppppppssssssssssss################R#######","#############ssssssssssssppppppppppppppppppppppppppppssssssssssssssssssssssssppppppppppppppppppppppppppDppppssssssssssss################R#######","#############ssssssssssssppppppppppppppppppppppppppppsssssssssssssssssssssssspppppppppppppppppppppppppppppppssssssssssss################R#######","#############sssssssssssspppsssssssssssssssssDsssssssDsssssssssssssssssssss##DssppppssssssDsssssssssssssssssssssssssssss################R#######","#############sssssssssssspppssssssssssss###########ssssssssssssssssssssssss##sss#############sssssssssssssssssssssssssss################R#######","#############sssssssssssspppssssssssssss###########sssssDssDDssDssssDssssss##sss#############sssssssssssssssssssssssssss################R#######","#############sssssssssssspppssssssssssss###########ssssssDsssDsssssssDDsDDs##sss#############sssssssssssssssssssssssssss################R#######","##############ssssssssssspppsssssssssss############s#ssssssssssssssssssssss##s#s##############sssssssssssssssssssssssss#################R#######","###############sssssssssspppssssssssss################sssssssssssssssssssss####################sssssssssssssssssssssss##################R#######","################ssssssssDpppDssssssss###########################sss#############################sssssssssssssssssssss###################R#######","########################sppps###################################sss#####################################################################R#######","########################sppps###################################sss#####################################################################R#######","########################sppps###################################sss#####################################################################R#######","########################sppps###################################sss#####################################################################R#######","########################sppps###################################sss#####################################################################R#######","########################sppps###################################sss#####################################################################R#######","########################DpppD###################################sss#####################################################################R#######","#################sssssssspppsssssssss###########################sss#####################################################################R#######","################ssssssssspppsssssssss######################ssssssssssss#################################################################R#######","################ssssssssspppssssssssss######################ssssssssssss################################################################R#######","###############sssDssDsDspppsDsssDsDDs####################sssssssssssssss###############################################################R#######","###############ssDssssssspppsssDssssss####################sssssssssssssss###############################################################R#######","###############sssDDDDDpDpppDpDDDDDsss####################sssssssssssssss###############################################################R#######","###############ssDDDDDDpppppppDDDDDsDs####################sssssssssssssss###############################################################R#######","###############ssspppppppppppppppppsss####################sssssssssssssss###############################################################R#######","###############ssDppppppppppppDpppDsDs####################sssssssssssssss###############################################################R#######","###############sssDppDpppppppppppppsss####################ssssssssssssss################################################################R#######","###############ssDpppppppppppppppppsDs#####################ssssssssssssss###############################################################R#######","###############################tt##########################sssssssssss##################################################################R#######","####################ttttttttttttttttD###################################################################################################R#######","####################tttttttttttRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR#######","####################ttttttttttttttttt###########################################################################################################","################################################################################################################################################","################################################################################################################################################","################################################################################################################################################","################################################################################################################################################","################################################################################################################################################","################################################################################################################################################","################################################################################################################################################","################################################################################################################################################","################################################################################################################################################","################################################################################################################################################","################################################################################################################################################","################################################################################################################################################"],"spawn":{"x":26,"y":94},"arena":{"x":13,"y":5,"w":25,"h":21},"props":[{"id":"entry_crystal","kind":"portal","x":26,"y":92,"w":1.45,"h":2.22,"size":78},{"id":"snow_hearth","kind":"hearth","x":23,"y":93,"w":1.12,"h":1.7,"frame":6},{"id":"snow_reset","kind":"reset","x":59,"y":69,"w":1,"h":0.85,"frame":9},{"id":"snow_start","kind":"start","x":26,"y":23,"w":0.92,"h":0.75,"frame":9},{"id":"snow_stairs","kind":"stairs","x":26,"y":9,"w":2.8,"h":2},{"id":"snow_rail_entry","kind":"rail","x":31,"y":96,"frame":4,"w":2,"h":1.5},{"id":"snow_board_entry","kind":"rail_board","x":31,"y":97},{"id":"snow_rail_boss","kind":"rail","x":42,"y":13,"frame":4,"w":2,"h":1.5},{"id":"snow_board_boss","kind":"rail_board","x":45,"y":11},{"id":"snow_chest_1","kind":"chest","x":65,"y":91,"size":43,"chestType":"rare"},{"id":"snow_chest_6","kind":"chest","x":65,"y":17,"size":43,"chestType":"rare"}],"enemies":[{"id":"snow-wolf-0","key":"snow_wolf","name":"霜牙ウルフ","x":23,"y":67,"max":37,"hp":37,"atk":11,"moveIntervalMs":290,"attackIntervalMs":1100,"dir":"down","def":2},{"id":"snow-raven-1","key":"snow_raven","name":"つららガラス","x":28,"y":74,"max":28,"hp":28,"atk":8,"moveIntervalMs":420,"attackIntervalMs":1650,"dir":"down","def":1},{"id":"snow-hare-2","key":"snow_hare","name":"雪潜りウサギ","x":32,"y":71,"max":24,"hp":24,"atk":8,"moveIntervalMs":300,"attackIntervalMs":1450,"dir":"down","def":0},{"id":"snow-hare-3","key":"snow_hare","name":"雪潜りウサギ","x":19,"y":68,"max":24,"hp":24,"atk":8,"moveIntervalMs":300,"attackIntervalMs":1450,"dir":"down","def":0},{"id":"snow-wolf-4","key":"snow_wolf","name":"霜牙ウルフ","x":26,"y":77,"max":37,"hp":37,"atk":11,"moveIntervalMs":290,"attackIntervalMs":1100,"dir":"down","def":2},{"id":"snow-wolf-5","key":"snow_wolf","name":"霜牙ウルフ","x":43,"y":69,"max":37,"hp":37,"atk":11,"moveIntervalMs":290,"attackIntervalMs":1100,"dir":"down","def":2},{"id":"snow-raven-6","key":"snow_raven","name":"つららガラス","x":102,"y":72,"max":28,"hp":28,"atk":8,"moveIntervalMs":420,"attackIntervalMs":1650,"dir":"down","def":1},{"id":"snow-hare-7","key":"snow_hare","name":"雪潜りウサギ","x":53,"y":72,"max":24,"hp":24,"atk":8,"moveIntervalMs":300,"attackIntervalMs":1450,"dir":"down","def":0},{"id":"snow-hare-8","key":"snow_hare","name":"雪潜りウサギ","x":65,"y":85,"max":24,"hp":24,"atk":8,"moveIntervalMs":300,"attackIntervalMs":1450,"dir":"down","def":0},{"id":"snow-raven-9","key":"snow_raven","name":"つららガラス","x":62,"y":41,"max":28,"hp":28,"atk":8,"moveIntervalMs":420,"attackIntervalMs":1650,"dir":"down","def":1},{"id":"snow-wolf-10","key":"snow_wolf","name":"霜牙ウルフ","x":105,"y":66,"max":37,"hp":37,"atk":11,"moveIntervalMs":290,"attackIntervalMs":1100,"dir":"down","def":2},{"id":"snow-golem-11","key":"snow_golem","name":"氷殻ゴーレム","x":109,"y":70,"max":60,"hp":60,"atk":13,"moveIntervalMs":610,"attackIntervalMs":1450,"dir":"down","def":4},{"id":"snow-golem-12","key":"snow_golem","name":"氷殻ゴーレム","x":68,"y":44,"max":60,"hp":60,"atk":13,"moveIntervalMs":610,"attackIntervalMs":1450,"dir":"down","def":4},{"id":"snow-golem-13","key":"snow_golem","name":"氷殻ゴーレム","x":57,"y":42,"max":60,"hp":60,"atk":13,"moveIntervalMs":610,"attackIntervalMs":1450,"dir":"down","def":4},{"id":"snow-raven-14","key":"snow_raven","name":"つららガラス","x":65,"y":24,"max":28,"hp":28,"atk":8,"moveIntervalMs":420,"attackIntervalMs":1650,"dir":"down","def":1},{"id":"snow-wolf-15","key":"snow_wolf","name":"霜牙ウルフ","x":106,"y":56,"max":37,"hp":37,"atk":11,"moveIntervalMs":290,"attackIntervalMs":1100,"dir":"down","def":2},{"id":"snow-golem-16","key":"snow_golem","name":"氷殻ゴーレム","x":39,"y":43,"max":60,"hp":60,"atk":13,"moveIntervalMs":610,"attackIntervalMs":1450,"dir":"down","def":4},{"id":"snow-bear","key":"snow_bear","name":"炉喰らいの白熊","x":106,"y":43,"max":190,"hp":190,"atk":16,"moveIntervalMs":470,"attackIntervalMs":1850,"dir":"down","elite":true,"def":3},{"id":"snow_new_maze_mob_1","key":"snow_wolf","name":"霜牙ウルフ","x":46,"y":43,"max":37,"hp":37,"atk":11,"moveIntervalMs":290,"attackIntervalMs":1100,"dir":"down","def":2},{"id":"snow_new_maze_mob_2","key":"snow_raven","name":"つららガラス","x":86,"y":69,"max":28,"hp":28,"atk":8,"moveIntervalMs":420,"attackIntervalMs":1650,"dir":"down","def":1},{"id":"snow_new_maze_mob_3","key":"snow_hare","name":"雪潜りウサギ","x":23,"y":45,"max":24,"hp":24,"atk":8,"moveIntervalMs":300,"attackIntervalMs":1450,"dir":"down","def":0}],"boss":{"id":"glacio","key":"snow_behemoth","name":"氷晶王ベヒーモス","x":26,"y":14,"max":420,"hp":420,"atk":20,"moveIntervalMs":245,"attackIntervalMs":1500,"dir":"down","boss":true,"def":3},"gateTiles":[{"x":94,"y":42},{"x":94,"y":43},{"x":94,"y":44}],"wind":[{"x":105,"y":69},{"x":106,"y":69},{"x":107,"y":69}],"wallTiles":[{"x":22,"y":19},{"x":23,"y":19},{"x":24,"y":19},{"x":28,"y":19},{"x":29,"y":19},{"x":30,"y":19}],"areas":[{"id":"hearth","name":"白嶺の山小屋","x":15,"y":85,"w":23,"h":11},{"id":"pines","name":"雪松街道","x":13,"y":61,"w":27,"h":17},{"id":"slope","name":"雪転がしの坂","x":51,"y":62,"w":29,"h":15},{"id":"wind","name":"風見の峠","x":93,"y":61,"w":27,"h":17},{"id":"furnace","name":"炉跡","x":93,"y":33,"w":27,"h":21},{"id":"lake","name":"鏡氷の湖","x":50,"y":34,"w":31,"h":19},{"id":"checkpoint","name":"北の鐘楼","x":15,"y":35,"w":23,"h":17},{"id":"boss","name":"氷鐘堂","x":13,"y":5,"w":25,"h":21},{"id":"vault","name":"氷蔵","x":58,"y":11,"w":15,"h":13},{"id":"hollow","name":"雪穴","x":58,"y":86,"w":15,"h":11}],"railway":{"route":[{"x":31,"y":98},{"x":32,"y":98},{"x":33,"y":98},{"x":34,"y":98},{"x":35,"y":98},{"x":36,"y":98},{"x":37,"y":98},{"x":38,"y":98},{"x":39,"y":98},{"x":40,"y":98},{"x":41,"y":98},{"x":42,"y":98},{"x":43,"y":98},{"x":44,"y":98},{"x":45,"y":98},{"x":46,"y":98},{"x":47,"y":98},{"x":48,"y":98},{"x":49,"y":98},{"x":50,"y":98},{"x":51,"y":98},{"x":52,"y":98},{"x":53,"y":98},{"x":54,"y":98},{"x":55,"y":98},{"x":56,"y":98},{"x":57,"y":98},{"x":58,"y":98},{"x":59,"y":98},{"x":60,"y":98},{"x":61,"y":98},{"x":62,"y":98},{"x":63,"y":98},{"x":64,"y":98},{"x":65,"y":98},{"x":66,"y":98},{"x":67,"y":98},{"x":68,"y":98},{"x":69,"y":98},{"x":70,"y":98},{"x":71,"y":98},{"x":72,"y":98},{"x":73,"y":98},{"x":74,"y":98},{"x":75,"y":98},{"x":76,"y":98},{"x":77,"y":98},{"x":78,"y":98},{"x":79,"y":98},{"x":80,"y":98},{"x":81,"y":98},{"x":82,"y":98},{"x":83,"y":98},{"x":84,"y":98},{"x":85,"y":98},{"x":86,"y":98},{"x":87,"y":98},{"x":88,"y":98},{"x":89,"y":98},{"x":90,"y":98},{"x":91,"y":98},{"x":92,"y":98},{"x":93,"y":98},{"x":94,"y":98},{"x":95,"y":98},{"x":96,"y":98},{"x":97,"y":98},{"x":98,"y":98},{"x":99,"y":98},{"x":100,"y":98},{"x":101,"y":98},{"x":102,"y":98},{"x":103,"y":98},{"x":104,"y":98},{"x":105,"y":98},{"x":106,"y":98},{"x":107,"y":98},{"x":108,"y":98},{"x":109,"y":98},{"x":110,"y":98},{"x":111,"y":98},{"x":112,"y":98},{"x":113,"y":98},{"x":114,"y":98},{"x":115,"y":98},{"x":116,"y":98},{"x":117,"y":98},{"x":118,"y":98},{"x":119,"y":98},{"x":120,"y":98},{"x":121,"y":98},{"x":122,"y":98},{"x":123,"y":98},{"x":124,"y":98},{"x":125,"y":98},{"x":126,"y":98},{"x":127,"y":98},{"x":128,"y":98},{"x":129,"y":98},{"x":130,"y":98},{"x":131,"y":98},{"x":132,"y":98},{"x":133,"y":98},{"x":134,"y":98},{"x":135,"y":98},{"x":136,"y":98},{"x":136,"y":97},{"x":136,"y":96},{"x":136,"y":95},{"x":136,"y":94},{"x":136,"y":93},{"x":136,"y":92},{"x":136,"y":91},{"x":136,"y":90},{"x":136,"y":89},{"x":136,"y":88},{"x":136,"y":87},{"x":136,"y":86},{"x":136,"y":85},{"x":136,"y":84},{"x":136,"y":83},{"x":136,"y":82},{"x":136,"y":81},{"x":136,"y":80},{"x":136,"y":79},{"x":136,"y":78},{"x":136,"y":77},{"x":136,"y":76},{"x":136,"y":75},{"x":136,"y":74},{"x":136,"y":73},{"x":136,"y":72},{"x":136,"y":71},{"x":136,"y":70},{"x":136,"y":69},{"x":136,"y":68},{"x":136,"y":67},{"x":136,"y":66},{"x":136,"y":65},{"x":136,"y":64},{"x":136,"y":63},{"x":136,"y":62},{"x":136,"y":61},{"x":136,"y":60},{"x":136,"y":59},{"x":136,"y":58},{"x":136,"y":57},{"x":136,"y":56},{"x":136,"y":55},{"x":136,"y":54},{"x":136,"y":53},{"x":136,"y":52},{"x":136,"y":51},{"x":136,"y":50},{"x":136,"y":49},{"x":136,"y":48},{"x":136,"y":47},{"x":136,"y":46},{"x":136,"y":45},{"x":136,"y":44},{"x":136,"y":43},{"x":136,"y":42},{"x":136,"y":41},{"x":136,"y":40},{"x":136,"y":39},{"x":136,"y":38},{"x":136,"y":37},{"x":136,"y":36},{"x":136,"y":35},{"x":136,"y":34},{"x":136,"y":33},{"x":136,"y":32},{"x":136,"y":31},{"x":136,"y":30},{"x":136,"y":29},{"x":136,"y":28},{"x":136,"y":27},{"x":136,"y":26},{"x":136,"y":25},{"x":136,"y":24},{"x":136,"y":23},{"x":136,"y":22},{"x":136,"y":21},{"x":136,"y":20},{"x":136,"y":19},{"x":136,"y":18},{"x":136,"y":17},{"x":136,"y":16},{"x":136,"y":15},{"x":136,"y":14},{"x":136,"y":13},{"x":136,"y":12},{"x":136,"y":11},{"x":136,"y":10},{"x":135,"y":10},{"x":134,"y":10},{"x":133,"y":10},{"x":132,"y":10},{"x":131,"y":10},{"x":130,"y":10},{"x":129,"y":10},{"x":128,"y":10},{"x":127,"y":10},{"x":126,"y":10},{"x":125,"y":10},{"x":124,"y":10},{"x":123,"y":10},{"x":122,"y":10},{"x":121,"y":10},{"x":120,"y":10},{"x":119,"y":10},{"x":118,"y":10},{"x":117,"y":10},{"x":116,"y":10},{"x":115,"y":10},{"x":114,"y":10},{"x":113,"y":10},{"x":112,"y":10},{"x":111,"y":10},{"x":110,"y":10},{"x":109,"y":10},{"x":108,"y":10},{"x":107,"y":10},{"x":106,"y":10},{"x":105,"y":10},{"x":104,"y":10},{"x":103,"y":10},{"x":102,"y":10},{"x":101,"y":10},{"x":100,"y":10},{"x":99,"y":10},{"x":98,"y":10},{"x":97,"y":10},{"x":96,"y":10},{"x":95,"y":10},{"x":94,"y":10},{"x":93,"y":10},{"x":92,"y":10},{"x":91,"y":10},{"x":90,"y":10},{"x":89,"y":10},{"x":88,"y":10},{"x":87,"y":10},{"x":86,"y":10},{"x":85,"y":10},{"x":84,"y":10},{"x":83,"y":10},{"x":82,"y":10},{"x":81,"y":10},{"x":80,"y":10},{"x":79,"y":10},{"x":78,"y":10},{"x":77,"y":10},{"x":76,"y":10},{"x":75,"y":10},{"x":74,"y":10},{"x":73,"y":10},{"x":72,"y":10},{"x":71,"y":10},{"x":70,"y":10},{"x":69,"y":10},{"x":68,"y":10},{"x":67,"y":10},{"x":66,"y":10},{"x":65,"y":10},{"x":64,"y":10},{"x":63,"y":10},{"x":62,"y":10},{"x":61,"y":10},{"x":60,"y":10},{"x":59,"y":10},{"x":58,"y":10},{"x":57,"y":10},{"x":56,"y":10},{"x":55,"y":10},{"x":54,"y":10},{"x":53,"y":10},{"x":52,"y":10},{"x":51,"y":10},{"x":50,"y":10},{"x":49,"y":10},{"x":48,"y":10},{"x":47,"y":10},{"x":46,"y":10},{"x":45,"y":10}],"stations":[{"id":"entry","name":"白嶺・入口駅","x":20,"y":96,"w":17,"h":4,"gateX":31,"gateY":96,"padX":31,"padY":97},{"id":"boss","name":"氷鐘堂・裏口駅","x":40,"y":7,"w":11,"h":7,"gateX":42,"gateY":13,"padX":45,"padY":11}],"fare":500,"duration":20000},"bossSquad":[{"id":"snow-guard-1","key":"snow_retainer","name":"氷晶の近衛","x":23,"y":15,"max":88,"hp":88,"atk":12,"dir":"down","moveIntervalMs":270,"attackIntervalMs":1250,"retainer":true,"def":2},{"id":"snow-guard-2","key":"snow_retainer","name":"氷晶の近衛","x":26,"y":16,"max":100,"hp":100,"atk":12,"dir":"down","moveIntervalMs":310,"attackIntervalMs":1180,"retainer":true,"def":2},{"id":"snow-guard-3","key":"snow_retainer","name":"氷晶の近衛","x":29,"y":15,"max":82,"hp":82,"atk":11,"dir":"down","moveIntervalMs":250,"attackIntervalMs":1300,"retainer":true,"def":2},{"id":"snow-healer","key":"snow_healer","name":"霜衣の癒術師","x":30,"y":10,"max":72,"hp":72,"atk":0,"dir":"down","moveIntervalMs":450,"attackIntervalMs":1500,"retainer":true,"healer":true,"def":1}],"effectPanels":[{"id":"snow_panel_entry_heal","kind":"heal","x":24,"y":94},{"id":"snow_panel_pine_heal","kind":"heal","x":34,"y":69},{"id":"snow_panel_wind_heal","kind":"heal","x":106,"y":73},{"id":"snow_panel_lake_heal","kind":"heal","x":61,"y":46},{"id":"snow_panel_forge_heal","kind":"heal","x":99,"y":46},{"id":"snow_panel_vault_heal","kind":"heal","x":63,"y":17},{"id":"snow_panel_north_heal","kind":"heal","x":24,"y":44},{"id":"snow_panel_arena_heal","kind":"heal","x":31,"y":21},{"id":"snow_panel_arena_attack","kind":"attack_up","x":20,"y":20},{"id":"snow_panel_arena_defense","kind":"defense_up","x":33,"y":20},{"id":"snow_panel_north_speed","kind":"speed_up","x":25,"y":39}],"fires":[{"x":103,"y":69},{"x":102,"y":40},{"x":110,"y":40},{"x":21,"y":17},{"x":31,"y":17},{"x":102,"y":46},{"x":110,"y":46},{"x":59,"y":40},{"x":67,"y":47},{"x":71,"y":40},{"x":28,"y":42}],"snowWall":[{"x":75,"y":68},{"x":75,"y":69},{"x":75,"y":70}]}$layout$; previous int;
begin
 select (data->>'width')::int into strict previous from online_adventure_config where id='floor2' for update;
 if previous not in (72,144) then raise exception 'Unexpected snow floor';end if;
 update online_adventure_config set data=cfg where id='floor2';
 -- The travelling merchant chooses one of three pairs, keyed by room.
 update online_side_event_layouts set candidates='[
  {"nodes":{"merchant":{"x":20,"y":72},"reward":{"x":18,"y":72}}},
  {"nodes":{"merchant":{"x":62,"y":93},"reward":{"x":68,"y":93}}},
  {"nodes":{"merchant":{"x":32,"y":46},"reward":{"x":34,"y":46}}}
 ]'::jsonb where floor=2 and kind='B';
 if previous=72 then
  -- Replace invalid coordinates once. Preserve chest receipts, clears, HP, drops and respawn timers.
  with returning_party as (
   select id,row_number() over(partition by room_id order by id)-1 as slot
   from online_adventure_members where floor=2 and finished_at is null
  )
  update online_adventure_members m set x=26+(array[0,-1,1,-2,2])[1+(p.slot%5)::int],y=94+(array[0,-1,1])[1+(p.slot/5%3)::int],
   rail_trip=null,boss_warp_revision=boss_warp_revision+1 from returning_party p where p.id=m.id;
  update online_adventure_maps set tiles=decode(repeat('00',2016),'hex'),revision=revision+1 where floor=2;
  update online_room_boss_clears set defeat_x=29,defeat_y=14 where floor=2;
  update online_adventure_loot set x=25,y=94 where floor=2;
  update zero_respawn z set seed=e from jsonb_array_elements(cfg->'enemies') e where z.f=2 and z.seed is not null and z.eid=e->>'id';
  update online_adventure_snow a set snapshot=(a.snapshot-array['snowHealing','snowHealed','iceWallUsed','iceWallUntil','bridge','blasts','placedPanels'])
   ||jsonb_build_object('enemies',(select jsonb_agg(e||jsonb_build_object('hp',coalesce(old->'hp',e->'hp')))
    from jsonb_array_elements(cfg->'enemies') e left join jsonb_array_elements(a.snapshot->'enemies') old on old->>'id'=e->>'id'),
    'wallBroken',a.snapshot @> '{"snowCore":true}' or a.snapshot @> '{"snowGateOpen":true}' or a.snapshot @> '{"stairs":true}','telegraphs','[]'::jsonb,'iceWalls','[]'::jsonb,'effectPanels',cfg->'effectPanels',
    'snowGateOpen',a.snapshot @> '{"snowCore":true}' or a.snapshot @> '{"snowGateOpen":true}' or a.snapshot @> '{"stairs":true}',
    'bossEncounter',jsonb_build_object('phase',case when a.snapshot->>'stairs'='true' then 'cleared' else 'waiting' end,'at',0));
 end if;
end $map$;

create or replace function public.online_snow_arena(x integer,y integer) returns boolean language sql immutable as $$
 select x between 13 and 37 and y between 5 and 25
$$;

create or replace function public.zero_f2_specialty(enemy jsonb,source_roll float8,grade_roll float8)
returns text language sql immutable strict set search_path=public,pg_temp as $$
 select case when source_roll<.95 and enemy->>'boss' is distinct from 'true'
  and enemy->>'retainer' is distinct from 'true' and enemy->>'escort' is distinct from 'true'
 then (case enemy->>'key'
  when 'snow_wolf' then array['boots_weave_light_c','boots_weave_light_b']
  when 'snow_raven' then array['w_composite_bow','w_blackwood_bow']
  when 'snow_hare' then array['gloves_weave_light_c','gloves_weave_light_b']
  when 'snow_golem' then array['s_steel_bastion','s_frost_aegis']
  when 'snow_bear' then array['w_hammer_1','w_hammer_2']
 end)[case when grade_roll<.9 then 1 else 2 end] end
$$;

create or replace function public.zero_snow_warm(cfg jsonb,x int,y int)
returns boolean language sql immutable as $$
 select exists(select from jsonb_array_elements(cfg->'fires') f where greatest(abs((f->>'x')::int-x),abs((f->>'y')::int-y))<=1)
$$;

create or replace function public.zero_snow_chill(s jsonb,cid uuid,stamp bigint)
returns jsonb language plpgsql immutable as $$
declare k text:=cid::text; n int; v jsonb:=s->'cold'->k;
begin
 if coalesce((v->>'immune')::bigint,0)>stamp then return s;end if;
 n:=coalesce((v->>'count')::int,0)+1;
 v:=case when n>=3 then jsonb_build_object('count',0,'until',stamp+1500,'immune',stamp+4500)
    else jsonb_build_object('count',n) end;
 return s||jsonb_build_object('cold',coalesce(s->'cold','{}')||jsonb_build_object(k,v));
end $$;

-- Normal attacks only. A ball travels at most four clear cells, hitting the wall at distance 16.
create or replace function public.zero_snow_strike(m online_adventure_members,s jsonb,dx int,dy int,reach int)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare b jsonb:=s->'snowball'; bx int:=coalesce((b->>'x')::int,59); by0 int:=coalesce((b->>'y')::int,69);
 k int; px int; py int; ally text; stamp bigint:=online_adventure_now_ms(); cfg jsonb:=online_snow_plan();
 distance int:=coalesce((b->>'distance')::int,0);
begin
 for k in 1..greatest(1,reach) loop
  px:=m.x+dx*k;py:=m.y+dy*k;
  select a.character_id::text into ally from online_adventure_members a where a.floor=2 and a.room_id=m.room_id and a.finished_at is null
   and a.x=px and a.y=py and (s#>>array['cold',a.character_id::text,'until'])::bigint>stamp limit 1;
  if found then return jsonb_set(s,array['cold',ally],jsonb_build_object('count',0,'immune',stamp+3000));end if;
  if (px,py)=(bx,by0) and s->>'wallBroken' is distinct from 'true' then
   if (b->>'at')::bigint>stamp-340 then return s;end if;
   for j in 1..4 loop
    if px+dx=75 and py+dy between 68 and 70 and distance>=8 then
     return (s-'snowball')||jsonb_build_object('wallBroken',true,'wallAt',stamp,'impactY',py+dy,'rollFrom',bx);
    end if;
    exit when px+dx not between 53 and 74 or py+dy not between 66 and 72
     or online_snow_blocked(cfg,s,px+dx,py+dy) or online_snow_enemy_at(s,px+dx,py+dy)
     or zero_arsenal_blocked(s,px+dx,py+dy)
     or exists(select from online_adventure_members a where a.room_id=m.room_id and a.floor=2 and a.finished_at is null and a.x=px+dx and a.y=py+dy and a.rail_trip is null);
    px:=px+dx;py:=py+dy;distance:=distance+1;
   end loop;
   if (px,py)=(bx,by0) then return s;end if;
   return s||jsonb_build_object('snowball',jsonb_build_object('x',px,'y',py,'fromX',bx,'fromY',by0,'distance',distance,'at',stamp));
  end if;
  exit when online_snow_blocked(cfg,s,px,py) or online_snow_enemy_at(s,px,py);
 end loop;
 return s;
end $$;

-- Preserve earlier combat updates, function owners and grants. Abort on schema drift.
create function pg_temp.peak_patch(fn regprocedure,anchor text,replacement text) returns void language plpgsql as $$
declare src text:=replace(pg_get_functiondef(fn),chr(13),'');
begin
 if strpos(src,replacement)>0 then return;end if;
 if strpos(src,anchor)=0 then raise exception 'Whitepeak hook missing in %: %',fn,left(anchor,65);end if;
 execute replace(src,anchor,replacement);
end $$;
do $patch$
declare
 world regprocedure:='online_world_adventures(text,jsonb)';
 walk_fn regprocedure:='online_snow_walk(online_adventure_members,online_presence,uuid,int,jsonb)';
 tick_fn regprocedure:='online_snow_tick(uuid)';
 block_fn regprocedure; fn regprocedure;
begin
 for block_fn in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname='online_snow_blocked' and prosrc like '%gateTiles%' loop
  perform pg_temp.peak_patch(block_fn,$a$online_snow_tile(cfg,x,y)='#'$a$,$b$online_snow_tile(cfg,x,y) in('#','D')
 or (s->>'wallBroken' is distinct from 'true' and (x=75 and y between 68 and 70
 or (x=coalesce((s#>>'{snowball,x}')::int,59) and y=coalesce((s#>>'{snowball,y}')::int,69))))$b$);
  perform pg_temp.peak_patch(block_fn,'y=25 and x in(34,35) or y=10 and x in(42,43)','y=26 and x between 25 and 27 or x=38 and y in(14,15)');
 end loop;
 perform pg_temp.peak_patch('online_snow_save(uuid,jsonb)','values(rid,case', $b$values(rid,case when s->>'snowCore'='true' then '{"snowGateOpen":true}'::jsonb else '{}'::jsonb end || case$b$);
 -- Set the gate on direct kills, DoT kills and dynamite, before the snapshot is used again.
 foreach fn in array array[world,'online_snow_dynamite(online_adventure_members)'::regprocedure,'online_weapon_echo_tick(jsonb,uuid,integer,bigint)'::regprocedure] loop
  perform pg_temp.peak_patch(fn,'{"snowCore":true}','{"snowCore":true,"snowGateOpen":true}');
 end loop;
 perform pg_temp.peak_patch('online_floor_kill(uuid,int,uuid,jsonb)',$a$if floor_no<>1 or reward.key is null then$a$,$b$if floor_no=2 then
   select * into reward from online_catalog where key=(select zero_f2_specialty(enemy,random(),random()));
  end if;
  if floor_no not in (1,2) or reward.key is null then$b$);
 perform pg_temp.peak_patch(world,'nx:=35;ny:=67;','nx:=26;ny:=94;');
 perform pg_temp.peak_patch(world,'generate_series(32,38) gx(x) cross join generate_series(65,69) gy(y) where not exists',
  'generate_series(24,28) gx(x) cross join generate_series(93,95) gy(y) where not exists');
 perform pg_temp.peak_patch(world,'abs(x-35)+abs(y-67)','abs(x-26)+abs(y-94)');
 perform pg_temp.peak_patch(world,'floor=2,x=coalesce(wx,35),y=coalesce(wy,67)','floor=2,x=coalesce(wx,26),y=coalesce(wy,94)');
 perform pg_temp.peak_patch(world,'member.floor,s)'||chr(10)||'    and not online_boss_entry_blocked','member.floor,entry_state)'||chr(10)||'    and not online_boss_entry_blocked');
 perform pg_temp.peak_patch('online_world_pre_board(text,jsonb)','abs(m.x-35)+abs(m.y-68)','abs(m.x-26)+abs(m.y-92)');
 perform pg_temp.peak_patch('online_world_pre_exploration(text,jsonb)','when m.floor=2 then 35','when m.floor=2 then 26');
 perform pg_temp.peak_patch('online_world_pre_exploration(text,jsonb)','when m.floor=2 then 67','when m.floor=2 then 94');
 perform pg_temp.peak_patch('online_boss_chest_prop(int)','"snow_reward","x":39,"y":15','"snow_reward","x":29,"y":14');
 perform pg_temp.peak_patch('online_snow_boss_test_warp(online_adventure_members)','(35,23,0),(34,23,1),(36,23,2),(35,24,3),(34,24,4)','(26,24,0),(25,24,1),(27,24,2),(26,25,3),(25,25,4)');
 perform pg_temp.peak_patch('online_snow_boss_test_warp(online_adventure_members)', $a$'snowCore',true,$a$,$b$'wallBroken',true,'snowCore',true,$b$);
 perform pg_temp.peak_patch('online_snow_interact(online_adventure_members,text)',$a$if t='snow_chest_6' and not (m.x between 65 and 68 and m.y between 27 and 31)$a$,$b$if t='snow_chest_6' and not (m.x between 58 and 72 and m.y between 11 and 23)$b$);
 perform pg_temp.peak_patch('online_snow_interact(online_adventure_members,text)',$a$elsif kind='hearth' then$a$,$b$elsif kind='reset' then
  if s->>'wallBroken' is distinct from 'true' and not exists(select from online_adventure_members a where a.room_id=m.room_id and a.floor=2 and a.finished_at is null and a.x=59 and a.y=69) then s:=s-'snowball';end if;
 elsif kind='hearth' then$b$);
 perform pg_temp.peak_patch('online_world_pre_board(text,jsonb)',$a$s:=online_snow_state(rid);$a$,$b$s:=online_snow_state(rid);
    if (s#>>array['cold',m.character_id::text,'until'])::bigint>online_adventure_now_ms()
      and (action in('attack','skill','interact','room_stairs','room_teleport','move') or action='use_item' and payload->>'kind' in ('dynamite','warp')) then action:='poll';payload:='{}';end if;$b$);
 perform pg_temp.peak_patch(walk_fn,'nx=35 and ny=22','nx=26 and ny=23');
 perform pg_temp.peak_patch(walk_fn,'if m.rail_trip is not null or',$b$if (s#>>array['cold',m.character_id::text,'until'])::bigint>nowms or m.rail_trip is not null or$b$);
 perform pg_temp.peak_patch(walk_fn,'s:=online_snow_bridge(m.room_id,s,nowms);',$b$if (s#>>array['cold',m.character_id::text,'count'])::int>0 and zero_snow_warm(cfg,nx,ny) then s:=s#-array['cold',m.character_id::text];end if;$b$);
 perform pg_temp.peak_patch(world,$a$if member.floor=1 and action='attack' and member.x between 70$a$,$b$if member.floor=2 and action='attack' then s:=zero_snow_strike(member,s,dx,dy,reach);end if;
    if member.floor=1 and action='attack' and member.x between 70$b$);
 perform pg_temp.peak_patch(world,$a$n:=online_turn_damage(n,enemy,kind);$a$,$b$n:=online_turn_damage(n,enemy,kind);
 if member.floor=2 and enemy->>'id'='glacio' and (enemy->>'crackedUntil')::bigint>online_adventure_now_ms() then n:=ceil(n*1.5)::int;end if;$b$);
 perform pg_temp.peak_patch('online_world(text,jsonb)',$a$if action='mastery' then$a$,$b$if (action in ('attack','skill','spirit_skill','cast_panel_skill','interact','room_stairs','room_teleport')
   or action='use_item' and payload->>'kind' in ('dynamite','warp')) and exists(
   select from online_presence p join online_adventure_members m using(character_id)
   where p.user_id=auth.uid() and p.location='dungeon' and m.floor=2 and m.finished_at is null
   and ((online_snow_state(m.room_id)#>>array['cold',m.character_id::text,'until'])::bigint>online_adventure_now_ms()
    or m.x between 15 and 37 and m.y>=85 and (action in ('attack','skill','spirit_skill','cast_panel_skill') or action='use_item' and payload->>'kind'='dynamite')))
  then action:='poll';end if;
 if action='mastery' then$b$);

 perform pg_temp.peak_patch(tick_fn,'p.y<62 and p.y>=11','(p.x not between 15 and 37 or p.y<85) and (src<>''glacio'' or online_snow_arena(p.x,p.y))');
 perform pg_temp.peak_patch(tick_fn,'and not (p.y<=10)','and not (p.x>=40 and p.y<=13)');
 perform pg_temp.peak_patch(tick_fn,'v.y between 11 and 61',$b$(v.x not between 15 and 37 or v.y<85) and (src<>'snow-bear' or v.x between 96 and 118 and v.y between 34 and 52)$b$);
 perform pg_temp.peak_patch(tick_fn,'p.x between 7 and 16 and p.y between 42 and 51','p.x between 93 and 119 and p.y between 61 and 77');
 perform pg_temp.peak_patch(tick_fn,'s:=online_snow_bridge(rid,online_snow_support(rid,cfg,s,stamp),stamp);',$b$s:=online_snow_support(rid,cfg,s,stamp);
 if (s#>>'{snowball,at}')::bigint+10000<=stamp and not exists(select from jsonb_array_elements(people) p where p @> '{"x":59,"y":69}') then s:=s-'snowball';end if;
 for target in select p.* from jsonb_to_recordset(people) p(id uuid,x int,y int) where (s#>>array['cold',p.id::text,'count'])::int>0 loop
  if zero_snow_warm(cfg,target.x,target.y) then s:=s#-array['cold',target.id::text];end if;
 end loop;$b$);
 perform pg_temp.peak_patch(tick_fn,$a$s:=s||jsonb_build_object('deaths',$a$,$b$s:=(s#-array['cold',target.character_id::text])||jsonb_build_object('deaths',$b$);
 perform pg_temp.peak_patch(tick_fn,$a$where warning_record->'tiles' @> jsonb_build_array(jsonb_build_object('x',p.x,'y',p.y)) loop$a$,$b$where (case when warning_record->>'kind'='requiem' then online_snow_arena(p.x,p.y) and not zero_snow_warm(cfg,p.x,p.y)
     else warning_record->'tiles' @> jsonb_build_array(jsonb_build_object('x',p.x,'y',p.y)) end) loop
   if warning_record->>'kind' in ('chill','requiem','wind') and not zero_snow_warm(cfg,target.x,target.y)
    and exists(select from online_characters where id=target.id and coalesce(invulnerable_until,'epoch')<=clock_timestamp())
    then s:=zero_snow_chill(s,target.id,stamp);end if;$b$);
 perform pg_temp.peak_patch(tick_fn,'end loop;'||chr(10)||' end loop;'||chr(10)||' -- Clear dead avatars',$b$end loop;
  if warning_record->>'kind'='requiem' then
   select ord::int-1 into idx from jsonb_array_elements(es) with ordinality t(v,ord) where v->>'id'=src;
   es:=jsonb_set(es,array[idx::text],es->idx||jsonb_build_object('crackedUntil',stamp+3500,'nextMoveAt',stamp+1500,'nextAttackAt',stamp+1500));
  elsif warning_record->>'kind'='rush' then
   select ord::int-1 into idx from jsonb_array_elements(es) with ordinality t(v,ord) where v->>'id'=src;
   e:=es->idx;
   if (e->>'x')::int=(warning_record->>'originX')::int and (e->>'y')::int=(warning_record->>'originY')::int then
    for tiles in select value from jsonb_array_elements(warning_record->'tiles') loop
     px:=(tiles->>'x')::int;py:=(tiles->>'y')::int;
     if cfg->'fires' @> jsonb_build_array(tiles) then
      e:=e||jsonb_build_object('stunnedUntil',stamp+2000,'nextMoveAt',stamp+2000,'nextAttackAt',stamp+2000);exit;
     end if;
     exit when online_snow_blocked(cfg,s,px,py) or zero_arsenal_blocked(s,px,py)
      or exists(select from jsonb_array_elements(es) o where (o->>'hp')::int>0 and o @> tiles)
      or exists(select from jsonb_array_elements(people) o where o @> tiles);
     e:=e||tiles||jsonb_build_object('movedAt',stamp);
    end loop;
    es:=jsonb_set(es,array[idx::text],e);
   end if;
  end if;
 end loop;
 -- Clear dead avatars$b$);
 perform pg_temp.peak_patch(tick_fn,$a$if (src='glacio' or src='snow-bear') and pattern=1 then$a$,$b$if src='glacio' and pattern=2 then
    warnings:=warnings||jsonb_build_array(online_snow_cast(src,'フロスト・レクイエム',stamp,3000,zero_six_atk(e,stamp)+12,'[]'::jsonb,2,'requiem'));
    tiles:='[]';
   elsif src='snow-bear' and pattern=0 then
    tiles:='[]';
    for j in 1..8 loop
     exit when px+vx*j not between 96 and 118 or py+vy*j not between 34 and 52;
     tiles:=tiles||jsonb_build_array(jsonb_build_object('x',px+vx*j,'y',py+vy*j));
     exit when online_snow_blocked(cfg,s,px+vx*j,py+vy*j);
    end loop;
    warnings:=warnings||jsonb_build_array(online_snow_cast(src,'白熊の突進',stamp,1500,zero_six_atk(e,stamp)+4,tiles,0,'rush')||jsonb_build_object('originX',px,'originY',py));
    tiles:='[]';
   elsif (src='glacio' or src='snow-bear') and pattern=1 then$b$);
 perform pg_temp.peak_patch(tick_fn,$a$if stamp>=coalesce((e->>'nextAreaAt')::bigint,0) and (src='glacio'$a$,$b$if stamp>=coalesce((e->>'nextAreaAt')::bigint,0) and e->>'key' in ('snow_raven','snow_golem') and dist<=5 then
   select jsonb_agg(jsonb_build_object('x',px+vx*i,'y',py+vy*i) order by i) into tiles from generate_series(1,5) i
    where not exists(select from generate_series(1,i) j where online_snow_blocked(cfg,s,px+vx*j,py+vy*j));
   if tiles is not null then
    warnings:=warnings||jsonb_build_array(online_snow_cast(src,'凍てつく風',stamp,1000,zero_six_atk(e,stamp),tiles,0,'chill'));
   end if;
   e:=e||jsonb_build_object('nextAreaAt',stamp+3400,'dir',case when vx<0 then 'left' when vx>0 then 'right' when vy<0 then 'up' else 'down' end);
  elsif stamp>=coalesce((e->>'nextAreaAt')::bigint,0) and (src='glacio'$b$);
 perform pg_temp.peak_patch(tick_fn,$a$when src='glacio' then 3600$a$,$b$when src='glacio' and pattern=2 then 6900 when src='glacio' then 3600$b$);
end $patch$;
do $grants$
declare f regprocedure;owner_name name;
begin
 foreach f in array array['zero_f2_specialty(jsonb,float8,float8)'::regprocedure,'zero_snow_warm(jsonb,int,int)'::regprocedure,
 'zero_snow_chill(jsonb,uuid,bigint)'::regprocedure,'zero_snow_strike(online_adventure_members,jsonb,int,int,int)'::regprocedure] loop
  execute format('revoke all on function %s from public,anon,authenticated',f);
  for owner_name in select distinct pg_get_userbyid(proowner) from pg_proc where pronamespace='public'::regnamespace
   and proname in ('online_snow_tick','online_snow_walk','online_world','online_world_adventures','online_floor_kill') loop
   if owner_name in ('anon','authenticated') then raise exception 'Unexpected owner';end if;
   execute format('grant execute on function %s to %I',f,owner_name);
  end loop;
 end loop;
 if exists(select from jsonb_array_elements(online_snow_plan()->'enemies') e cross join (values (0,'C'),(.9,'B')) t(r,g)
  where not exists(select from online_catalog c where c.key=zero_f2_specialty(e,0,t.r) and grade=t.g))
 then raise exception 'Unknown snow specialty';end if;
end $grants$;
drop function pg_temp.peak_patch(regprocedure,text,text);
commit;
