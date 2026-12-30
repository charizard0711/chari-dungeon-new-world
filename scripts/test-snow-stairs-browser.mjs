import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
const page=await browser.newPage({viewport:{width:1366,height:900}});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
const session='/snow-floor-check.html?mute=1&noAudio=1&clean=1';
try{
 const port=Number(process.argv[2]??5201);
 await page.goto('http://localhost:'+port+session);
 await page.waitForFunction(()=>{
  const t=window.__game?.scene?.keys?.OnlineTownScene;
  return t?.packet?.adventure?.floor===2&&t.adventureView&&t.game.config.audio.noAudio;
 });
 await page.evaluate(()=>{
  const t=window.__game.scene.keys.OnlineTownScene;
  const s=structuredClone(t.packet);
  Object.assign(s.adventure,{x:26,y:10});
  Object.assign(s.players[0],{x:26,y:10});
  Object.assign(s.adventure.snapshot,{stairs:true,enemies:[],bossEncounter:{phase:'cleared',at:Date.now()-12000}});
  t.scene.restart({state:s,preview:true});
 });
 await page.waitForFunction(()=>{
  const t=window.__game?.scene?.keys?.OnlineTownScene;
  return t.player.y===10&&t.children.getAll().some(o=>o.type==='Image'&&o.x===26.5*48&&o.y===10*48&&o.visible);
 });
 const stair=await page.evaluate(()=>{
  const t=window.__game.scene.keys.OnlineTownScene;
  const o=t.children.getAll().find(o=>o.type==='Image'&&o.x===26.5*48&&o.y===10*48&&o.visible);
  return {key:o.texture.key,interactive:o.input?.enabled,loaded:t.textures.exists('boss_stage_stairs'),width:o.displayWidth,height:o.displayHeight};
 });

 assert.equal(stair.key,'boss_stage_stairs','the cleared staircase renders the loaded sprite');
 assert.equal(stair.loaded,true);
 assert.equal(stair.interactive,true);
 assert.deepEqual(errors,[]);
 console.log('PASS direct floor-two entry loads and renders the cleared staircase');
}finally{await browser.close();}
