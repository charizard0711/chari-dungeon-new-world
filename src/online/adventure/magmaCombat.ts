import type Phaser from 'phaser';
import type {AdventureEnemy,AdventureSnapshot} from './types';
import {MAGMA_FLOOR,inMagmaArena} from './magmaLayout';
import {actionSoundVolume} from '../actionAudio';
import {Audio} from '../../audio/manager';

const T = 48;
const ASSET_DIR = 'assets/online/magma-enemies-v1/';
const ASSETS = ['dragon-front','dragon-side','dragon-back','dragon-breath','dragon-roar','dragon-fall',
 'ember-slime','salamander','cinder-wraith','sentinel'] as const;
const dragonId = 'magma_dragon';
const clamp = (v:number) => Math.max(0,Math.min(1,v));

export function preloadMagmaCombat(scene: Phaser.Scene) {
 for (const name of ASSETS) {
  const key = 'magma-' + name;
  if (!scene.textures.exists(key)) scene.load.image(key, ASSET_DIR + name + '.webp');
 }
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
 let seenPhase:string|undefined, seenAt:number|undefined, lastSound=-Infinity, defeatStart=-1, finished=false;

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
  sound(warn.pattern===1?'dynamite':'elementFire');
 }

 function drawStrike(strike:Strike,age:number,canSee:(x:number,y:number)=>boolean) {
  const ember=1-clamp(age/(strike.warn.pattern===0?780:650));
  const dragon=strike.warn.source===dragonId;
  const breath=dragon&&strike.warn.pattern===0,falling=dragon&&strike.warn.pattern===2;
  if(dragon&&strike.warn.pattern===1) {
   const swell=clamp(age/620),x=strike.x,y=strike.y+12;
   gfx.lineStyle(5,0xe54519,.4*ember).strokeEllipse(x,y,43+swell*170,15+swell*60);
   gfx.lineStyle(1.8,0xffd482,.9*ember).strokeEllipse(x,y,38+swell*158,14+swell*53);
  }
  for(const [i,p] of strike.tiles.entries()) {
   if(!canSee(p.x,p.y)) continue;
   const x=(p.x+.5)*T,y=(p.y+.5)*T,phase=clamp((age-i*(breath?13:6))/540);
   if(age<i*(breath?13:6)) continue;
   const lift=Math.sin(phase*Math.PI);
   if(falling&&phase<.44){
    const drop=1-phase/.44;
    gfx.lineStyle(5,0xea531d,.8*ember).lineBetween(x+7*drop,y-12-91*drop,x,y+2-63*drop);
    gfx.lineStyle(1.8,0xffdaa1,.9*ember).lineBetween(x+6*drop,y-17-90*drop,x,y+2-63*drop);
    gfx.fillStyle(0xffab39,.9*ember).fillCircle(x,y+2-63*drop,4);
   }
   gfx.fillStyle(breath?0xdd3f09:0xff651d,.4*ember).fillEllipse(x,y+5,40,22);
   gfx.lineStyle(2,0xffbe56,.7*ember).strokeEllipse(x,y+4,15+30*phase,9+12*phase);
   for(let k=0;k<3;k++) {
    const sign=k-1,dx=sign*8+Math.sin(i*3+k*2+age*.008)*5;
    gfx.fillStyle(k===1?0xffe290:0xff7322,.76*ember).fillTriangle(
     x+sign*10-4,y+8,x+dx*1.8,y-9-26*lift,x+sign*10+5,y+8);
   }
  }
  if (breath) {
   const side=strike.warn.dir==='left'||strike.warn.dir==='right';
   const above=strike.warn.dir==='up';
   const x0=strike.x+(side?Math.cos(strike.theta)*92:0);
   const y0=strike.y-(above?86:side?34:16);
   const last=Math.min(240*clamp((age+25)/230),strike.range);
   for(let i=0;i<17;i++){
    const progress=((age*.0021+i/17)%1),angle=strike.theta+Math.sin(i*1.9+age*.010)*(.07+.33*progress);
    const x=x0+Math.cos(angle)*progress*last,y=y0+Math.sin(angle)*progress*last;
    if(!canSee(Math.floor(x/T),Math.floor(y/T))) continue;
    const width=4+progress*17,lift=Math.sin(progress*Math.PI)*11;
    gfx.fillStyle(0xc5340a,(.42-.24*progress)*ember).fillCircle(x,y-lift,width+4);
    gfx.fillStyle(i%3?0xff6d12:0xffb13d,(.9-.63*progress)*ember).fillCircle(x,y-lift,width*.76);
    gfx.fillStyle(0xffeaaa,(.8-.6*progress)*ember)
     .fillEllipse(x-width*.12,y-lift-width*.22,width*1.15,width*.8);
    if(i%2===0)gfx.fillStyle(0xffce61,.67*ember).fillCircle(x+Math.sin(i)*9,y-lift-width-6,1.8);
   }
   gfx.fillStyle(0xffd66b,.72*ember).fillCircle(x0,y0,6+4*Math.sin(age*.031));
  }
 }

 function update(state:AdventureSnapshot,now:number,canSee:(x:number,y:number)=>boolean) {
  gfx.clear();
  const {bossEncounter}=state,phase=bossEncounter?.phase,stamp=bossEncounter?.at;
  if(phase!==seenPhase||stamp!==seenAt){
   seenPhase=phase;seenAt=stamp;defeatStart=-1;finished=false;
  }
  const inside=inMagmaArena(scene.player.x,scene.player.y);
  ceremony.setVisible(false);
  if(inside&&phase==='opening'&&stamp!==undefined) {
   const t=clamp((now-stamp)/2800),{x:bx,y:by}=MAGMA_FLOOR.boss;
   const x=(bx+.5)*T,y=(by+.9)*T-45*(1-t);
   const size=105+t*53;
   ceremony.setVisible(true).setTexture('magma-dragon-roar').setPosition(x,y)
    .setDisplaySize(size*ceremony.width/Math.max(1,ceremony.height),size).setAlpha(clamp(t*3.5));
   gfx.fillStyle(0xff5d13,.27*(1-t)).fillEllipse(x,y+9,68+t*104,18+t*28);
   gfx.lineStyle(2.5,0xffbe5d,.92*(1-t)).strokeEllipse(x,y+7,62+t*112,16+t*34);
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
     for(let i=0;i<22;i++){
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
   else drawStrike(strike,age,canSee);
  }
  return playingDefeat;
 }

 function dragonBreath(){
  return strikes.find(strike=>strike.warn.source===dragonId&&strike.warn.pattern===0&&scene.time.now-strike.start<630)?.warn;
 }

 return {area,updateCamera,update,dragonBreath,destroy(){gfx.destroy();ceremony.destroy();strikes.length=0;}};
}
