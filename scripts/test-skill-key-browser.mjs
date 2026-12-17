import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';
const server=await createServer({server:{hmr:false,host:'localhost',port:5577}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});

  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',e=>{if(!errors.length)console.log(e.stack);errors.push(e.message)});
  const origin=server.resolvedUrls.local[0];
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await page.goto(origin+'dark-floor-check'+'.html?mute=1');
  await page.waitForFunction(()=>window.__game?.scene.keys.OnlineTownScene?.actors?.size&&__game.config.audio.noAudio);
  await page.waitForTimeout(1200);
  await page.evaluate(()=>{
   const s=window.__game.scene.keys.OnlineTownScene;
   window.gs=s;window.casts=[];
   s.action=async action=>{casts.push(action);return s.packet};
   Object.defineProperty(s,'skillStepsRemaining',{get:()=>0});
   if(!s.player.weapon)throw Error('Missing weapon');
   s.attackVisualUntil=s.time.now+380;
  });
  await page.keyboard.press('q');
  await page.waitForTimeout(520);
  assert.deepEqual(await page.evaluate(()=>casts),['skill']);
  await page.evaluate(()=>{gs.requestBusy=true});
  await page.keyboard.down('r');await page.keyboard.down('r');await page.keyboard.up('r');
  await page.waitForTimeout(70);
  assert.deepEqual(await page.evaluate(()=>casts),['skill']);
  await page.evaluate(()=>{gs.requestBusy=false});
  await page.waitForTimeout(100);
  assert.deepEqual(await page.evaluate(()=>casts),['skill','cast_panel_skill']);
  await page.evaluate(()=>{gs.useEggSkill=()=>casts.push('egg');gs.input.keyboard.enabled=false});
  await page.keyboard.press('t');
  await page.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyT',ctrlKey:true})));
  await page.evaluate(()=>{gs.requestBusy=true});
  await page.keyboard.press('r');
  await page.evaluate(()=>{const input=document.createElement('input');document.body.append(input);input.focus();gs.requestBusy=false});
  await page.keyboard.press('t');await page.waitForTimeout(150);
  assert.deepEqual(await page.evaluate(()=>casts),['skill','cast_panel_skill','egg']);
  assert.deepEqual(errors,[]);
  console.log('PASS Q after attack, R during RPC, T after capture loss, repeat and chat guards');
}finally{await browser?.close();await server.close()}
