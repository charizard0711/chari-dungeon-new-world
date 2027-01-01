import catalog from '../../src/online/moonlit/gear-ready.json'
import {HAMMERS} from '../../src/astralWeapons'
import {moonAsset} from '../../src/online/moonlit/assets'
import {cardinalMob} from '../../src/online/adventure/mobCardinalArt'
import specs from '../../src/online/adventure/arcSpecs.json'
import drops from '../../src/online/adventure/expeditionDrops.json'

// Keep the preview read-only and independent of the game bootstrap and account.
type Plan={name?:string,enemies:{key:string,name:string}[],boss?:{key:string,name:string}}
const plans=import.meta.glob<Plan>(['../../src/online/adventure/floor*-*.json','!../../src/online/adventure/floor1-a.json'],{eager:true,import:'default'})
const titles=['全階層','精霊樹と結晶門の遺跡','白嶺の氷鐘堂','熔冠の火炉迷宮','雷雲の天空楼','黒蝕の王廟']
const names:Record<number,Record<string,string>>={}
for(const [filename,p] of Object.entries(plans)){
  const f=Number(filename.match(/floor(\d+)-/)![1])
  if(p.name)titles[f]=p.name
  names[f]=Object.fromEntries(p.enemies.map(e=>[e.key,e.name]))
  if(p.boss?.key)names[f][p.boss.key]=p.boss.name
}
Object.assign(names[1],{m_bat:'遺跡コウモリ',m_bat_crystal:'結晶コウモリ',m_jelly_fragment:'ミニゼリー'})
for(const s of specs){
  titles[s.floor]=s.name
  names[s.floor]={[s.boss]:s.bossName,[s.scout]:s.scoutName,[s.guard]:s.guardName}
}

type Gear={key:string,grade:string,name:string,icon:string}
const gear=new Map<string,Gear>()
for(const entries of Object.values(catalog))for(const g of entries)gear.set(g.key,g)
for(const w of HAMMERS)gear.set(w.key,{...w,icon:w.key+'.webp'})
const family:Record<string,string>={
  longsword:'片手剣',greatsword:'大剣',katana:'刀',dagger:'短剣',dual_sword:'双剣',twin_daggers:'双短剣',
  bow:'弓',handgun:'銃',lance:'槍',hammer:'ハンマー',armor:'服',shield:'盾',necklace:'マント',boots:'靴',gloves:'手袋'
}
const roles:Record<string,string>={mob:'通常MOB',elite:'中ボス',boss:'フロアボス'}
const aliases:Record<string,string>={armor:'鎧 防具',shield:'防具',gloves:'防具 手甲',boots:'防具 ブーツ',necklace:'防具 外套',dual_sword:'二刀流'}
const label=(f:number)=>f===101?'零層':f+'層'
const pct=(p:number)=>Number((p*100).toFixed(4))+'%'
const norm=(s:string)=>s.normalize('NFKC').trim().toLowerCase()
const table=drops.map(d=>{
  const name=names[d.floor][d.enemyKey]
  const items=d.items.map((id,i)=>({...gear.get(id)!,rate:d.thresholds[i]-(d.thresholds[i-1]??0)}))
  const keywords=norm([name,d.enemyKey,d.family,family[d.family],aliases[d.family],roles[d.role],titles[d.floor],label(d.floor),
    ...items.flatMap(g=>[g.key,g.name])].join(' '))
  return {...d,name,items,keywords}
})
type Row=typeof table[number]
const get=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const el=<T extends keyof HTMLElementTagNameMap>(tag:T,cls='',value='')=>{
  const n=document.createElement(tag);n.className=cls;n.textContent=value;return n
}
const floor=get<HTMLSelectElement>('floor'),category=get<HTMLSelectElement>('family'),role=get<HTMLSelectElement>('role')
const query=get<HTMLInputElement>('q'),results=get('results'),hero=get('hero'),more=get('more')
for(const [key,title] of Object.entries(family))category.add(new Option(title,key))
titles.forEach((title,f)=>floor.add(new Option((f?label(f)+'　':'')+title,String(f))))
const hash=()=>location.hash==='#0'?101:location.hash==='#all'?0:titles[Number(location.hash.slice(1))]&&location.hash?Number(location.hash.slice(1)):20
let current=hash(),origin=current||20,exact='',take=15
type Snapshot={floor:number,query:string,role:string,category:string,y:number,take:number}
let previous:Snapshot|undefined
function portrait(d:Row){
  const key=d.enemyKey,f=d.floor
  if(d.role==='boss')return ['/assets/online/sovereigns-v1/boss'+f+'.webp',416] as const
  if(f===1&&['m_moss','m_guard'].includes(key))return ['/assets/online/sanctuary-v1/'+key.slice(2)+'.webp',256] as const
  if(f<=5){
    const change:Record<string,string>={m_golem:'guardian',m_bat_crystal:'m_bat',m_jelly_fragment:'m_jelly'}
    const art=cardinalMob(change[key]??key)!
    return ['/'+art.asset,art.columns===6?192:128] as const
  }
  if(f===6)return ['/assets/online/sakura-floor-v1/'+key.slice(7)+'.webp',112] as const
  if(f>30)return ['/assets/online/acting-v1/'+(key.endsWith('_guard')?'guard':'scout')+f+'.webp',128] as const
  return ['/assets/online/'+(f>10?'deep-motion-v1/':'elemental-motion-v1/')+key+'.webp',128] as const
}
const art=new IntersectionObserver(events=>{
  for(const entry of events)if(entry.isIntersecting){
    const canvas=entry.target as HTMLCanvasElement
    art.unobserve(canvas)
    const img=new Image(),size=Number(canvas.dataset.cell)
    img.onload=()=>canvas.getContext('2d')!.drawImage(img,0,0,size,size,0,0,canvas.width,canvas.height)
    img.src=canvas.dataset.src!
  }
},{rootMargin:'350px'})
function reverse(g:Gear){
  if(exact===g.key){restore();return}
  if(!exact)previous={floor:current,query:query.value,role:role.value,category:category.value,y:scrollY,take}
  query.value=g.name;exact=g.key;role.value=category.value=''
  switchFloor(0);window.scrollTo(0,0)
}
function restore(){
  if(!previous)return
  const s=previous
  previous=undefined;exact='';role.value=s.role;category.value=s.category;query.value=s.query
  switchFloor(s.floor,s.take);window.scrollTo(0,s.y)
}
function card(d:Row,words:string[]){
  const row=el('article','entry '+d.role),enemy=el('div','enemy'),data=el('div','data')
  const [src,cell]=portrait(d)
  const pic=el('canvas',d.enemyKey==='m_jelly_fragment'?'mini':'')
  pic.width=pic.height=cell
  pic.dataset.src=src;pic.dataset.cell=String(cell);art.observe(pic)
  const floorLink=el('button','floorlink',label(d.floor)+'　'+titles[d.floor]+' ›')
  floorLink.onclick=()=>reset(d.floor)
  const tag=el('div','tag',roles[d.role])
  if(d.role==='boss')tag.append(el('small','','宝箱の武器枠'))
  data.append(tag,el('h3','',d.name))
  if(!current)data.append(floorLink)
  const info=el('div','specialty')
  info.append(el('small','','特産'),el('strong','',family[d.family]))
  enemy.append(pic,data,info)
  const equipment=el('div','equipment')
  for(const g of d.items){
    const hit=exact?g.key===exact:words.some(w=>norm(g.name).includes(w)||g.key===w)
    const button=el('button','item '+(hit?'hit':''))
    button.dataset.grade=g.grade
    button.setAttribute('aria-label',g.name+'　'+g.grade+'　特産内 '+pct(g.rate)+(exact===g.key?'　元の一覧へ戻る':'　入手先を調べる'))
    button.onclick=()=>reverse(g)
    button.title=(exact===g.key?'元の一覧へ戻る':g.name+' の入手先を検索')+'　／　特産内 '+pct(g.rate)
    const image=el('img')
    image.alt='';image.loading='lazy';image.src=new URL(moonAsset('./gear/'+g.icon),location.origin+'/').href
    const frame=el('span','icon')
    frame.append(image)
    if(['twin_daggers','dual_sword'].includes(d.family)){
      frame.classList.add('pair');frame.append(image.cloneNode())
    }
    const caption=el('span','caption')
    const top=el('span','line')
    top.append(el('b','grade',g.grade),el('strong','rate',pct(g.rate)))
    caption.append(top,el('span','itemname',g.name.replace(/ \[[A-Z]+\]$/,'')))
    button.append(frame,caption);equipment.append(button)
  }
  row.append(enemy,equipment)
  return row
}

function render(){
  const words=norm(query.value).split(/\s+/).filter(Boolean)
  const matches=table.filter(d=>(!current||d.floor===current)&&(!role.value||role.value===d.role)
    &&(!category.value||category.value===d.family)&&(exact?d.items.some(g=>g.key===exact):words.every(w=>d.keywords.includes(w))))
  const poster=current||origin
  const sky=poster<=30?'journeys-v1/floor-'+poster+'.webp':poster<=50?'route-art-v1/vista'+poster+'.webp':'arc50/sky'+poster+'.webp'
  hero.style.setProperty('--sky','url(/assets/online/'+sky+')')
  get('index').textContent=exact?'入手先　／　全階層':current?label(current)+'　／　特産装備':'第1〜100層・零層'
  get('place').textContent=exact?gear.get(exact)!.name:titles[current]
  floor.value=String(current)
  get<HTMLButtonElement>('prev').disabled=current<=1
  get<HTMLButtonElement>('next').disabled=!current||current===101
  const distinct=new Set(matches.flatMap(r=>r.items.map(g=>g.key))).size
  get('count').textContent='敵 '+matches.length+'種　'+(exact?'対象階 '+new Set(matches.map(d=>d.floor)).size+'か所':'特産候補 '+distinct+'点')
  get('hint').hidden=!!exact
  get('hint').textContent=current===1||current===2?'この階のボスは特産対象外です。装備を押すと入手先を逆引きできます。':'装備を押すと、同じ装備を狙える敵を全層から探せます。'
  get('back').hidden=!exact
  art.disconnect()
  results.replaceChildren(...matches.slice(0,take).map(d=>card(d,words)))
  if(!matches.length){
    const empty=el('div','empty',current&&current<3&&role.value==='boss'?'この階のボスには専用の特産枠がありません。':'条件に合う敵が見つかりませんでした。')
    const clear=el('button','','条件をクリア');clear.onclick=()=>reset(origin);empty.append(clear);results.append(empty)
  }
  more.hidden=matches.length<=take
  more.textContent='さらに表示　'+Math.min(take,matches.length)+' / '+matches.length
}
function switchFloor(f:number,n=15){
  current=f;take=n
  if(f)origin=f
  history.replaceState(null,'','#'+(f||'all'))
  render()
}
function reset(f:number){
  previous=undefined;exact='';category.value=role.value=query.value=''
  switchFloor(f);window.scrollTo(0,0)
}
function search(){
  previous=undefined;exact=''
  switchFloor(query.value||role.value||category.value?0:origin)
}
floor.onchange=()=>reset(Number(floor.value))
get('prev').onclick=()=>reset(current-1)
get('next').onclick=()=>reset(current+1)
get('back').onclick=restore
get<HTMLFormElement>('tools').onreset=e=>{e.preventDefault();reset(origin)}
get<HTMLFormElement>('tools').onsubmit=e=>e.preventDefault()
more.onclick=()=>{take+=15;render()}
query.oninput=search;category.onchange=search;role.onchange=search
window.onhashchange=()=>reset(hash())
render()
