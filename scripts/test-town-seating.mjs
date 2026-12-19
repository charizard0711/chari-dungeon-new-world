import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './seats'; export * from './townPointer'; export * from './tapActions'; export {plazaSolid} from './townMode'; export {lagoonBlocked} from './aquabelle'; export {townPath} from './gridPath';",resolveDir:'src/online'},bundle:true,format:'esm',write:false});
const h=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
assert.equal(h.townSeats('public').length,8);
assert.equal(h.townSeats('aqua').length,5);
assert.equal(h.townSeats('garden').length,20,'all garden benches, including the outer promenades');
for(const [mode,blocked] of [['public',h.plazaSolid],['aqua',h.lagoonBlocked]]){
 for(const seat of h.townSeats(mode)){
  assert(blocked(seat.x,seat.y),'furniture remains solid');
  assert(!blocked(seat.standX,seat.standY),`${seat.id}: accessible approach`);
  assert(h.townPath({x:12,y:16},{x:seat.standX,y:seat.standY},[],blocked).length,`${seat.id}: route`);
  assert.equal(h.seatAtCell(h.townSeats(mode),seat.x,seat.y)?.id,seat.id);
  assert(seat.cushionX>=seat.bounds.left&&seat.cushionX<seat.bounds.right);
  assert(seat.cushionY>=seat.bounds.top&&seat.cushionY<seat.bounds.bottom);
 }
}
assert.equal(h.seatAtPoint(h.townSeats('public'),6.6,13.8)?.x,6,'the visible backrest above the logical row is clickable');
assert.equal(h.seatAtPoint(h.townSeats('aqua'),19.3,14.2)?.x,19);
assert(h.houseSeats({width:12,height:12,tier:6}).length>=4);
const barrel={x:12,y:20},blocked=(x,y)=>x===barrel.x&&y===barrel.y;
assert(!h.townArtClaimsClick(true,{x:11,y:19},blocked,()=>false),'barrel artwork never consumes adjacent north-west ground');
assert(h.townArtClaimsClick(true,barrel,blocked,()=>false),'primary click on the barrel cell still interacts');
assert(h.townArtClaimsClick(false,{x:11,y:19},blocked,()=>false),'right-click keeps artwork targeting');

// Exercise the real scene handlers, without loading Phaser or contacting a server.
const compile=async p=>ts.transpileModule(await fs.readFile(p,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText.replace(/^import .*;\r?$/gm,'');
const src=(await compile('src/online/townScene.ts')).replace(/export /g,'').replaceAll('import.meta','({env:{DEV:false}})');
class Base{constructor(key){this.sys={settings:{key}}}}class Host extends Base{}class Hud extends Base{}
const host=new Host(),scenes={};host.scene={get:()=>new Hud(),manager:{keys:{}},add:(key,value)=>scenes[key]=value};
const setup=new Function('h',`const {townSeats,houseSeats,seatAtCell,seatAtPoint,seatBodyPosition,townArtClaimsClick,startTapAction,advanceTapAction,townPath,isPrimaryAction}=h;
 const TOWN_STEP_MS=152,TILE=48,publicPlaza=true,aqua=true,TRAINING_TARGET={x:12,y:20};
 class Player {} class MapAssetCache {}
 const document={activeElement:null};
 const movementStepMs=()=>152,bossCinematicLocked=()=>false,railNow=()=>0,walkoverDrop=()=>undefined;
 const innInteractionAt=()=>undefined,interactionAt=()=>undefined;
 ${src};return installOnlineScenes;`)(h);
setup(host,()=>{});
const s=scenes.OnlineTownScene;
s.packet={active:{id:'self'},players:[{character_id:'self',x:6,y:15}],drops:[]};s.player={x:6,y:15};
s.hud={overlayMode:'none'};s.busy=false;s.preview=true;s.time={now:1000};s.generation=3;
s.blocked=h.plazaSolid;s.enemyAt=()=>undefined;s.log=message=>{s.lastNotice=message};s.pickUpSideGem=()=>false;
s.cameras={main:{getWorldPoint:(x,y)=>({x,y})}};
assert(s.tapBenchAtPoint(6.6,14.6));
assert.equal(s.bench.seat.id,'public:6:14:0');
assert.deepEqual({x:s.player.x,y:s.player.y},{x:6,y:15},'sitting never teleports the authoritative cell into furniture');
s.tapBenchAtPoint(6.6,14.6);assert.equal(s.bench,undefined,'click again stands up');
let key='up';s.movementKeys={direction:()=>key,fresh:()=>true,take:()=>key,clear:()=>{key=null}};
s.updateMovement(2000,0);
assert.equal(s.bench.seat.id,'public:6:14:0','walking into the bench sits down');
key='up';s.updateMovement(2300,0);assert(s.bench,'holding toward the seat must not toggle standing');
s.bench=undefined;s.packet.players.push({character_id:'other',x:6,y:15});
assert(s.tapBenchAtPoint(6.6,14.6));assert.equal(s.bench,undefined);assert(s.lastNotice.includes('使用中'));
s.packet.players.pop();s.player={x:6,y:17};s.pathStep=(x,y)=>h.townPath(s.player,{x,y},[],s.blocked).length?'up':null;
assert(s.tapBenchAtPoint(6.6,14.6));assert.deepEqual(s.destination,{x:6,y:15});assert(!s.bench);
s.player={x:6,y:15};s.destination=undefined;h.advanceTapAction(s);assert(s.bench,'arrival starts sitting');
assert(!s.acceptsTownArtClick({x:11.5*48,y:19.5*48,leftButtonDown:()=>true}));
s.packet.house={village:true,width:8,height:7};s.player={x:4,y:4};s.packet.players.push({character_id:'guest',x:4,y:5});
let exited=false;s.action=async action=>{exited=action==='house_exit'};
s.approachHouse('exit');assert(exited,'a visitor standing at the door must not prevent leaving the house');
console.log('PASS: all public/water-town seats reachable, all garden benches, house chairs/sofas, backrest clicking, occupied seats, keyboard entry, click approach, stand-up toggle and oversized-art ground clicks');
