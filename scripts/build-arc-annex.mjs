import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir='src/online/adventure/'
const names='雷鳥の止まり木 亡王の隠し墓 花守の茶室 風読みの小屋 聖歌隊の控室 干潮の船庫 双焔の貯蔵庫 光茸の苗床 砂に沈む祭室 密輸人の船倉 止まった時計塔 避雷針の工房 樹液の泉 眠り姫の衣裳室 水鏡の楽屋 浮石の観測所 罪人の証拠庫 湯守の休み処 極星の氷室 滝裏の洞 雷火の石窟 鐘鋳師の隠れ家 夢の標本室 夕陽の礼拝堂 雪避けの山小屋 封印守の書庫 竜の宝物殿'.split(' ')
// Half-width of each cross section, moving from the opening into the vault.
const shapes=[[0,0,1,2,3,2,1],[0,0,2,2,1,1,2,2],[0,0,2,3,2,3,2],[0,0,0,1,2,2,1],[0,0,1,1,3,3,1,1],[0,0,3,2,1,2,3],[0,0,1,2,2,2,1],[0,0,1,2,3,3,3,1],[0,0,2,2,2,2],[0,0,1,1,1,3,3,2],[0,1,2,2,1]]
const dirs=[[1,0],[0,1],[-1,0],[0,-1]]
function vault(n,name){
 const p=JSON.parse(readFileSync(dir+readdirSync(dir).find(f=>f.startsWith('floor'+n+'-')&&f.endsWith('.json'))))
 const key=(x,y)=>y*p.width+x
 const at=(x,y)=>p.rows[y]?.[x]
 const blocked=new Set(p.props.map(a=>key(a.x,a.y)))
 const seen=new Set(),queue=[p.spawn]
 for(const {x,y} of queue){
  const i=key(x,y)
  if(!['.','P','H','B','X','Y'].includes(at(x,y))||blocked.has(i)||seen.has(i))continue
  seen.add(i)
  for(const [dx,dy] of dirs)queue.push({x:x+dx,y:y+dy})
 }
 const candidates=[]
 for(const i of seen){
  const x=i%p.width,y=(i-x)/p.width
  if(y<p.arena.y+p.arena.h+5||y>p.spawn.y-7||at(x,y)!=='.')continue
  for(const [d,[dx,dy]] of dirs.entries()){
   if(at(x+dx,y+dy)!=='#'||at(x+dx*2,y+dy*2)!=='M')continue
   const point=(a,b=0)=>({x:x+dx*a-dy*b,y:y+dy*a+dx*b})
   for(let k=0;k<shapes.length;k++){
    const widths=shapes[(n+k)%shapes.length]
    const cells=widths.flatMap((w,j)=>Array.from({length:w*2+1},(_,t)=>point(j+1,t-w)))
    if(cells.some(({x:a,y:b},j)=>a<2||b<2||a>=p.width-2||b>=p.height-2||at(a,b)!==(j===0?'#':'M')||
     dirs.some(([u,v])=>!(a+u===x&&b+v===y)&&!['#','M'].includes(at(a+u,b+v)))))continue
    const score=k*100+Math.abs(y-(29+n*17%44))+Math.abs(x-(10+n*13%50))*.3+(d===n%4?0:12)
    candidates.push({score,cells,center:point(widths.length-1),entry:point(widths.length-2),sign:point(2),mouth:{x,y}})
    break
   }
  }
 }
 assert(candidates.length,'no safe location on '+n)
 const {cells,center,entry,sign,mouth}=candidates.sort((a,b)=>a.score-b.score)[0]
 const rows=p.rows.map(s=>[...s])
 for(const {x,y} of cells){
  rows[y][x]='.'
  for(const [a,b] of dirs)if(rows[y+b][x+a]==='M')rows[y+b][x+a]='#'
 }
 const changes=rows.map((r,i)=>({i,row:r.join('')})).filter(o=>p.rows[o.i]!==o.row)
 const xs=cells.map(c=>c.x),ys=cells.map(c=>c.y),x=Math.min(...xs),y=Math.min(...ys)
 const area={id:'vault'+n,name,x,y,w:Math.max(...xs)-x+1,h:Math.max(...ys)-y+1,sign}
 const chest={id:(p.prefix??['storm','dark','sakura'][n-4])+'_chest_vault',kind:'chest',...center,size:43,chestType:'rare',event:false}
 console.log(n,name,mouth,center,cells.length)
 return {changes,area,chest,entry}
}
const all=names.map((name,i)=>vault(i+4,name))
assert.equal(all.length,27)
writeFileSync(dir+'arcAnnex.json',JSON.stringify(all)+'\n')
