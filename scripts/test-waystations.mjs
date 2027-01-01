// Real muted Phaser scene, with a preview packet. Run from the repository root.
// node scripts/test-waystations.mjs [3 20 100 101 ...]
import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const out='tmp/waystations'
mkdirSync(out,{recursive:true})
const floors=process.argv.length>2?process.argv.slice(2).map(Number):Array.from({length:99},(_,i)=>i+3)
const server=await createServer({server:{host:'127.0.0.1',port:55462,open:false,watch:null,hmr:false},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
const failures=[]
try{
 const page=await browser.newPage({locale:'ja-JP',viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400||r.status()===200&&r.url().endsWith('webp')&&!r.headers()['content-type']?.startsWith('image/'))errors.push([r.url(),r.status()])})
 for(const f of floors){
  const mode='start'
  errors.length=0
  try{
   await page.goto(server.resolvedUrls.local[0]+'design/arc50/game.html?mute=1&noAudio=1&clean=1&mode='+mode+'&f='+f)
   await page.waitForFunction(f=>{
    const s=window.__game?.scene?.keys?.OnlineTownScene
    return s?.adventureView&&s.packet.adventure.floor===f&&s.game.config.audio.noAudio&&!document.querySelector('.town-entry-loading')
   },f,{timeout:22000})
   await page.waitForTimeout(280)
   const facts=await page.evaluate(()=>{
    const s=window.__game.scene.keys.OnlineTownScene
    const seats=s.seatSpots(),list=s.children.list
    const find=name=>list.find(o=>o.name==='landing-'+name)
    const bench=find('bench'),a=find('landmark')
    return {
     seats:seats.map(spot=>[s.blocked(spot.x,spot.y),s.blocked(spot.standX,spot.standY)]),
     bench:bench.visible&&bench.texture.key.startsWith('waystation-')&&Math.abs(bench.x/48-(seats[0].x+1))<.01,
     crystal:!!find('crystal')?.input,
     landmark:a.visible&&a.texture.key,station:find('station').texture.key,
     train:find('express')?.texture.key,
     missing:list.flatMap(o=>o.type==='Container'?o.list:[o]).filter(o=>o.visible&&o.texture?.key==='__MISSING').map(o=>o.name)
    }
   })
   const box=await page.locator('canvas').first().boundingBox()
   await page.screenshot({path:out+'/entry-'+f+'.png',clip:{x:box.x+.007*box.width,y:box.y+box.height*.056,width:box.width*.8,height:box.height*.66}})
   assert.deepEqual(facts.seats,[[true,false],[true,false]])
   assert.ok(facts.bench&&facts.crystal)
   assert.equal(facts.landmark,f===20?'waystation-justice0':'waystation-relic'+f)
   assert.equal(!!facts.train,f!==6)
   assert.deepEqual(facts.missing,[])
   assert.deepEqual(errors,[])
   console.log('OK',f,facts.station,facts.train)
  }catch(e){
   failures.push({f,reason:String(e).slice(0,260),errors:errors.slice(0,3)})
   console.error(failures.at(-1))
  }
 }
}finally{await browser.close();await server.close()}
console.log('Total',floors.length,'failed',failures.length)
assert.deepEqual(failures,[])
