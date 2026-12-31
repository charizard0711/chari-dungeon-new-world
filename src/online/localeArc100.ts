import specs from './adventure/arcSpecs.json';
type Names=[string,string,string];
const translations:Names[][]=[
  [["Kelp Aqueduct","해초 수로교","碧藻水道桥"],["Lucian","루시안","水晶海马吕西安"],["Kelp Sprite","해초 요정","藻精"],["Kelp Lancer","해초 창병","海松枪兵"],["Conch","소라고둥","贝笛"],["Spiral Tide","나선 조류","潮汐螺旋"]],
  [["Doll Alley","인형 골목","朱漆人偶巷"],["Kagari","카가리","傀儡师篝"],["Spindle Imp","물레 도깨비","纺轮鬼"],["Mask Maker","가면 장인","制面师"],["Temari","공","手鞠球"],["Dance of Strings","실의 춤","千丝舞"]],
  [["Ivory Bone Bridge","백골 다리","白垩骨桥"],["Calc","칼크","骨翼龙卡尔克"],["Bonefish","뼈 물고기","骨鱼"],["Fossil Guard","화석병","化石兵"],["Dragon Bone","용골","龙骨"],["Bone Rain","뼈의 비","白骨雨"]],
  [["Amber Honeycomb","호박 벌집 정원","琥珀六角庭"],["Melissa","멜리사","蜂蜡女王梅丽莎"],["Honeybee","꿀벌","蜜蜂"],["Pollen Knight","꽃가루 기사","花粉骑士"],["Honey Jar","꿀단지","蜜罐"],["Swarm Siege","벌떼 포위","蜂群包围"]],
  [["Iron Switchyard","흑강 조차장","黑钢调车场"],["Glanz","글란츠","机王格兰茨"],["Spark Rat","불꽃쥐","火花鼠"],["Iron Conductor","철도 차장","黑铁列车长"],["Switch","분기기","道岔"],["Thunder Express","굉음 열차","轰轮列车"]],
  [["Fogbound Canals","안갯속 운하","雾笛运河街"],["Veil","베일","雾鲸贝尔"],["River Jelly","강해파리","河水母"],["Sluice Guard","수문병","水闸兵"],["Foghorn","무적","雾笛"],["Fog Wave","안개 파동","浓雾波"]],
  [["Lotus Isles","연꽃 섬","莲花浮岛"],["Renfa","렌파","莲仙莲华"],["Lotus Frog","연꽃 개구리","莲蛙"],["Spear Monk","창승","花枪僧"],["Lotus Lamp","연등","莲灯"],["Eightfold Seal","팔엽 결계","八叶结界"]],
  [["Ruby Gallery","홍유리 회랑","红玻璃长廊"],["Vitro","비트로","镜兽维特罗"],["Glass Bird","유리새","琉璃鸟"],["Mirror Guard","거울병","赤镜兵"],["Ruby Mirror","붉은 거울","红镜"],["Crimson Reflection","붉은 반사","红镜反射"]],
  [["Rainlit Rooftops","빗소리 기와지붕","雨声瓦顶"],["Shigure","시구레","雨燕忍时雨"],["Swift","칼새","雨燕"],["Ronin","낭인","斗笠浪人"],["Wind Chime","풍경","风铃"],["Slanting Rain","빗줄기 참격","斜雨一闪"]],
  [["Azure Maelstrom","창해의 소용돌이","苍海大漩涡"],["Levia","레비아","深潮帝利维亚"],["Bubble Drake","거품룡","泡龙"],["Deep Harpooner","심해 작살병","深海鱼叉兵"],["Tide Pearl","조수 구슬","潮珠"],["Divine Maelstrom","해신의 소용돌이","海神漩涡"]],
  [["Dandelion Clouds","민들레 운해","蒲公英云海"],["Poporo","포포로","绒兽波波罗"],["Seed Bird","씨앗새","种子鸟"],["Reed Piper","풀피리병","草笛兵"],["Fluff","솜털","绒毛"],["Wind Seeds","바람 씨앗","天风之种"]],
  [["Verdigris Clock","녹청의 별시계","绿铜星钟"],["Caim","카임","分针卿凯姆"],["Pendulum Bug","추벌레","钟摆虫"],["Gear Lord","톱니 후작","齿轮侯"],["Minute Hand","분침","分针"],["High Noon","정오의 심판","正午审判"]],
  [["Briar Banquet","가시 연회장","荆棘宴厅"],["Rosetta","로제타","食人花罗塞塔"],["Thorn Hare","가시토끼","刺兔"],["Rose Butler","장미 집사","蔷薇管家"],["Chalice","은잔","银杯"],["Table of Thorns","가시 식탁","荆棘餐桌"]],
  [["Marble Mirror","대리석 물거울","大理石水镜"],["Janus","야누스","双头像雅努斯"],["Stone Finch","돌참새","石雀"],["Statue Guard","석상병","雕像兵"],["Reflector","반사판","反射盘"],["Dual Verdict","양면 심판","双面审判"]],
  [["Giant Ravine","거인의 협곡","风蚀巨人峡"],["Varga","바르가","岩拳王巴尔加"],["Sand Lizard","모래 도마뱀","沙蜥"],["Rock Guard","암석병","岩兵"],["Windmill","풍차","风车"],["Cliffbreaker","절벽권","断崖拳"]],
  [["Violet Stage","보랏빛 무대","紫纱舞台"],["Lila","릴라","幻蝶姬莉拉"],["Moth","나방","夜蛾"],["Fan Guard","부채병","舞扇兵"],["Fan","춤부채","舞扇"],["Phantom Wings","환상의 날갯짓","幻翼舞"]],
  [["Salt Lattice","소금호수 결정망","盐湖晶网"],["Salis","살리스","盐晶蟹萨利斯"],["Salt Clam","소금 조개","盐贝"],["Crystal Hunter","수정 사냥꾼","结晶猎手"],["Salt Pillar","소금 기둥","盐柱"],["Crystal Surf","백파 결정","白浪结晶"]],
  [["Firefly Reeds","반딧불 갈대밭","萤火苇原"],["Hotaru","호타루","萤将流萤"],["Firefly","반딧불이","萤火虫"],["Reed Archer","갈대 궁수","芦苇弓兵"],["Lantern","반딧불 바구니","萤笼"],["Thousand Lights","천 개의 등불","千灯漂流"]],
  [["Sarcophagus City","석관 미로","石棺迷城"],["Senet","세네트","封墓王塞内特"],["Jar Snake","항아리뱀","壶蛇"],["Tomb Guard","묘지기","守墓兵"],["Gold Seal","금인","金印"],["Entomb","석관 봉인","石棺封印"]],
  [["Library of Time","시간의 대도서관","时间大图书馆"],["Chronica","크로니카","时读龙克罗尼卡"],["Paper Wyvern","종이 비룡","纸飞龙"],["Book Keeper","금서지기","禁书守卫"],["Time Tome","시간의 책","时之书"],["Rewrite Fate","결말 개변","改写终章"]],
  [["Iris Lake","무지갯빛 지하호","虹彩地下湖"],["Opal","오팔","虹鳞鱼欧泊"],["Rainbow Scale","무지개 비늘","虹鳞"],["Foam Guard","거품 갑옷병","泡甲兵"],["Opal Stone","무지개돌","虹石"],["Prismatic Rings","일곱 빛 파문","七色波纹"]],
  [["Seventy-Two Gates","일흔두 천문","七十二天门"],["Celes","셀레스","天路守塞勒斯"],["Winged Cat","날개 고양이","翼猫"],["Sky Warden","천문 수호병","天门卫士"],["Sky Key","하늘 열쇠","天钥"],["Heavens Open","천문 개방","天门开辟"]],
  [["Basalt Steps","현무암 계단","玄武岩阶梯"],["Torga","토르가","熔岩龟托尔加"],["Rock Lizard","바위 도마뱀","岩蜥"],["Basalt Guard","흑암병","黑岩兵"],["Brazier","화로","火盆"],["Lava Stair","용암 계단","熔岩阶梯"]],
  [["Silent Abbey","침묵의 수도원","无声修道院"],["Noel","노엘","沉默僧诺埃尔"],["Scripture Spirit","경전의 혼","经文灵"],["Black Monk","흑의승","黑衣僧"],["Candlestick","촛대","烛台"],["Silent Ring","침묵의 고리","静寂之环"]],
  [["Thunder Bamboo","번개 대숲 마을","雷竹忍村"],["Ibuki","이부키","雷牙鬼伊吹"],["Bamboo Weasel","대나무 족제비","竹鼬"],["Spark Ninja","번개 닌자","雷忍"],["Storm Bamboo","번개 대나무","雷竹"],["Storm Double","낙뢰 분신","落雷分身"]],
  [["Quill Gardens","깃펜 공중 정원","羽笔空中庭"],["Feather","페더","白羽侯菲瑟"],["Quill Sprite","깃펜 요정","羽笔精"],["Plume Knight","깃털 기사","羽骑士"],["Quill","깃펜","羽笔"],["White Feather Trail","흰 깃털의 궤적","白羽轨迹"]],
  [["Black Pearl Dock","흑진주 선거","黑珍珠船坞"],["Neris","네리스","珍珠姬涅丽丝"],["Black Clam","검은 조개","黑贝"],["Diver","심해 잠수사","深海潜水员"],["Black Pearl","흑진주","黑珍珠"],["Bubble Prison","물거품 감옥","泡沫牢笼"]],
  [["Blazing Coliseum","홍련의 투기탑","红莲竞技塔"],["Ares","아레스","斗牛王阿瑞斯"],["Fire Bull","불소","火牛"],["Gladiator","검투사","角斗士"],["Battle Flag","투기","战旗"],["Blazing Charge","작열 돌진","灼热冲锋"]],
  [["Golden Root Maze","황금 뿌리 미로","黄金树根迷宫"],["Aul","아울","金枝鹿奥尔"],["Gold Squirrel","황금 다람쥐","金松鼠"],["Sap Soldier","수액병","树液兵"],["Gold Branch","황금 가지","金枝"],["Golden Grove","황금 숲","黄金树海"]],
  [["Star Eater Nest","별포식자의 둥지","噬星巢穴"],["Abaddon","아바돈","噬星虫亚巴顿"],["Star Larva","별 애벌레","星蛆"],["Shell Guard","갑각 수호병","甲壳卫兵"],["Star Shell","별껍질","星壳"],["Devour Stars","별 포식","吞噬星界"]],
  [["Frostvine Cellar","서리 포도 저장고","霜葡萄酒窖"],["Vine","비네","冰蔓妃薇妮"],["Frost Grape","서리 포도","霜葡萄"],["Barrel Guard","술통병","木桶兵"],["Frost Cask","서리 술통","霜桶"],["Frozen Spray","얼음술 물보라","冰酒飞沫"]],
  [["Firewing Runway","화염의 활주로","火翼跑道"],["Jet","제트","喷焰鹰杰特"],["Soot Finch","그을음 참새","煤雀"],["Flier","비행병","飞行兵"],["Vent","분사구","喷射口"],["Burning Glide","불꽃 활공","灼翼滑翔"]],
  [["Gambler's Board","주사위 놀이판","骰子棋盘"],["Dice","다이스","骰王戴斯"],["Pawn Hare","말토끼","棋兔"],["Board Knight","체스 기사","棋盘骑士"],["Die","주사위","骰子"],["Faces of Fate","운명의 여섯 면","命运六面"]],
  [["Tidal Meadow","파도 꽃밭","潮声花田"],["Anemone","아네모네","海葵兽阿尼莫内"],["Sea Bloom Bug","바다꽃벌레","海花虫"],["Coral Guard","산호병","珊瑚兵"],["Sea Bloom","바다꽃","海花"],["Tentacle Tide","촉수의 물결","触手之潮"]],
  [["Spindle Hall","방직의 전당","纺锤织殿"],["Aria","아리아","纺织神阿莉娅"],["Yarn Cat","실뭉치 고양이","线团猫"],["Shears Guard","가위병","剪刀兵"],["Spindle","가락","纺锤"],["Weave Fate","운명 짜기","编织命运"]],
  [["Celadon Kilns","청자 가마 마을","青瓷窑街"],["Seiran","세이란","陶龙青岚"],["Clay Fox","도자기 여우","陶狐"],["Celadon Guard","청자병","青瓷兵"],["Glaze Jar","유약 항아리","釉药壶"],["Shatter Glaze","청자 분쇄","青瓷粉碎"]],
  [["Twilight Graves","황혼의 묘지","晓暗墓碑"],["Erebus","에레보스","黄昏卿厄瑞玻斯"],["Shade Crow","그림자 까마귀","影鸦"],["Grave Knight","묘비 기사","墓碑骑士"],["Headstone","묘비","墓碑"],["Dusk Requiem","황혼의 장송","黄昏葬送"]],
  [["Polar Laboratory","자극 연구동","磁极研究楼"],["Magna","마그나","磁雷机马格纳"],["Magnet Bug","자석벌레","磁铁虫"],["Polarity Guard","극성병","极性兵"],["Magnet","자극","磁极"],["Bipolar Bolt","쌍극 번개","双极雷击"]],
  [["Meteor Crater","유성 충돌지","流星遗址"],["Meteor","메테오","陨铁狼梅特奥"],["Meteor Lizard","운석 도마뱀","陨石蜥蜴"],["Meteor Guard","유성병","流星兵"],["Meteorite","운석","陨石"],["Meteor Shower","유성우","流星群"]],
  [["Inside the Void Whale","공허 고래의 뱃속","虚空鲸腹"],["Void","보이드","虚心核沃伊德"],["Hollow Fish","공동어","空洞鱼"],["Pulse Guard","맥동병","脉动兵"],["Heart Core","심핵","心核"],["Void Pulse","허무의 맥동","虚无脉动"]],
  [["Paper Capital","종이접기 도시","折纸都城"],["Oriha","오리하","千纸鹤织羽"],["Paper Hare","종이토끼","纸兔"],["Paper Samurai","종이 무사","折纸武士"],["Paper Crane","종이학","纸鹤"],["Thousand Cuts","천 갈래 베기","千羽斩"]],
  [["Aurora Prison","극광의 얼음 감옥","极光冰狱"],["Gray","그레이","冰锁王格雷"],["Ice Key Rat","얼음열쇠쥐","冰钥鼠"],["Chain Jailer","사슬 간수","锁链狱卒"],["Ice Key","얼음 열쇠","冰钥"],["Break Frost Chains","얼음사슬 해방","冻锁解放"]],
  [["Forbidden Orchard","금단의 과수원","禁果园"],["Eden","에덴","毒蛇妃伊甸"],["Apple Worm","사과벌레","苹果虫"],["Venom Guard","독니병","毒牙兵"],["Forbidden Fruit","금단의 열매","禁果"],["Serpent Paradise","뱀의 낙원","蛇之乐园"]],
  [["Lyre Bridge","천금의 현교","天琴弦桥"],["Lyra","리라","旋律神里拉"],["Fork Bird","소리굽쇠새","音叉鸟"],["String Guard","현악병","弦乐兵"],["Tuning Fork","소리굽쇠","音叉"],["Celestial Resonance","천상의 공명","天弦共鸣"]],
  [["Red Moon Scaffold","붉은 달의 단두대","赤月断头台"],["Gilos","길로스","断罪卿吉洛斯"],["Blood Bat","흡혈박쥐","血蝙蝠"],["Head Hunter","참수병","猎首兵"],["Judgment Seal","심판의 인장","断罪印"],["Red Judgment","적월의 심판","赤月断罪"]],
  [["Reverse Icefall","역류하는 빙폭","逆流冰瀑"],["Flow","플로우","逆鳞龙弗洛"],["Spray Fish","물보라 물고기","飞沫鱼"],["Icefall Guard","빙폭병","冰瀑兵"],["Crystal Plug","수정 마개","水晶塞"],["Reverse Avalanche","역류 눈사태","逆流雪崩"]],
  [["Comet Launchpad","혜성 발사대","彗星发射台"],["Spica","스피카","星枪神斯皮卡"],["Starwing","별깃새","星羽鸟"],["Star Lancer","별창병","星枪兵"],["Star Lance","별의 창","星枪"],["Piercing Comet","혜성 관통","彗星贯穿"]],
  [["Sun and Moon Courts","일월의 쌍궁","日月双宫"],["Gemini","제미니","双冠兽杰米尼"],["Moon Cat","달고양이","月猫"],["Solar Knight","태양 기사","阳骑士"],["Twin Crowns","쌍관","双冠"],["Eclipse Collision","일월 충돌","日月碰撞"]],
  [["Endless Spiral","끝없는 나선","无底螺旋"],["Ouroboros","우로보로스","终焉蛇衔尾蛇"],["Ring Snake","고리뱀","环蛇"],["Spiral Guard","나선병","螺旋兵"],["Serpent Ring","뱀의 고리","蛇环"],["Eternal Return","영겁 회귀","永劫回归"]],
  [["Genesis of Zero","제로의 창세전","归零创世殿"],["Zero, Dragon of Creation","창세룡신 제로","创世龙神零"],["Primal Dragon","태초의 용","原初之龙"],["Genesis Knight","창세 기사","创世骑士"],["Genesis Core","창세핵","创世核"],["World Reborn","천지 재창조","天地再造"]],
  [["Sea of Returning Time","시간이 돌아오는 바다","时归之海"],["Aion, Keeper of Zero","영시의 파수꾼 아이온","零时守卫艾昂"],["Star Ray","별가오리","游星鳐"],["Hourglass Lancer","시계 고리 창기사","时环枪骑士"],["Echo Bell","메아리 종","回响钟"],["Return to Zero","영시 회귀","零时回归"]]
];
export const arc100Labels:Record<string,Names>={};
for(const [i,[name,boss,scout,guard,device,skill]] of translations.entries()){
 const s=specs[20+i];
 const put=(key:string,value:Names)=>{arc100Labels[key]=value};
 put(s.name,name);put(s.bossName,boss);put(s.scoutName,scout);put(s.guardName,guard);
 put(s.device,device);put(s.skill,skill);
 put('入口・'+s.name,['Entry · '+name[0],'입구 · '+name[1],'入口・'+name[2]]);
 put(s.bossName.split(' ')[0]+'の間',[boss[0]+' · Hall',boss[1]+'의 방',boss[2]+'之厅']);
 if(s.floor===101){
  put(s.door,['Zero Gate','영시의 문','零时之门']);
  put(s.quest,['Wheel of Time Reversed','거꾸로 도는 시간의 고리','逆转时轮']);
  put(s.low,['Starlight','별빛','星影']);put(s.high,['Moonlight','달빛','月影']);
 }else put(s.door,[device[0]+' Gate',device[1]+'의 문',device[2]+'之门']);
 if(s.floor!==101)put(s.quest,[device[0]+' Trial',device[1]+'의 시련',device[2]+'试炼']);
 put(s.device+'の一閃',[device[0]+' Strike',device[1]+' 일섬',device[2]+'一闪']);
 put(s.device+'を番号順に起動',['Activate in order · '+device[0],'번호순 작동 · '+device[1],'按编号启动・'+device[2]]);
 put(s.device+'をすべて起動',['Activate all · '+device[0],'모두 작동 · '+device[1],'全部启动・'+device[2]]);
 for(const [j,n] of [scout,guard].entries())put((j?s.high:s.low)+'撃',[n[0]+' Blow',n[1]+' 타격',n[2]+'击']);
 for(let k=1;k<=6;k++)put(s.device+' '+k,[device[0]+' '+k,device[1]+' '+k,device[2]+' '+k]);
}
