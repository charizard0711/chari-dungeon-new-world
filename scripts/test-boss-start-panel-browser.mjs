import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const [port='5694',screenshots]=process.argv.slice(2);
const url=`http://localhost:${port}/snow-floor-check.html?mute=1&clean=1`;
const themes=['maze','snow','magma','storm','dark'];
const plans=await Promise.all(themes.map(async (theme,index)=>
 JSON.parse(await readFile(new URL(`../src/online/adventure/floor${index+1}-${theme}.json`,import.meta.url),'utf8'))));
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 if(screenshots)await mkdir(screenshots,{recursive:true});
 const page=await browser.newPage({viewport:{width:1440,height:960}});
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.on('response',response=>{
  if(response.status()>=400&&response.url().startsWith(new URL(url).origin))errors.push(response.url());
 });
 await page.goto(url);
 await page.waitForFunction(()=>{
  const scene=window.__game?.scene.keys.OnlineTownScene;
  return scene?.preview&&scene.adventureView&&scene.game.config.audio.noAudio;
 });
 for(const [i,plan] of plans.entries()){
  const floor=i+1,theme=themes[i];
  const panel=plan.bossPad??(floor===1?plan.boss.pads[0]:plan.props.find(p=>p.kind==='start'));
  await page.evaluate(({floor,theme,panel,support,name})=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   const state=structuredClone(scene.packet),now=Date.now();
   const x=panel.x,y=panel.y+1;
   Object.assign(state.adventure,{name,floor,x,y,inside:true,railTrip:undefined});
   Object.assign(state.players[0],{x,y,dir:'up'});
   state.adventure.snapshot={
    keys:['amber','violet'],discovered:['entry','boss'],enemies:[],telegraphs:[],tick:0,seq:0,
    events:[],messages:[],opened:[],effectPanels:support,stairs:false,[theme+'GateOpen']:true,
    bossEncounter:{phase:'waiting',at:now},bridge:{phase:'up',at:now},
   };
   state.serverTime=now;
   state.clockReceivedAt=performance.now();
   scene.scene.restart({state,preview:true});
  },{floor,theme,panel,support:plan.effectPanels??[],name:plan.name??'ボス部屋'});
  await page.waitForFunction(({floor,panel})=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   const start=scene.children.getByName('boss-start-panel');
   return scene.packet.adventure.floor===floor&&start?.visible&&start.x===(panel.x+.5)*48&&start.y===(panel.y+.5)*48;
  },{floor,panel});
  const art=await page.evaluate(()=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   return scene.children.getAll('name','boss-start-panel').map(start=>({
    texture:start.texture.key,width:start.displayWidth,height:start.displayHeight,interactive:!!start.input,
   }));
  });
  assert.deepEqual(art,[{texture:'boss_start_plate',width:48,height:48,interactive:false}],`same step panel on floor ${floor}`);
  if(screenshots){
   await page.locator('.town-entry-loading').waitFor({state:'hidden'});
   await page.screenshot({path:join(screenshots,`floor-${floor}-start.png`)});
  }
  await page.evaluate(()=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   scene.packet.adventure.snapshot={
    ...scene.packet.adventure.snapshot,bossEncounter:{phase:'opening',at:Date.now()},
   };
   scene.adventureView.sync();
  });
  await page.waitForFunction(()=>!window.__game.scene.keys.OnlineTownScene.children.getByName('boss-start-panel')?.visible);
  const camera=await page.evaluate(async()=>{
   const states=[];
   for(let sample=0;sample<5;sample++){
    await new Promise(requestAnimationFrame);
    const scene=window.__game.scene.keys.OnlineTownScene;
    const view=scene.cameras.main,actor=scene.actors.get(scene.packet.active?.id);
    states.push([view.zoom,view.followOffset.x,view.followOffset.y,view._follow===actor.anchor,
     Math.abs(view.worldView.centerX-actor.anchor.x)<1,Math.abs(view.worldView.centerY-actor.anchor.y)<1]);
   }
   return states;
  });
  assert.deepEqual(camera,Array.from({length:5},()=>[1,0,0,true,true,true]),`floor ${floor} opening keeps the ordinary player camera`);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS identical visible 48px step-only boss start panel on floors 1–5; hides during opening');
}finally{await browser.close();}
