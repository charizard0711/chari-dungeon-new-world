import type Phaser from 'phaser';
import {Audio} from '../../audio/manager';
import {actionSoundVolume} from '../actionAudio';
import {STORM_FLOOR,inStormArena} from './stormLayout';
import type {AdventureEnemy,AdventureSnapshot} from './types';

const TILE=48;
const ROC='storm_roc';
const PREFIX='storm-';
const SPRITES=['roc-front','roc-side','roc-back','roc-dive','roc-charge','roc-fall','wisp','hound','golem','conductor'];
const INTRO_MS=2800;
const DEFEAT_MS=2450;
const clamp=(value:number)=>Math.max(0,Math.min(1,value));
type Point={x:number;y:number};
type Warning=AdventureSnapshot['telegraphs'][number];
type Unit={
 body:Phaser.GameObjects.Image;size:number;dir:string;moving:boolean;
 strideAt:number;stepDuration:number;swingAt:number;hitUntil:number;
};
type Strike={warn:Warning;born:number;origin:Point;tiles:Point[]};

export function preloadStormCombat(scene:Phaser.Scene){
 for(const sprite of SPRITES){
  const key=PREFIX+sprite;
  if(!scene.textures.exists(key))scene.load.image(key,'assets/online/storm-enemies-v1/'+sprite+'.webp');
 }
}

export function stormEnemyTexture(enemy:Pick<AdventureEnemy,'key'|'id'|'elite'|'boss'>){
 if(enemy.id===ROC||enemy.boss)return PREFIX+'roc-front';
 if(enemy.elite)return PREFIX+'conductor';
 if(enemy.key==='storm_hound')return PREFIX+'hound';
 if(enemy.key==='storm_golem')return PREFIX+'golem';
 return PREFIX+'wisp';
}

export function updateStormEnemy(unit:Unit,enemy:AdventureEnemy,warning:Warning|undefined,time:number){
 const isRoc=enemy.id===ROC;
 const facing=warning?.dir??unit.dir;
 const side=facing==='left'||facing==='right';
 const swing=clamp((time-unit.swingAt)/470);
 const attack=Math.sin(Math.PI*swing);
 const stride=unit.moving?(time-unit.strideAt)/Math.max(100,unit.stepDuration):time*.0017;
 const oscillation=Math.sin(stride*Math.PI*2);
 let key=stormEnemyTexture(enemy);
 if(isRoc){
  if(warning?.pattern===0&&side)key=PREFIX+'roc-dive';
  else if(warning&&warning.pattern!==0)key=PREFIX+'roc-charge';
  else if(facing==='up')key=PREFIX+'roc-back';
  else if(side)key=PREFIX+(attack>.5?'roc-dive':'roc-side');
 }
 if(unit.body.texture.key!==key)unit.body.setTexture(key);
 unit.body.setFlipX(facing==='right');
 const size=unit.size*(1+oscillation*(isRoc ? .035 : .022)+attack*.034);
 unit.body.setDisplaySize(size*unit.body.width/unit.body.height,size);
 if(time<=unit.hitUntil)return;
 const flight=isRoc||enemy.key==='storm_wisp';
 const bob=flight?6+oscillation*(isRoc?4:5):unit.moving?Math.abs(oscillation)*4:oscillation;
 unit.body.setPosition(side?(facing==='left'?-1:1)*attack*(isRoc?10:5):0,-bob)
  .setAngle(oscillation*(unit.moving?2:.52));
 if(warning&&isRoc)unit.body.setTint(0xaedcfe);
 else unit.body.clearTint();
}

export function mountStormCombat(scene:Phaser.Scene&{player:Point;combatImpactUntil?:number}){
 const graphics=scene.add.graphics().setDepth(103).setName('storm-combat-effects');
 const ceremony=scene.add.image(0,0,PREFIX+'roc-front').setDepth(104).setOrigin(.5,.92)
  .setVisible(false).setName('storm-roc-ceremony');
 const strikes:Strike[]=[];
 let phaseSeen:string|undefined,stampSeen:number|undefined,defeatStart=-1,finished=false;
 let lastAudio=-Infinity,arrivalPlayed=false;

 function sound(name:'elementThunder'|'seal'){
  if(actionSoundVolume(scene)<=0||scene.time.now-lastAudio<220)return;
  lastAudio=scene.time.now;
  void Audio.playSe(name);
 }

 function updateCamera(state:AdventureSnapshot){
  const camera=scene.cameras.main,inside=inStormArena(scene.player.x,scene.player.y);
  const opening=inside&&state.bossEncounter?.phase==='opening';
  const boss=inside?state.enemies.find(enemy=>enemy.id===ROC&&enemy.hp>0):undefined;
  const distance=boss?clamp((scene.player.y-boss.y-2)/4):0;
  const zoom=opening?Math.min(.72,camera.height/645):1-(camera.height<400 ? .29 : .18)*distance;
  const offset=opening?154:220*distance;
  const ease=(from:number,to:number,epsilon:number)=>Math.abs(to-from)<epsilon?to:from+(to-from)*.17;
  const nextZoom=ease(camera.zoom,zoom,.002),nextOffset=ease(camera.followOffset.y,offset,.3);
  if(camera.zoom!==nextZoom)camera.setZoom(nextZoom);
  if(camera.followOffset.y!==nextOffset)camera.setFollowOffset(0,nextOffset);
 }

 function area(warn:Warning,caster?:Point){
  const range=(tile:Point)=>Math.abs(tile.x-scene.player.x)+Math.abs(tile.y-scene.player.y);
  const tiles=warn.tiles.filter(tile=>range(tile)<=15).sort((a,b)=>range(a)-range(b)).slice(0,26);
  if(!tiles.length)return;
  const origin=warn.originX!==undefined&&warn.originY!==undefined?{x:warn.originX,y:warn.originY}:caster??tiles[0];
  if(strikes.length===3)strikes.shift();
  strikes.push({warn,born:scene.time.now,origin,tiles});
  sound('elementThunder');
 }

 function branch(fromX:number,fromY:number,toX:number,toY:number,power:number,seed:number,width=1){
  if(power<=0)return;
  const dx=toX-fromX,dy=toY-fromY,dist=Math.hypot(dx,dy);
  if(dist<2)return;
  const count=Math.max(3,Math.min(8,Math.ceil(dist/24)));
  const paths:Point[]=[{x:fromX,y:fromY}];
  for(let i=1;i<count;i++){
   const t=i/count,offset=Math.sin(i*11.67+seed*3.19)*Math.min(18,dist*.15);
   paths.push({x:fromX+dx*t+dy/dist*offset,y:fromY+dy*t-dx/dist*offset});
  }
  paths.push({x:toX,y:toY});
  const stroke=(color:number,thickness:number,alpha:number)=>{
   graphics.lineStyle(thickness*width,color,power*alpha).beginPath().moveTo(paths[0].x,paths[0].y);
   for(let i=1;i<paths.length;i++)graphics.lineTo(paths[i].x,paths[i].y);
   graphics.strokePath();
  };
  stroke(0x6449f0,12,.18);
  stroke(0x7cc2ff,5,.57);
  stroke(0xeffdff,1.7,.94);
 }

 function chargeMark(x:number,y:number,age:number,index:number,power:number){
  const swell=clamp(age/540);
  graphics.fillStyle(0x6751fd,power*.16).fillEllipse(x,y+4,41,24);
  graphics.lineStyle(1.6,0xb9c6fc,power*.72).strokeEllipse(x,y+4,13+29*swell,7+13*swell);
  for(let i=0;i<3;i++){
   const angle=(index+i*3)*2.1,radius=9+12*swell;
   const sx=x+Math.cos(angle)*radius,sy=y+Math.sin(angle)*radius*.5;
   graphics.fillStyle(i===1?0xc9f7ff:0x898aff,power*.74)
    .fillCircle(sx,sy-swell*(4+i*6),i===1?2.3:1.5);
  }
 }

 function renderStrike(strike:Strike,age:number,canSee:(x:number,y:number)=>boolean){
  const boss=strike.warn.source===ROC;
  const pattern=boss?strike.warn.pattern:-1;
  const ox=(strike.origin.x+.5)*TILE,oy=(strike.origin.y+.58)*TILE;
  const power=1-clamp(age/700);
  const seed=Math.floor(age/85);
  const visible=strike.tiles.filter(tile=>canSee(tile.x,tile.y));
  if(!visible.length)return;
  if(pattern===0){
   const heading=strike.warn.dir??'down';
   const projection=(p:Point)=>heading==='up'?-p.y:heading==='down'?p.y:heading==='left'?-p.x:p.x;
   const target=visible.reduce((a,b)=>projection(b)>projection(a)?b:a);
   const x=(target.x+.5)*TILE,y=(target.y+.5)*TILE,spread=clamp((age+85)/220);
   const start=canSee(strike.origin.x,strike.origin.y)?{x:ox,y:oy-43}:
    {x:(visible[0].x+.5)*TILE,y:(visible[0].y+.5)*TILE};
   branch(start.x,start.y,start.x+(x-start.x)*spread,start.y+(y-start.y)*spread,power,seed,1.22);
   if(age<440) for(const [i,tile] of visible.entries()){
    if(i%4!==0)continue;
    const f=.22+.55*i/visible.length;
    branch(start.x+(x-start.x)*f,start.y+(y-start.y)*f,(tile.x+.5)*TILE,(tile.y+.5)*TILE,power*.73,seed+i,.61);
   }
  }
  if(pattern===1&&canSee(strike.origin.x,strike.origin.y)){
   const scale=clamp(age/570);
   graphics.lineStyle(9,0x9263ff,power*.24).strokeEllipse(ox,oy,48+scale*255,26+scale*141);
   graphics.lineStyle(2.8,0xc7b5ff,power*.9).strokeEllipse(ox,oy,48+scale*235,25+scale*126);
   graphics.lineStyle(1.2,0xe5fcff,power*.81).strokeEllipse(ox,oy,34+scale*186,19+scale*103);
  }
  for(const [i,tile] of visible.entries()){
   const x=(tile.x+.5)*TILE,y=(tile.y+.5)*TILE,localAge=age-(i%5)*18;
   if(localAge<0)continue;
   chargeMark(x,y,localAge,i,power);
   if(pattern===2&&i%3===0){
    const signal=1-clamp(localAge/510);
    branch(x+Math.sin(i)*28,y-129,x,y,signal,i+seed,1.04);
   }else if(pattern!==0&&localAge<370){
    const sign=i%2===0?1:-1;
    branch(x-sign*14,y-7,x+sign*13,y-21,power*.69,i+seed,.65);
   }
  }
 }

 function update(state:AdventureSnapshot,now:number,canSee:(x:number,y:number)=>boolean){
  graphics.clear();
  ceremony.setVisible(false);
  const phase=state.bossEncounter?.phase,stamp=state.bossEncounter?.at;
  if(phase!==phaseSeen||stamp!==stampSeen){
   phaseSeen=phase;stampSeen=stamp;defeatStart=-1;finished=false;arrivalPlayed=false;
  }
  const inside=inStormArena(scene.player.x,scene.player.y);
  if(inside&&phase==='opening'&&stamp!==undefined){
   const t=clamp((now-stamp)/INTRO_MS),landing=clamp((t-.1)/.83);
   const x=(STORM_FLOOR.boss.x+.5)*TILE+54*(1-landing)**2;
   const y=(STORM_FLOOR.boss.y+.94)*TILE-81*(1-landing)**2;
   const size=91+77*landing;
   ceremony.setTexture(PREFIX+(t<.48?'roc-side':t<.78?'roc-charge':'roc-front')).setPosition(x,y)
    .setVisible(true).setAngle(-11*(1-landing)).setAlpha(clamp(.25+t*4));
   ceremony.setDisplaySize(size*ceremony.width/ceremony.height,size);
   const corona=1-clamp((t-.42)/.57);
   graphics.fillStyle(0x775bfa,corona*.21).fillEllipse(x,y+8,112*landing,31*landing);
   graphics.lineStyle(2,0xbbe7ff,corona*.84).strokeEllipse(x,y+8,125*landing,37*landing);
   if(t>.4&&t<.87){
    const seed=Math.floor(t*11);
    branch(x+43,y-126,x,y+9,corona,seed,1.25);
    branch(x-39,y-41,x-66,y+17,corona*.75,seed+3,.68);
    branch(x+38,y-49,x+68,y+16,corona*.75,seed+5,.68);
   }
   if(t>.41&&!arrivalPlayed){arrivalPlayed=true;sound('elementThunder');}
  }
  let disappearing=false;
  const boss=inside&&phase==='cleared'?state.enemies.find(enemy=>enemy.id===ROC&&enemy.hp===0):undefined;
  if(boss&&!finished&&stamp!==undefined){
   if(defeatStart<0&&now-stamp>=3300)finished=true;
   else {
    if(defeatStart<0&&scene.time.now>=(scene.combatImpactUntil??0)){
     defeatStart=scene.time.now;
     sound('seal');
    }
    const age=defeatStart<0?0:scene.time.now-defeatStart;
    disappearing=age<DEFEAT_MS;
    finished=!disappearing;
    if(disappearing&&defeatStart>=0){
     const t=clamp((age-540)/(DEFEAT_MS-540)),x=(boss.x+.5)*TILE,y=(boss.y+.95)*TILE;
     const height=132+8*t;
     ceremony.setTexture(PREFIX+'roc-fall').setPosition(x,y-t*33).setVisible(true).setAngle(0).setAlpha(1-t);
     ceremony.setDisplaySize(height*ceremony.width/ceremony.height,height);
     for(let i=0;i<21;i++){
      const lift=(t+i*.137)%1;
      graphics.fillStyle(i%2?0xc7b6ff:0xb4f1ff,Math.sin(lift*Math.PI)*t*.8)
       .fillCircle(x+Math.sin(i*2.3)*(18+33*lift),y-17-lift*114,1.4+i%3);
     }
     graphics.lineStyle(2,0xb7b5ff,t*(1-t)).strokeEllipse(x,y+5,40+120*t,16+49*t);
    }
   }
  }
  for(let index=strikes.length-1;index>=0;index--){
   const strike=strikes[index],age=scene.time.now-strike.born;
   if(age>=700)strikes.splice(index,1);
   else renderStrike(strike,age,canSee);
  }
  return disappearing;
 }

 function activeCast(){
  return strikes.find(strike=>strike.warn.source===ROC&&scene.time.now-strike.born<420)?.warn;
 }

 return {area,updateCamera,update,activeCast,destroy(){
  graphics.destroy();ceremony.destroy();strikes.length=0;
 }};
}
