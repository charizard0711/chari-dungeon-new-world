import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const b=await chromium.launch({headless:true,channel:'chrome',args:['--mute-audio']})
const errors=[]
const folder='tmp/arc-browser'
await mkdir(folder,{recursive:true})
try{
 const p=await b.newPage({viewport:{width:1060,height:750}})
 p.on('pageerror',e=>{errors.push(e.stack?.slice(0,330));console.log(errors.at(-1))})
 p.on('response',r=>{if(r.status()>=400||r.status()===200&&r.url().endsWith('webp')&&!r.headers()['content-type']?.startsWith('image/'))errors.push([r.url(),r.status(),r.headers()['content-type']])})
 for(const f of (process.argv.length>2?process.argv.slice(2).map(Number):Array.from({length:99},(_,i)=>101-i))){
  await p.goto('http://127.0.0.1:55673/design/arc50/game.html?mute=1&noAudio=1&f='+f,{waitUntil:'domcontentloaded'})
  await p.waitForFunction(f=>{
   const s=window.__game?.scene.keys.OnlineTownScene
   return s?.adventureView&&s.packet.adventure.floor===f&&s.game.config.audio.noAudio&&s.children.list.some(o=>o.name==='signature-'+f)
  },f,{timeout:14000})
  await p.waitForFunction(()=>!document.querySelector('.town-entry-loading'))
  const shot=name=>p.screenshot({path:folder+'/'+f+'-'+name+'.png'})
  const example=[101,100,99,83,72,55,51,50,48,45,43,40,36,31,30,23,17,10,7,6,5,4,3].includes(f)
  if(example)await shot('boss')
  await p.getByText('技を試す',{exact:true}).click()
  await p.waitForFunction(f=>window.__game.scene.keys.OnlineTownScene.children.list.some(o=>o.name==='signature-'+f&&o.visible&&o.alpha>.15),f,{timeout:5000})
  if(example){await p.waitForTimeout(235);await shot('cast')}
  const missing=await p.evaluate(()=>window.__game.scene.keys.OnlineTownScene.children.list.flatMap(o=>o.type==='Container'?o.list:[o]).filter(o=>o.visible&&o.texture?.key==='__MISSING').map(o=>o.name))
  assert.equal(missing.length,0,'missing '+missing)
  if(example){
   await p.getByText('道中',{exact:true}).click()
   await p.waitForTimeout(350)
   await p.waitForFunction(()=>!document.querySelector('.town-entry-loading'))
   await shot('path')
  }
  if(f>=4&&f<=30){
   await p.getByText('宝物庫',{exact:true}).click()
   await p.waitForTimeout(350)
   await p.waitForFunction(()=>!document.querySelector('.town-entry-loading'))
   if(example)await shot('vault')
  }
  console.log(f,errors.length)
  assert.deepEqual(errors,[])
 }
}finally{await b.close()}
