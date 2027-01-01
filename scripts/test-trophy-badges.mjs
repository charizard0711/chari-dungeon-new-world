// Exercise the real inventory renderer with local-only character fixtures.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const vite=await createServer({server:{host:'127.0.0.1',port:55495,watch:null,open:false,hmr:false},logLevel:'error'})
await vite.listen()
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
 for(const mobile of [false,true]){
  const page=await browser.newPage({locale:'ja-JP',viewport:mobile?{width:390,height:844}:{width:1440,height:900}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const local=vite.resolvedUrls.local[0]
  await page.route('**/*',r=>r.request().url().startsWith(local)&&r.request().method()==='GET'?r.continue():r.abort())
  await page.goto(local+'design/arc50/game.html?mute=1&noAudio=1&clean=1&f=20&mobile='+Number(mobile))
  await page.waitForFunction(()=>{
   const s=window.__game?.scene.keys.OnlineTownScene
   return s?.game.config.audio.noAudio&&!s.busy&&s.hud?.townUI&&!document.querySelector('.town-entry-loading')
  })
  await page.evaluate(()=>{
   const s=window.__game.scene.keys.OnlineTownScene,active=s.packet.active
   const keys=['w_astral_handgun','star_w_astral_dagger','w_katana_thunder','w_wind_sss','w_astral_handgun','w_wind_ss','w_light_handgun_s','w_katana_mist','w_forged_dagger_ss']
   const weapon=[20,101,4,100,undefined,3,102,20.5,'20'].map((trophyFloor,i)=>({
    id:'test-'+i,key:keys[i],dur:0,max:0,trophyFloor
   }))
   active.equipment.weapon=weapon.map(w=>w.key)
   active.instances={weapon,armor:[{id:'test-armor',key:'leather',dur:0,max:0,trophyFloor:20}]}
   s.hud.townUI.open('inventory')
  })
  const modal=page.locator('.town-window[data-mode=inventory]:visible'),detail=modal.locator('.town-item-detail')
  const badge=detail.locator('.gear-trophy-badge')
  const select=async id=>{
   await modal.locator('.town-icon-grid [data-entry-id="test-'+id+'"]').click({timeout:3500})
   assert.equal(await detail.getAttribute('data-entry'),'test-'+id)
  }
  for(const id of [4,5,6,7,8,'armor']){
   await select(id)
   assert.equal(await badge.count(),0,'Unmarked, out of range, invalid or armor')
  }
  for(const [id,source] of [[2,'4F'],[3,'100F'],[1,'零層'],[0,'20F']]){
   await select(id)
   assert.equal(await badge.textContent(),source+' ボスの刻印')
   if(id===1)assert.equal(await detail.locator('.gear-hp b').textContent(),'+50')
   if(id>1)continue
   for(const [lang,zero,label] of [['en','Floor Zero','Boss Mark'],['ko','영층','보스의 각인'],['zh-CN','零层','首领印记'],['ja','零層','ボスの刻印']]){
    await page.evaluate(async lang=>(await import('/src/i18n.ts')).setLanguage(lang),lang)
    assert.equal(await badge.textContent(),(id?zero:source)+' '+label)
    assert.ok(await badge.evaluate(b=>{
     const panel=b.closest('.town-item-detail'),r=panel.getBoundingClientRect(),rect=b.getBoundingClientRect()
     return rect.width>0&&rect.left>=r.left&&rect.right<=r.right&&rect.bottom<=r.bottom&&panel.scrollWidth<=panel.clientWidth+1
    }),'Visible without horizontal overflow')
   }
   if(process.env.DOSSIER_CAPTURE&&id===1)await page.screenshot({path:'tmp/trophy-zero-'+(mobile?'phone':'desktop')+'.png'})
  }
  if(process.env.DOSSIER_CAPTURE)await page.screenshot({path:'tmp/trophy-'+(mobile?'phone':'desktop')+'.png'})
  assert.deepEqual(errors,[])
  await page.close()
  console.log('PASS inventory weapon marks, restrictions, 4 languages and layout:',mobile?'mobile':'desktop')
 }
}finally{await browser.close();await vite.close()}
