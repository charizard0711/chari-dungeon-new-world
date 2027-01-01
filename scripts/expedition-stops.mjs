// Floor | centre | chamber shape | entrance | labels (JA / EN / KO / ZH)
// Coordinates are world tiles. Keep every branch distinct from crest and rail rooms.
export const stops=`
3 11 48 forge horns 火竜の鋳床|Drake Foundry|화룡 주조장|火龙铸台
4 50 64 kite sail 風待ちの尖塔|Windwatch Spire|바람의 첨탑|候风尖塔
5 57 76 vault maw 葬送の隠し廟|Hidden Crypt|숨은 영묘|送葬秘陵
6 28 60 petal spring 花見の東屋|Blossom Pavilion|벚꽃 정자|赏樱亭
7 51 42 kite sail 飛燕の止まり木|Swallow Roost|제비 쉼터|飞燕栖木
8 7 31 cross chapel 聖歌隊の小堂|Choir Chapel|성가대 예배당|唱诗堂
9 21 66 port quay 潮待ちの船溜まり|Tide Harbour|조수 항구|候潮船坞
10 35 37 twins bridge 双焔の火床|Twinflame Hearth|쌍염 화로|双焰炉床
11 52 68 petal roots 燐粉の花床|Glowpetal Bed|형광 꽃밭|荧粉花床
12 59 43 diamond tower 流砂の砂室|Sandfall Vault|유사 석실|流沙石室
13 14 33 port sail 沈黙の船室|Silent Cabin|침묵의 선실|寂静船舱
14 8 81 gear mill 予備機関室|Auxiliary Engine|보조 기관실|备用机房
15 47 30 bolt horns 稲妻の踊り場|Lightning Landing|번개 층계참|雷电台阶
16 50 76 leaf roots 梢の見晴台|Canopy Lookout|나무 위 전망대|树梢望台
17 32 37 petal chapel 薔薇窓の間|Rose Window|장미창의 방|玫瑰窗厅
18 35 62 diamond bridge 鏡合わせの間|Mirror Chamber|거울의 방|对镜之室
19 43 38 kite fragments 漂う石板|Drifting Tablet|떠도는 석판|漂浮石板
20 41 66 scales balance 証人の控え間|Witness Chamber|증인의 대기실|证人候厅
21 23 30 spring spring 湯けむり小路|Steam Alley|온천 골목|汤烟小巷
22 59 68 shard sail 氷柱の洞|Icicle Hollow|고드름 동굴|冰柱洞穴
23 18 60 port split 滝裏の岩棚|Falls Ledge|폭포 뒤 암반|瀑后岩台
24 51 61 forge horns 火口の見張所|Crater Watch|분화구 초소|火口哨所
25 7 58 bell tower 鐘守の詰所|Bellwarden Lodge|종지기 초소|守钟哨所
26 21 34 shell maw 沈んだ独房|Sunken Cell|가라앉은 독방|沉没囚室
27 62 82 cross sun 日輪の灯室|Sun Lamp|태양 등불방|日轮灯室
28 32 39 shard frozen 白夜の雪庇|Midnight Cornice|백야의 눈처마|白夜雪檐
29 57 82 vault split 黒雷の監視所|Blackbolt Watch|흑뢰 감시소|黑雷哨所
30 55 39 claw crown 雛竜の巣穴|Hatchling Nest|아기 용 둥지|幼龙巢穴
31 54 76 shell quay 燈守の岩礁|Lightkeeper Reef|등대지기의 암초|守灯礁
32 7 44 orbit sun 星図の観測台|Star Atlas|성도 관측소|星图观测台
33 44 47 forge mill 青銅の湯口|Bronze Spout|청동 주입구|青铜浇口
34 26 63 vault tower 狐火の露店|Foxfire Stall|도깨비불 노점|狐火摊
35 47 30 gear bridge 分針の軸受|Minute Arbor|분침 받침|分针轴座
36 24 38 petal roots 夜咲きの花壇|Nightbloom Bed|밤꽃 화단|夜花坛
37 61 81 cross maw 看守の武器庫|Warden Arsenal|간수 무기고|狱卒武库
38 34 61 shard frozen 鯨骨の棚氷|Whalebone Shelf|고래뼈 빙붕|鲸骨冰架
39 48 30 bolt fragments 蛇神の舌先|Serpent Tongue|뱀신의 혀|蛇神之舌
40 16 52 bell chapel 祈りの小堂|Prayer Chapel|기도 예배당|祈祷小堂
41 16 38 vault crown 兵俑の武庫|Clay Arsenal|병마용 무기고|陶俑武库
42 51 34 shell spring 真珠母の寝所|Pearl Bower|진주모의 방|珍珠母寝室
43 22 76 bell horns 鳴神の太鼓台|Thunder Drum|뇌신 북대|雷神鼓台
44 28 65 leaf split 紅繭のゆりかご|Silk Cradle|붉은 고치 요람|红茧摇篮
45 33 50 orbit sun 黒点の火床|Sunspot Hearth|흑점 화로|黑子炉床
46 39 36 diamond fragments 紫晶の小箱|Amethyst Casket|자수정 상자|紫晶匣
47 55 51 port sail 旗艦の物見台|Flagship Lookout|기함 전망대|旗舰望台
48 26 49 petal frozen 六花の丘|Snowflower Hill|눈꽃 언덕|雪花丘
49 31 64 twins split 糸車の間|Spindle Room|물레의 방|纺车室
50 13 30 claw crown 黒星の祭室|Black Star Shrine|흑성 제단|黑星祭室
51 20 76 port quay 水門番の休所|Lock Lodge|수문 초소|水闸休所
52 7 30 vault tower 操り糸の工房|Puppet Atelier|인형 공방|傀儡工坊
53 34 62 cross maw 白骨の納骨堂|Ivory Ossuary|백골 납골당|白骨堂
54 59 54 spring roots 王蜜の六室|Royal Comb|왕실 벌집|王蜜六室
55 43 40 bolt mill 転轍手の詰所|Signal Box|전철수 초소|转辙室
56 15 76 shell sail 霧笛の埠頭|Foghorn Pier|무적 부두|雾笛码头
57 47 30 petal spring 白蓮の浮台|Lotus Landing|백련 부교|白莲浮台
58 16 76 diamond chapel 赤い天窓|Red Skylight|붉은 천창|红色天窗
59 48 30 kite split 雨宿りの櫓|Rain Shelter|비바람 누각|避雨楼
60 21 38 orbit bridge 渦潮の眼|Maelstrom Eye|소용돌이 눈|漩涡之眼
61 20 76 leaf fragments 風種の丘|Seedwind Hill|바람씨 언덕|风种丘
62 54 30 gear sun 星針の工房|Starhand Workshop|별바늘 공방|星针工坊
63 7 76 claw roots 荊の上座|Briar Throne|가시 상석|荆棘上座
64 33 37 scales balance 月見の水盤|Moon Basin|달맞이 수반|赏月水盘
65 23 47 forge horns 巨人の足跡|Giant Footprint|거인의 발자국|巨人足迹
66 48 58 bell tower 緞帳の舞台裏|Backstage|무대 뒤편|帷幕后场
67 13 30 shard frozen 塩晶の巣|Salt Nest|소금 결정 둥지|盐晶巢
68 59 58 leaf quay 蛍舟の岸|Firefly Shore|반딧불 강변|萤舟岸
69 57 52 vault maw 空の棺室|Empty Tomb|빈 석관실|空棺室
70 24 31 cross chapel 禁書の書架|Forbidden Stacks|금서 서가|禁书架
71 32 63 orbit spring 虹色の湖底|Iris Lakebed|무지개 호수 바닥|虹彩湖底
72 60 30 kite crown 天使の詰所|Angel Watch|천사 초소|天使哨所
73 38 36 bolt split 黒石の踊り場|Basalt Landing|현무암 층계참|玄石平台
74 19 30 bell chapel 誓いの回廊|Cloister of Vows|서약의 회랑|誓约回廊
75 59 76 twins fragments 忍びの隠れ里|Hidden Hamlet|닌자 은신처|忍者隐村
76 52 30 leaf sail 羽根の書斎|Quill Study|깃펜 서재|羽笔书斋
77 36 64 port quay 黒帆の船倉|Black Sail Hold|검은 돛 선창|黑帆船舱
78 7 76 forge crown 剣闘士の控室|Gladiator Lodge|검투사 대기실|角斗士候室
79 53 30 petal roots 黄金の樹洞|Golden Hollow|황금 나무 구멍|黄金树洞
80 43 33 claw maw 星屑の産室|Stardust Nursery|별가루 산실|星尘育室
81 34 45 spring frozen 氷酒の貯蔵庫|Icewine Cellar|빙주 저장고|冰酒窖
82 7 52 kite horns 火翼の発進台|Firewing Ramp|화염날개 발진대|火翼起飞台
83 59 33 diamond mill 賽の隠し目|Hidden Pip|숨은 주사위 눈|隐藏骰点
84 19 76 shell spring 潮草の花壇|Seafoam Bed|바닷풀 화단|潮草花坛
85 18 30 twins bridge 縦糸の機屋|Warp Loom|날실 작업장|经线织坊
86 48 38 forge tower 青釉の登り窯|Celadon Kiln|청자 가마|青釉窑
87 10 30 cross split 夜明けの祭壇|Dawn Shrine|새벽 제단|黎明祭坛
88 49 76 scales balance 磁針の実験室|Compass Lab|자침 실험실|磁针实验室
89 26 62 orbit fragments 星降りの窪地|Meteor Hollow|유성 분지|流星洼地
90 41 37 shell maw 鯨の心房|Whale Heart|고래의 심방|鲸心房
91 51 30 kite sail 折鶴の広場|Crane Square|종이학 광장|纸鹤广场
92 33 61 shard frozen 凍れる囚室|Frozen Cell|얼어붙은 감방|冰封囚室
93 29 48 leaf roots 禁樹の木陰|Eden Shade|금단의 나무 그늘|禁树荫
94 60 55 bell bridge 弦鳴りの舞台|Lyre Stage|현악 무대|琴弦舞台
95 8 76 claw horns 刃を研ぐ間|Blade Chamber|칼갈이 방|磨刃室
96 43 70 bolt quay 逆巻く淵|Upstream Pool|거꾸로 흐르는 못|逆流潭
97 47 30 diamond sun 星の射出口|Comet Port|혜성 사출구|彗星发射口
98 35 37 twins balance 日月の合殿|Eclipse Court|일월 합전|日月合殿
99 26 34 orbit split 螺旋の結び目|Spiral Knot|나선의 매듭|螺旋结点
100 43 32 scales crown 創世の天秤|Creation Scales|창세의 저울|创世天平
101 26 38 spring bridge 最初の波打ち際|First Shore|최초의 물가|初始潮岸
`.trim().split('\n').map(line=>{
 const [n,x,y,shape,entrance,...text]=line.split(' ')
 const [name,...label]=text.join(' ').split('|')
 return {n:+n,x:+x,y:+y,shape,entrance,name,label}
})
