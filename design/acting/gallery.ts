import {SOVEREIGN_CELL, SOVEREIGN_ROOT, sovereignFrame, hasSovereignStride, bossMotionUrl} from '../../src/online/adventure/sovereignPoses'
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
 if(f>=3)actors[f].unshift({name:('name' in plan.boss?plan.boss.name:'フロアボス'),key:'boss'+f,n:f<6?12:66})
}
for(let f=101;f>0;f--)floor.add(new Option(f===101?'零層':f+' 階',String(f)))
const params=new URLSearchParams(location.search)
if(actors[Number(params.get('f'))]?.length)floor.value=String(Number(params.get('f')))
const directions=['down','left','up','right'] as const
let direction=0,mode='連続再生',paused=false,clock=0,idx=-1,frames:number[]=[],cell=0
let file:HTMLImageElement|undefined,detail:HTMLImageElement|undefined,finale:HTMLImageElement|undefined,steps:HTMLImageElement|undefined
const current=()=>actors[+floor.value][actor.selectedIndex]
// Floors 3–5 use three separate original atlases of different sizes. The
// preview appends them after the new full-body frames for those encounters.
type Atlas={path:string;side:number;count:number;mirror:boolean}
const special:Record<number,Atlas[]>={
 3:[
  {path:'ignion-v2/action',side:360,count:18,mirror:true},
  {path:'ignion-v2/signature',side:360,count:18,mirror:true},
  {path:'ignion-v2/ceremony',side:360,count:12,mirror:false},
 ],
 4:[
  {path:'storm-enemies-v2/roc-wingbeats',side:208,count:24,mirror:true},
  {path:'mob-cardinals-v1/storm_roc-attack',side:192,count:16,mirror:false},
  {path:'acting-v1/roc',side:224,count:18,mirror:false},
 ],
 5:[
  {path:'deep-boss-motion-v1/dark-lord-action',side:160,count:32,mirror:false},
  {path:'deep-boss-motion-v1/dark-lord-signature',side:128,count:64,mirror:false},
  {path:'deep-boss-motion-v1/dark-lord-ceremony',side:160,count:16,mirror:false},
 ],
}
let legacy: Array<Atlas&{start:number;sheet:HTMLImageElement}>=[]
const series=(start:number,length:number)=>Array.from({length},(_,i)=>start+i)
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
 const hd=(n===66?54:0)+sovereignFrame(dir,0)
 if(n===66)sequences['登場']=[48,49,63,55,54]
 if(n===12&&legacy.length){
  const start=legacy[2].start
  sequences['登場']=+floor.value===3?[...series(start,3),9,...series(start+4,4)]:
   +floor.value===4?[...series(start+6,6),...series(start,6),9]:[...series(start,8),9,0]
 }
 if(n===12 || n===66)sequences['構え・溜め・打撃']=[hd,hd+1,hd+2]
 if(n===12&&legacy.length){
  const [{start:walk},{start:skill},{start:intro}]=legacy
  if(+floor.value===3){
   const w=walk+actionFrame(dir),s=skill+actionFrame(dir)
   sequences['歩行']=[w,hd+12,w+1,w+2,hd+13,w+3,w+4,hd+14,w+5]
   sequences['ブレス']=[hd,s+1,s,hd+1,hd+1,hd+2,s+4,s+3,s+5,hd]
   sequences['衝撃波']=[s+1,s,s+2,s+3,s,s+5]
   sequences['隕石']=[s,s+1,s+2,s+4,s+2,s+5]
   sequences['撃破']=[10,...series(intro+6,6),11]
  }else if(+floor.value===4){
   sequences['羽ばたき']=series(walk+Math.floor(hd/3)*8,8)
   sequences['攻撃']=[hd,hd+1,hd+2,skill+base+3,hd]
   sequences['撃破']=[10,...series(intro+12,6),11]
  }else{
   sequences['歩行']=series(walk+base,4)
   sequences['通常攻撃']=series(walk+16+base,4)
   for(let p=0;p<4;p++){
    const a=skill+p*16+base
    sequences['技 '+(p+1)]=p===3?series(a,4):[hd,a,a+1,hd+1,hd+2,a+2,a+3,hd]
   }
   sequences['撃破']=[10,...series(intro+8,8),11]
  }
 }else if(n===16){
  sequences['歩行']=[base,base+1,base,base+1]
  sequences['攻撃']=[base,base+2,base+3,base+2,base]
 }else{
  sequences['歩行']=Array.from({length:6},(_,i)=>actionFrame(dir,i/6))
  if(n===66&&steps){
   const s=hd+12,w=sequences['歩行']
   sequences['歩行']=[w[0],s,w[1],w[2],s+1,w[3],w[4],s+2,w[5]]
  }
  if(n===66)sequences['通常攻撃']=[hd,readyFrame(dir,2),hd+1,hd+2,readyFrame(dir,1),hd]
  sequences['大技']=[0,1,2,3,4,5].map(i=>actionFrame(dir)+18+i)
  if(n===66){
   sequences['大技']=[hd,...sequences['大技'].slice(0,3),hd+1,hd+1,hd+2,...sequences['大技'].slice(3),hd]
   sequences['撃破']=[64,51,52,65]
  }
 }
 if(!(mode in sequences))mode='連続再生'
 const keys=['連続再生',...Object.keys(sequences)]
 choices('#motions',keys,keys.indexOf(mode),i=>mode=keys[i])
 choices('#directions',['正面','左','背面','右'],direction,i=>direction=i)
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
 const old=legacy.find(a=>a.start<=v&&v<a.start+a.count)
 const hd=!old&&(current().n===12||v>=54)
 const index=v>=54?v-54:v,frontOnly=hd&&index>=9&&index<12,walking=hd&&index>=12
 const sheet=old?old.sheet:walking?steps!:frontOnly?finale!:hd?detail!:file
 const side=old?old.side:hd?SOVEREIGN_CELL:cell
 const frame=old?v-old.start:walking?index-12:frontOnly?index-9:index
 const mirror=old?old.mirror:!frontOnly&&(hd||current().n>=36&&v<48)
 if(direction===3&&mirror){ctx.translate(n,0);ctx.scale(-1,1)}
 ctx.drawImage(sheet,frame*side%sheet.width,Math.floor(frame*side/sheet.width)*side,side,side,0,0,n,n)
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
 get('#strip').replaceChildren();get('#motions').replaceChildren();get('#directions').replaceChildren()
 get('#count').textContent='読み込み中…'
 get('h2').textContent=name
 const newBoss=n===12||n===66,extraSteps=newBoss&&hasSovereignStride(+floor.value)
 const atlases=n===12?special[+floor.value]:[]
 const count=n+(extraSteps?9:0)+atlases.reduce((sum,a)=>sum+a.count,0)
 get('#meta').textContent=(+floor.value===101?'零層':floor.value+'F')+'　／　'+(newBoss?'フロアボス':n===36?'中ボス':'通常MOB')+'　·　'+count+' コマ'+(newBoss?'　／　追加原画 416 px × '+(extraSteps?21:12):'')
 const load=async(src:string)=>{const img=new Image();img.src=src;await img.decode();return img}
 const [base,hd,extra,stride,...originals]=await Promise.all([n!==12?load(n===66?'/'+bossMotionUrl(+floor.value):root+key+'.webp'):undefined,
  newBoss?load('/'+SOVEREIGN_ROOT+key+'.webp'):undefined,newBoss?load('/'+SOVEREIGN_ROOT+'finale'+floor.value+'.webp'):undefined,
  extraSteps?load('/'+SOVEREIGN_ROOT+'stride'+floor.value+'.webp'):undefined,
  ...atlases.map(a=>load('/assets/online/'+a.path+'.webp'))])
 if(ticket!==stamp)return
 let first=extraSteps?21:12
 legacy=atlases.map((a,i)=>{const start=first;first+=a.count;return {...a,start,sheet:originals[i]}})
 detail=hd;finale=extra;steps=stride;file=base??hd;cell=n===16?128:n===36?192:224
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
