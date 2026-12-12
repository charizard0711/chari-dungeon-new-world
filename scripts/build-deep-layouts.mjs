// Build 11–20F client and server maps from the same coordinates.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const folder='src/online/adventure/';
const base=JSON.parse(readFileSync(folder+'floor10-twin.json','utf8'));
const entries=[
 ['spore','燐光の胞子林','夜露の渡し','女王の菌床','wind','miseria','胞子の女王 ミセリア','cap','夜光茸','moth','胞子蛾'],
 ['sand','砂時計の王墓','砂に沈む門','時砂の玄室','fire','kairos','時砂の巨神 カイロス','scarab','黄金スカラベ','guard','砂岩の衛兵'],
 ['wreck','幽帆の漂流墓地','霧の波止場','亡者の艦橋','water','morgan','幽霊船長 モルガン','wisp','船魂','sailor','幽霊水夫'],
 ['gear','歯車の機関都市','蒸気の停車場','機関中枢','thunder','gerhardt','機巧巨兵 ギアハルト','drone','偵察歯車','soldier','鉄鋼兵'],
 ['tempest','風雷の天蓋','嵐待ちの桟橋','双獣の雲上殿','wind','twins','風雷の双獣 ライガとフウガ','fox','風纏いの狐','ram','雷角羊','thunder'],
 ['root','世界樹の樹冠','樹上の舟着き場','千年樹の聖域','wind','elda','千年樹の番人 エルダ','bird','翠羽鳥','golem','古樹兵'],
 ['rose','紅月の薔薇城','黒薔薇の門','緋の謁見室','dark','valeris','紅月伯爵 ヴァレリス','bat','紅月蝙蝠','knight','荊の騎士'],
 ['mirror','水鏡の離宮','水晶の船着場','鏡姫の間','ice','rifrea','鏡姫 リフレア','jelly','玻璃クラゲ','sentinel','鏡衛士'],
 ['rift','断界の浮遊遺跡','宙に浮く門','虚空の決闘場','thunder','void','断界の騎士 ヴォイド','spark','虚空の火花','knight','断界騎士'],
 ['scales','審判の天秤殿','審問の門','最奥の審判廷','light','justia','双面の審判者 ユスティア','eye','日輪の瞳','guard','月影の衛兵','dark'],
];
// HP, damage, walk and attack cadence. Keep armour within the existing weapons' damage range.
const tuning=[
 [3280,65,263,1430],[3510,67,282,1490],[3740,68,246,1360],[3990,71,285,1520],
 [4480,74,222,1310],[4650,76,278,1460],[4870,79,241,1340],[5100,81,258,1380],
 [5350,83,226,1310],[6100,89,235,1280],
];
const values=[];
for(const [index,[prefix,name,entryName,hallName,element,bossKey,bossName,scout,scoutName,sentinel,sentinelName,other=element]] of entries.entries()){
 const floor=index+11;
 const {width,height,arena,gate,railway,spawn,bossPad}=base;
 const grid=Array.from({length:height},()=>Array(width).fill('M'));
 const crests=[],eventPads=[],shelters=[],effectPanels=[],enemies=[],props=[],areas=[],decor=[];
 const xy=(x,y)=>({x,y});
 const uid=id=>prefix+'_'+id;
 const cell=p=>p.y*width+p.x;
 function room(x,y,w,h,cut=0,s='.'){
   assert(x>=0&&x+w<=width&&y>=0&&y+h<=height,'Outside map '+x+','+y);
   for(let i=0;i<w;i++)for(let j=0;j<h;j++)
     if(Math.min(i,w-1-i)+Math.min(j,h-1-j)>=cut)grid[y+j][x+i]=s;
 }
 function path(points,w=2){
   const a=Math.floor((w-1)/2);
   for(let i=1;i<points.length;i++){
     const [x,y]=points[i-1],[u,v]=points[i],n=Math.max(Math.abs(u-x),Math.abs(v-y));
     assert(w>1||x===u||y===v);
     for(let j=0;j<=n;j++)
       room(Math.round(x+(u-x)*j/n)-a,Math.round(y+(v-y)*j/n)-a,w,w);
   }
 }
 function area(id,label,cx,cy,w=11,h=9,cut=2){
   const x=cx-(w>>1),y=cy-(h>>1);
   areas.push({id,name:label,x,y,w,h,sign:xy(cx,y+1)});
   room(x,y,w,h,cut);
 }
 function crest(x,y){
   const order=crests.length+1,p={id:uid('crest_'+order),x,y,order};
   crests.push(p);
   props.push({...p,kind:'crest',size:48});
 }
 function event(x,y){
   const order=eventPads.length+1;
   eventPads.push({id:uid('event_'+order),x,y,order});
 }
 const chest=(x,y,event=false)=>props.push({id:uid('chest_'+x+'_'+y),kind:'chest',x,y,size:43,chestType:event?'rare':'common',event});
 function nook(points){path(points,1);chest(...points.at(-1));}
 const panel=(x,y,kind)=>effectPanels.push({x,y,kind,id:uid('panel_'+effectPanels.length),bossPanel:y<18});
 const col=(x,y,art='column',size=106)=>decor.push({x,y,art,size});
 const shelter=(x,y)=>shelters.push(xy(x,y));
 const bridge=(x,y,w,h,raised)=>room(x,y,w,h,0,raised?'X':'Y');
 const [hp,atk,moveIntervalMs,attackIntervalMs]=tuning[index];
 const boss={id:uid(bossKey),key:uid(bossKey),name:bossName,x:35,y:8,hp,max:hp,atk,def:24+index,dir:'down',moveIntervalMs,attackIntervalMs,boss:true,element};

 // Reuse 10F's two terminals, route, rear entrance and arena.
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const s=base.rows[y][x];
   if('AHPRT'.includes(s))grid[y][x]=s;
 }
 room(34,19,3,9);
 path([[32,85],[32,79],[35,79],[35,74]],3);
 for(const p of base.props.filter(p=>['portal','rail','rail_board','stairs','gate','start'].includes(p.kind)))
   props.push({...p,id:p.id.replace(/^twin_/,prefix+'_')});
 areas.push({id:'entry',name:entryName,x:25,y:85,w:15,h:6,sign:xy(32,85)},
            {id:'arena',name:hallName,...arena,sign:xy(35,4)});
 panel(37,88,'speed_up');panel(26,14,'attack_up');panel(44,14,'defense_up');panel(40,16,'heal');panel(30,16,'speed_up');
 if(floor===11){
   // Three caps connected by a winding mycelium. Optional islands off the central route.
   area('south','胞子の揺り籠',35,74,13,9,3);
   area('west','青い菌傘',10,62,13,11,4);
   area('hub','夜光茸の苗床',33,50,13,13,4);
   area('east','翡翠の菌傘',58,39,13,11,4);
   area('north','露の泉',35,28);
   path([[35,74],[23,74],[23,62],[10,62],[10,49],[22,49],[22,40],[33,40],[33,50]],3);
   path([[33,50],[45,50],[45,60],[58,60],[58,39],[48,29],[35,29]],3);
   path([[33,50],[33,65],[45,65],[45,74],[60,74],[60,60]]);
   path([[10,49],[10,30],[23,30],[23,40]]);
   path([[33,40],[48,40],[48,29]]);
   path([[10,62],[33,62]]);
   bridge(17,62,5,2,true);bridge(39,40,6,2,false);
   crest(10,62);crest(33,50);crest(58,39);
   event(9,31);event(14,30);event(22,30);room(6,27,9,8,2);
   chest(20,30,true);chest(35,68);room(32,63,6,6,1);
   nook([[10,62],[10,78],[16,78]]);nook([[60,74],[60,80],[50,80]]);
   nook([[48,29],[48,23],[59,23]]);nook([[23,49],[23,55],[18,55]]);
   panel(34,53,'heal');panel(11,60,'attack_up');panel(46,58,'defense_up');
   shelter(29,10);shelter(41,12);
 }else if(floor===12){
   // Two stepped pyramids meeting at a narrow waist, with a reversible western bypass.
   area('south','埋もれた参道',35,74,17,9,2);
   area('neck','砂の逆流廊',35,51,9,9,2);
   area('north','天秤の墓室',35,27,17,9,2);
   path([[35,28],[35,74]],3);
   for(const d of [-1,1]){
     const x=n=>35+d*n;
     area(d<0?'west':'east',d<0?'沈む太陽の間':'昇る太陽の間',x(24),d<0?70:30,11,11,2);
     for(const h of [-1,1]){
       const y=n=>51+h*n;
       path([[35,y(23)],[x(24),y(23)],[x(24),y(17)],[x(18),y(17)],[x(18),y(12)],[x(11),y(12)],[x(11),y(6)],[35,y(6)]]);
       path([[x(7),y(23)],[x(7),y(17)],[x(13),y(17)],[x(13),y(12)]]);
       nook([[x(24),y(19)],[x(30),y(19)],[x(30),y(12)],[x(26),y(12)]]);
     }
     path([[x(18),39],[x(18),63]]);
     bridge(x(18),48,2,6,d<0);
     event(x(7),d<0?68:34);
   }
   crest(11,70);crest(59,30);chest(37,51,true);
   nook([[35,51],[28,51],[28,48],[24,48]]);
   panel(35,53,'heal');panel(59,70,'attack_up');panel(11,31,'defense_up');
   shelter(29,12);shelter(35,10);shelter(41,12);
 }else if(floor===13){
   // Staggered decks of three shipwrecks, lashed together at the outer gunwales.
   area('aft','霧中の船尾楼',35,74,15,9,3);
   area('port','西の幽霊船',13,62,13,23,5);
   area('starboard','東の漂流船',55,42,13,23,5);
   area('deck','沈没船の甲板',34,49,13,27,5);
   area('prow','朽ちた船首',35,27,13,9,3);
   path([[35,74],[13,71],[13,57],[27,57],[34,49],[47,49],[55,42],[55,31],[35,27]],3);
   path([[13,54],[13,42],[21,42],[21,31],[35,31],[35,47]]);
   path([[34,59],[47,59],[47,71],[35,71]]);
   path([[55,51],[55,65],[47,65],[47,72],[60,72],[60,65]]);
   path([[21,42],[34,42]]);bridge(23,42,4,2,true);
   path([[47,59],[47,49]]);bridge(47,52,2,5,false);
   for(const [x,y] of [[13,62],[34,49],[55,42]])room(x-2,y-3,5,7,1,'M');
   crest(13,68);crest(34,39);crest(55,48);
   event(60,65);event(60,72);chest(58,72,true);
   nook([[13,42],[6,42],[6,27],[13,27]]);
   nook([[21,31],[21,23],[14,23]]);
   nook([[55,42],[64,42],[64,25],[56,25]]);
   nook([[47,71],[47,79],[56,79]]);
   chest(31,48);chest(16,64);
   panel(35,56,'heal');panel(9,61,'attack_up');panel(59,44,'defense_up');
   shelter(30,8);shelter(39,12);
 }else if(floor===14){
   // Four meshed flywheels. Side controls switch the two central axes.
   area('hub','反転する歯車橋',35,51,9,9,2);
   area('entryValve','注油所',35,74);
   area('tower','排気塔',35,27);
   path([[35,27],[35,74]],3);path([[10,51],[60,51]],3);
   for(const d of [-1,1]){
     const x=n=>35+d*n;
     for(const h of [-1,1]){
       const y=n=>51+h*n;
       const pts=[[6,7],[11,7],[11,4],[19,4],[19,7],[24,7],[24,12],[27,12],[27,17],[24,17],[24,22],[18,22],[18,25],[11,25],[11,22],[6,22],[6,7]];
       path(pts.map(([a,b])=>[x(a),y(b)]));
       path([[35,y(22)],[x(6),y(22)]]);path([[x(19),51],[x(19),y(7)]]);
       nook([[x(24),y(20)],[x(30),y(20)],[x(30),y(26)]]);
       room(x(15)-3,y(14)-3,7,7,1);
       path([[x(6),y(14)],[x(15),y(14)]]);
     }
     area(d<0?'west':'east',d<0?'西の調速機':'東の調速機',x(25),51,9,9,2);
     crest(x(25),51);event(x(15),65);chest(x(15),37);
     bridge(34,d<0?39:57,3,5,true);
     bridge(d<0?23:42,50,5,3,false);
   }
   chest(35,25,true);
   panel(35,51,'heal');panel(16,44,'attack_up');panel(54,58,'defense_up');
   shelter(28,11);shelter(42,11);
 }else if(floor===15||floor===20){
   // Both dual shrines use the same two plate anchors and four stone piers.
   const wind=floor===15;
   area('hub',wind?'風と雷の共鳴':'光と闇の均衡',35,51,15,11,2);
   // The shrine fills the northern edge. Keep the text and the route off its face.
   areas.at(-1).sign=xy(35,45);
   area('south',wind?'嵐の目':'二つの祈り',35,74,13,9,3);
   area('north',wind?'空鳴りの岬':'星詠みの間',35,27,13,9,3);
   for(const d of [-1,1]){
     const x=n=>35+d*n;
     crest(x(2),51);
     col(x(6),48,d<0?'column':'prop',118);col(x(6),54,d<0?'column':'prop',92);
     if(wind){
       // Two crossing gusts, curl around islands to the east and west.
       const y=n=>51+d*n;
       area(d<0?'west':'east',d<0?'翠風の眼':'雷鳴の眼',x(22),y(13),11,11,4);
       area(d<0?'sw':'ne',d<0?'風待ちの島':'雷待ちの島',x(22),y(-15),11,9,3);
       path([[35,y(23)],[x(9),y(23)],[x(16),y(16)],[x(22),y(13)],[x(28),y(6)],[x(28),y(-8)],[x(22),y(-15)],[x(16),y(-15)],[x(9),y(-8)],[35,51]],3);
       path([[x(22),y(13)],[x(15),y(7)],[x(15),51],[x(4),51]]);
       path([[x(22),y(-15)],[x(22),y(-6)],[x(15),y(-6)],[x(15),51]]);
       bridge(x(15),d<0?53:46,2,4,d<0);
       event(x(22),y(-15));chest(x(22),y(13));
       nook([[x(9),y(23)],[x(9),y(29)],[x(24),y(29)],[x(24),y(25)]]);
       nook([[x(28),51],[x(21),51],[x(21),y(4)]]);
       col(x(24),y(13)-2,d<0?'column':'prop',124);
       col(x(20),y(-15)-2,d<0?'column':'prop',118);
     }else{
       // The two bowls rise on separate staircases which meet in the courtroom.
       area(d<0?'west':'east',d<0?'日輪の回廊':'月影の回廊',x(24),51,11,13,4);
       area(d<0?'sw':'se',d<0?'暁の法廷':'宵の法廷',x(17),70);
       path([[35,74],[x(11),74],[x(17),70],[x(24),63],[x(24),51],[x(6),51]],3);
       path([[x(24),51],[x(24),34],[x(16),26],[35,26]],3);
       path([[x(17),70],[x(17),61],[x(9),61],[x(9),54],[x(6),54]]);
       path([[x(24),43],[x(14),43],[x(14),34],[x(9),34],[x(9),26]]);
       path([[x(4),50],[x(4),39],[x(14),39]]);
       bridge(x(4),40,2,5,d<0);
       nook([[x(17),70],[x(17),80],[x(25),80],[x(25),76]]);
       nook([[x(24),51],[x(30),51],[x(30),37],[x(28),37]]);
       nook([[x(24),43],[x(19),43],[x(19),36]]);
       event(x(13),39);
       for(const y of [48,54,68])col(x(y===68?19:26),y,d<0?'column':'prop',116);
     }
     panel(x(22),wind?51+d*13+2:51,d<0?'attack_up':'defense_up');
     shelter(x(6),wind?(d<0?9:13):12);
   }
   panel(32,52,'heal');
   chest(38,50,true);
 }else if(floor===16){
   // Trunk, branching roots and a canopy walk, with narrow fruit-bearing twigs.
   area('heart','新緑の樹上回廊',35,51,15,13,4);
   area('root','眠る大樹の根',35,74);
   area('crown','雲上の花園',35,27);
   path([[35,74],[35,58],[31,51],[35,44],[35,27]],4);
   for(const d of [-1,1]){
     const x=n=>35+d*n;
     area(d<0?'west':'east',d<0?'朝露の泉':'夕露の泉',x(24),58,11,11,4);
     area(d<0?'nw':'ne',d<0?'若葉の梢':'花咲く梢',x(19),32,11,11,4);
     path([[35,71],[x(14),62],[x(24),58],[x(24),46],[x(19),41],[x(19),32]],3);
     path([[35,54],[x(10),47],[x(13),40],[x(19),32],[x(11),28],[35,28]]);
     path([[x(24),46],[x(10),46]]);
     bridge(d<0?14:49,46,6,2,d<0);
     path([[x(14),62],[x(20),71],[x(27),74]]);
     nook([[x(27),74],[x(27),81],[x(21),81]]);
     nook([[x(24),46],[x(30),46],[x(30),32],[x(27),32]]);
     nook([[x(19),32],[x(19),23],[x(24),23]]);
     event(x(19),32);crest(x(24),58);
     panel(x(14),62,d<0?'defense_up':'attack_up');
   }
   crest(35,27);chest(38,51,true);panel(32,52,'heal');
   shelter(30,12);shelter(41,10);
 }else if(floor===17){
   // Four rose petals. The south pair alternates between open and overgrown.
   area('ballroom','棘の舞踏廊',35,51,15,15,5);
   area('south','月下の噴水',35,74);
   area('north','紅の長廊',35,27);
   for(const d of [-1,1]){
     const x=n=>35+d*n;
     area(d<0?'sw':'se',d<0?'西の薔薇園':'東の薔薇園',x(20),68);
     area(d<0?'nw':'ne',d<0?'黒棘の書庫':'紅棘の書庫',x(20),34);
     for(const h of [-1,1]){
       const y=n=>51+h*n;
       path([[35,51],[x(10),y(12)],[x(9),y(21)],[x(14),y(26)],[x(23),y(25)],[x(28),y(20)],[x(28),y(12)],[x(23),y(8)],[x(14),y(9)],[35,51]],3);
       path([[x(20),y(25)],[x(20),y(17)],[x(28),y(17)]]);
       path([[x(9),y(21)],[35,y(23)]]);
       nook([[x(14),y(9)],[x(14),y(3)],[x(19),y(3)]]);
     }
     path([[x(23),43],[x(23),59]]);
     bridge(x(23),48,2,6,d>0);
     crest(x(20),68);event(x(17),69);
     chest(x(20),34);panel(x(19),32,d<0?'attack_up':'defense_up');
   }
   panel(38,52,'heal');chest(35,49,true);
   shelter(28,10);shelter(42,10);
 }else if(floor===18){
   // Two mirrored mazes framing an unbroken straight walk between the time trial's runes.
   area('hub','鏡像の対廊',35,51,15,9,2);
   area('south','分かたれた門',35,74);
   area('north','重なる光',35,27);
   for(const d of [-1,1]){
     const x=n=>35+d*n;
     area(d<0?'west':'east',d<0?'銀の鏡室':'玻璃の鏡室',x(24),51);
     const walk=pts=>path(pts.map(([u,v])=>[x(u),v]));
     walk([[0,74],[15,74],[15,69],[24,69],[24,58],[19,58],[19,51],[0,51]]);
     walk([[24,51],[24,39],[17,39],[17,28],[0,28]]);
     walk([[24,39],[29,39],[29,24],[23,24],[23,33],[17,33]]);
     walk([[24,69],[29,69],[29,80],[17,80],[17,74]]);
     walk([[19,58],[10,58],[10,64],[5,64],[5,74]]);
     walk([[17,39],[11,39],[11,33],[6,33],[6,44],[12,44],[12,51]]);
     walk([[6,51],[6,58],[10,58]]);
     bridge(x(6),55,2,3,d<0);
     nook([[x(24),61],[x(30),61],[x(30),55]]);
     nook([[x(17),28],[x(17),23],[x(10),23]]);
     chest(x(29),78);
     event(x(4),51);crest(x(24),51);
     panel(x(24),49,d<0?'attack_up':'defense_up');
   }
   chest(35,49,true);panel(35,53,'heal');
   shelter(31,13);shelter(39,13);
 }else if(floor===19){
   // Broken zigzags and a pair of shifting fracture lines between drifting platforms.
   area('south','浮遊桟橋',35,74);
   area('west','過去の残照',11,53,11,11,3);
   area('hub','裂け目の渡し',35,49,13,11,3);
   area('east','未来の残滓',57,45,11,11,3);
   area('north','断界の碑',35,27,9,9);
   const shards=[[18,70],[54,71],[10,34],[48,30],[24,40],[46,58],[62,60],[22,55]];
   for(const [x,y] of shards)room(x-3,y-3,7,7,2);
   path([[35,74],[18,70],[10,63],[11,53],[22,55],[35,49],[46,58],[62,60],[57,45],[48,30],[35,27]],3);
   path([[35,74],[54,71],[62,60],[46,58],[35,64],[22,55]]);
   path([[11,53],[6,45],[10,34],[24,40],[35,27]]);
   path([[10,34],[19,24],[35,27]]);
   path([[24,40],[35,40],[35,49]]);
   path([[35,49],[45,49],[45,45],[57,45]]);
   bridge(28,40,5,2,true);bridge(47,45,5,2,false);
   crest(11,53);crest(57,45);crest(35,27);
   event(24,40);event(35,49);event(46,58);chest(42,58,true);room(40,57,5,4);
   nook([[10,63],[5,63],[5,78],[12,78]]);nook([[18,70],[18,82],[26,82]]);
   nook([[54,71],[54,81],[63,81]]);nook([[57,45],[64,45],[64,27],[60,27]]);
   nook([[48,30],[48,24],[53,24]]);
   panel(35,51,'heal');panel(10,34,'attack_up');panel(54,71,'defense_up');
   shelter(31,9);shelter(39,13);
 }
 // A couple of lamps or piers per room. Keep the centres free for event markers.
 const occupied=new Set([...props,...effectPanels,...eventPads,...decor,...shelters,spawn,boss,...areas.map(a=>a.sign)].map(cell));
 const dual=floor===15||floor===20;
 if(!dual)for(const a of areas.slice(2)){
   for(const right of [false,true]){
     const x=a.x+(right?a.w-3:2),y=a.y+2;
     if(grid[y][x]!=='.'||occupied.has(cell({x,y})))continue;
     col(x,y,right?'prop':'column');occupied.add(cell({x,y}));
   }
 }
 // Farthest-point sampling fills both rooms and corridors without spawning on a panel or thin bridge.
 const candidates=[];
 for(let y=23;y<=79;y++)for(let x=3;x<67;x++){
   if(grid[y][x]!=='.'||occupied.has(cell({x,y})))continue;
   if(dual&&Math.abs(x-35)<=7&&Math.abs(y-51)<=5)continue;
   const exits=[grid[y][x-1],grid[y][x+1],grid[y-1][x],grid[y+1][x]].filter(c=>c==='.').length;
   if(exits<2)continue;
   candidates.push({x,y,weight:exits===4?1.3:1,dist:Infinity});
 }
 for(let i=0;i<24;i++){
   const last=enemies.at(-1)??spawn;
   let best;
   for(const p of candidates){
     p.dist=Math.min(p.dist,(p.x-last.x)**2+(p.y-last.y)**2);
     if(!best||p.weight*p.dist>best.weight*best.dist)best=p;
   }
   const {x,y}=best;
   const heavy=dual?x>35:i%2===1;
   const tag=uid(heavy?sentinel:scout);
   const max=214+index*14+(heavy?54:0);
   enemies.push({x,y,id:tag+'_'+(i+1),key:tag,name:heavy?sentinelName:scoutName,hp:max,max,
      atk:40+2*index+(heavy?6:0),def:11+Math.floor(index/2)+(heavy?4:0),
      dir:['down','right','up','left'][i%4],moveIntervalMs:heavy?214:172,
      attackIntervalMs:heavy?1220:930,element:heavy?other:element});
 }
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(grid[y][x]==='M'){
   for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)
     if('.ARPHXY'.includes(grid[j]?.[i]??' '))grid[y][x]='#';
 }
 const data={floor,prefix,name,element,width,height,spawn,arena,gate,bossPad,boss,rows:grid.map(r=>r.join('')),areas,props,effectPanels,crests,eventPads,shelters,enemies,decor,railway};
 writeFileSync(folder+'floor'+floor+'-'+prefix+'.json',JSON.stringify(data,null,1)+'\n');
 values.push("('floor"+floor+"',$map$"+JSON.stringify(data)+"$map$::jsonb)");
}
writeFileSync('supabase/migrations/202612130002_online_deep_layouts.sql','-- Generated by scripts/build-deep-layouts.mjs\ninsert into public.online_adventure_config(id,data) values\n'+values.join(',\n')+'\non conflict(id) do update set data=excluded.data;\n');
