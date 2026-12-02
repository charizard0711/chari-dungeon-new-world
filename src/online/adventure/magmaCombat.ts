import type Phaser from 'phaser';
import type {AdventureEnemy,AdventureSnapshot} from './types';
import {MAGMA_FLOOR,inMagmaArena} from './magmaLayout';
import {actionSoundVolume} from '../actionAudio';
import {Audio} from '../../audio/manager';

const T = 48;
const ASSET_DIR = 'assets/online/magma-enemies-v1/';
const EFFECT = 'assets/online/magma-floor-v2/breath.webp';
const ASSETS = ['dragon-front','dragon-side','dragon-back','dragon-breath','dragon-roar','dragon-fall',
 'ember-slime','salamander','cinder-wraith','sentinel'] as const;
const dragonId = 'magma_dragon';
const clamp = (v:number) => Math.max(0,Math.min(1,v));

export function preloadMagmaCombat(scene: Phaser.Scene) {
 for (const name of ASSETS) {
  const key = 'magma-' + name;
  if (!scene.textures.exists(key)) scene.load.image(key, ASSET_DIR + name + '.webp');
 }
 if (!scene.textures.exists('magma-breath-fx')) scene.load.image('magma-breath-fx', EFFECT);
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

export function updateMagmaEnemy(unit:Unit,enemy:AdventureEnemy,warning:Warning|undefined,time:number) {
 const dragon = enemy.id === dragonId;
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
 type Strike = {start:number;warn:Warning;x:number;y:number;tiles:Warning['tiles'];theta:number;range:number};
 const strikes:Strike[] = [];
 const flames:Phaser.GameObjects.Image[]=Array.from({length:16},()=>scene.add.image(0,0,'magma-lick')
  .setOrigin(.5,.92).setDepth(103.2).setVisible(false).setName('magma-impact-flame'));
 const torrents:Phaser.GameObjects.Image[]=Array.from({length:3},()=>scene.add.image(0,0,'magma-breath-fx')
  .setOrigin(.5,.97).setDepth(103.1).setVisible(false).setName('magma-breath-torrent'));
 let flameCount=0,torrentCount=0,lastPaint=-Infinity,painted=false;
 let seenPhase:string|undefined, seenAt:number|undefined, lastSound=-Infinity, defeatStart=-1, finished=false;

 function flame(x:number,y:number,width:number,height:number,alpha:number,angle=0,tint=0xffffff) {
  if(flameCount>=flames.length)return;
  flames[flameCount++].setVisible(true).setPosition(x,y).setDisplaySize(width,height).setAlpha(alpha).setAngle(angle).setTint(tint);
 }

 function retireFlames() {
  for(let i=flameCount;i<flames.length;i++)flames[i].setVisible(false);
  for(let i=torrentCount;i<torrents.length;i++)torrents[i].setVisible(false);
 }

 function updateCamera(state:AdventureSnapshot) {
  const camera=scene.cameras.main as Phaser.Cameras.Scene2D.Camera;
  const dragon=state.enemies.find(enemy=>enemy.id===dragonId);
  const opening=state.bossEncounter?.phase==='opening'&&inMagmaArena(scene.player.x,scene.player.y);
  const distant=dragon&&dragon.hp>0&&inMagmaArena(scene.player.x,scene.player.y)
   ?clamp((scene.player.y-dragon.y-2)/4):0;
  const zoom=opening ? Math.min(.73,camera.height/640) : 1-(camera.height<400 ? .32 : .19)*distant;
  const offset=opening?149:193*distant;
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

 function area(warn:Warning,origin?:{x:number;y:number}) {
  const near=warn.tiles.filter(p=>Math.max(Math.abs(p.x-scene.player.x),Math.abs(p.y-scene.player.y))<=11);
  if(!near.length) return;
  const center=warn.originX!==undefined&&warn.originY!==undefined?{x:warn.originX,y:warn.originY}:origin??near[0];
  const x=(center.x+.5)*T,y=(center.y+.68)*T;
  const midpoint=warn.tiles.reduce((acc,p)=>({x:acc.x+p.x,y:acc.y+p.y}),{x:0,y:0});
  const theta=warn.dir?{up:-Math.PI/2,down:Math.PI/2,right:0,left:Math.PI}[warn.dir]:
   Math.atan2(midpoint.y/warn.tiles.length-center.y,midpoint.x/warn.tiles.length-center.x);
  const dx=Math.cos(theta),dy=Math.sin(theta);
  const range=near.reduce((max,tile)=>Math.max(max,((tile.x+.5)*T-x)*dx+((tile.y+.5)*T-y)*dy),55);
  if(strikes.length>=3) strikes.shift();
  strikes.push({start:scene.time.now,warn,x,y,theta,range,tiles:near.slice(0,19)});
  lastPaint=-Infinity;
  sound(warn.pattern===1?'dynamite':'elementFire');
 }

 function drawStrike(strike:Strike,age:number,canSee:(x:number,y:number)=>boolean) {
  const ember=1-clamp(age/(strike.warn.pattern===0?780:650));
  const dragon=strike.warn.source===dragonId;
  const breath=dragon&&strike.warn.pattern===0,falling=dragon&&strike.warn.pattern===2;
  if(dragon&&strike.warn.pattern===1) {
   const swell=clamp(age/620),x=strike.x,y=strike.y+12;
   gfx.lineStyle(12,0xa83717,.32*ember).strokeEllipse(x,y,43+swell*222,15+swell*77);
   gfx.lineStyle(4.8,0xe87937,.58*ember).strokeEllipse(x,y,47+swell*222,16+swell*77);
   gfx.lineStyle(1.5,0xffd482,.82*ember).strokeEllipse(x,y,38+swell*203,14+swell*73);
  }
  for(const [i,p] of strike.tiles.entries()) {
   if(!canSee(p.x,p.y)) continue;
   const x=(p.x+.5)*T,y=(p.y+.5)*T,phase=clamp((age-i*(breath?13:6))/540);
   if(age<i*(breath?13:6)) continue;
   const lift=Math.sin(phase*Math.PI);
   if(falling&&phase<.44){
    const drop=1-phase/.44;
    const mx=x+27*drop,my=y+2-97*drop;
    flame(mx,my,24+9*drop,38+42*drop,.78*ember,23,0xffcfaa);
    gfx.fillStyle(0xffb378,.76*ember).fillCircle(mx,my-1,4.8).fillStyle(0xfff0d3,.91*ember).fillCircle(mx,my,2.6);
   }
   gfx.fillStyle(breath?0xdd3f09:0xff651d,.4*ember).fillEllipse(x,y+5,40,22);
   gfx.lineStyle(2,0xffbe56,.7*ember).strokeEllipse(x,y+4,15+30*phase,9+12*phase);
   if((!falling||phase>=.44)&&(!breath||i%2===1)){
    const tilt=Math.sin(i*3+age*.007),impact=falling?1.22:1;
    flame(x+tilt*4,y+8,(27+10*lift)*impact,(27+48*lift)*impact,Math.min(1,ember*1.3),tilt*13);
   }
   for(let k=0;k<3;k++){
    const drift=(k-1)*(10+19*phase),rise=9+(12+k*4)*lift;
    gfx.fillStyle(k%2?0xffe4a4:0xfc6d31,ember*.76).fillCircle(x+drift,y-rise,1.3+k*.36);
   }
  }
  if (breath) {
   const side=strike.warn.dir==='left'||strike.warn.dir==='right';
   const above=strike.warn.dir==='up';
   const x0=strike.x+(side?Math.cos(strike.theta)*92:0);
   const y0=strike.y-(above?86:side?34:16);
   const last=Math.min(272*clamp((age+30)/230),strike.range);
   if(torrentCount<torrents.length&&last>9){
    torrents[torrentCount++].setVisible(true).setPosition(x0,y0).setRotation(strike.theta+Math.PI/2)
     .setDisplaySize(27+last*.66,last).setAlpha(Math.min(.94,ember*1.25));
   }
   for(let i=0;i<11;i++){
    const progress=((age*.0021+i/17)%1),angle=strike.theta+Math.sin(i*1.9+age*.010)*(.07+.33*progress);
    const x=x0+Math.cos(angle)*progress*last,y=y0+Math.sin(angle)*progress*last;
    if(!canSee(Math.floor(x/T),Math.floor(y/T))) continue;
    const width=3+progress*10,lift=Math.sin(progress*Math.PI)*11;
    gfx.fillStyle(0xffb23c,(.79-.46*progress)*ember).fillCircle(x+Math.sin(i)*9,y-lift-width-6,1.3+i%3*.5);
   }
   gfx.fillStyle(0xffd66b,.72*ember).fillCircle(x0,y0,6+4*Math.sin(age*.031));
  }
 }

 function update(state:AdventureSnapshot,now:number,canSee:(x:number,y:number)=>boolean) {
  const {bossEncounter}=state,phase=bossEncounter?.phase,stamp=bossEncounter?.at;
  if(phase!==seenPhase||stamp!==seenAt){
   seenPhase=phase;seenAt=stamp;defeatStart=-1;finished=false;
  }
  const inside=inMagmaArena(scene.player.x,scene.player.y);
  const live=scene.time.now;
  const active=strikes.length>0||inside&&(phase==='opening'||phase==='cleared'&&!finished);
  const paint=active&&live-lastPaint>=32;
  if(paint){gfx.clear();flameCount=0;torrentCount=0;lastPaint=live;painted=true;}
  else if(!active&&painted){gfx.clear();flameCount=0;torrentCount=0;retireFlames();painted=false;}
  ceremony.setVisible(false);
  if(inside&&phase==='opening'&&stamp!==undefined) {
   const t=clamp((now-stamp)/2800),{x:bx,y:by}=MAGMA_FLOOR.boss;
   const x=(bx+.5)*T,y=(by+.9)*T-45*(1-t);
   const size=105+t*53;
   ceremony.setVisible(true).setTexture('magma-dragon-roar').setPosition(x,y)
    .setDisplaySize(size*ceremony.width/Math.max(1,ceremony.height),size).setAlpha(clamp(t*3.5));
   if(paint){
    gfx.fillStyle(0xff5d13,.27*(1-t)).fillEllipse(x,y+9,68+t*104,18+t*28);
    gfx.lineStyle(2.5,0xffbe5d,.92*(1-t)).strokeEllipse(x,y+7,62+t*112,16+t*34);
    for(let i=0;i<5;i++){
     const tilt=Math.sin(i*3.1+live*.008),spread=(i-2)*(14+t*11);
     flame(x+spread,y+7+Math.abs(spread)*.18,24+12*t,70+18*tilt,.64*Math.sin(t*Math.PI),tilt*10);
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
     ceremony.setVisible(defeatStart>=0).setTexture('magma-dragon-fall').setPosition(x,y-t*34)
      .setDisplaySize(159*ceremony.width/Math.max(1,ceremony.height),159).setAlpha(1-t);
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
  if(paint)retireFlames();
  return playingDefeat;
 }

 function dragonBreath(){
  return strikes.find(strike=>strike.warn.source===dragonId&&strike.warn.pattern===0&&scene.time.now-strike.start<630)?.warn;
 }

 return {area,updateCamera,update,dragonBreath,destroy(){
  gfx.destroy();ceremony.destroy();strikes.length=0;
  for(const image of [...flames,...torrents])image.destroy();
 }};
}
