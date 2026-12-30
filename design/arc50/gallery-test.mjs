import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
 const page=await b.newPage({viewport:{width:1190,height:911}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('requestfailed',r=>errors.push(r.url()))
 await page.goto(pathToFileURL(resolve('design/arc50/guide.html')).href+'?mute=1&noAudio=1#50')
 for(let f=3;f<=50;f++){
  await page.selectOption('#choice',String(f))
  await page.waitForFunction(()=>assets.every(a=>a.complete&&a.naturalWidth>0),undefined,{timeout:3000})
  if([3,31,48,50].includes(f)){
    await page.waitForTimeout(320)
    await page.screenshot({path:'design/arc50/preview'+f+'.png',fullPage:true})
  }
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}