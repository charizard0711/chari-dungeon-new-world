import {readFileSync,writeFileSync} from 'node:fs'
const file='src/online/adventure/floor3-magma.json'
const old=JSON.parse(readFileSync(file))
const {width,height,rows,names,objects,route}=JSON.parse(readFileSync('design/magma3/map.json'))
const grid=rows.map(r=>[...r.replaceAll('F','.').replaceAll('G','P')])
function rect(x,y,w,h,t){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)grid[j][i]=t}
const xy=(x,y)=>({x,y})
// Preserve the outer rail and boarding points. Both platforms are reached via a 2-cell gate.
const stations=[{id:'entry',name:'入口駅',x:15,y:106,w:15,h:5,gateX:20,gateY:105,padX:23,padY:107},
 {id:'boss',name:'ボス部屋・裏口駅',x:60,y:11,w:15,h:5,gateX:63,gateY:16,padX:67,padY:14}]
rect(58,10,18,11,'#');rect(57,16,2,2,'R');rect(59,17,6,2,'P');rect(59,16,1,1,'P')
rect(19,104,5,2,'#');rect(20,104,2,2,'P')
const track=[]
for(const [x,y] of [[20,108],[147,108],[147,5],[78,5],[78,13],[65,13]]){
 while(track.length){const p=track.at(-1);if(p.x===x&&p.y===y)break
 track.push(xy(p.x+Math.sign(x-p.x),p.y+Math.sign(y-p.y)))}
 if(!track.length)track.push(xy(x,y))
}
for(const p of track)rect(p.x,p.y,1,1,'T')
for(const a of stations){rect(a.x,a.y,a.w,a.h,'H');rect(a.gateX,a.gateY,2,1,'P')}
rect(60,14,4,1,'H')
rect(42,29,3,2,'R')
const gate={x:42,y:29,w:3,h:2}
const boss={...old.boss,x:43,y:11}
const arena={x:29,y:5,w:29,h:21},bossPad=xy(43,25)
rect(42,25,3,4,'P')
const props=[]
function prop(id,kind,x,y,size=48,extra={}){props.push({id,kind,x,y,size,...extra})}
prop('entry_crystal','portal',21,95,80)
prop('magma_hearth','hearth',26,96,76)
const valves=[{id:'magma_valve_west',x:57,y:65},{id:'magma_valve_east',x:128,y:38}]
for(const v of valves)prop(v.id,'valve',v.x,v.y,65)
prop('magma_gate','gate',43,29);prop('magma_start','start',43,25);prop('magma_exit','stairs',43,8,88)
for(const a of stations){
 prop('magma_rail_'+a.id,'rail',a.gateX,a.gateY,48,{w:1.6,h:1.45})
 prop('magma_board_'+a.id,'rail_board',a.padX,a.padY)
}
for(const [i,[x,y]] of [[57,91],[84,16],[14,63],[63,69],[121,62],[136,40],[47,41],[50,13]].entries())
 prop(i===7?'magma_reward':'forge_cache_'+i,'chest',x,y,46,{chestType:i<2||i===7?'rare':'common'})
const areas=route.map(([x,y],i)=>({id:i===8?'boss':i===0?'entry':'route_'+i,name:names[i],x:x-7,y:y-5,w:15,h:11,sign:xy(x,y-5)}))
const decor=objects.filter(([k])=>['statue','vent','crystal','hearth'].includes(k)).filter(([k,x])=>x!==26)
 .map(([k,x,y])=>({art:k==='hearth'?'brazier':k,x,y}))
const effectPanels=[[19,69,'heal'],[60,66,'speed_up'],[124,66,'attack_up'],[87,39,'defense_up'],[43,36,'heal'],[36,17,'attack_up'],[50,17,'defense_up'],[43,21,'heal']].map(([x,y,kind],i)=>({x,y,kind,id:'forge_panel_'+i}))
const enemies=[[19,70],[24,64],[17,62],[32,66],[45,66],[53,64],[59,69],[57,84],[76,66],[91,66],[105,66],[117,65],[128,55],[128,45],[131,38],[124,40],[105,39],[92,39],[88,41],[84,23],[79,37],[65,39],[49,38]]
 .map(([x,y],i)=>({...old.enemies.find(p=>p.key===('magma_'+['bat','salamander','golem'][i<4?0:i%3])),id:'forge_mob_'+i,x,y}))
enemies.push({...old.enemies.find(p=>p.elite),x:128,y:66})
const railway={...old.railway,duration:20000,route:track,stations,rear:{x:57,y:16,w:2,h:2}}
const bridges=[{x:65,y:65,w:2,h:3,id:valves[0].id},{x:118,y:38,w:2,h:3,id:valves[1].id}]
const data={width,height,rows:grid.map(r=>r.join('')),spawn:xy(21,97),areas,arena,gate,bossPad,boss,bridges,props,effectPanels,valves,enemies,decor,railway}
writeFileSync(file,JSON.stringify(data,null,1)+'\n')
