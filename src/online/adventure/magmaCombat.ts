import type Phaser from 'phaser';
import type {AdventureEnemy,AdventureSnapshot} from './types';
import {preloadCardinalMobs} from './mobCardinalArt';
import {MAGMA_FLOOR,inMagmaArena} from './magmaLayout';
import {actionSoundVolume} from '../actionAudio';
import {Audio} from '../../audio/manager';
import {mountMagmaTechniqueEffects,preloadMagmaTechniqueEffects,prepareMagmaStrike,type MagmaStrike} from './magmaTechniqueEffects';
import {drawDeepBossCeremony,drawDeepBossMotion,preloadDeepBossMotion,releaseDeepBossMotion,type BossMotionCue} from './deepBossMotion';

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
 if(dragon&&drawDeepBossMotion(unit,'magma-dragon',time,serverTime,warning))return;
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
  .setOrigin(.5,.93).setDepth(104).setVisible(false).setName('magma-dragon-ceremony');
 const strikes:(MagmaStrike & {pose?:BossMotionCue})[] = [];
 const effects=mountMagmaTechniqueEffects(scene,gfx);
 let nextMeteor:MagmaStrike|undefined;
 let lastPaint=-Infinity,painted=false;
 let seenPhase:string|undefined, seenAt:number|undefined, lastSound=-Infinity, defeatStart=-1, finished=false;

 function updateCamera(state:AdventureSnapshot) {
  const camera=scene.cameras.main as Phaser.Cameras.Scene2D.Camera;
  const dragon=state.enemies.find(enemy=>enemy.id===dragonId);
  const inside=inMagmaArena(scene.player.x,scene.player.y);
  const opening=inside&&state.bossEncounter?.phase==='opening';
  const showingDefeat=inside&&dragon?.hp===0&&state.bossEncounter?.phase==='cleared'&&
   (!finished||seenAt!==state.bossEncounter.at);
  const distant=dragon&&(dragon.hp>0||showingDefeat)&&inside
   ?clamp((scene.player.y-dragon.y-2)/4):0;
  const zoom=opening||showingDefeat ? Math.min(.73,camera.height/640) : 1-(camera.height<400 ? .32 : .19)*distant;
  const offset=opening?149:showingDefeat?Math.max(149,((scene.player.y-dragon!.y)*T+70)*.5):193*distant;
  const nextZoom=camera.zoom+(zoom-camera.zoom)*.16;
  const nextOffset=camera.followOffset.y+(offset-camera.followOffset.y)*.16;
  if(Math.abs(camera.zoom-zoom)>.002)camera.setZoom(nextZoom);
  else if(camera.zoom!==zoom)camera.setZoom(zoom);
  if(Math.abs(camera.followOffset.y-offset)>.25) camera.setFollowOffset(0,nextOffset);
  else if(camera.followOffset.y!==offset) camera.setFollowOffset(0,offset);
 }

 function sound(name:'dynamite'|'elementFire'|'seal') {
  if (actionSoundVolume(scene)<=0||scene.time.now-lastSound<220) return;
  lastSound=scene.time.now;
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
  sound(warn.source===dragonId&&warn.pattern!==0?'dynamite':'elementFire');
 }

 function drawStrike(strike:MagmaStrike,age:number,canSee:(x:number,y:number)=>boolean) {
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

 function update(state:AdventureSnapshot,now:number,canSee:(x:number,y:number)=>boolean) {
  const {bossEncounter}=state,phase=bossEncounter?.phase,stamp=bossEncounter?.at;
  if(phase!==seenPhase||stamp!==seenAt){
   seenPhase=phase;seenAt=stamp;defeatStart=-1;finished=false;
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
  const active=strikes.length>0||!!nextMeteor||inside&&(phase==='opening'||phase==='cleared'&&!finished);
  const paint=active&&live-lastPaint>=32;
  if(paint){gfx.clear();effects.begin();lastPaint=live;painted=true;}
  else if(!active&&painted){gfx.clear();effects.begin();effects.end();painted=false;}
  if(paint&&nextMeteor)effects.draw(nextMeteor,now-nextMeteor.warn.resolvesAt!,canSee);
  ceremony.setVisible(false);
  if(inside&&phase==='opening'&&stamp!==undefined) {
   const t=clamp((now-stamp)/2800),{x:bx,y:by}=MAGMA_FLOOR.boss;
   const x=(bx+.5)*T,y=(by+.9)*T-45*(1-t);
   const size=105+t*53;
   if(!drawDeepBossCeremony(ceremony,'magma-dragon',false,t,size)){
    ceremony.setTexture('magma-dragon-roar').setDisplaySize(size*ceremony.width/Math.max(1,ceremony.height),size);
   }
   ceremony.setVisible(true).setPosition(x,y).setAlpha(clamp(t*3.5));
   if(paint){
    gfx.fillStyle(0xff5d13,.27*(1-t)).fillEllipse(x,y+9,68+t*104,18+t*28);
    gfx.lineStyle(2.5,0xffbe5d,.92*(1-t)).strokeEllipse(x,y+7,62+t*112,16+t*34);
    for(let i=0;i<5;i++){
     const spread=(i-2)*(14+t*11);
     effects.plume(x+spread,y+7+Math.abs(spread)*.18,37,79,.64*Math.sin(t*Math.PI),live,i*7);
    }
   }
   if(t>.35&&t<.39) sound('seal');
  }
  let playingDefeat=false;
  const dragon=inside&&phase==='cleared' ? state.enemies.find(e=>e.id===dragonId&&e.hp===0) : undefined;
  if(dragon&&!finished&&stamp!==undefined) {
   if(defeatStart<0&&now-stamp>=3200) finished=true;
   else {
    if(defeatStart<0&&scene.time.now>=(scene.combatImpactUntil??0)) {defeatStart=scene.time.now;sound('dynamite');}
    playingDefeat=true;
    const age=defeatStart>=0?scene.time.now-defeatStart:0,t=clamp((age-530)/1890);
    const x=(dragon.x+.5)*T,y=(dragon.y+.92)*T;
    if(age>=2460){finished=true;playingDefeat=false;}
    else {
     if(!drawDeepBossCeremony(ceremony,'magma-dragon',true,age/530,159)){
      ceremony.setTexture('magma-dragon-fall').setDisplaySize(159*ceremony.width/Math.max(1,ceremony.height),159);
     }
     ceremony.setVisible(defeatStart>=0).setPosition(x,y-t*34).setAlpha(1-t);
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

 return {area,updateCamera,update,activeCast,destroy(){
  gfx.destroy();ceremony.destroy();strikes.length=0;
  effects.destroy();
  releaseDeepBossMotion(scene,'magma-dragon');
 }};
}
