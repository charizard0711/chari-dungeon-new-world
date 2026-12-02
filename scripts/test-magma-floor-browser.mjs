import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const [port='5268',screenshots]=process.argv.slice(2);
const url=`http://localhost:${port}/magma-floor-check.html?mute=1`;
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[];

async function open(options){
 const page=await browser.newPage(options);
 page.on('pageerror',error=>errors.push(error.message));
 page.on('response',response=>{if(response.status()>=400)errors.push(response.url());});
 await page.goto(url);
 await page.waitForFunction(()=>{
  const scene=window.__game?.scene.keys.OnlineTownScene;
  return scene?.packet?.adventure?.floor===3&&scene.adventureView&&scene.game.config.audio.noAudio;
 });
 return page;
}

async function startDragon(page){
 await page.getByRole('button',{name:'ドラゴン登場',exact:true}).click();
 await page.waitForFunction(()=>{
  const scene=window.__game.scene.keys.OnlineTownScene;
  const dragon=scene.children.getByName('magma-dragon-ceremony');
  const frame=scene.cameras.main.worldView;
  if(!dragon?.visible||dragon.alpha<.75)return false;
  const bounds=dragon.getBounds();
  return bounds.top>=frame.top&&bounds.bottom<=frame.bottom;
 });
}

try{
 if(screenshots)await mkdir(screenshots,{recursive:true});
 const page=await open({viewport:{width:1440,height:960}});
 const button=name=>page.getByRole('button',{name,exact:true});
 const nav=page.getByRole('navigation',{name:'熔冠の火炉迷宮プレビュー'});
 const snap=async name=>{
  if(!screenshots)return;
  await nav.evaluate(el=>el.style.display='none');
  await page.screenshot({path:join(screenshots,name+'.png')});
  await page.locator('nav[aria-label="熔冠の火炉迷宮プレビュー"]').evaluate(el=>el.style.display='');
 };
 await startDragon(page);
 await snap('dragon-entry');
 await page.waitForFunction(()=>window.__game.scene.keys.OnlineTownScene.packet.adventure.snapshot.bossEncounter.phase==='battle');
 await snap('dragon');
 const counts=[];
 for(const [pattern,[label,name]] of [['火炎放射','breath'],['熔岩衝撃波','shockwave'],['熔星落とし','meteor']].entries()){
  await button(label).click();
  await page.waitForFunction(pattern=>window.__game.scene.keys.OnlineTownScene.packet.adventure.snapshot.telegraphs
   .some(warning=>warning.pattern===pattern),pattern);
  await page.waitForFunction(()=>window.__game.scene.keys.OnlineTownScene.children
   .getByName('magma-combat-effects').commandBuffer.length>100);
  await page.waitForTimeout(130);
  await snap(name);
  counts.push(await page.evaluate(()=>window.__game.scene.keys.OnlineTownScene.children.list.filter(
   object=>object.name==='magma-combat-effects').length));
 }
 await button('討伐後').click();
 await page.waitForFunction(()=>{
  const dragon=window.__game.scene.keys.OnlineTownScene.children.getByName('magma-dragon-ceremony');
  return dragon?.visible&&dragon.texture.key==='magma-dragon-fall';
 });
 await snap('defeat');
 await page.waitForFunction(()=>window.__game.scene.keys.OnlineTownScene.children.list.some(
  object=>object.visible&&object.texture?.key==='boss_stage_stairs'));
 await snap('stairs');
 await button('西の迷路').click();
 await page.waitForFunction(()=>window.__game.scene.keys.OnlineTownScene.player.x===13);
 await snap('maze');
 const stats=await page.evaluate(()=>{
  const scene=window.__game.scene.keys.OnlineTownScene;
  const objects=scene.children.list;
  const missing=objects.flatMap(object=>object.type==='Container'?object.list:[object])
   .filter(object=>object.visible&&object.texture?.key==='__MISSING').length;
  return {chunks:objects.filter(object=>object.name==='magma-terrain-chunk').length,missing};
 });
 assert.equal(stats.missing,0);
 assert.ok(stats.chunks>0&&stats.chunks<=12,`Unexpected chunk count ${stats.chunks}`);
 assert.deepEqual(counts,[1,1,1],'Combat effects reuse one graphics object');
 await button('閉じた圧力錠').click();
 await page.waitForFunction(()=>{
  const scene=window.__game.scene.keys.OnlineTownScene;
  return scene.player.x===33&&scene.player.y===18&&scene.children.getByName('magma-lava-current')?.visible;
 });
 const current=await page.evaluate(()=>window.__game.scene.keys.OnlineTownScene.children.getByName('magma-lava-current').x);
 await page.waitForFunction(x=>window.__game.scene.keys.OnlineTownScene.children.getByName('magma-lava-current').x!==x,current);
 await page.waitForTimeout(320);
 await snap('lava-lock');
 const phone=await open({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});
 await startDragon(phone);
 assert.deepEqual(errors,[]);
 console.log('PASS magma rendering, three boss effects, stairs, bounded chunks, and mobile intro');
}finally{
 await browser.close();
}
