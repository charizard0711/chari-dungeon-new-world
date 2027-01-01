// Muted, local-only Phaser preview. No game account or server connection.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'

const dir='src/online/adventure/'
const read=name=>JSON.parse(readFileSync(dir+name,'utf8'))
const rows=read('expeditionDrops.json')
const files=readdirSync(dir)
const plans=[...Array.from({length:29},(_,i)=>read(files.find(f=>f.startsWith('floor'+(2+i)+'-')&&f.endsWith('.json')))),...read('arcMaps.json')]
const samples=plans.flatMap((p,i)=>[...new Map([...p.enemies,...(i?[p.boss]:[])].map(e=>[e.key,e])).values()].map(e=>[i+2,e]))
const first=[
 ['m_jelly','洞窟ゼリー'],['m_jelly','ミニゼリー',{fragment:true}],['m_bat','遺跡コウモリ'],['m_bat','結晶コウモリ'],
 ['m_moss','苔の騎士'],['m_ghost','泉の亡霊'],['m_guard','宝物庫の衛兵'],['m_wisp','紅蓮のウィスプ'],
 ['m_mush','ランタンマッシュ'],['m_golem','琥珀鍵の石守',{id:'guardian',elite:true}]
]
for(const [key,name,extra] of first)samples.push([1,{id:key,key,name,...extra}])
assert.equal(rows.length,samples.length)
const server=await createServer({server:{host:'127.0.0.1',port:55494,open:false,watch:null,hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
 const errors=[]
 const page=await browser.newPage({locale:'ja-JP',viewport:{width:1440,height:900}})
 page.on('pageerror',e=>errors.push(e.message))
 const open=async mobile=>{
  await page.goto(server.resolvedUrls.local[0]+'design/arc50/game.html?mute=1&noAudio=1&clean=1&mode=boss&f=20&mobile='+Number(mobile))
  await page.waitForFunction(()=>window.__game?.scene.keys.OnlineTownScene?.dossier&&!document.querySelector('.town-entry-loading'))
  await page.evaluate(()=>{
   const s=window.__game.scene.keys.OnlineTownScene
   if(!s.game.config.audio.noAudio)throw Error('Audio enabled')
   s.dossier.select(s.packet.adventure.snapshot.enemies.find(e=>e.boss).id)
  })
  await page.locator('.enemy-dossier .dossier-drops').waitFor({state:'visible'})
 }
 await open(false)
 const check=await page.evaluate(async ({samples,rows})=>{
  const {dossierDrop,mountDossierDrops}=await import('/src/online/adventure/dossierDrops.ts')
  const {setLanguage,translate}=await import('/src/i18n.ts')
  const {ITEM_CATALOG}=await import('/src/itemCatalog.ts')
  const {expeditionSpecialties}=await import('/scripts/expedition-specialties.mjs')
  const gear=new Map(ITEM_CATALOG.map(e=>[e.key,e]))
  const panel=document.createElement('aside'),show=mountDossierDrops(panel)
  const section=panel.querySelector('.dossier-drops'),seen=new Set()
  const eq=(a,b,n)=>{if(a!==b)throw Error(n+' '+JSON.stringify([a,b]))}
  for(const lang of ['en','ko','zh-CN','ja']){
   setLanguage(lang)
   for(const [floor,e] of samples){
    const row=dossierDrop(floor,e),where=[lang,floor,e.name].join(' ')
    if(!row)throw Error('Missing '+where)
    seen.add(row)
    if(floor>=4)eq(row.family,expeditionSpecialties[floor][e.key],where)
    eq(row.role,e.boss?'boss':e.elite?'elite':'mob',where)
    show(floor,e)
    eq(section.hidden,false,where)
    eq(section.querySelector('strong').textContent.startsWith(translate('特産装備')),true,where)
    eq(section.querySelector('p').textContent,translate(e.boss?'ボス宝箱の武器枠 95%':'装備抽選時 95%'),where)
    const items=[...section.querySelectorAll('div')]
    eq(items.length,row.items.length,where)
    row.items.forEach((key,i)=>{
     const def=gear.get(key)
     eq(items[i].textContent,def.grade+translate(def.name).replace(/ \[[A-Z]+\]$/,''),where)
    })
    if(lang!=='ja')eq(/[ぁ-ヿ]/.test(section.textContent),false,where+' '+section.textContent)
    show(floor,{...e,hp:8})
    eq(items[0],section.querySelector('div'),'No per-frame DOM churn')
    for(const field of ['escort','retainer']){
     show(floor,{...e,[field]:true})
     eq(section.hidden,true,where+' '+field)
    }
   }
  }
  eq(seen.size,rows.length,'Not all specialty rules were reached')
  for(const [floor,e] of [[1,{key:'m_bat',name:'unknown'}],[1,{key:'m_golem',id:'dummy'}],[1,{key:'boss_vesper',boss:true}],[2,{key:'snow_behemoth',boss:true}],[3,{key:'snow_wolf'}],[20,{id:'copy',key:'scales_justia',boss:true}],[20,{key:'unknown'}]]){
   show(floor,e);eq(section.hidden,true,'Non-matching source')
  }
  const s=window.__game.scene.keys.OnlineTownScene
  const boss=s.packet.adventure.snapshot.enemies.find(e=>e.boss)
  const panelLive=document.querySelector('.enemy-dossier .dossier-drops')
  const select=()=>s.dossier.select(boss.id)
  boss.prismatic=true
  select()
  eq(panelLive.querySelector('.dossier-prismatic')?.textContent,'★ 宝箱の装備はすべて色違い','Prismatic chest')
  for(const lang of ['en','ko','zh-CN','ja']){
   setLanguage(lang);select()
   eq(panelLive.querySelector('.dossier-prismatic').textContent,'★ '+translate('宝箱の装備はすべて色違い'),'Live language switching')
  }
  s.packet.adventure.snapshot.bossReplay=true;select()
  eq(panelLive.hidden,true,'Replay')
  delete s.packet.adventure.snapshot.bossReplay
  select()
  s.dossier.select('onyx')
  eq(document.querySelector('.enemy-dossier').hidden,true,'Inactive NOX')
  select()
  return seen.size
 },{samples,rows})
 console.log('PASS',check,'enemy pools including elites and boss weapons, 4 languages, exclusions, replay and prismatic indicators')
 for(const mobile of [false,true]){
  if(mobile){await page.setViewportSize({width:390,height:844});await open(true)}
  const overflow=await page.evaluate(async()=>{
   const {setLanguage}=await import('/src/i18n.ts')
   const s=window.__game.scene.keys.OnlineTownScene
   const enemy=s.packet.adventure.snapshot.enemies.find(e=>e.boss)
   const panel=document.querySelector('.enemy-dossier')
   enemy.prismatic=true
   const failures=[]
   for(const lang of ['en','ko','zh-CN','ja']){
    setLanguage(lang)
    await new Promise(requestAnimationFrame)
    const r=panel.getBoundingClientRect()
    if(panel.hidden||panel.scrollWidth>panel.clientWidth+1||r.left<0||r.right>innerWidth||r.bottom>innerHeight)failures.push([lang,r.toJSON()])
   }
   return failures
  })
  assert.deepEqual(overflow,[])
  if(process.env.DOSSIER_CAPTURE)await page.screenshot({path:'tmp/dossier-'+(mobile?'phone':'desktop')+'.png'})
  await page.locator('.enemy-dossier button').click()
  await page.locator('.enemy-dossier').waitFor({state:'hidden'})
 }
 assert.deepEqual(errors,[])
 console.log('PASS desktop and mobile panel layout and dismissal')
}finally{await browser.close();await server.close()}
