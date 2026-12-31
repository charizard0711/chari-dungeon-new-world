// Regenerate map and shared configuration from the authored routes and themes.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const folder='src/online/adventure/'
const json=file=>JSON.parse(readFileSync(folder+file+'.json','utf8'))
const base=json('floor10-twin')
const read=f=>readFileSync('design/arc50/'+f+'.txt','utf8').trim().split(/\r?\n/)
const paths=read('routes').map(line=>line.split(' / ').map(seg=>seg.split(' ').map(p=>p.split(',').map(Number))))
const specs=read('themes').map((line,index)=>{
 const [prefix,name,element,secondary,bossName,scoutName,guardName,device,door,quest,low,high,a,b,event,skill,pattern]=line.split('|')
 return {floor:index+31,prefix,name,element,secondary,boss:prefix+'_lord',bossName,scout:prefix+'_scout',scoutName,guard:prefix+'_guard',guardName,
 minions:[2,0,3,4,1,3,2,0,3,4,5,2,3,4,0,2,4,1,3,0][index],event,order:['sequence','timed','prism','surge'].includes(event),colors:[a,b],device,door,quest,low,high,skill,pattern}
})
assert.equal(specs.length,20);assert.equal(paths.length,20)
import {extraPaths,extraSpecs} from './arc100-worlds.mjs'
import {zeroSpec,zeroRoutes} from './zero-world.mjs'
specs.push(...extraSpecs,zeroSpec);paths.push(...extraPaths,zeroRoutes)
assert.equal(new Set(specs.map(s=>s.prefix)).size,specs.length,'duplicate adventure prefix')
const tuning=specs.map(({floor,minions},i)=>floor===101?[63500,266,210,1190]:[11500+i*590+(floor%5===0?2300:0)-minions*220,117+i*2,220+(i*13%51),1240+(i*37%240)])
const maps=[]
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
 const boss={id:bossKey,key:bossKey,name:bossName,x:35,y:8,hp,max:hp,atk,def:39+Math.floor(index/3),dir:'down',moveIntervalMs,attackIntervalMs,boss:true,element};
 function mob(x,y,i,escort=false){
   const heavy=i%2===1,key=heavy?guard:scout;
   const max=473+index*16+(heavy?58:0)+(escort?160:0);
   return {x,y,id:key+(escort?'_escort_':'_')+(i+1),key,name:heavy?guardName:scoutName,hp:max,max,
     atk:76+index*2+(heavy?5:0),def:21+Math.floor(index/2)+(heavy?4:0),dir:escort?'down':['down','right','up','left'][i%4],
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

 const tracks=paths[index]
 for(const polyline of tracks)path(polyline,floor===101?4:floor>50?2+(floor+polyline.length)%4:3+Number(floor%4===0))
 // Rooms follow the actual intersections; marks are spaced by graph distance from spawn.
 const vertices=[...new Map(tracks.flat().map(p=>[String(p),p])).values()]
 for(const [x,y] of vertices){
  const rx=floor>50?2+(floor+y)%4:3,ry=floor>50?2+(floor+x)%3:3
  room(x-rx,y-ry,rx*2+1,ry*2+1,index%3)
 }
 const d=new Map(),queue=[[35,74,0]]
 for(const [x,y,n] of queue){
  if(d.has(x+','+y)||grid[y]?.[x]!=='.')continue
  d.set(x+','+y,n)
  queue.push([x+1,y,n+1],[x-1,y,n+1],[x,y+1,n+1],[x,y-1,n+1])
 }
 assert(vertices.every(v=>d.has(String(v))))
 const spots=vertices.filter(([x,y])=>x>5&&x<65&&y>26&&y<=74&&Math.abs(x-35)+Math.abs(y-74)>6)
 const center=spots.reduce((a,b)=>Math.hypot(a[0]-35,a[1]-51)<Math.hypot(b[0]-35,b[1]-51)?a:b)
 const [cx,cy]=center
 area('altar',spec.quest,cx,cy,11,9,2)
 const count={sequence:3,reverse:3,timed:2,alternate:2,echo:2,still:2,surge:3,pendulum:3,eclipse:3,prism:7}[spec.event]
 for(let i=0;i<count;i++){const a=i*Math.PI*2/count;event(cx+Math.round(3*Math.cos(a)),cy+Math.round(2*Math.sin(a)))}
 chest(cx,cy,true)
 const chosen=[center,[35,74],[35,27]]
 const free=spots.filter(p=>p!==center)
 while(chosen.length<(floor>50?6+floor%3:7)&&free.length){
  const rank=([x,y])=>Math.min(...chosen.map(([a,b])=>Math.hypot(a-x,b-y)))
  free.sort((a,b)=>rank(b)-rank(a))
  if(rank(free[0])<8)break
  chosen.push(free.shift())
 }
 const devices=floor===101?[[13,63],[10,51],[60,51],[57,63]]:chosen.slice(3).sort((a,b)=>d.get(String(a))-d.get(String(b)))
 if(devices.length<3)devices.push([35,27])
 for(const [x,y] of devices){
  area('relay'+crests.length,spec.device+' '+(crests.length+1),x,y,9,7,2)
  crest(x,y)
 }
 if(['alternate','eclipse'].includes(spec.event))crest(cx,cy+3)
 for(const [x,y] of [[35,74],[35,27]])room(x-4,y-3,9,7,2)
 for(const [x,y] of devices.slice(0,2))chest(x+2,y+1)
 panel(35,72,'heal');panel(cx-1,cy+2,'attack_up');panel(cx+1,cy-2,'defense_up')
 shelter(27+index%3,9);shelter(43-index%3,11)
 props.push({id:prefix+'_reward',x:38,y:5,kind:'chest',chestType:'gold',size:46})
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
 for(let i=0;i<(floor>50?22+floor%9:24);i++){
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
 const data={skill:spec.skill,floor,prefix,name,element,secondary,event:spec.event,order,minions,width,height,spawn,arena,gate,bossPad,boss,rows:grid.map(r=>r.join('')),areas,props,effectPanels,crests,eventPads,shelters,enemies,decor,railway};

 maps.push(data)
}
writeFileSync(folder+'arcMaps.json',JSON.stringify(maps)+'\n')
writeFileSync(folder+'arcSpecs.json',JSON.stringify(specs.map(({pattern,...rest})=>rest),null,1)+'\n')
