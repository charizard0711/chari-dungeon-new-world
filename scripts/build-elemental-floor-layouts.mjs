// Authored island, cathedral, tidal and twin routes. Build the server and client plans from the same source.
import {readFileSync,writeFileSync} from 'node:fs';
const folder='src/online/adventure/';
const dark=JSON.parse(readFileSync(folder+'floor5-dark.json','utf8'));
const entries=[
 [7,'wind','翠嵐の空廊','wind','verga','翠嵐狼 ヴェルガ',1910,51,238,1280,'fox','羽狐','guard','風見の衛兵'],
 [8,'light','光冠の大聖堂','light','luxia','聖裁天使 ルクシア',2190,55,275,1450,'eye','天環の瞳','knight','聖堂騎士'],
 [9,'water','潮鳴りの水都','water','nereus','潮喰いの海皇 ネレウス',2470,59,300,1490,'crab','珊瑚ヤドカリ','jelly','月灯クラゲ'],
 [10,'twin','氷焔の双界','fire','ignivel','双極竜 イグニヴェル',3100,64,258,1380,'lizard','熔岩トカゲ','ram','氷角の大羊']
];
const values=[];
for(const [floor,prefix,name,element,key,bossName,hp,atk,speed,pace,a,an,b,bn] of entries){
 const {width,height,arena,gate,railway,spawn,bossPad}=dark;
 const grid=Array.from({length:height},()=>Array(width).fill('M'));
 const crests=[],eventPads=[],shelters=[],effects=[],enemies=[],props=[],areas=[],decor=[];
 const xy=(x,y)=>({x,y});
 const set=(x,y,s)=>{if(x<0||x>=width||y<0||y>=height)throw Error(x+','+y);grid[y][x]=s;};
 function room(x,y,w,h,cut=0,s='.'){
   for(let i=0;i<w;i++)for(let j=0;j<h;j++)if(Math.min(i,w-i-1)+Math.min(j,h-j-1)>=cut)set(x+i,y+j,s);
 }
 function path(points,w=2,s='.'){
   for(let k=1;k<points.length;k++){
     const [x,y]=points[k-1],[X,Y]=points[k],n=Math.max(Math.abs(x-X),Math.abs(y-Y));
     for(let j=0;j<=n;j++)room(Math.round(x+(X-x)*j/n),Math.round(y+(Y-y)*j/n),w,w,0,s);
   }
 }
 function area(id,name,x,y,w=11,h=9,cut=2){
   const left=x-(w>>1),top=y-(h>>1);
   areas.push({id,name,x:left,y:top,w,h,sign:xy(x,top+1)});
   room(left,top,w,h,cut);
 }
 const uid=s=>prefix+'_'+s;
 const crest=(x,y)=>{const p={id:uid('crest_'+(crests.length+1)),x,y,order:crests.length+1};crests.push(p);props.push({...p,kind:'crest',size:48});};
 const evt=(x,y)=>eventPads.push({id:uid('event_'+(eventPads.length+1)),x,y,order:eventPads.length+1});
 const chest=(x,y,event=false)=>props.push({id:uid('chest_'+x+'_'+y),kind:'chest',x,y,size:43,chestType:event?'rare':'common',event});
 const panel=(x,y,kind)=>effects.push({x,y,kind,id:uid('panel_'+effects.length),bossPanel:y<18});
 const col=(x,y,size=118,art='column')=>decor.push({x,y,art,size});
 const boss={id:uid(key),key:uid(key),name:bossName,x:35,y:8,hp,max:hp,atk,def:floor*2+4,dir:'down',moveIntervalMs:speed,attackIntervalMs:pace,boss:true,element};
 // Two roofed terminals, a ninety-degree turn and a separate one-way entrance to the boss approach.
 room(22,3,27,15,1,'A');
 room(34,18,3,1,0,'R');room(34,19,3,9);
 room(49,7,1,2,0,'R');room(50,7,6,2,0,'P');
 room(51,2,18,4,0,'H');room(53,6,2,1,0,'H');
 room(25,85,15,6,0,'H');room(33,91,2,1,0,'H');room(30,92,13,5,0,'H');
 for(const p of railway.route)set(p.x,p.y,'T');
 for(const p of dark.props.filter(p=>['portal','rail','rail_board','stairs','gate','start'].includes(p.kind)))props.push({...p,id:p.id.replace(/^dark_/,prefix+'_')});
 areas.push({id:'entry',name:['雲海の船着場','巡礼者の門','珊瑚の水門','双子の炉口'][floor-7],x:25,y:85,w:15,h:6,sign:xy(32,85)},
 {id:'arena',name:['翠嵐の祭壇','天光の祭壇','海皇の玉座','双極の竜殿'][floor-7],...arena,sign:xy(35,4)});
 panel(37,88,'speed_up');panel(26,14,'attack_up');panel(44,14,'defense_up');panel(40,16,'heal');panel(30,16,'speed_up');
 path([[32,85],[32,78],[34,78],[34,74]],3);
 if(floor===7){
   area('hub','風見塔の渡り橋',35,51,15,13,3);
   area('south','風待ちの丘',35,73);area('west','西風の島',9,51);area('east','金羽の宝島',58,51);
   area('sw','そよ風の庭',10,75);area('nw','風車の見晴台',18,29);area('ne','追い風の岬',56,29);
   area('north','北風の回廊',35,29);
   path([[34,29],[34,73]],3);path([[9,50],[58,50]]);
   path([[9,50],[9,39],[17,39],[17,29],[23,29],[23,24],[35,24]]);
   path([[35,37],[45,37],[45,29],[55,29],[55,37],[61,37],[61,45]]);
   path([[58,51],[58,62],[49,62],[49,73],[35,73]]);
   path([[35,64],[21,64],[21,75],[10,75],[10,63],[6,63]]);
   path([[10,75],[10,82],[18,82]],1);path([[49,62],[44,62],[44,68]],1);
   path([[35,51],[35,56],[45,56],[45,50]]);
   room(46,50,7,2,0,'X');room(34,39,3,5,0,'Y');
   crest(10,75);crest(18,29);crest(56,29);evt(56,51);chest(60,50,true);
   chest(18,82);chest(6,63);chest(61,45);chest(44,68);chest(11,49);
   panel(33,51,'heal');panel(12,52,'attack_up');panel(53,31,'defense_up');
   shelters.push(xy(30,12),xy(41,9));
   for(const [x,y] of [[31,48],[39,49],[8,73],[19,27],[57,27],[60,53],[38,72],[32,27],[7,50]])col(x,y);
 }else if(floor===8){
   path([[34,25],[34,74]],3);path([[8,48],[60,48]],4);
   area('nave','星鏡の回廊',35,50,15,15,3);
   area('west','朝日の礼拝堂',9,50,13,15);area('east','夕日の礼拝堂',59,50,13,15);
   area('choir','星の聖歌室',35,30,15,11);area('south','祈りの前庭',35,73,15,9);
   for(const sign of [-1,1]){
     const x=n=>35+n*sign;
     path([[x(0),73],[x(12),73],[x(12),32],[x(5),32]]);
     path([[x(0),62],[x(23),62],[x(23),49],[x(23),33],[x(17),33],[x(17),40],[x(12),40]]);
     path([[x(23),62],[x(23),78],[x(17),78],[x(17),82]],1);
     for(const y of [39,62])room(x(12)-3,y-3,8,7,1);
     room(x(12),54,2,4,0,sign>0?'X':'Y');
     chest(x(17),82);chest(x(23),33);
     col(x(23),46);col(x(4),71);col(x(6),48);col(x(12),37);
   }
   crest(9,50);crest(59,50);evt(32,31);evt(38,31);evt(35,31);chest(35,27,true);
   panel(35,52,'heal');panel(24,63,'attack_up');panel(47,63,'defense_up');
   shelters.push(xy(32,12),xy(38,12));
 }else if(floor===9){
   const ring=(rx,ry)=>{
     const p=[];for(let i=0;i<=28;i++)p.push([Math.round(33+rx*Math.cos(i*Math.PI/14)),Math.round(50+ry*Math.sin(i*Math.PI/14))]);
     path(p,3);
   };
   ring(27,26);ring(14,14);
   area('basin','真珠の祭壇',34,51,13,11);
   area('s','浮き桟橋',34,76);area('n','海底の水門',34,26);
   area('w','西の潮だまり',7,51);area('e','東の潮だまり',61,51);
   area('lagoon','ウミガメの浜',20,51,9,9);area('reef','夜光珊瑚の礁',48,51,9,9);
   path([[33,25],[33,76]],3);path([[7,50],[61,50]]);
   for(const x of [13,25,41,53])room(x,50,3,2,0,'X');
   for(const y of [31,42,58,69])room(33,y,3,3,0,'Y');
   path([[13,33],[9,33],[9,25],[17,25]],1);path([[55,33],[61,33],[61,24],[54,24]],1);
   path([[10,62],[5,62],[5,76],[14,76]],1);path([[58,63],[62,63],[62,76],[54,76]],1);
   crest(7,51);crest(34,51);crest(61,51);evt(20,51);chest(49,52,true);
   chest(17,25);chest(54,24);chest(14,76);chest(54,76);
   panel(37,53,'heal');panel(17,52,'attack_up');panel(50,50,'defense_up');
   shelters.push(xy(30,14),xy(40,13));
   for(const x of [6,20,32,48,62])col(x,49);
   col(37,75);col(32,25);
 }else{
   area('forge','蒸気の合流点',35,51,11,11);area('south','双晶の分岐点',35,74);area('north','極点の封印',35,27);
   for(const sign of [-1,1]){
     const x=n=>35+n*sign;
     path([[34,74],[x(11),74],[x(11),68],[x(24),68],[x(24),53],[x(16),53],[x(16),43],[x(7),43],[x(7),32],[x(7),27],[35,27]]);
     path([[x(24),53],[x(27),53],[x(27),26],[x(18),26],[x(18),32],[x(7),32]]);
     path([[x(11),68],[x(5),68],[x(5),59],[35,59],[35,51]]);
     path([[x(16),51],[35,51]]);
     path([[x(27),39],[x(22),39],[x(22),45]],1);
     path([[x(24),68],[x(24),79],[x(18),79]],1);
     room(x(24)-4,64,9,9,2);room(x(16)-4,39,9,9,2);room(x(18)-4,23,9,9,2);
     room(sign===1?42:25,51,4,2,0,sign===1?'X':'Y');
     crest(x(18),27);evt(x(24),68);chest(x(18),79);chest(x(22),45);
     panel(x(16),43,sign===1?'defense_up':'attack_up');
     areas.push({id:sign===1?'ice':'fire',name:sign===1?'氷晶の泉':'紅蓮の炉',x:x(24)-4,y:64,w:9,h:9,sign:xy(x(24),65)});
     for(const [dx,y] of [[24,65],[16,41],[18,25],[4,49]])col(x(dx),y,126,sign===1?'prop':'column');
   }
   chest(35,49,true);panel(35,53,'heal');
 }
 const occupied=new Set([...props,...effects,...crests,...eventPads,...decor,spawn].map(p=>p.y*width+p.x));
 const regular=[];
 for(let y=22;y<=80;y++)for(let x=2;x<67;x++){
   if(grid[y][x]==='.'&&!occupied.has(y*width+x))regular.push({x,y});
 }
 for(let i=0;i<22;i++){
   const score=p=>Math.min(...[spawn,boss,...enemies].map(q=>(p.x-q.x)**2+(p.y-q.y)**2))*(grid[p.y][p.x+1]==='.'&&grid[p.y+1][p.x]==='.'?1.3:1);
   const p=regular.reduce((best,next)=>score(best)>score(next)?best:next);
   const guard=i%2===1,tag=uid(guard?b:a);
   const max=105+(floor-6)*23+(guard?54:0);
   enemies.push({...p,id:tag+'_'+(i+1),key:tag,name:guard?bn:an,hp:max,max,atk:23+(floor-6)*4+(guard?6:0),def:floor+(guard?4:0),dir:['down','right','up','left'][i%4],moveIntervalMs:guard?212:175,attackIntervalMs:guard?1240:910,element:floor===10&&guard?'ice':element});
 }
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(grid[y][x]==='M'){
   for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)if('.ARPHXY'.includes(grid[j]?.[i]??' '))grid[y][x]='#';
 }
 const data={floor,prefix,name,element,width,height,spawn,arena,gate,bossPad,boss,rows:grid.map(row=>row.join('')),areas,props,effectPanels:effects,crests,eventPads,shelters,enemies,decor,railway};
 writeFileSync(folder+'floor'+floor+'-'+prefix+'.json',JSON.stringify(data,null,1)+'\n');
 values.push("('floor"+floor+"',$map$"+JSON.stringify(data)+"$map$::jsonb)");
}
writeFileSync('supabase/migrations/202612120006_online_elemental_layouts.sql','-- Generated by scripts/build-elemental-floor-layouts.mjs\ninsert into public.online_adventure_config(id,data) values\n'+values.join(',\n')+'\non conflict(id) do update set data=excluded.data;\n');
