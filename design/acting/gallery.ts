import {actionFrame, readyFrame} from '../../src/online/adventure/actorFrames'
import {elementalFloor} from '../../src/online/adventure/elementalLayout'
import {cardinalMob} from '../../src/online/adventure/mobCardinalArt'
import one from '../../src/online/adventure/floor1-maze.json'
import two from '../../src/online/adventure/floor2-snow.json'
import three from '../../src/online/adventure/floor3-magma.json'
import four from '../../src/online/adventure/floor4-storm.json'
import five from '../../src/online/adventure/floor5-dark.json'
import six from '../../src/online/adventure/floor6-sakura.json'

const get = <T extends HTMLElement = HTMLElement>(s:string)=>document.querySelector<T>(s)!
const floor=get<HTMLSelectElement>('#floor'),actor=get<HTMLSelectElement>('#actor'),speed=get<HTMLSelectElement>('#speed')
const screen=get<HTMLCanvasElement>('canvas'),g=screen.getContext('2d')!
const root='/assets/online/acting-v1/'
type Actor={name:string,key:string,n:number}
const actors:Actor[][]=Array.from({length:102},()=>[])
for(let f=1;f<=101;f++){
 const plan=f<7?[one,two,three,four,five,six][f-1]:elementalFloor(f)
 if(f>=6)actors[f].push({name:('name' in plan.boss?plan.boss.name:''),key:'boss'+f,n:54})
 if(f===4)actors[f].push({name:four.boss.name,key:'roc',n:18})
 const seen=new Set()
 for(const e of [...plan.enemies,...(f===2?two.bossSquad:[])]){
  if(!e.name||seen.has(e.key))continue
  seen.add(e.key)
  const key=e.key==='m_golem'?'guardian':e.key
  const art=cardinalMob(key)
  if(f>=31)actors[f].push({key:(key.endsWith('_guard')?'guard':'scout')+f,name:e.name,n:16})
  else if(art?.asset.includes('acting-v1'))actors[f].push({key,name:e.name,n:art.columns===6?36:16})
 }
 actors[f].sort((a,b)=>b.n-a.n)
}
for(let f=101;f>0;f--)floor.add(new Option(f===101?'零層':f+' 階',String(f)))
const params=new URLSearchParams(location.search)
if(actors[Number(params.get('f'))]?.length)floor.value=String(Number(params.get('f')))
const directions=['down','left','up','right'] as const
let direction=0,mode='連続再生',paused=false,clock=0,idx=-1,frames:number[]=[],cell=0
let file:HTMLImageElement|undefined
const current=()=>actors[+floor.value][actor.selectedIndex]
function choices(where:string,list:string[],selected:number,change:(i:number)=>void){
 const wrap=get(where);wrap.replaceChildren()
 list.forEach((label,i)=>{
  const b=document.createElement('button');b.textContent=label;b.setAttribute('aria-pressed',String(i===selected))
  b.onclick=()=>{change(i);refresh()};wrap.append(b)
 })
}
function refresh(){
 const {n}=current(),dir=directions[direction]
 const base=[0,4,12,8][direction]
 const sequences:Record<string,number[]>={}
 if(n===54)sequences['登場']=[48,49,50,49]
 if(n===18){
  sequences['降下']=[6,7,8,9,10,11]
  sequences['着地']=[0,1,2,3,4,5]
  sequences['撃破']=[12,13,14,15,16,17]
 }else if(n===16){
  sequences['歩行']=[base,base+1,base,base+1]
  sequences['攻撃']=[base,base+2,base+3,base+2,base]
 }else{
  sequences['歩行']=Array.from({length:6},(_,i)=>actionFrame(dir,i/6))
  if(n===54)sequences['通常攻撃']=[0,2,3,1,0].map(p=>readyFrame(dir,p))
  sequences['大技']=[0,1,2,3,4,5].map(i=>actionFrame(dir)+18+i)
  if(n===54)sequences['撃破']=[51,52,53]
 }
 if(!(mode in sequences))mode='連続再生'
 const keys=['連続再生',...Object.keys(sequences)]
 choices('#motions',keys,keys.indexOf(mode),i=>mode=keys[i])
 choices('#directions',n===18?[]:['正面','左','背面','右'],direction,i=>direction=i)
 frames=sequences[mode]??Object.values(sequences).flat()
 clock=0;idx=-1
 const strip=get('#strip');strip.replaceChildren()
 if(!file)return
 frames.forEach((v,i)=>{
  const c=document.createElement('canvas');c.width=c.height=124;draw(c.getContext('2d')!,v,124)
  const img=new Image();img.src=c.toDataURL()
  const b=document.createElement('button');b.append(img)
  const label=document.createElement('span');label.textContent=String(i+1);b.append(label)
  b.onclick=()=>{setPaused(true);clock=i*160;render()};strip.append(b)
 })
 render()
}
function draw(ctx:CanvasRenderingContext2D,v:number,n:number){
 if(!file)return
 ctx.save()
 if(direction===3&&current().n>=36&&v<48){ctx.translate(n,0);ctx.scale(-1,1)}
 ctx.drawImage(file,v*cell%file.width,Math.floor(v*cell/file.width)*cell,cell,cell,0,0,n,n)
 ctx.restore()
}
function render(){
 if(!file)return
 const i=Math.floor(clock/160)%frames.length
 if(idx===i)return
 idx=i
 const v=frames[i]
 g.clearRect(0,0,680,680)
 const size=current().n===16?376:620
 g.save();g.translate((680-size)/2,(680-size)/2);draw(g,v,size);g.restore()
 get('#count').textContent=(i+1)+' / '+frames.length+' コマ　　原画 '+(v+1)
 Array.from(get('#strip').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
}
let ticket=0
async function select(){
 const stamp=++ticket,{name,key,n}=current()
 file=undefined;g.clearRect(0,0,680,680)
 get('h2').textContent=name
 get('#meta').textContent=(+floor.value===101?'零層':floor.value+'F')+'　／　'+(n===18?'登場・撃破の追加分':n===54?'フロアボス':n===36?'中ボス':'通常MOB')+'　·　'+n+' コマ'
 const a=new Image();a.src=root+key+'.webp';await a.decode()
 if(ticket!==stamp)return
 file=a;cell=n===16?128:n===36?192:224
 refresh()
}
function changeFloor(){
 const f=+floor.value
 actor.replaceChildren(...actors[f].map(({name,key})=>new Option(name,key)))
 const link=get<HTMLAnchorElement>('#map')
 link.href=(f===1?'/maze-check.html':f===2?'/snow-floor-check.html':'/design/arc50/game.html')+'?mute=1&noAudio=1&f='+f
 get('figure').style.backgroundImage=f>=3?'url(/assets/online/arc50/sky'+f+'.webp)':'linear-gradient(135deg,#153639,#364453)'
 select()
}
function setPaused(v:boolean){paused=v;get('#toggle').textContent=paused?'再生':'一時停止'}
get('#toggle').onclick=()=>setPaused(!paused)
get('#step').onclick=()=>{setPaused(true);clock+=160;render()}
actor.onchange=select;floor.onchange=changeFloor
changeFloor()
let last=performance.now()
function animate(now:number){
 if(!paused)clock+=Math.min(now-last,150)*Number(speed.value)
 render();last=now;requestAnimationFrame(animate)
}
requestAnimationFrame(animate)
