import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const input=f=>JSON.parse(readFileSync('src/online/adventure/'+f+'.json','utf8'))
function reachable(plan,opened=0,ride=false){
 const at=(x,y)=>x+plan.width*y,cell=p=>at(p.x,p.y)
 const blocked=new Set(plan.props.filter(p=>['portal','valve','hearth','chest'].includes(p.kind)).map(cell))
 if(!ride)for(const p of plan.railway.stations)for(let i=0;i<2;i++)blocked.add(at(p.gateX+i,p.gateY))
 for(const b of (plan.bridges??[]).slice(opened))for(let x=b.x;x<b.x+b.w;x++)for(let y=b.y;y<b.y+b.h;y++)blocked.add(at(x,y))
 const seen=new Set(),queue=[plan.spawn]
 for(const {x,y} of queue){
  if(!('.APBH'+(opened===2?'R':'')).includes(plan.rows[y]?.[x]??'#')||blocked.has(at(x,y))||seen.has(at(x,y)))continue
  seen.add(at(x,y));queue.push({x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1})
 }
 return (p,adjacent=false)=>adjacent?[1,-1,plan.width,-plan.width].some(k=>seen.has(cell(p)+k)):seen.has(cell(p))
}
for(const a of [input('floor3-magma'),...input('arcMaps')]){
 const before=reachable(a),open=reachable(a,2),rail=reachable(a,2,true)
 const check=(condition,label)=>assert(condition,(a.floor||3)+'F '+label)
 check(!before(a.bossPad),'bypass')
 check(open(a.bossPad)&&open(a.boss),'cannot reach boss')
 for(const p of [...a.enemies,...a.effectPanels])check(open(p),p.id)
 for(const p of a.props.filter(p=>p.kind==='chest'))check(open(p,true),p.id)
 for(const p of [...a.crests??[],...a.eventPads??[]])check(before(p),p.id)
 for(const p of a.railway.stations){
  const pad={x:p.padX,y:p.padY}
  check(!open(pad),'gate bypass '+p.id)
  check(rail(pad),'gate blocked '+p.id)
 }
 if(a.valves){
  const west=reachable(a,1)
  check(before(a.valves[0],true)&&!before(a.enemies.at(-1)),'west valve')
  check(west(a.enemies.at(-1))&&west(a.valves[1],true)&&!west({x:84,y:39}),'east valve')
 }
}
console.log('PASS entrances, travel, devices, treasure, panels, station gates, bridges and boss access')
