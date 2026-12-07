import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const port=process.argv[2]??'5694';
const url='http://localhost:'+port+'/snow-floor-check.html?mute=1&clean=1';
const themes=['maze','snow','magma','storm','dark'];
const plans=await Promise.all(themes.map(async (theme,index)=>
 JSON.parse(await readFile(new URL('../src/online/adventure/floor'+(index+1)+'-'+theme+'.json',import.meta.url),'utf8'))));
const owner='qa-owner', ally='qa-ally';
const browser=await chromium.launch({channel:'chrome',headless:true});

try {
 const tabs=await Promise.all([owner,ally].map(async id=>{
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url);
  await page.waitForFunction(()=>{
   const scene=window.__game?.scene.keys.OnlineTownScene;
   return scene?.preview&&scene.adventureView&&scene.game.config.audio.noAudio;
  });
  return {page,id,errors};
 }));

 for(const [index,plan] of plans.entries()){
  const floor=index+1,{x,y}=plan.spawn,room='qa-placed-panel-'+floor;
  const natural={id:'in-place',kind:'heal',x:x-1,y:y-1};
  const kind=['heal','attack_up','defense_up'][index%3];
  const placed={id:'placed-one',kind,x:x+1,y:y-1,ownerId:owner,placed:true,destroyed:false};
  const replacement={...placed,id:'placed-two',kind:'defense_up',x:x+2};
  await Promise.all(tabs.map(async({page,id})=>{
   await page.evaluate(({id,owner,ally,floor,room,x,y,natural})=>{
    const scene=window.__game.scene.keys.OnlineTownScene;
    const state=structuredClone(scene.packet);
    state.characters=[owner,ally].map(characterId=>({...state.active,id:characterId,name:characterId}));
    state.active=state.characters.find(character=>character.id===id);
    state.players=[owner,ally].map(characterId=>({
     ...state.players[0],character_id:characterId,name:characterId,x,y:y+(characterId===owner?0:1),
    }));
    const player=state.players.find(character=>character.character_id===id);
    Object.assign(state.adventure,{id:room,floor,x:player.x,y:player.y});
    const now=Date.now();
    state.adventure.snapshot={version:1,enemies:[],keys:[],opened:[],discovered:[],tick:0,seq:0,
     telegraphs:[],events:[],stairs:false,trapDisabled:false,messages:[],
     effectPanels:[natural],bossEncounter:{phase:'waiting',at:now},bridge:{phase:'up',at:now}};
    state.serverTime=now;
    state.clockReceivedAt=performance.now();
    scene.scene.restart({state,preview:true});
   },{id,owner,ally,floor,room,x,y,natural});
   await assertPanel(page,natural,.94);
  }));

  const place=await Promise.all(tabs.map(({page})=>applyPulse(page,{effectPanels:[natural,placed]})));
  assert.deepEqual(place,[[],[]],'placing an unused panel is silent');
  await Promise.all(tabs.map(({page})=>assertPanel(page,placed,.94)));

  const spent={
   panelPlacedUsed:{[owner]:[placed.id]},
   panelHealUsed:{[ally]:[natural.id]},
   panelBuffs:kind==='heal'?{}:{[owner]:{[kind]:{source:placed.id,rate:1.2}}},
  };
  const sounds=await Promise.all(tabs.map(({page})=>applyPulse(page,spent)));
  assert.deepEqual(sounds,[[kind],['heal']],'only each viewer’s own use plays a sound');
  const repeated=await Promise.all(tabs.map(({page})=>applyPulse(page,spent)));
  assert.deepEqual(repeated,[[],[]],'unchanged pulses must not replay the sound');

  await Promise.all(tabs.flatMap(({page,id})=>[
   assertPanel(page,placed,id===owner?.28:.94),
   assertPanel(page,natural,id===ally?.28:.94),
  ]));

  await Promise.all(tabs.map(async({page,id})=>{
   await applyPulse(page,{effectPanels:[natural,replacement],panelPlacedUsed:{},panelBuffs:{}});
   await page.waitForFunction(panelId=>
    !window.__game.scene.keys.OnlineTownScene.children.getByName('effect-panel-'+panelId),placed.id);
   await assertPanel(page,replacement,.94);
   await assertPanel(page,natural,id===ally?.28:.94);
  }));
 }
 for(const {errors} of tabs)assert.deepEqual(errors,[]);
 console.log('PASS 5 floors / 2 clients: shared placement, personal dimming, recast cleanup and confirmed sounds.');
} finally {
 await browser.close();
}

async function applyPulse(page,patch){
 return page.evaluate(async patch=>{
  const [{mergeCombatPulse},{panelSoundsForChange}]=await Promise.all([
   import('/src/online/adventure/realtimePulse.ts'),import('/src/online/adventure/panelAudio.ts'),
  ]);
  const scene=window.__game.scene.keys.OnlineTownScene;
  const previous=scene.packet,a=previous.adventure,serverTime=Math.max(Date.now(),(previous.serverTime??0)+1);
  const merged=mergeCombatPulse(previous,{
   roomId:a.id,floor:a.floor,characterId:previous.active.id,hp:previous.active.hp,x:a.x,y:a.y,
   snapshot:{...a.snapshot,...patch},serverTime,clockReceivedAt:performance.now(),clockLatencyMs:0,
   positions:previous.players,
  });
  if(!merged)throw Error('Combat pulse for the visible room was rejected.');
  const sounds=panelSoundsForChange(previous,merged);
  scene.packet=merged;
  scene.syncPlayer();
  scene.drawPlayers();
  return sounds;
 },patch);
}

async function assertPanel(page,panel,alpha){
 await page.waitForFunction(({panel,alpha})=>{
  const scene=window.__game?.scene.keys.OnlineTownScene;
  const image=scene?.children.getByName('effect-panel-'+panel.id);
  return image?.visible&&image.alpha===alpha&&image.x===(panel.x+.5)*48&&image.y===(panel.y+.5)*48&&
   image.texture.key==='effect_panels_v1'&&image.frame.name===panel.kind;
 },{panel,alpha},{timeout:6000});
}
