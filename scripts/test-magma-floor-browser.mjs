import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const [port='5268',screenshots]=process.argv.slice(2);
const url=`http://localhost:${port}/magma-floor-check.html?mute=1&noAudio=1`;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
const errors=[];

async function open(options,focus=false){
 const page=await browser.newPage(options);
 page.on('pageerror',error=>errors.push(error.message));
 page.on('response',response=>{
  const url=response.url();
  if(response.status()>=400||url.endsWith('.webp')&&!response.headers()['content-type']?.startsWith('image/')){
   errors.push(url);
  }
 });
 await page.goto(focus?url+'&focus=vent':url);
 await page.waitForFunction(()=>{
  const scene=window.__game?.scene.keys.OnlineTownScene;
  return scene?.packet?.adventure?.floor===3&&scene.adventureView&&scene.game.config.audio.noAudio;
 });
 return page;
}

async function verifyFlame(page,output){
 await page.waitForFunction(()=>{
  const scene=window.__game.scene.keys.OnlineTownScene;
  return scene.player.x===125&&scene.player.y===64&&scene.children.getByName('magma-flame-125-64')?.visible;
 });
 const sequence=await page.evaluate(async()=>{
  const scene=window.__game.scene.keys.OnlineTownScene;
  const basin=scene.children.getByName('magma-decor-vent-125-64');
  const flame=scene.children.getByName('magma-flame-125-64');
  const stableGeometry=(image)=>[image.x,image.y,image.displayWidth,image.displayHeight,image.angle,image.alpha].join(',');
  const flameGeometry=stableGeometry(flame),basinGeometry=stableGeometry(basin);
  let anchored=true,wrapped=false,previousFrame=Number(flame.frame.name);
  const frames=new Set(),visibleFlames=new Set();
  const deadline=performance.now()+1850;
  while(performance.now()<deadline){
   await new Promise(resolve=>requestAnimationFrame(resolve));
   anchored&&=stableGeometry(flame)===flameGeometry&&stableGeometry(basin)===basinGeometry;
   const frame=Number(flame.frame.name);
   wrapped||=frame<previousFrame;
   previousFrame=frame;
   frames.add(frame);
   const active=scene.children.list.filter(object=>object.visible&&object.name.startsWith('magma-flame-'));
   visibleFlames.add(active.length);
  }
  return {flame:flame.texture.key,basin:basin.texture.key,anchored,wrapped,
   atlasFrames:flame.texture.getFrameNames().length,frames:[...frames],visibleFlames:[...visibleFlames]};
 });
 assert.equal(sequence.flame,'magma-fire-loop');
 assert.equal(sequence.basin,'magma_vent');
 assert.equal(sequence.anchored,true,'The vent and flame anchors stay fixed while the shape animates');
 assert.equal(sequence.atlasFrames,40,'The fire texture includes all forty poses');
 assert.ok(sequence.frames.length>=20,'Samples cover much of the full flame loop');
 assert.equal(sequence.wrapped,true,'The flame advances across the last-to-first transition');
 assert.ok(sequence.visibleFlames.every(n=>n>0&&n<=8),'Only the four sentinel vents and surrounding braziers animate in the close-up');
 if(output){
  const controls=page.locator('nav[aria-label="熔冠の火炉迷宮プレビュー"]');
  await controls.evaluate(el=>el.style.display='none');
  await page.screenshot({path:join(output,'vent-flame-a.png')});
  const frame=await page.evaluate(()=>window.__game.scene.keys.OnlineTownScene.children.getByName('magma-flame-125-64').frame.name);
  await page.waitForFunction(previous=>
   window.__game.scene.keys.OnlineTownScene.children.getByName('magma-flame-125-64').frame.name!==previous,frame);
  await page.screenshot({path:join(output,'vent-flame-b.png')});
 }
}

async function startDragon(page){
 await page.getByRole('button',{name:'ドラゴン登場',exact:true}).click();
 await page.waitForFunction(()=>{
  const scene=window.__game.scene.keys.OnlineTownScene;
  const dragon=scene.children.getByName('magma-dragon-ceremony');
  const frame=scene.cameras.main.worldView;
  if(!dragon?.visible||dragon.alpha<.75||dragon.texture.key!=='deep-boss-motion-magma-dragon-ceremony')return false;
  const bounds=dragon.getBounds();
  return scene.cameras.main.zoom===1&&bounds.bottom>frame.top&&bounds.top<frame.bottom;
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
 for(const [pattern,[label,name]] of [['火炎放射','breath'],['熔岩衝撃波','shockwave'],['熔星落とし','meteor']].entries()){
  await button(label).click();
  await page.waitForFunction(pattern=>window.__game.scene.keys.OnlineTownScene.packet.adventure.snapshot.telegraphs
   .some(warning=>warning.pattern===pattern),pattern);
  const deadline=await page.evaluate(pattern=>window.__game.scene.keys.OnlineTownScene.packet.adventure.snapshot.telegraphs
   .find(warning=>warning.pattern===pattern).resolvesAt,pattern);
  await page.waitForFunction(pattern=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   const dragon=scene.children.getByName('adventure-enemy-magma_dragon');
   const body=dragon?.list[1],frame=Number(body?.frame.name);
   return dragon?.visible&&body.texture.key==='deep-boss-motion-magma-dragon-signature'&&
    body.width===360&&body.texture.getFrameNames().length===18&&frame>=0&&frame<3;
  },pattern);
  await snap(name+'-windup');
  if(pattern===2){
   await page.waitForFunction(deadline=>Date.now()<deadline&&window.__game.scene.keys.OnlineTownScene.children.list
    .some(object=>object.visible&&object.name==='magma-technique-meteor'&&object.alpha>.65&&Number(object.frame?.name)>=5),deadline);
   await snap('meteor-flight');
  }
  const art='magma-technique-'+(pattern===2?'meteor-impact':name);
  await page.waitForFunction(({deadline,art,pattern})=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   const body=scene.children.getByName('adventure-enemy-magma_dragon')?.list[1];
   const frame=Number(body?.frame.name);
   return Date.now()>=deadline&&body?.texture.key==='deep-boss-motion-magma-dragon-signature'&&
    frame===(pattern===1?3:4)&&scene.children.list
    .some(object=>object.visible&&object.name===art&&Number(object.frame?.name)>=3);
  },{deadline,art,pattern});
  await snap(name);
  const pooled=await page.evaluate(()=>window.__game.scene.keys.OnlineTownScene.children.list
   .filter(object=>object.type==='Image'&&object.depth===103.2).length);
  assert.ok(pooled>0&&pooled<=19,'Combat art uses one bounded pool');
 }
 await button('熔冠崩落').click();
 await page.waitForFunction(()=>window.__game.scene.keys.OnlineTownScene.packet.adventure.snapshot.telegraphs
  .some(t=>t.pattern===3&&t.tiles.length>400&&!t.tiles.some(p=>p.y>=12&&p.y<=14&&(p.x>=34&&p.x<=36||p.x>=50&&p.x<=52))));
 await page.waitForTimeout(670);
 await snap('collapse-warning');
 await page.waitForFunction(()=>window.__game.scene.keys.OnlineTownScene.children.list
  .some(o=>o.name==='signature-3'&&o.visible&&o.alpha>.25));
 await snap('collapse');
 await button('討伐後').click();
 await page.waitForFunction(()=>{
  const dragon=window.__game.scene.keys.OnlineTownScene.children.getByName('magma-dragon-ceremony');
  return dragon?.visible&&dragon.texture.key==='deep-boss-motion-magma-dragon-ceremony'&&dragon.width===360&&Number(dragon.frame.name)>=10;
 });
 await snap('defeat');
 await page.waitForFunction(()=>window.__game.scene.keys.OnlineTownScene.children.list.some(
  object=>object.visible&&object.texture?.key==='boss_stage_stairs'));
 await snap('stairs');
 await button('西の迷路').click();
 await page.waitForFunction(()=>window.__game.scene.keys.OnlineTownScene.player.x===20);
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
 await button('閉じた圧力錠').click();
 await page.waitForFunction(()=>{
  const scene=window.__game.scene.keys.OnlineTownScene;
  const lava=scene.children.getByName('magma-lava-current');
  return scene.player.x===43&&scene.player.y===32&&!scene.busy&&lava?.visible&&
   scene.cameras.main.worldView.contains(43.5*48,32.5*48);
 });
 const current=await page.evaluate(()=>{
  const lava=window.__game.scene.keys.OnlineTownScene.children.getByName('magma-lava-current');
  const image=lava.list.filter(image=>image.visible).sort((a,b)=>
   Math.hypot(a.x-43.5*48,a.y-32.5*48)-Math.hypot(b.x-43.5*48,b.y-32.5*48))[0];
  return {x:image.x,y:image.y,frame:image.frame.name,key:image.texture.key,blocks:lava.list.length,masked:!!lava.mask};
 });
 assert.equal(current.key,'magma-lava-motion');
 assert.equal(current.masked,true);
 assert.ok(current.blocks<=12,'Lava only keeps visible blocks');
 await page.waitForFunction(({x,y,frame})=>{
  const lava=window.__game.scene.keys.OnlineTownScene.children.getByName('magma-lava-current');
  const image=lava.list.find(image=>image.visible&&image.x===x&&image.y===y);
  return image&&image.frame.name!==frame;
 },current);
 await page.waitForTimeout(320);
 await snap('lava-lock');
 const focused=await open({viewport:{width:1440,height:960}},true);
 await verifyFlame(focused,screenshots);
 await focused.close();
 const phone=await open({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});
 await startDragon(phone);
 assert.deepEqual(errors,[]);
 console.log('PASS painted magma attacks at their deadlines, visible meteor descent, bounded effects, flame, lava, stairs and mobile intro');
}finally{
 await browser.close();
}
