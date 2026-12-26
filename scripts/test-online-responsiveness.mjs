import fs from 'node:fs/promises';import ts from 'typescript';import assert from 'node:assert/strict';
const transpile=async p=>ts.transpileModule(await fs.readFile(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText.replace(/^import .*;\r?$/gm,'');
const helpers=await transpile('src/online/responsiveness.ts');
const helper=await import('data:text/javascript;base64,'+Buffer.from(helpers).toString('base64'));
const pulseCode=await transpile('src/online/adventure/realtimePulse.ts');
const {mergeCombatPulse,reconcileWorldMetadata}=await import('data:text/javascript;base64,'+Buffer.from(pulseCode).toString('base64'));
import {build} from 'esbuild';
const load=async path=>{
 const result=await build({entryPoints:[path],bundle:true,write:false,platform:'node',format:'esm'});
 return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
};
const {BOSS_CHEST_IDS,bossChestBlocks,CHEST_REACH}=await load('src/online/adventure/chests.ts');
const {startTapAction,advanceTapAction}=await load('src/online/tapActions.ts');
const {walkoverDrop}=await load('src/online/groundLoot.ts');
const {carriedCapacityMessage}=await load('src/online/inventoryCapacity.ts');
const attackNetwork=[],fullNetwork=[],walkNetwork=[];
const fakeAttack=payload=>new Promise(resolve=>attackNetwork.push({payload,resolve}));
const src=(await transpile('src/online/townScene.ts')).replace(/export /g,'').replaceAll('import.meta','({env:{DEV:true}})');
const sounds=[],network=[];class Base{constructor(key){this.sys={settings:{key}};}}class Host extends Base{}class Hud extends Base{}
const host=new Host();const scenes={};host.scene={manager:{keys:{}},get:()=>new Hud(),add:(k,v)=>scenes[k]=v};
const updateRuntime={canInteract:(await load('src/online/townInteractions.ts')).canInteract,...(await load('src/online/seats.ts')),entrySafe:(await load('src/online/adventure/layout.ts')).entrySafe,DEEP_THEMES:(await load('src/online/adventure/deepThemes.ts')).DEEP_THEMES,SURVEYOR_ID:'surveyor',MapAssetCache:class{},isElementalFloor:f=>f>=7&&f<=30,MAX_DUNGEON_FLOOR:30,BOSS_CHEST_IDS,bossChestBlocks,CHEST_REACH,startTapAction,advanceTapAction,walkoverDrop,adventureBgm:()=>''};
const install=new Function('reconcileWorldMetadata','playPanelChanges','bossCinematicLocked','railNow','movementStepMs','TOWN_STEP_MS','Player','predictedWorld','movementAccepted','lootSoundForAction','playTownSound','innInteractionAt','mergeCombatPulse','dungeonAttack','world','dungeonWalk','backgroundRetryDelay',...Object.keys(updateRuntime),src+';return installOnlineScenes;')(reconcileWorldMetadata,()=>{},()=>false,()=>0,(v)=>v??152,150,class {},helper.predictedWorld,helper.movementAccepted,helper.lootSoundForAction,(_s,kind)=>sounds.push(kind),()=>undefined,mergeCombatPulse,fakeAttack,(action,payload)=>new Promise(resolve=>fullNetwork.push({action,payload,resolve})),payload=>new Promise(resolve=>walkNetwork.push({payload,resolve})),()=>320,...Object.values(updateRuntime));install(host,()=>{});
const scene=scenes.OnlineTownScene;scene.preview=true;scene.registry={get:()=>((action,payload)=>new Promise((resolve,reject)=>network.push({action,payload,resolve,reject})))};scene.syncPlayer=()=>{};scene.drawPlayers=()=>{const p=scene.packet.players[0];scene.player.x=p.x;scene.player.y=p.y;};scene.log=()=>{};scene.tweens={killTweensOf:()=>{}};scene.time={now:0};scene.scene={};
const state=(x,y=10)=>({active:{id:'self',inventory:{potion:3}},players:[{character_id:'self',x,y,dir:'right'}],messages:[],characters:[],superAccount:false});
scene.packet=state(5);scene.confirmedPacket=scene.packet;scene.drawPlayers();
const movement=scene.queueMove(6,10);assert.equal(scene.player.x,6,'draw before network resolves');assert.equal(network.length,1);
await scene.queueMove(7,10);await scene.queueMove(8,10);await scene.queueMove(9,10);assert.equal(scene.player.x,8,'bounded to three unconfirmed steps');assert.equal(network.length,1,'only one authoritative move in flight');
network[0].resolve(state(6));await new Promise(r=>setTimeout(r,165));assert.equal(scene.player.x,8,'old ACK cannot rewind prediction');assert.deepEqual(network[1].payload,{x:7,y:10});network[1].resolve(state(7));await new Promise(r=>setTimeout(r,165));network[2].resolve(state(8));await movement;assert.equal(scene.player.x,8);assert.equal(scene.requestBusy,false);assert.equal(scene.moveSending,false);
scene.lastMoveSent=0;let blocked=scene.queueMove(9,10);await scene.queueMove(10,10);network[3].resolve(state(8));await blocked;assert.equal(scene.player.x,8,'blocked move reconciles to authoritative cell');assert.equal(network.length,4,'dependent predictions discarded');
scene.lastMoveSent=0;let failed=scene.queueMove(9,10);network[4].reject(Error('offline'));await failed;assert.equal(scene.player.x,8,'network error rolls back');assert.equal(scene.moveQueue.length,0);assert.equal(scene.requestBusy,false);
let pickup=scene.action('pickup_item',{drop_id:'drop'});network[5].resolve(state(8));await pickup;assert.deepEqual(sounds,['pickup']);let drop=scene.action('drop_equipment',{});network[6].reject(Error('no item'));await assert.rejects(()=>drop);assert.deepEqual(sounds,['pickup'],'failed action is silent');drop=scene.action('drop_gold',{});network[7].resolve(state(8));await drop;assert.deepEqual(sounds,['pickup','drop']);
scene.lastMoveSent=0;const retry=scene.queueMove(9,10);network[8].reject(Error('移動が速すぎます。'));await new Promise(r=>setTimeout(r,170));assert.deepEqual(network[9].payload,{x:9,y:10});network[9].resolve(state(9));await retry;assert.equal(scene.player.x,9,'cooldown retry retains prediction');
assert.equal(helper.lootSoundForAction('poll'),undefined);const before=state(8),after=state(8);after.active.inventory.potion=4;assert.equal(helper.lootSoundForAction('interact',before,after),'pickup');assert.equal(helper.lootSoundForAction('poll',before,after),undefined);console.log('PASS: immediate movement, bounded prediction, sequential RPC, stale ACK protection, collision reconciliation, error rollback, successful loot-only sounds.');
scene.preview=false;
const inDungeon={...state(8),serverTime:100,adventure:{id:'room',inside:true,floor:2,x:8,y:10,snapshot:{enemies:[],events:[],messages:[]}}};
scene.packet=scene.confirmedPacket=inDungeon;
scene.lastWorldSnapshotAt=performance.now();
const checkpoint=scene.lastWorldSnapshotAt;
let attack=scene.action('attack',{dir:'up'});
assert.deepEqual(attackNetwork[0].payload,{dir:'up'});
attackNetwork[0].resolve({compactAttack:{roomId:'room',floor:2,characterId:'self',hp:91,x:8,y:10,serverTime:101,
 positions:[{character_id:'self',x:8,y:10,dir:'up'}],snapshot:{enemies:[],events:[{id:1,damage:12}],messages:[]}},
 clockReceivedAt:250,clockLatencyMs:50});
await attack;
assert.equal(scene.packet.active.hp,91);
assert.equal(scene.packet.trainingHits[0].id,1);
assert.deepEqual(scene.packet.active.inventory,{potion:3},'a compact ACK must retain inventory');
assert.equal(scene.lastWorldSnapshotAt,checkpoint,'compact ACKs leave the periodic metadata refresh eligible');
attack=scene.action('attack',{dir:'down'});
const olderServerState={...inDungeon,serverTime:102,active:{...inDungeon.active,hp:86}};
attackNetwork[1].resolve(olderServerState);
await attack;
assert.equal(scene.packet.active.hp,86);
assert.ok(scene.lastWorldSnapshotAt>0);
console.log('PASS compact attack acknowledgement and fallback to the previous full response');
scene.lastWorldSnapshotAt=performance.now()-5000;
attack=scene.action('attack',{dir:'right'});
await Promise.resolve(); // optional session poll resolves before fallback RPC
assert.deepEqual([fullNetwork[0].action,fullNetwork[0].payload],['attack',{dir:'right'}]);
fullNetwork[0].resolve({...olderServerState,serverTime:103});
await attack;
assert.equal(attackNetwork.length,2,'a sustained burst still periodically requests full metadata');

globalThis.document={hidden:false};
const restarts=[],stoppedTweens=[];
scene.scene={restart:entry=>restarts.push(entry)};
scene.tweens={killTweensOf:anchor=>stoppedTweens.push(anchor)};
const actor={anchor:{},queue:[{x:9,y:10}],stepping:true,stepTarget:{x:9,y:10},movingUntil:99};
scene.actors.set('self',actor);
const warpPacket=(floor,bossWarpRevision,x,y,serverTime)=>({
 ...inDungeon,serverTime,
 players:[{character_id:'self',x,y,dir:'up'},{character_id:'friend',name:'Friend',x:x+1,y,dir:'up'}],
 adventure:{...inDungeon.adventure,floor,bossWarpRevision,x,y},
});
const warpPulse=packet=>({
 roomId:packet.adventure.id,floor:packet.adventure.floor,bossWarpRevision:packet.adventure.bossWarpRevision,
 characterId:'self',x:packet.adventure.x,y:packet.adventure.y,hp:95,serverTime:packet.serverTime,
 clockReceivedAt:0,clockLatencyMs:0,positions:packet.players,snapshot:packet.adventure.snapshot,
});
const sameFloorWarp=warpPacket(2,1,32,16,120);
scene.destination={x:12,y:10};
const walkingDuringWarp=scene.queueMove(9,10);
await scene.queueMove(10,10);
assert.equal(walkNetwork[0].payload.bossWarpRevision,0);
walkNetwork[0].resolve({...warpPulse(sameFloorWarp),ack:{sequence:1,accepted:0,route:[],stopped:true,retryAfterMs:0}});
await walkingDuringWarp;
assert.deepEqual(scene.moveQueue,[]);
assert.equal(scene.destination,undefined);
assert.equal(scene.moveSending,false);
assert.equal(actor.stepping,false);
assert.deepEqual(actor.queue,[]);
assert.deepEqual(stoppedTweens,[actor.anchor]);
assert.equal(fullNetwork.length,2,'one immediate full sync after walk revision changes');
assert.equal(fullNetwork[1].action,'poll');
scene.noticeBossWarp(warpPulse(sameFloorWarp));
assert.equal(fullNetwork.length,2,'a duplicate signal does not add a second request');
await scene.queueMove(11,10);
assert.equal(walkNetwork.length,1,'forced transfer pauses further old-route movement');
fullNetwork[1].resolve(warpPacket(2,0,10,10,122));
await new Promise(resolve=>setImmediate(resolve));
assert.equal(restarts.length,0,'a stale full response cannot complete the warp even with a later timestamp');
scene.pendingBossWarp.retryAt=0;
const retryWarp=scene.refreshBossWarp();
fullNetwork[2].resolve(sameFloorWarp);
await retryWarp;
assert.equal(restarts[0].state,sameFloorWarp);
assert.equal(restarts[0].state.players[1].name,'Friend');
assert.equal(mergeCombatPulse(sameFloorWarp,warpPulse(warpPacket(2,0,10,10,199))),undefined);
assert.equal(reconcileWorldMetadata(warpPacket(1,0,10,10,199),sameFloorWarp),sameFloorWarp);
{
 const waiting={...sameFloorWarp,serverTime:200,active:{...sameFloorWarp.active,skillStepsRemaining:6,masteryReady:{heal:7000},panelSkillReadyAt:9000}};
 const ready={...waiting,serverTime:210,active:{...waiting.active,skillStepsRemaining:0,masteryReady:{},panelSkillReadyAt:0}};
 for(const merged of [reconcileWorldMetadata(ready,waiting),reconcileWorldMetadata(waiting,ready)]){
  assert.equal(merged.active.panelSkillReadyAt,0);
  assert.deepEqual(merged.active.masteryReady,{});
  assert.equal(merged.active.skillStepsRemaining,0);
 }
 const sparse={...ready,active:{...ready.active,panelSkillReadyAt:undefined,masteryReady:undefined}};
 assert.equal(reconcileWorldMetadata(sparse,waiting).active.panelSkillReadyAt,9000);
 assert.deepEqual(reconcileWorldMetadata(sparse,waiting).active.masteryReady,{heal:7000});
}

scene.pendingBossWarp=undefined;
scene.transitioning=false;
scene.packet=scene.confirmedPacket=sameFloorWarp;
const otherFloorWarp=warpPacket(4,2,41,13,140);
assert.equal(scene.noticeBossWarp(warpPulse(otherFloorWarp)),true);
assert.equal(fullNetwork[3].action,'poll','idle combat synchronization notices a cross-floor teleport');
fullNetwork[3].resolve(otherFloorWarp);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(restarts.length,2);
assert.equal(restarts[1].state,otherFloorWarp);
assert.equal(scene.confirmedPacket.adventure.floor,4);
console.log('PASS same-floor moving and cross-floor idle boss transfers, stale ACK rejection, and one full resync per warp');

scene.pendingBossWarp=undefined;
scene.transitioning=false;
scene.actors.clear();
scene.hud={overlayMode:'none'};
scene.musicName='';
scene.updateCursorTile=()=>{};
scene.tryHousingCell=()=>false;
scene.canAttack=()=>false;
const chest={id:'vesper_reward',x:9,y:10,eligible:true,opened:false,rewardPending:true};
scene.packet=scene.confirmedPacket={
 ...inDungeon,
 adventure:{...inDungeon.adventure,floor:1,snapshot:{...inDungeon.adventure.snapshot,bossChest:chest}},
};
Object.defineProperty(scene,'adventureProps',{value:[]});
scene.adventureView={chestAt:(x,y)=>x===9&&y===10?chest.id:undefined,update:()=>{}};
scene.drawPlayers();
const denials=[];
scene.log=message=>denials.push(message);
const interactionRequests=[];
scene.action=async(action,payload)=>{
 interactionRequests.push({action,payload});
 throw Error('装備がいっぱいです。空きを作るとダイヤの宝箱を開けられます。');
};
let direction='right';
scene.movementKeys={fresh:()=>false,take:()=>direction,direction:()=>direction};
for(let frame=200;frame<=1400;frame+=200){
 scene.update(frame);
 await new Promise(resolve=>setImmediate(resolve));
}
assert.deepEqual(interactionRequests,[{action:'interact',payload:{id:chest.id}}],'held input sends one attempt at a full chest');
assert.equal(denials.length,1);
scene.tapAdventure(chest.id);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(interactionRequests.length,2,'an explicit chest tap can retry while direction is still held');
direction=null;
scene.update(1401);
scene.touchDir='right';
scene.update(1600);
await new Promise(resolve=>setImmediate(resolve));
scene.update(1800);
assert.equal(interactionRequests.length,3,'releasing direction rearms one attempt, including touch input');

const inventory={potion:300,invis:98},equipment={weapon:Array(149).fill('w_iron_dagger'),armor:['leather']};
assert.match(carriedCapacityMessage({inventory,equipment}),/装備がいっぱい/);
assert.match(carriedCapacityMessage({inventory,equipment},'potion'),/300/);
assert.equal(carriedCapacityMessage({inventory,equipment},'invis'),undefined,'full equipment does not block buying a consumable with space');
equipment.armor.pop();
assert.equal(carriedCapacityMessage({inventory,equipment}),undefined,'selling one piece rearms gacha and equipment purchase');
console.log('PASS held chest denial stops repeated RPCs, explicit tap and fresh touch retry, and shopping capacity guards');
