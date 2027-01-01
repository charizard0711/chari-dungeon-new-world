import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
const dir='src/online/adventure/'
const get=f=>JSON.parse(readFileSync(dir+f))
const techniques=JSON.parse(readFileSync('design/arc50/techniques.json','utf8'))
const specs=get('arcSpecs.json')
const plans=[...Array.from({length:28},(_,i)=>get(readdirSync(dir).find(f=>f.startsWith('floor'+(3+i)+'-')&&f.endsWith('.json')))),...get('arcMaps.json')]
for(const [i,v] of get('arcAnnex.json').entries()){
 const p=plans[i+1]
 for(const {i,row} of v.changes)p.rows[i]=row
 p.props.push(v.chest)
 p.areas.push(v.area)
}
for(const [i,v] of get('expeditions.json').entries()){
 const p=plans[i]
 Object.assign(p.rows,v.rows)
 p.props.push(v.chest)
 p.areas.push(v.area)
}
const atlas=plans.map((p,i)=>{
 const {rows,boss,spawn,areas}=p,s=specs[i-28]
 const name=p.name??['熔冠の火炉迷宮','雷雲の天空楼','黒蝕の王廟'][i]
 const devices=p.crests??p.relays??p.seals??p.valves??[]
 const loot=p.props.filter(p=>p.kind==='chest')
 const species=[...new Set(p.enemies.map(m=>m.name))]
 const hint=i===0?'西の弁を回し、番兵を倒して東の弁を開く。':s?s.quest+'　／　'+s.device+'を'+(s.order?'番号順に':'すべて')+'起動して'+s.door+'へ。':'寄り道　'+areas.at(-2).name+'にレア宝箱。'
 return {name,boss,spawn,devices,loot,species,hint:hint+'　探索先　'+areas.at(-1).name,rows,skill:p.skill??(i===0?'火炎放射・熔冠崩落':techniques[i])}
})
writeFileSync('design/arc50/catalog.js','const atlas='+JSON.stringify(atlas)+';\n')
