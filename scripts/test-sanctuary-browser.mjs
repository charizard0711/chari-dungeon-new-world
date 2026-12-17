import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';
const server=await createServer({server:{hmr:false,host:'localhost',port:5583}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 const origin=server.resolvedUrls.local[0];
 for(const mobile of [false,true]){
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile});
  const errors=[];
  page.on('pageerror',err=>{console.log(err.message);errors.push(err.message)});
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await page.goto(origin+'dark-floor-check.html?mute=1&clean=1');
  await page.waitForFunction(()=>window.__game?.config.audio.noAudio&&__game.scene.keys.OnlineTownScene?.packet?.active);
  await page.evaluate(async female=>{
   const {firstSteps}=await import('/src/online/firstSteps.ts');
   const host=document.createElement('div');host.className='online-screen zero-lobby';
   host.style.cssText='position:fixed;inset:0;z-index:999999;width:100%;height:100%;transform:none';
   document.body.append(host);
   const s=window.__game.scene.keys.OnlineTownScene;s.scene.pause();
   window.start=()=>firstSteps(host,{...s.packet.active,gender:female?'female':'male'},new AbortController().signal);
   window.completed=window.start();
  },mobile);
  const act=page.locator('.first-steps .act');
  const wait=async stage=>{
   await page.locator('.first-steps[data-stage="'+stage+'"]').waitFor({timeout:7500});
   console.log(mobile,stage);
   const box=await act.boundingBox();
   assert.ok(box&&box.y+box.height<=page.viewportSize().height+1);
   if(process.env.SAN_SHOTS)await page.screenshot({path:'tmp/san-'+mobile+'-'+stage+'.png'});
  };
  const use=async key=>{if(mobile)await act.tap();else await page.keyboard.press(key)};
  await wait(0);
  if(!mobile){await page.keyboard.down('w');await wait(1);await page.keyboard.up('w')}
  else{await act.tap();await wait(1)}
  await use('Space');await page.waitForFunction(()=>document.querySelector('.san-guide p').textContent.includes('あと一撃'),null,{timeout:4000});
  await use('Space');await wait(2);await use('Enter');await wait(3);
  await act.click();
  await page.locator('[data-piece="2"]').click();
  assert.ok(await page.locator('.san-bag .resume').isDisabled());
  await page.locator('[data-piece="1"]').click();await page.locator('.san-bag .resume').click();
  await wait(4);await use('q');await wait(5);await use('r');
  await page.waitForFunction(()=>document.querySelector('.first-steps .act').textContent.includes('踏む'),null,{timeout:4500});
  await act.click();await wait(6);
  assert.equal(await page.locator('.san-top meter').getAttribute('value'),'100');
  for(let i=0;i<3;i++){
   await use('Space');
   if(i<2){
    await page.locator('.first-steps .dodge:not([hidden])').waitFor();
    await page.waitForFunction(()=>document.querySelector('.san-guide p').textContent.includes('範囲の外'),null,{timeout:4500});
    await page.locator('.first-steps .dodge').click();
    await page.waitForFunction(()=>document.querySelector('.san-guide p').textContent.includes('回避成功'),null,{timeout:3500});
   }
  }
  await wait(7);await use('Enter');await wait(8);
  assert.equal(await page.evaluate(()=>window.completed),'finish');
  await page.evaluate(()=>{window.completed=window.start()});
  await page.locator('.first-steps .skip').click();
  assert.equal(await page.evaluate(()=>window.completed),'skip');
  assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser?.close();await server.close()}
