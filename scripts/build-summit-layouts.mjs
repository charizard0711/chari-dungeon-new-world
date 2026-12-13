// Rebuild the 21–30F client plans and matching server configuration.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const folder='src/online/adventure/';
const json=file=>JSON.parse(readFileSync(folder+file+'.json','utf8'));
const specs=json('summitSpecs');
const base=json('floor10-twin');
// HP, attack, movement and attack interval. A longer wind-up and less individual
// HP on escort-heavy encounters leave room for crowd control and solo play.
const tuning=[
 [6250,90,244,1350],[6620,92,219,1420],[7050,93,208,1290],[7190,94,226,1480],
 [8140,99,225,1220],[8290,100,247,1410],[8630,104,231,1320],[9030,105,215,1470],
 [9410,108,226,1480],[11900,118,211,1170],
];
const values=[];
for(const [index,spec] of specs.entries()){
 const {floor,prefix,name,element,secondary,boss:bossKey,bossName,scout,scoutName,guard,guardName,order}=spec;
 const {width,height,arena,gate,railway,spawn,bossPad}=base;
 const grid=Array.from({length:height},()=>Array(width).fill('M'));
 const crests=[],eventPads=[],shelters=[],effectPanels=[],enemies=[],props=[],areas=[],decor=[];
 const xy=(x,y)=>({x,y});
 const uid=id=>prefix+'_'+id;
 const cell=p=>p.y*width+p.x;
 function room(x,y,w,h,cut=0,s='.'){
   assert(x>=0&&x+w<width&&y>=0&&y+h<=height,'Outside map '+x+','+y);
   for(let i=0;i<w;i++)for(let j=0;j<h;j++)
     if(Math.min(i,w-1-i)+Math.min(j,h-1-j)>=cut)grid[y+j][x+i]=s;
 }
 function path(points,w=2){
   const a=Math.floor((w-1)/2);
   for(let i=1;i<points.length;i++){
     const [x,y]=points[i-1],[u,v]=points[i],n=Math.max(Math.abs(u-x),Math.abs(v-y));
     assert(n>0&&(w>1||x===u||y===v),'Invalid segment '+points[i]);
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
 const boss={id:bossKey,key:bossKey,name:bossName,x:35,y:8,hp,max:hp,atk,def:34+Math.floor(index/2),dir:'down',moveIntervalMs,attackIntervalMs,boss:true,element};
 function mob(x,y,i,escort=false){
   const heavy=i%2===1,key=heavy?guard:scout;
   const max=345+index*12+(heavy?58:0)+(escort?160:0);
   return {x,y,id:key+(escort?'_escort_':'_')+(i+1),key,name:heavy?guardName:scoutName,hp:max,max,
     atk:56+index*2+(heavy?5:0),def:16+Math.floor(index/2)+(heavy?4:0),dir:escort?'down':['down','right','up','left'][i%4],
     moveIntervalMs:heavy?232:185,attackIntervalMs:heavy?1320:1070,element:heavy?secondary:element,...(escort?{escort:true}:{})};
 }
 const offsets=[[],[[35,12]],[[31,10],[39,10]],[[30,9],[40,9],[35,12]],
                [[30,7],[40,7],[32,12],[38,12]],[[29,7],[41,7],[31,11],[39,11],[35,13]]];
 const minions=offsets[spec.minions].map(([x,y],i)=>mob(x,y,i,true));
 // Keep the common station geometry and rear access used by the simulation.
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const s=base.rows[y][x];
   if('AHPRT'.includes(s))grid[y][x]=s;
 }
 room(34,19,3,9);
 path([[32,85],[32,79],[35,79],[35,74]],3);
 for(const p of base.props.filter(p=>['portal','rail','rail_board','stairs','gate','start'].includes(p.kind)))
   props.push({...p,id:p.id.replace(/^twin_/,prefix+'_')});
 areas.push({id:'entry',name:'入口・'+name,x:25,y:85,w:15,h:6,sign:xy(32,85)},
            {id:'arena',name:bossName.split(' ')[0]+'の間',...arena,sign:xy(35,4)});
 panel(37,88,'speed_up');panel(26,14,'attack_up');panel(44,14,'defense_up');panel(40,16,'heal');panel(30,16,'speed_up');
 if(floor===21){
   // A chain of three steam baths. Two cut-throughs let a party skip opposite rims.
   area('south','石組みの脱衣場',35,74,13,7);
   area('west','紅蓮の湧出口',11,66);
   area('middle','水圧の調整室',35,52,13,11);
   area('east','瑠璃の湧出口',59,38);
   area('north','霧の大階段',35,27,15,7);
   path([[35,74],[11,74],[11,58],[35,58],[35,74]],3);
   path([[35,58],[35,46],[59,46],[59,30],[35,30],[35,46]],3);
   path([[11,66],[35,66]],3);path([[35,38],[59,38]],3);
   bridge(20,65,6,3,true);bridge(45,37,6,3,false);
   path([[11,58],[11,37],[21,37],[21,46],[35,46]]);
   path([[59,46],[59,67],[49,67],[49,58],[35,58]]);
   area('eastPump','給水塔',50,58,9,9);
   area('westPump','火焚き場',21,46,9,9);
   crest(11,66);crest(50,58);crest(21,46);crest(59,38);
   event(31,52);event(35,52);event(39,52);chest(35,55,true);
   nook([[11,74],[11,81],[20,81]]);nook([[11,37],[11,26],[17,26],[17,32]]);
   nook([[59,30],[64,30],[64,23],[55,23]]);nook([[59,67],[59,77],[48,77],[48,72]]);
   panel(9,48,'attack_up');room(8,46,5,5,1);panel(35,49,'heal');panel(58,56,'defense_up');room(57,54,5,5,1);
   shelter(27,11);shelter(43,11);
 }else if(floor===22){
   // A diagonal glacier split by a zigzag fissure. Narrow ice floes fan out at its tips.
   area('south','氷河の舌',35,74,11,11,5);
   area('west','極夜の谷',11,64,11,11,5);
   area('eye','凍った瞳',40,55,11,11,4);
   area('east','藍の氷棚',59,38,13,13,6);
   area('north','月のない岬',28,28,13,11,5);
   path([[35,74],[24,72],[11,64],[17,55],[32,61],[40,55],[21,42],[28,28],[35,25]],3);
   path([[35,74],[50,62],[40,55],[48,45],[59,38],[49,24],[28,28]],3);
   path([[11,64],[5,49],[16,42],[21,42],[21,55]]);
   path([[35,60],[35,68],[28,74]]);
   path([[50,62],[61,58],[58,47],[48,45]]);
   path([[28,28],[37,38],[48,45]]);
   path([[21,42],[48,42],[48,45]]);
   path([[40,55],[40,72],[35,74]]);
   bridge(30,42,6,2,true);bridge(40,62,2,5,false);
   crest(11,64);crest(40,55);crest(59,38);
   // Descending numerals bring the traveler up the glacier.
   event(27,28);event(22,39);event(17,55);chest(30,30,true);
   nook([[16,42],[16,32],[9,32],[9,26]]);
   nook([[11,64],[11,74],[7,74],[7,80]]);
   nook([[50,62],[50,78],[57,78],[57,73]]);
   nook([[59,38],[65,38],[65,26],[60,26]]);
   panel(25,72,'attack_up');panel(50,62,'heal');panel(37,38,'defense_up');
   shelter(28,10);shelter(42,10);
 }else if(floor===23){
   // Three successive ledges of a cataract. Missing spans trade the inner and outer drops.
   area('south','泡立つ滝壺',35,74,15,9,3);
   area('west','下段の堰',11,67,11,9);
   area('east','中段の水車',58,53,11,9);
   area('bank','上段の落雷跡',17,37,11,9);
   area('north','水源の洞穴',42,26,13,7);
   path([[35,74],[35,67],[11,67],[11,53],[58,53],[58,37],[17,37],[17,26],[42,26]],3);
   path([[35,67],[62,67],[62,61],[58,61],[58,53]],3);
   path([[11,53],[11,47],[17,47],[17,37]],3);
   path([[58,37],[58,26],[42,26]]);
   path([[26,67],[26,53]]);path([[44,53],[44,37]]);
   bridge(26,58,2,6,true);bridge(44,42,2,6,false);
   area('run','走雷の瀬',35,47,23,7,2);
   path([[25,47],[25,53]]);path([[45,47],[45,53]]);
   crest(11,67);crest(58,53);crest(17,37);
   // 16 flat steps, no valves or forced turns between the timed pads.
   event(27,47);event(43,47);chest(45,49,true);
   nook([[11,67],[11,78],[20,78],[20,74]]);
   nook([[58,67],[58,80],[49,80]]);
   nook([[58,37],[65,37],[65,47],[62,47]]);
   nook([[17,26],[8,26],[8,37],[12,37]]);
   panel(35,53,'heal');panel(52,67,'attack_up');panel(31,37,'defense_up');
   shelter(26,10);shelter(35,10);shelter(44,10);
 }else if(floor===24){
   // Switchbacks along opposed canyon walls. A single crest at the pass links both event sites.
   area('south','南の登山口',35,74);
   area('wind','つむじ風の岬',12,72,11,9);
   area('forge','鍛冶師の足場',35,51,17,11,3);
   area('fire','焔の見張り台',59,29,13,11,3);
   area('north','火口の関所',35,26,11,7);
   path([[35,74],[12,72],[6,62],[28,62],[22,51],[35,51],[48,51],[42,40],[64,40],[59,29],[35,26]],3);
   path([[12,72],[12,34],[24,34],[24,27],[35,27]]);
   path([[59,29],[59,69],[46,69],[46,75],[35,75]]);
   path([[12,51],[22,51]]);path([[48,51],[59,51]]);
   path([[12,34],[29,34],[29,44],[35,44],[35,51]]);
   path([[59,69],[42,69],[42,58],[35,58],[35,51]]);
   bridge(12,41,2,6,true);bridge(59,55,2,6,false);
   crest(12,72);crest(35,51);crest(59,29);
   event(29,51);event(41,51);chest(37,54,true);
   nook([[12,72],[12,81],[19,81],[19,78]]);
   nook([[59,69],[65,69],[65,77],[58,77]]);
   nook([[12,34],[6,34],[6,24],[16,24]]);
   nook([[35,44],[35,35],[39,35],[39,31]]);
   panel(27,62,'attack_up');panel(33,54,'heal');panel(43,40,'defense_up');
   shelter(27,11);shelter(43,11);
 }else if(floor===25){
   // The rim, sloping shoulders, crown and suspended clapper of a giant silver bell.
   area('south','鐘楼の扉',35,74,15,9,3);
   area('tongue','反響の振り子',35,56,15,13,5);
   area('crown','鐘の冠',35,28,15,9,2);
   path([[9,67],[61,67]],4);
   path([[35,74],[35,67],[35,56],[35,28]],3);
   for(const d of [-1,1]){
     const x=n=>35+d*n;
     area(d<0?'west':'east',d<0?'白金の翼廊':'氷晶の翼廊',x(21),49,11,9);
     path([[x(26),67],[x(21),59],[x(21),40],[x(16),33],[x(8),28],[35,28]],3);
     path([[x(21),49],[x(12),49],[x(12),39],[35,39]]);
     path([[x(21),59],[x(12),59],[x(12),49]]);
     path([[x(12),39],[x(12),32]]);
     path([[x(21),49],[x(29),49],[x(29),28],[x(20),28],[x(20),39]]);
     bridge(x(12),52,2,5,d<0);
     crest(x(21),49);
     nook([[x(23),67],[x(23),78],[x(15),78],[x(15),73]]);
     nook([[x(29),39],[x(24),39],[x(24),33]]);
   }
   event(31,56);event(39,56);chest(31,59,true);
   panel(35,65,'heal');panel(23,41,'attack_up');panel(47,41,'defense_up');
   shelter(27,9);shelter(35,11);shelter(43,9);
 }else if(floor===26){
   // A whirlpool from the outer dungeon ring to the spiral's sleeping eye.
   area('south','沈没牢の階段',35,74,13,11,3);
   area('hub','夢の中心',35,51,15,11,4);
   area('west','西の鎖',10,48,9,11,2);
   area('east','東の鎖',60,56,9,11,2);
   area('north','夢明けの港',35,26,13,7,2);
   path([[35,74],[20,74],[10,64],[10,36],[20,26],[50,26],[60,36],[60,64],[50,74],[35,74]],3);
   path([[50,74],[50,45],[42,37],[27,37],[20,44],[20,57],[27,64],[37,64],[42,59],[42,51],[35,51]],3);
   path([[10,48],[20,48]]);path([[50,56],[60,56]]);
   path([[35,26],[35,37]]);path([[35,64],[35,74]]);
   bridge(35,29,2,5,true);bridge(35,66,2,4,false);
   crest(10,48);crest(60,56);crest(35,51);
   event(30,51);event(40,51);chest(35,54,true);
   nook([[10,64],[5,64],[5,76],[11,76],[11,81]]);
   nook([[60,64],[65,64],[65,76],[58,76],[58,81]]);
   nook([[10,36],[5,36],[5,24],[12,24]]);
   nook([[60,36],[65,36],[65,24],[58,24]]);
   nook([[20,55],[25,55],[25,46],[30,46]]);
   panel(35,37,'defense_up');panel(30,64,'heal');panel(50,49,'attack_up');
   shelter(28,12);shelter(42,12);
 }else if(floor===27){
   // Noon sundial. Trace the sun east to west, then ignite the core along the inner ring.
   area('south','暁の礼拝所',35,74);
   area('north','炎天の扉',35,27);
   area('hub','真昼の日時計',35,51,15,15,7);
   path([[35,27],[52,34],[59,51],[52,68],[35,74],[18,68],[11,51],[18,34],[35,27]],3);
   path([[35,39],[43,43],[47,51],[43,59],[35,63],[27,59],[23,51],[27,43],[35,39]],3);
   path([[35,74],[35,27]],3);path([[11,51],[59,51]],3);
   for(const d of [-1,1]){
     const x=n=>35+d*n;
     area(d<0?'west':'east',d<0?'日没の座':'日の出の座',x(24),51,11,11,4);
     path([[x(17),68],[35,51],[x(17),34]]);
     bridge(x(17),51,6,3,d<0);
     nook([[x(17),34],[x(17),24],[x(26),24],[x(26),30]]);
     nook([[x(17),68],[x(17),79],[x(26),79],[x(26),73]]);
     path([[x(17),34],[x(25),34],[x(25),43],[x(20),43]]);
     path([[x(17),68],[x(25),68],[x(25),58],[x(21),58]]);
   }
   crest(59,51);crest(35,51);crest(11,51);
   event(27,43);event(35,39);event(43,43);chest(45,47,true);
   panel(35,63,'heal');panel(18,34,'defense_up');panel(52,34,'attack_up');
   shelter(28,10);shelter(42,10);
 }else if(floor===28){
   // Stepping-stones in a blizzard. The two curving chains meet on the central snowflake.
   area('south','飛び石の庭',35,74,13,13,6);
   area('hub','雪華の踊り場',35,51,13,13,6);
   area('north','白嵐の峠',35,27,13,11,5);
   for(const d of [-1,1]){
     const x=n=>35+d*n;
     const y=n=>51+d*n;
     area(d<0?'west':'east',d<0?'西の浮氷':'東の浮氷',x(24),51,11,11,5);
     path([[35,y(23)],[x(12),y(17)],[x(24),y(12)],[x(24),51],[x(24),y(-12)],[x(12),y(-17)],[35,y(-23)]]);
     path([[x(12),y(17)],[x(12),y(6)],[35,51],[x(12),y(-6)],[x(12),y(-17)]]);
     path([[x(24),51],[x(12),y(6)]]);
     path([[x(24),51],[x(12),y(-6)]]);
     for(const t of [-1,1]){
       room(x(12)-4,y(t*17)-4,9,9,4);
       room(x(24)-4,y(t*12)-4,9,9,4);
       room(x(12)-3,y(t*6)-3,7,7,3);
     }
     path([[x(12),y(6)],[x(12),y(-6)]]);
     bridge(x(12),49,2,6,d>0);
     nook([[x(24),39],[x(24),27],[x(19),27],[x(19),23]]);
     nook([[x(24),63],[x(24),75],[x(19),75],[x(19),80]]);
     crest(x(24),51);
   }
   path([[35,55],[35,47]],3);
   crest(35,51);
   event(23,45);event(35,55);event(47,45);chest(47,47,true);
   panel(35,48,'heal');panel(23,68,'attack_up');panel(47,34,'defense_up');
   shelter(29,9);shelter(41,9);
 }else if(floor===29){
   // Three defensive walls, four bastions, and a central seal that controls the drawbridges.
   area('south','城門前広場',35,74,13,9);
   area('keep','雷帝の封印室',35,51,17,11,3);
   area('north','謁見の階',35,27,13,7);
   path([[9,74],[61,74],[61,27],[9,27],[9,74]],3);
   path([[18,65],[52,65],[52,36],[18,36],[18,65]],3);
   path([[26,58],[44,58],[44,43],[26,43],[26,58]],2);
   path([[35,74],[35,65]]);path([[35,36],[35,27]]);
   for(const d of [-1,1]){
     const x=n=>35+d*n;
     for(const side of [-1,1]){
       const y=n=>51+side*n;
       area((d<0?'w':'e')+(side<0?'n':'s'),(side<0?'北':'南')+(d<0?'西':'東')+'の櫓',x(26),y(21),9,9);
       path([[x(26),y(12)],[x(17),y(12)]]);
       path([[x(17),y(8)],[x(9),y(8)]]);
       nook([[x(26),y(6)],[x(22),y(6)],[x(22),y(2)],[x(19),y(2)]]);
     }
     path([[x(26),51],[35,51]],3);
     bridge(d<0?11:54,50,6,3,d>0);
     crest(x(26),d<0?72:30);
   }
   crest(35,51);
   event(29,51);event(41,51);event(35,54);chest(35,48,true);
   panel(33,51,'heal');panel(18,51,'attack_up');panel(52,51,'defense_up');
   shelter(26,10);shelter(44,10);
 }else if(floor===30){
   // A dragon in plan. Seven shrines line the tail, wing spurs, spine and crown.
   area('tail','竜尾の灯',35,74,13,11,4);
   area('body','七彩の心臓',35,51,23,15,5);
   area('head','天頂の竜冠',35,27,13,9,4);
   path([[35,74],[35,27]],3);
   for(const d of [-1,1]){
     const x=n=>35+d*n;
     area(d<0?'west':'east',d<0?'西翼の風切羽':'東翼の風切羽',x(25),47,11,11,4);
     area(d<0?'left':'right',d<0?'凍てつく鉤爪':'宵闇の鉤爪',x(17),65,11,9);
     area(d<0?'dawn':'night',d<0?'雷雲の尖塔':'潮流の尖塔',x(18),29,11,11,4);
     path([[35,74],[x(17),65],[x(25),47],[x(29),32],[x(18),29],[35,42]],3);
     path([[x(25),47],[x(15),43],[35,51],[x(17),65]]);
     path([[x(25),47],[x(13),53],[x(17),65]]);
     path([[x(13),53],[x(13),38],[x(18),29]]);
     path([[x(18),29],[x(11),23],[x(7),27],[35,27]]);
     path([[x(17),65],[35,65]]);
     bridge(d<0?23:41,65,6,2,d<0);
     nook([[x(17),65],[x(17),77],[x(26),77],[x(26),72]]);
     nook([[x(25),47],[x(31),47],[x(31),63],[x(27),63]]);
   }
   crest(35,74);crest(18,65);crest(17,29);crest(10,47);
   crest(53,29);crest(52,65);crest(35,27);
   // A compact heptagon. Fire, ice, thunder, wind, water, dark, light.
   event(35,56);event(29,54);event(27,50);event(31,47);
   event(39,47);event(43,50);event(41,54);chest(35,51,true);
   panel(35,62,'heal');panel(15,47,'attack_up');panel(55,47,'defense_up');
   shelter(27,10);shelter(35,11);shelter(43,10);
 }else throw Error('No layout for '+floor);
 // Keep the paths to all interactive tiles unobstructed.
 const occupied=new Set([...props,...effectPanels,...eventPads,...decor,...shelters,spawn,boss,...areas.map(a=>a.sign)].map(cell));
 for(const a of areas.slice(2)){
   for(const right of [false,true]){
     const x=a.x+(right?a.w-3:2),y=a.y+2;
     if(grid[y][x]!=='.'||occupied.has(cell({x,y})))continue;
     col(x,y,right?'prop':'column');occupied.add(cell({x,y}));
   }
 }
 const candidates=[];
 for(let y=23;y<=79;y++)for(let x=3;x<67;x++){
   if(grid[y][x]!=='.'||occupied.has(cell({x,y})))continue;
   const exits=[grid[y][x-1],grid[y][x+1],grid[y-1][x],grid[y+1][x]].filter(c=>c==='.').length;
   if(exits>=2)candidates.push({x,y,weight:exits===4?1.3:1,dist:Infinity});
 }
 for(let i=0;i<24;i++){
   const last=enemies.at(-1)??spawn;
   let best;
   for(const p of candidates){
     p.dist=Math.min(p.dist,(p.x-last.x)**2+(p.y-last.y)**2);
     if(!best||p.weight*p.dist>best.weight*best.dist)best=p;
   }
   enemies.push(mob(best.x,best.y,i));
 }
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(grid[y][x]==='M'){
   for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)
     if('.ARPHXY'.includes(grid[j]?.[i]??' '))grid[y][x]='#';
 }
 const data={floor,prefix,name,element,secondary,event:spec.event,order,minions,width,height,spawn,arena,gate,bossPad,boss,rows:grid.map(r=>r.join('')),areas,props,effectPanels,crests,eventPads,shelters,enemies,decor,railway};
 writeFileSync(folder+'floor'+floor+'-'+prefix+'.json',JSON.stringify(data,null,1)+'\n');
 values.push("('floor"+floor+"',$map$"+JSON.stringify(data)+"$map$::jsonb)");
}
writeFileSync('supabase/migrations/202612130004_online_summit_layouts.sql','-- Generated by scripts/build-summit-layouts.mjs\ninsert into public.online_adventure_config(id,data) values\n'+values.join(',\n')+'\non conflict(id) do update set data=excluded.data;\n');
