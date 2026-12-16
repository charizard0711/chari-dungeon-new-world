import fs from 'node:fs/promises';import ts from 'typescript';import assert from 'node:assert/strict';
const compile=async p=>ts.transpileModule(await fs.readFile(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText.replace(/^import .*;\r?$/gm,'');const moduleOf=async p=>import('data:text/javascript;base64,'+Buffer.from(await compile(p)).toString('base64'));const helpers=await moduleOf('src/online/responsiveness.ts'),pulse=await moduleOf('src/online/adventure/realtimePulse.ts');const src=(await compile('src/online/townScene.ts')).replace(/export /g,'').replaceAll('import.meta','({env:{DEV:false}})');
const requests=[],errors=[],scenes={};class Base{constructor(key){this.sys={settings:{key}};}}class Host extends Base{}class Hud extends Base{}const host=new Host();host.scene={get:()=>new Hud(),manager:{keys:{}},add:(k,v)=>scenes[k]=v};const install=new Function('world','dungeonWalk','mergeCombatPulse','reconcileWorldMetadata','movementStepMs','TOWN_STEP_MS','Player','predictedWorld','movementAccepted','lootSoundForAction','playTownSound','bossCinematicLocked','railNow','playPanelChanges','innInteractionAt','class MapAssetCache {} const isElementalFloor=f=>f>=7&&f<=30; '+src+';return installOnlineScenes;')((action,payload)=>Promise.resolve(state(scene.player.x,80)),(payload,shouldPause)=>new Promise((resolve,reject)=>requests.push({payload,shouldPause,resolve,reject})),pulse.mergeCombatPulse,pulse.reconcileWorldMetadata,v=>v??152,152,class{},helpers.predictedWorld,helpers.movementAccepted,helpers.lootSoundForAction,()=>{},()=>false,()=>0,()=>{},()=>{});install(host,()=>{});
const scene=scenes.OnlineTownScene,draws=[];scene.preview=false;scene.syncPlayer=()=>{};scene.drawPlayers=(steps=[])=>{scene.player.x=scene.packet.players[0].x;draws.push({x:scene.player.x,steps});};scene.log=s=>errors.push(s);scene.tweens={killTweensOf:()=>{}};
const state=(x,t=10)=>({serverTime:t,active:{id:'self',hp:100,inventory:{potion:3}},players:[{character_id:'self',name:'Self',weapon:'bow',x,y:10,dir:'right'}],messages:['keep'],characters:[],superAccount:false,adventure:{inside:true,id:'room',floor:1,x,y:10,snapshot:{enemies:[]}}});const reply=(x,accepted,t,stopped=false)=>({roomId:'room',floor:1,characterId:'self',hp:90,x,y:10,snapshot:{enemies:[]},positions:[{character_id:'self',x,y:10,dir:'right'}],serverTime:t,ack:{sequence:1,accepted,stopped,retryAfterMs:0}});
scene.packet=scene.confirmedPacket=state(0);scene.drawPlayers();const moving=scene.queueMove(1,10);for(let x=2;x<=6;x++)await scene.queueMove(x,10);
assert.equal(scene.player.x,0,'unconfirmed squares never become the visible position');
assert.equal(scene.walkOrigin.x,6,'input can still buffer from the last requested step');
assert.equal(scene.requestBusy,false);assert.equal(requests.length,1);
requests[0].resolve(reply(1,1,20));await new Promise(r=>setTimeout(r,0));
assert.deepEqual(requests[1].payload.steps,[{x:2,y:10},{x:3,y:10},{x:4,y:10}]);assert.equal(scene.player.x,1);
assert.equal(scene.packet.active.hp,90);assert.equal(scene.packet.players[0].weapon,'bow');
requests[1].resolve(reply(3,2,30));await new Promise(r=>setTimeout(r,0));
assert.deepEqual(draws.at(-1).steps,[{x:2,y:10},{x:3,y:10}]);
assert.deepEqual(requests[2].payload.steps,[{x:4,y:10},{x:5,y:10},{x:6,y:10}]);
requests[2].resolve(reply(4,1,40,true));await moving;
assert.deepEqual(draws.map(d=>d.x),[0,1,3,4],'partial collision displays the accepted route without reversing');
assert.equal(scene.moveQueue.length,0);assert(!scene.moveSending);assert.equal(errors.length,0);
const blocked=scene.queueMove(5,10);requests.at(-1).resolve(reply(4,0,41,true));await blocked;
assert.deepEqual(draws.at(-1),{x:4,steps:[]},'same-square collision stays on the starting tile');
const metadata=state(1,15);metadata.active.inventory.potion=7;const merged=pulse.reconcileWorldMetadata(metadata,scene.confirmedPacket);assert.equal(merged.active.inventory.potion,7);assert.equal(merged.active.hp,90);assert.equal(merged.players[0].x,4);assert.equal(merged.adventure.x,4);
scene.packet=scene.confirmedPacket=state(4,50);const failed=scene.queueMove(5,10);requests.at(-1).reject(Error('offline'));await failed;assert.equal(scene.player.x,4);assert(!scene.moveSending);assert.equal(scene.motionSequence,0);assert(errors.length);
scene.packet=scene.confirmedPacket=state(4,60);const drainMove=scene.queueMove(5,10);await scene.queueMove(6,10);const interaction=scene.action('wait');assert(scene.motionPause);await scene.queueMove(7,10);assert.equal(scene.player.x,4);requests.at(-1).resolve(reply(5,1,65));await drainMove;await interaction;assert.equal(scene.player.x,5,'interaction drains only the in-flight batch and discards unsent steps');assert(!scene.motionPause);
console.log('PASS fast movement queue: input batching, accepted route animation, collision without rewind, metadata ordering and failure recovery');

const cancelled=scene.queueMove(6,10);
const attempt=requests.at(-1);
await scene.queueMove(7,10);
const foreground=scene.action('wait');
assert.equal(attempt.shouldPause(),true);
attempt.resolve(undefined);
await cancelled;
await foreground;
assert.equal(scene.player.x,5,'deferral does not move the player');
assert.deepEqual(scene.moveQueue,[],'foreground action discards the cancelled input');
assert.equal(scene.motionSequence,attempt.payload.sequence-1,'a deferred request has no sequence ACK');
const fresh=scene.queueMove(6,10);
assert.equal(requests.at(-1).payload.sequence,attempt.payload.sequence,'fresh intent may reuse the uncommitted sequence');
requests.at(-1).resolve(reply(6,1,90));
await fresh;
assert.equal(scene.player.x,6);
assert.equal(scene.motionSequence,attempt.payload.sequence);

for(const direction of [null,'left']){
 const previous=requests.length;
 scene.movementKeys={direction:()=>direction};
 const step=scene.queueMove(scene.player.x+1,10,'right');
 await scene.queueMove(scene.player.x+2,10,'right',true);
 requests.at(-1).resolve(reply(scene.player.x+1,1,100+previous));
 await step;
 assert.equal(requests.length,previous+1,'release or turn cancels the unsent held step');
 assert.equal(scene.moveQueue.length,0);
}
const walkSource=(await compile('src/online/adventure/motion.ts')).replaceAll('export ','');
function mockedWalk(){
 const sent=[],sleeping=[];
 const online={rpc:(name,{payload})=>({abortSignal:()=>new Promise((resolve,reject)=>{
  assert.equal(name,'online_dungeon_walk');
  sent.push({payload,resolve,reject});
 })})};
 const walk=new Function('online','boundedRequest','recordRequest','setTimeout',walkSource+';return dungeonWalk;')(
  online,run=>run(new AbortController().signal),()=>{},wake=>sleeping.push(wake),
 );
 return {walk,sent,sleeping};
}
const noCommit={data:{deferred:true,ack:{retryAfterMs:120}}};
const accepted={data:reply(7,1,100)};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const payload={session:'mock',sequence:3,roomId:'room',floor:1,steps:[{x:7,y:10}]};

{
 const {walk,sent,sleeping}=mockedWalk();
 const call=walk(payload,()=>true);
 assert.equal(sent.length,1,'foreground flag does not interrupt a potentially committing attempt');
 sent[0].resolve(noCommit);
 assert.equal(await call,undefined);
 assert.equal(sent.length,1,'the definitively deferred attempt is not retried while foreground waits');
 assert.deepEqual(sleeping,[]);
}
{
 const {walk,sent,sleeping}=mockedWalk();
 let paused=false;
 const call=walk(payload,()=>paused);
 sent[0].resolve(noCommit);
 await flush();
 assert.equal(sleeping.length,1);
 paused=true;
 sleeping.shift()();
 assert.equal(await call,undefined);
 assert.equal(sent.length,1,'new foreground input during the retry delay also prevents a request');
}
{
 const {walk,sent}=mockedWalk();
 const call=walk(payload,()=>true);
 sent[0].resolve(accepted);
 assert.equal((await call).ack.accepted,1,'a real in-flight ACK is still applied');
}
{
 const {walk,sent,sleeping}=mockedWalk();
 const call=walk(payload,()=>true);
 sent[0].reject(new Error('network timeout may have committed'));
 await flush();
 assert.equal(sent.length,1,'uncertain transport errors back off first');
 sleeping.shift()();
 await flush();
 sent[1].resolve(noCommit);
 await flush();
 sleeping.shift()();
 await flush();
 assert.deepEqual(sent.map(r=>r.payload),[payload,payload,payload],'a later deferral cannot discard an uncertain mutation receipt');
 sent[2].resolve(accepted);
 assert.equal((await call).ack.accepted,1);
}
console.log('PASS deferred movement yields to explicit actions without skipping a sequence or losing uncertain/accepted receipts');
