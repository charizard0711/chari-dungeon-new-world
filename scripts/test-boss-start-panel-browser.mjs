import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright';

const [port='5694',screenshots]=process.argv.slice(2);
const url=`http://localhost:${port}/snow-floor-check.html?mute=1&noAudio=1&clean=1`;
const themes=['maze','snow','magma','storm','dark'];
const poses=['vesper-intro-pose','snow-intro-behemoth','magma-dragon-ceremony','storm-roc-ceremony','dark-lord-ceremony'];
const plans=await Promise.all(themes.map(async (theme,index)=>
 JSON.parse(await readFile(new URL(`../src/online/adventure/floor${index+1}-${theme}.json`,import.meta.url),'utf8'))));
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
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
  await page.waitForFunction(({name,poseName})=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   const camera=scene.cameras.main,focus=scene.children.getByName('boss-intro-focus');
   const title=scene.children.getByName('boss-intro-name'),pose=scene.children.getByName(poseName);
   if(!title?.visible||!pose?.visible||title.style.color!=='#ff5159'||title.y>=pose.y||title.text!==name||pose.alpha<.7||camera._follow!==focus)return false;
   const bounds=pose.getBounds(),view=camera.worldView;
   return camera.zoom===1&&Math.abs(view.centerX-focus.x)<1&&Math.abs(view.centerY-focus.y)<1&&
    bounds.left>=view.left&&bounds.right<=view.right&&bounds.top>=view.top&&bounds.bottom<=view.bottom;
  },{name:floor===1?'結晶門の守護者 ヴェスパー':plan.boss.name,poseName:poses[i]});
  assert.ok(await page.evaluate(()=>{
   const scene=window.__game.scene.keys.OnlineTownScene,camera=scene.cameras.main;
   const focus=camera._follow;
   scene.drawPlayers();
   return !!focus&&camera._follow===focus&&focus.name==='boss-intro-focus'&&scene.bossCinematicActive;
  }),`floor ${floor} retains boss focus during party snapshot refresh`);
  if(screenshots)await page.screenshot({path:join(screenshots,`floor-${floor}-intro.png`)});

  await page.evaluate(()=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   scene.packet.adventure.snapshot.bossEncounter={phase:'battle',at:Date.now()};
   scene.adventureView.sync();
  });
  await page.waitForFunction(()=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   const actor=scene.actors.get(scene.packet.active?.id),camera=scene.cameras.main;
   return camera.zoom===1&&camera._follow&&actor?.anchor&&camera._follow!==scene.children.getByName('boss-intro-focus')&&
    Math.abs(camera.worldView.centerX-actor.anchor.x)<1&&Math.abs(camera.worldView.centerY-actor.anchor.y)<1&&
    !scene.children.getByName('boss-intro-name')?.visible&&!scene.bossCinematicActive;
  });
 }

 // The same opening reaches players at different positions on separate clients.
 const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 mobile.on('pageerror',error=>errors.push(error.message));
 await mobile.goto(url);
 await mobile.waitForFunction(()=>{
  const scene=window.__game?.scene.keys.OnlineTownScene;
  return scene?.preview&&scene.adventureView&&scene.game.config.audio.noAudio;
 });
 const party=await page.evaluate(()=>{
  const state=structuredClone(window.__game.scene.keys.OnlineTownScene.packet);
  const member={...state.active,id:'qa-boss-camera-ally',name:'同行者'};
  Object.assign(state.players[0],{x:35,y:14});
  state.characters.push(member);
  state.players.push({...state.players[0],character_id:member.id,name:member.name,x:38,y:16});
  return state;
 });
 const clients=[{page,member:party.characters.find(character=>character.id===party.active.id)},
  {page:mobile,member:party.characters.at(-1)}];
 await Promise.all(clients.map(async ({page:tab,member})=>{
  await tab.evaluate(({state,member})=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   const {x,y}=state.players.find(player=>player.character_id===member.id);
   state.active=member;
   state.adventure.snapshot.bossEncounter={phase:'waiting',at:Date.now()};
   Object.assign(state.adventure,{x,y});
   state.serverTime=Date.now();
   state.clockReceivedAt=performance.now();
   scene.scene.restart({state,preview:true});
  },{state:party,member});
  await tab.waitForFunction(id=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   return scene.packet.active.id===id&&scene.packet.adventure.snapshot.bossEncounter.phase==='waiting'&&
    scene.actors.has(id)&&scene.game.config.audio.noAudio;
  },member.id);
 }));
 const openingAt=Date.now();
 await Promise.all(clients.map(async ({page:tab})=>{
  await tab.evaluate(at=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   scene.packet.adventure.snapshot.bossEncounter={phase:'opening',at};
   scene.adventureView.sync();
  },openingAt);
  await tab.waitForFunction(()=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   return scene.cameras.main._follow?.name==='boss-intro-focus'&&scene.children.getByName('boss-intro-name')?.visible;
  });
 }));
 await Promise.all(clients.map(async ({page:tab,member})=>{
  await tab.evaluate(rejoin=>{
   const scene=window.__game.scene.keys.OnlineTownScene;
   const state=rejoin?structuredClone(scene.packet):scene.packet;
   state.adventure.snapshot.bossEncounter={phase:'battle',at:Date.now()};
   if(rejoin)scene.scene.restart({state,preview:true});
   else scene.adventureView.sync();
  },tab===mobile);
  try{
   await tab.waitForFunction(id=>{
    const scene=window.__game.scene.keys.OnlineTownScene;
    const self=scene.actors?.get(id)?.anchor,camera=scene.cameras?.main;
    return self&&camera?._follow&&camera._follow!==scene.children.getByName('boss-intro-focus')&&Math.abs(camera.worldView.centerX-self.x)<1&&
     Math.abs(camera.worldView.centerY-self.y)<1&&!scene.children.getByName('boss-intro-name')?.visible;
   },member.id);
  }catch(error){
   const state=await tab.evaluate(id=>{
    const scene=window.__game.scene.keys.OnlineTownScene,camera=scene.cameras?.main;
    const self=scene.actors?.get(id)?.anchor,follow=camera?._follow;
    return {active:scene.packet.active?.id,phase:scene.packet.adventure?.snapshot.bossEncounter?.phase,
     self:self&&[self.x,self.y],camera:camera&&[camera.worldView.centerX,camera.worldView.centerY],
     follow:follow&&[follow.name,follow.x,follow.y],title:scene.children?.getByName('boss-intro-name')?.visible};
   },member.id);
   throw new Error(`${tab===mobile?'mobile':'desktop'} battle did not restore self-follow: ${JSON.stringify(state)}. ${errors.join(', ')}`,{cause:error});
  }
 }));
 assert.deepEqual(errors,[]);
 console.log('PASS named zoom-1 opening on floors 1–5 and return to each player on desktop and mobile');
}finally{await browser.close();}
