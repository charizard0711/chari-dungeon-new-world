import {spellCue} from '../zeroAudio';
import type Phaser from 'phaser';
import {playSignature} from './arcBurst';
import type {AdventureEnemy,AdventureSnapshot} from './types';
import {preloadCardinalMobs} from './mobCardinalArt';
import {MAGMA_FLOOR,inMagmaArena} from './magmaLayout';
import {actionSoundVolume} from '../actionAudio';
import {IGNION_LAND, IGNION_DEFEAT_MS, ignionCeremony} from './ignion';
import {Audio} from '../../audio/manager';
import {mountMagmaTechniqueEffects,preloadMagmaTechniqueEffects,prepareMagmaStrike,type MagmaStrike} from './magmaTechniqueEffects';
import {drawDeepBossCeremony,drawDeepBossMotion,preloadDeepBossMotion,releaseDeepBossMotion,type BossMotionCue} from './deepBossMotion';
import {BOSS_PRESENTATION_DEPTH} from './bossPresentation';

const T = 48;
const ASSET_DIR = 'assets/online/magma-enemies-v1/';
const ASSETS = ['dragon-front','dragon-side','dragon-back','dragon-breath','dragon-roar','dragon-fall',
 'ember-slime','salamander','cinder-wraith','sentinel'] as const;
const dragonId = 'magma_dragon';
const clamp = (v:number) => Math.max(0,Math.min(1,v));

export function preloadMagmaCombat(scene: Phaser.Scene) {
 preloadCardinalMobs(scene,3);
 for (const name of ASSETS) {
  const key = 'magma-' + name;
  if (!scene.textures.exists(key)) scene.load.image(key, ASSET_DIR + name + '.webp');
 }
 preloadMagmaTechniqueEffects(scene);
 preloadDeepBossMotion(scene,'magma-dragon');
}

export function magmaEnemyTexture(enemy: Pick<AdventureEnemy,'key'|'id'|'elite'|'boss'>) {
 if (enemy.id===dragonId||enemy.boss) return 'magma-dragon-front';
 if (enemy.elite||/sentinel|warden/.test(enemy.key)) return 'magma-sentinel';
 if (/salamander|lizard|magma_wolf/.test(enemy.key)) return 'magma-salamander';
 if (/wraith|spirit|wisp|bat/.test(enemy.key)) return 'magma-cinder-wraith';
 return 'magma-ember-slime';
}

type Unit = {
 root: Phaser.GameObjects.Container; body: Phaser.GameObjects.Image; size:number;
 moving:boolean; dir:string; strideAt:number; stepDuration:number; swingAt:number; hitUntil:number;
};
type Warning = AdventureSnapshot['telegraphs'][number];

export function updateMagmaEnemy(unit:Unit,enemy:AdventureEnemy,warning:BossMotionCue|undefined,time:number,serverTime?:number) {
 const dragon = enemy.id === dragonId;
 if(dragon&&drawDeepBossMotion(unit,'magma-dragon',time,serverTime,warning)){
  const age=(serverTime??0)-((enemy as AdventureEnemy & {collapseAt?:number}).collapseAt??-Infinity);
  if(age>=660&&age<5000&&time>=unit.hitUntil){
   const rest=Math.min(1,(age-660)/400,(5000-age)/440);
   unit.body.setY(unit.body.y+10*rest).setTint(0xa3cfed);
  }
  return;
 }
 const age = time - unit.swingAt;
 const attack = age >= 0 && age < 420 ? Math.sin(Math.PI * age / 420) : 0;
 const stride = unit.moving ? Math.PI * 2 * (time - unit.strideAt) / unit.stepDuration : time * .004;
 const moveWave = Math.sin(stride);
 const facing = dragon ? warning?.dir??unit.dir : unit.dir;
 const horizontal = facing === 'left' || facing === 'right';
 let pose = magmaEnemyTexture(enemy);
 if (dragon) {
  if (warning?.pattern===0) pose = horizontal?'magma-dragon-breath':facing==='up'?'magma-dragon-back':'magma-dragon-front';
  else if (attack>.35&&horizontal) pose = 'magma-dragon-breath';
  else if (warning||attack>.65&&!horizontal) pose = 'magma-dragon-roar';
  else if (horizontal) pose = 'magma-dragon-side';
  else if (facing==='up') pose = 'magma-dragon-back';
 }
 if (unit.body.texture.key !== pose) unit.body.setTexture(pose);
 unit.body.setFlipX(facing === 'right');
 const height = unit.size * (1 + moveWave * (dragon ? .022 : .045) + attack * .04);
 unit.body.setDisplaySize(height * unit.body.width / Math.max(1,unit.body.height),height);
 if (unit.hitUntil >= time) return;
 const hop = Math.abs(moveWave) * (unit.moving ? dragon ? 5 : 7 : 1.5);
 unit.body.setPosition(horizontal ? attack * (unit.dir==='left'?-5:5) : 0,-hop)
  .setAngle(moveWave * (unit.moving ? 2.8 : .5));
 if (warning && dragon) unit.body.setTint(0xffcb86);
 else unit.body.clearTint();
}

export function mountMagmaCombat(scene:any) {
 const gfx:Phaser.GameObjects.Graphics = scene.add.graphics().setDepth(103).setName('magma-combat-effects');
 const ceremony:Phaser.GameObjects.Image = scene.add.image(0,0,'magma-dragon-roar')
  .setOrigin(.5,.93).setDepth(BOSS_PRESENTATION_DEPTH).setVisible(false).setName('magma-dragon-ceremony');
 const strikes:(MagmaStrike & {pose?:BossMotionCue})[] = [];
 const effects=mountMagmaTechniqueEffects(scene,gfx);
 let nextMeteor:MagmaStrike|undefined;
 let lastPaint=-Infinity,painted=false;
 let landed=false;
 let seenPhase:string|undefined, seenAt:number|undefined, lastSound=-Infinity, defeatStart=-1, finished=false;

 function sound(name:'dynamite'|'elementFire'|'seal') {
  if (actionSoundVolume(scene)<=0||scene.time.now-lastSound<220) return;
  lastSound=scene.time.now;
  if(name==='elementFire'&&spellCue(scene,'fire'))return;
  void Audio.playSe(name);
 }

 function prepare(warn:Warning,origin?:{x:number;y:number}) {
  const tiles=warn.tiles.filter(p=>Math.max(Math.abs(p.x-scene.player.x),Math.abs(p.y-scene.player.y))<=11);
  if(!tiles.length)return;
  const center=warn.originX!==undefined&&warn.originY!==undefined?{x:warn.originX,y:warn.originY}:origin??tiles[0];
  return prepareMagmaStrike(warn,scene.time.now,tiles,center);
 }

 function area(warn:Warning,origin?:{x:number;y:number}) {
  const meteor=warn.source===dragonId&&warn.pattern===2;
  const sameCast=meteor&&nextMeteor&&nextMeteor.warn.resolvesAt===warn.resolvesAt&&nextMeteor.warn.id===warn.id;
  const strike=sameCast?nextMeteor:prepare(warn,origin);
  if(!strike)return;
  if(strikes.length>=3) strikes.shift();
  const start=scene.time.now;
  strikes.push({...strike,start,pose:warn.source===dragonId?{...warn,resolved:true,poseImpactAt:start}:undefined});
  if(sameCast)nextMeteor=undefined;
  lastPaint=-Infinity;
  if(warn.source===dragonId&&warn.pattern===0&&playSignature(scene,3,actionSoundVolume(scene)))return;
  sound(warn.source===dragonId&&warn.pattern!==0?'dynamite':'elementFire');
 }

 function drawStrike(strike:MagmaStrike,age:number,canSee:(x:number,y:number)=>boolean) {
  if(strike.warn.source===dragonId&&strike.warn.pattern===3){
   for(const {x,y} of strike.tiles){
    if(!canSee(x,y))continue;
    const t=(age-((x*19+y*31)%197))/560;
    if(t<0||t>1)continue;
    const a=Math.sin(Math.PI*t);
    gfx.fillStyle(0xff400a,.54*a).fillRect(x*T,y*T,T,T);
    if((x+y)%3===0)effects.plume(x*T+24,y*T+34,57,129,a,age,x+y);
   }
   return;
  }
  if(strike.warn.source===dragonId){
   effects.draw(strike,age,canSee);
   return;
  }
  const life=1-clamp(age/465);
  for(const tile of strike.tiles){
   if(!canSee(tile.x,tile.y))continue;
   const x=(tile.x+.5)*T,y=(tile.y+.5)*T;
   gfx.fillStyle(0xea5024,.28*life).fillEllipse(x,y+5,38,18);
   effects.plume(x,y+8,43,61,life*.89,age,tile.x%5);
  }
 }

 function update(state:AdventureSnapshot,now:number,canSee:(x:number,y:number)=>boolean,canSeeBody=canSee) {
  const {bossEncounter}=state,phase=bossEncounter?.phase,stamp=bossEncounter?.at;
  if(phase!==seenPhase||stamp!==seenAt){
   landed=false;seenPhase=phase;seenAt=stamp;defeatStart=-1;finished=false;
  }
  const inside=inMagmaArena(scene.player.x,scene.player.y);
  const live=scene.time.now;
  const incoming=inside&&phase==='battle'?state.telegraphs.find(warn=>warn.source===dragonId&&warn.pattern===2&&
   warn.resolvesAt!==undefined&&now>=warn.resolvesAt-410&&now<warn.resolvesAt):undefined;
  if(incoming&&(nextMeteor?.warn.id!==incoming.id||nextMeteor?.warn.resolvesAt!==incoming.resolvesAt)){
   nextMeteor=prepare(incoming);
  }else if(!incoming){
   nextMeteor=undefined;
  }
  const collapse=inside&&state.telegraphs.some(w=>w.source===dragonId&&w.pattern===3&&(w.resolvesAt??0)>now);
  const cooling=state.enemies.find(e=>e.id==='magma_sentinel'&&e.hp>0&&
   ((e as AdventureEnemy & {quenchedUntil?:number}).quenchedUntil??0)>now&&canSee(e.x,e.y));
  const active=cooling||collapse||strikes.length>0||!!nextMeteor||inside&&(phase==='opening'||phase==='cleared'&&!finished);
  const paint=active&&live-lastPaint>=32;
  if(paint){gfx.clear();effects.begin();lastPaint=live;painted=true;}
  else if(!active&&painted){gfx.clear();effects.begin();effects.end();painted=false;}
  if(paint&&nextMeteor)effects.draw(nextMeteor,now-nextMeteor.warn.resolvesAt!,canSee);
  if(paint&&cooling){
   const x=(cooling.x+.5)*T,y=(cooling.y+.8)*T;
   gfx.lineStyle(2,0x8af9ff,.85).strokeEllipse(x,y,65,24);
   for(let i=0;i<9;i++){
    const t=(i/9+live/1050)%1;
    gfx.fillStyle(0x95edff,Math.sin(t*Math.PI)*.7).fillCircle(x+24*Math.cos(i*4),y-74*t,2+4*t);
   }
  }
  if(paint&&collapse)for(const x of [34,50]){
   const cx=(x+1.5)*T,cy=13.5*T,pulse=.5+.5*Math.sin(live*.009);
   gfx.fillStyle(0x009de6,.48).fillRect(x*T,12*T,3*T,3*T);
   gfx.lineStyle(6,0x37eaff,.6).strokeRect(x*T,12*T,3*T,3*T);
   gfx.lineStyle(2,0xcaffff,1).strokeRect(x*T+4,12*T+4,3*T-8,3*T-8);
   gfx.lineStyle(3,0xabffff,.92-pulse*.65).strokeCircle(cx,cy,37+pulse*24);
   gfx.fillStyle(0x062969,.85).lineStyle(4,0xe1ffff,1);
   gfx.beginPath().moveTo(cx,cy-26).lineTo(cx+22,cy-17).lineTo(cx+18,cy+9)
    .lineTo(cx,cy+27).lineTo(cx-18,cy+9).lineTo(cx-22,cy-17).closePath().fillPath().strokePath();
   gfx.lineStyle(5,0x8dffff,1).lineBetween(cx-11,cy-1,cx+11,cy-1).lineBetween(cx,cy-12,cx,cy+10);
  }
  ceremony.setVisible(false);
  if(inside&&phase==='opening'&&stamp!==undefined) {
   const t=clamp((now-stamp)/2800),{x:bx,y:by}=MAGMA_FLOOR.boss;
   const x=(bx+.5)*T,floorY=(by+.9)*T,y=floorY-ignionCeremony(false,t).lift;
   const size=158;
   if(!drawDeepBossCeremony(ceremony,'magma-dragon',false,t,size)){
    ceremony.setTexture('magma-dragon-roar').setDisplaySize(size*ceremony.width/Math.max(1,ceremony.height),size);
   }
   ceremony.setVisible(canSeeBody(bx,by)).setPosition(x,y).setAlpha(clamp(t*3.5));
   if(paint){
    gfx.fillStyle(0xff5d13,.27*(1-t)).fillEllipse(x,floorY+9,68+t*104,18+t*28);
    gfx.lineStyle(2.5,0xffbe5d,.92*(1-t)).strokeEllipse(x,floorY+7,62+t*112,16+t*34);
    for(let i=0;i<5;i++){
     const spread=(i-2)*(14+t*11);
     effects.plume(x+spread,floorY+7+Math.abs(spread)*.18,37,79,.64*Math.sin(t*Math.PI),live,i*7);
    }
   }
   if(!landed&&t>=IGNION_LAND){landed=true;if(t<IGNION_LAND+.12)sound('seal');}
  }
  let playingDefeat=false;
  const dragon=inside&&phase==='cleared' ? state.enemies.find(e=>e.id===dragonId&&e.hp===0) : undefined;
  if(dragon&&!finished&&stamp!==undefined) {
   if(defeatStart<0&&now-stamp>=3200) finished=true;
   else {
    if(defeatStart<0&&scene.time.now>=(scene.combatImpactUntil??0)) {defeatStart=scene.time.now;sound('dynamite');}
    playingDefeat=true;
    const age=defeatStart>=0?scene.time.now-defeatStart:0,t=clamp((age-IGNION_DEFEAT_MS)/(2460-IGNION_DEFEAT_MS));
    const x=(dragon.x+.5)*T,y=(dragon.y+.92)*T;
    if(age>=2460){finished=true;playingDefeat=false;}
    else {
     if(!drawDeepBossCeremony(ceremony,'magma-dragon',true,age/IGNION_DEFEAT_MS,159)){
      ceremony.setTexture('magma-dragon-fall').setDisplaySize(159*ceremony.width/Math.max(1,ceremony.height),159);
     }
     ceremony.setVisible(defeatStart>=0&&canSeeBody(dragon.x,dragon.y)).setPosition(x,y-t*34).setAlpha(1-t);
     if(paint)for(let i=0;i<19;i++){
      const f=(t+i*.077)%1;
      gfx.fillStyle(i%3?0xff761d:0xffe18a,(1-f)*t*.9).fillCircle(
       x+Math.cos(i*2.4)*(10+42*f),y-22-100*f,1.4+i%3);
     }
    }
   }
  }
  for(let i=strikes.length-1;i>=0;i--){
   const strike=strikes[i],age=scene.time.now-strike.start;
   if(age>790) strikes.splice(i,1);
   else if(paint)drawStrike(strike,age,canSee);
  }
  if(paint)effects.end();
  return playingDefeat;
 }

 function activeCast(){
  return strikes.find(strike=>strike.pose&&scene.time.now-strike.start<(strike.warn.pattern===0?585:420))?.pose;
 }

 return {introPose:ceremony,area,update,activeCast,destroy(){
  gfx.destroy();ceremony.destroy();strikes.length=0;
  effects.destroy();
  releaseDeepBossMotion(scene,'magma-dragon');
 }};
}
