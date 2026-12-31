import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const [port='5272',screenshots]=process.argv.slice(2);
const url=`http://localhost:${port}/storm-floor-check.html?mute=1&noAudio=1`;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
const errors=[];

async function open(options){
 const page=await browser.newPage(options);
 page.on('pageerror',error=>errors.push(error.message));
 page.on('response',response=>{if(response.status()>=400)errors.push(response.url());});
 await page.goto(url);
 await page.waitForFunction(()=>{
  const scene=window.__game?.scene.keys.OnlineTownScene;
  return scene?.packet?.adventure?.floor===4&&scene.adventureView&&scene.game.config.audio.noAudio;
 });
 return page;
}

async function startRoc(page){
 await page.getByRole('button',{name:'雷冠鳥登場',exact:true}).click();
 await page.waitForFunction(()=>{
  const scene=window.__game.scene.keys.OnlineTownScene;
  const roc=scene.children.getByName('storm-roc-ceremony');
  const frame=scene.cameras.main.worldView;
  if(!roc?.visible||roc.alpha<.8)return false;
  const bounds=roc.getBounds();
  return scene.cameras.main.zoom===1&&bounds.bottom>frame.top&&bounds.top<frame.bottom;
 });
}

try{
 if(screenshots)await mkdir(screenshots,{recursive:true});
 const page=await open({viewport:{width:1440,height:960}});
 const button=name=>page.getByRole('button',{name,exact:true});
 const nav=page.locator('nav[aria-label="雷雲の天空楼プレビュー"]');
 const snap=async name=>{
  if(!screenshots)return;
  await nav.evaluate(element=>element.style.display='none');
  await page.screenshot({path:join(screenshots,name+'.png')});
  await nav.evaluate(element=>element.style.display='');
 };
 for(const [label,file,x,y] of [['空中橋','sky-bridge',35,38],['中ボス','conductor',19,28]]){
  await button(label).click();
  await page.waitForFunction(({x,y})=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   return scene.player.x===x&&scene.player.y===y&&scene.adventureView;
  },{x,y});
  await page.waitForTimeout(300);
  await snap(file);
 }
 await startRoc(page);
 await page.waitForTimeout(1050);
 await snap('roc-arrival');
 await page.waitForFunction(()=>window.__game.scene.keys.OnlineTownScene.packet.adventure.snapshot.bossEncounter.phase==='battle');
 const wingbeats=await page.evaluate(async()=>{
  const scene=window.__game.scene.keys.OnlineTownScene;
  const roc=scene.children.getByName('adventure-enemy-storm_roc');
  const body=roc?.list.find(object=>object.texture?.key==='storm-roc-wingbeats');
  if(!body)throw Error('Missing wingbeat atlas on the battle sprite');
  const observed=[];
  for(const dir of ['down','left','right','up']){
   const snapshot=scene.packet.adventure.snapshot;
   snapshot.enemies=snapshot.enemies.map(enemy=>enemy.id==='storm_roc'?{...enemy,dir}:enemy);
   scene.adventureView.sync();
   const frames=new Set(),bodyTransforms=new Set();
   const start=performance.now();
   while(performance.now()-start<950){
    await new Promise(requestAnimationFrame);
    frames.add(Number(body.frame.name));
    bodyTransforms.add([body.x,body.y,body.angle,body.scaleX,body.scaleY].join(','));
   }
   observed.push({dir,frames:[...frames].sort((a,b)=>a-b),transforms:bodyTransforms.size,flip:body.flipX});
  }
  return observed;
 });
 for(const {dir,frames,transforms,flip} of wingbeats){
  const row=dir==='down'?0:dir==='up'?2:1;
  assert.deepEqual(frames,Array.from({length:8},(_,i)=>row*8+i),dir+' uses the complete eight-pose wingbeat');
  assert.equal(transforms,1,dir+' keeps a fixed body transform while flapping');
  assert.equal(flip,dir==='right');
 }
 const attacks=[['分岐する雷撃','forked-lightning'],['雷輪の連鎖','thunder-rings'],['狙い澄ました落雷','targeted-lightning']];
 for(const [pattern,[label,file]] of attacks.entries()){
  await button(label).click();
  await page.waitForFunction(pattern=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   return scene.packet.adventure.snapshot.telegraphs.some(warn=>warn.pattern===pattern);
  },pattern);
  await page.waitForFunction(()=>window.__game.scene.keys.OnlineTownScene.children
   .getByName('storm-combat-effects').commandBuffer.length>100);
  await page.waitForTimeout(125);
  await snap(file);
  const effects=await page.evaluate(()=>window.__game.scene.keys.OnlineTownScene.children.list
   .filter(object=>object.name==='storm-combat-effects').length);
  assert.equal(effects,1);
 }
 await button('討伐後').click();
 await page.waitForFunction(()=>{
  const roc=window.__game.scene.keys.OnlineTownScene.children.getByName('storm-roc-ceremony');
  return roc?.visible&&roc.texture.key==='storm-roc-landing';
 });
 await snap('roc-defeat');
 await page.waitForFunction(()=>window.__game.scene.keys.OnlineTownScene.children.list.some(
  object=>object.visible&&object.input?.enabled&&object.texture?.key==='boss_stage_stairs'));
 const stats=await page.evaluate(()=>{
  const scene=window.__game.scene.keys.OnlineTownScene,objects=scene.children.list;
  return {
   chunks:objects.filter(object=>object.type==='RenderTexture').length,
   missing:objects.flatMap(object=>object.type==='Container'?object.list:[object])
    .filter(object=>object.visible&&object.texture?.key==='__MISSING').length,
  };
 });
 assert.equal(stats.missing,0);
 assert.ok(stats.chunks>0&&stats.chunks<=12,`Unexpected chunk count ${stats.chunks}`);
 const phone=await open({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});
 await startRoc(phone);
 assert.deepEqual(errors,[]);
 console.log('PASS storm artwork, bounded terrain, three attacks, defeat stairs, and mobile intro');
}finally{
 await browser.close();
}
