import {showSovereign, showFinale} from './sovereignPoses';
import {spellCue} from '../zeroAudio';
import type Phaser from 'phaser';
import {playSignature} from './arcBurst';
import {Audio} from '../../audio/manager';
import {actionSoundVolume} from '../actionAudio';
import {STORM_FLOOR,inStormArena} from './stormLayout';
import type {AdventureEnemy,AdventureSnapshot} from './types';
import {CARDINAL_ROW,preloadCardinalMobs} from './mobCardinalArt';
import {BOSS_PRESENTATION_DEPTH} from './bossPresentation';

const TILE=48;
const ROC='storm_roc';
const PREFIX='storm-';
const SPRITES=['wisp','hound','golem','conductor'];
const ROC_WINGS='storm-roc-wingbeats',ROC_ATTACK='storm-roc-cardinal-attack';
const ROC_CEREMONY='storm-roc-landing';
const ROC_CELL=208;
const FRAME_END_MS=[112,204,278,347,443,529,612,710];
const INTRO_MS=2800;
const DEFEAT_MS=2450;
const clamp=(value:number)=>Math.max(0,Math.min(1,value));
type Point={x:number;y:number};
type Warning=AdventureSnapshot['telegraphs'][number];
type Unit={
 body:Phaser.GameObjects.Image;size:number;dir:string;swingDir?:string;moving:boolean;
 strideAt:number;stepDuration:number;swingAt:number;hitUntil:number;
};
type Strike={warn:Warning;born:number;origin:Point;focus:Point;tiles:Point[]};
const world=(tile:Point):Point=>({x:(tile.x+.5)*TILE,y:(tile.y+.5)*TILE});

export function preloadStormCombat(scene:Phaser.Scene){
 preloadCardinalMobs(scene,4);
 if(!scene.textures.exists(ROC_CEREMONY)){
  scene.load.spritesheet(ROC_CEREMONY,'assets/online/acting-v1/roc.webp',{frameWidth:224,frameHeight:224});
 }
 if(!scene.textures.exists(ROC_WINGS)){
  scene.load.spritesheet(ROC_WINGS,'assets/online/storm-enemies-v2/roc-wingbeats.webp',
   {frameWidth:ROC_CELL,frameHeight:ROC_CELL});
 }
 if(!scene.textures.exists(ROC_ATTACK)){
  scene.load.spritesheet(ROC_ATTACK,'assets/online/mob-cardinals-v1/storm_roc-attack.webp',
   {frameWidth:192,frameHeight:192});
 }
 for(const sprite of SPRITES){
  const key=PREFIX+sprite;
  if(!scene.textures.exists(key))scene.load.image(key,'assets/online/storm-enemies-v1/'+sprite+'.webp');
 }
}

export function stormEnemyTexture(enemy:Pick<AdventureEnemy,'key'|'id'|'elite'|'boss'>){
 if(enemy.id===ROC||enemy.boss)return ROC_WINGS;
 if(enemy.elite)return PREFIX+'conductor';
 if(enemy.key==='storm_hound')return PREFIX+'hound';
 if(enemy.key==='storm_golem')return PREFIX+'golem';
 return PREFIX+'wisp';
}

function drawRocFrame(body:Phaser.GameObjects.Image,key:string,frame:number){
 const newSheet=body.texture.key!==key;
 if(newSheet||Number(body.frame.name)!==frame)body.setTexture(key,frame);
 if(newSheet)body.input?.hitArea?.setTo?.(0,0,body.width,body.height);
}

function drawRocWings(body:Phaser.GameObjects.Image,facing:string,time:number){
 const phase=time%FRAME_END_MS[FRAME_END_MS.length-1];
 const pose=FRAME_END_MS.findIndex(end=>phase<end);
 const row=facing==='up'?2:facing==='down'?0:1;
 const frame=row*FRAME_END_MS.length+pose;
 drawRocFrame(body,ROC_WINGS,frame);
 body.setFlipX(facing==='right');
}

function rocAttackPose(warning:Warning|undefined,swingAge:number,now:number){
 const end=warning?.resolvesAt;
 if(end!==undefined){
  const remain=end-now;
  if(remain>0){
   const begin=warning?.castAt??end-(warning?.durationMs??1100);
   return (now-begin)/Math.max(1,end-begin)<.52?0:1;
  }
  if(remain>-420)return remain>-235?2:3;
 }
 if(swingAge>=0&&swingAge<420)return swingAge<68?0:swingAge<132?1:swingAge<275?2:3;
 return undefined;
}

export function updateStormEnemy(unit:Unit,enemy:AdventureEnemy,warning:Warning|undefined,time:number,now=time){
 const facing=warning?.dir??unit.dir;
 if(enemy.id===ROC||enemy.boss){
  const pose=rocAttackPose(warning,time-unit.swingAt,now);
  if(pose!==undefined&&unit.body.scene.textures.exists(ROC_ATTACK)){
   const attackDirection=warning?.dir??(warning?unit.dir:unit.swingDir??unit.dir);
   const row=CARDINAL_ROW[attackDirection as keyof typeof CARDINAL_ROW]??CARDINAL_ROW.down;
   const accent=showSovereign(unit.body,4,attackDirection,pose===3?undefined:pose===1?1:pose===2?2:0,
    unit.size,unit.body.originY);
   if(!accent){
    drawRocFrame(unit.body,ROC_ATTACK,row*4+pose);
    unit.body.setFlipX(false);
   }
  }else drawRocWings(unit.body,facing,time);
  unit.body.setDisplaySize(unit.size,unit.size);
  if(time>unit.hitUntil){
   unit.body.setPosition(0,-6).setAngle(0);
   if(warning)unit.body.setTint(0xc3dcff);
   else if(unit.body.isTinted)unit.body.clearTint();
  }
  return;
 }
 const side=facing==='left'||facing==='right';
 const swing=clamp((time-unit.swingAt)/470);
 const attack=Math.sin(Math.PI*swing);
 const stride=unit.moving?(time-unit.strideAt)/Math.max(100,unit.stepDuration):time*.0017;
 const oscillation=Math.sin(stride*Math.PI*2);
 const key=stormEnemyTexture(enemy);
 if(unit.body.texture.key!==key)unit.body.setTexture(key);
 unit.body.setFlipX(facing==='right');
 const size=unit.size*(1+oscillation*.022+attack*.034);
 unit.body.setDisplaySize(size*unit.body.width/unit.body.height,size);
 if(time<=unit.hitUntil)return;
 const bob=enemy.key==='storm_wisp'?6+oscillation*5:unit.moving?Math.abs(oscillation)*4:oscillation;
 unit.body.setPosition(side?(facing==='left'?-1:1)*attack*5:0,-bob)
  .setAngle(oscillation*(unit.moving?2:.52));
 unit.body.clearTint();
}

export function mountStormCombat(scene:Phaser.Scene&{player:Point;combatImpactUntil?:number}){
 const graphics=scene.add.graphics().setDepth(103).setName('storm-combat-effects');
 const ceremony=scene.add.image(0,0,ROC_WINGS,0).setDepth(BOSS_PRESENTATION_DEPTH).setOrigin(.5,.93)
  .setVisible(false).setName('storm-roc-ceremony');
 const strikes:Strike[]=[];
 const pictures:Phaser.GameObjects.Image[]=[];
 let pictureCount=0;
 function flare(key:'arc'|'impact',x:number,y:number,width:number,height:number,alpha:number,angle=0){
  if(pictureCount>=9||alpha<.025)return;
  const texture=key==='arc'?'storm-electric-arc':'storm-thunder-impact';
  const i=pictureCount++;
  const image=pictures[i]??(pictures[i]=scene.add.image(x,y,texture).setDepth(103.4).setName('storm-painted-impact'));
  if(image.texture.key!==texture)image.setTexture(texture);
  image.setOrigin(.5,key==='arc'?.5:.91).setPosition(x,y).setDisplaySize(width,height)
   .setRotation(angle).setAlpha(clamp(alpha)).setVisible(true);
 }
 let phaseSeen:string|undefined,stampSeen:number|undefined,defeatStart=-1,finished=false;
 let lastAudio=-Infinity,arrivalPlayed=false;

 function sound(name:'elementThunder'|'seal'){
  if(actionSoundVolume(scene)<=0||scene.time.now-lastAudio<220)return;
  lastAudio=scene.time.now;
  if(name==='elementThunder'&&spellCue(scene,'thunder'))return;
  void Audio.playSe(name);
 }

 function area(warn:Warning,caster?:Point){
  const range=(tile:Point)=>Math.abs(tile.x-scene.player.x)+Math.abs(tile.y-scene.player.y);
  const tiles=warn.tiles.filter(tile=>range(tile)<=15).sort((a,b)=>range(a)-range(b)).slice(0,18);
  if(!tiles.length)return;
  const origin=warn.originX!==undefined&&warn.originY!==undefined?{x:warn.originX,y:warn.originY}:caster??tiles[0];
  const bounds=warn.tiles.reduce((b,p)=>({
   left:Math.min(b.left,p.x),right:Math.max(b.right,p.x),top:Math.min(b.top,p.y),bottom:Math.max(b.bottom,p.y)
  }),{left:tiles[0].x,right:tiles[0].x,top:tiles[0].y,bottom:tiles[0].y});
  const focus={x:(bounds.left+bounds.right)/2,y:(bounds.top+bounds.bottom)/2};
  if(strikes.length===3)strikes.shift();
  strikes.push({warn,born:scene.time.now,origin,focus,tiles});
  if(warn.source===ROC&&warn.pattern===0&&playSignature(scene,4,actionSoundVolume(scene)))return;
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
  const power=1-clamp(age/700);
  const seed=Math.floor(age/85);
  const camera=scene.cameras.main.worldView;
  const visible=strike.tiles.filter(tile=>{
   const p=world(tile);
   return canSee(tile.x,tile.y)&&camera.contains(p.x,p.y);
  });
  if(!visible.length)return;
  const source=world(strike.origin);
  const pattern=strike.warn.source===ROC?strike.warn.pattern:-1;
  const seeCaster=canSee(strike.origin.x,strike.origin.y)&&camera.contains(source.x,source.y);
  const flash=power*(1-clamp((age-320)/410));

  if(pattern===0){
   const heading=strike.warn.dir??'down';
   const projection=(p:Point)=>heading==='up'?-p.y:heading==='down'?p.y:heading==='left'?-p.x:p.x;
   const target=world(visible.reduce((a,b)=>projection(b)>projection(a)?b:a));
   const base=seeCaster?{x:source.x,y:source.y-37}:world(visible[0]);
   const spread=clamp((age+63)/205);
   const dx=(target.x-base.x)*spread,dy=(target.y-base.y)*spread;
   const length=Math.hypot(dx,dy);
   const angle=Math.atan2(dy,dx);
   if(length>8){
    flare('arc',base.x+dx*.5,base.y+dy*.5,length+24,Math.min(96,18+length*.23),flash,angle);
    branch(base.x,base.y,base.x+dx,base.y+dy,power*.64,seed,1.08);
   }
   if(age<375){
    for(const tile of [visible[Math.floor(visible.length/3)],visible[Math.floor(visible.length*2/3)]]){
     const end=world(tile);
     branch(base.x+dx*.37,base.y+dy*.37,end.x,end.y,power*.58,seed+tile.x,.66);
    }
   }
  }else if(pattern===1){
   const swell=clamp(age/560);
   if(seeCaster){
    graphics.lineStyle(10,0x5c6ef1,power*.19).strokeEllipse(source.x,source.y+5,45+swell*252,25+swell*139);
    graphics.lineStyle(3,0xb5ceff,power*.77).strokeEllipse(source.x,source.y+5,45+swell*244,25+swell*132);
    graphics.lineStyle(1.8,0xffdb99,power*.87).strokeEllipse(source.x,source.y+5,34+swell*190,19+swell*105);
   }
   for(let i=0;i<Math.min(visible.length,8);i+=3){
    const point=world(visible[i]);
    const angle=Math.atan2(point.y-source.y,point.x-source.x)+Math.PI/2;
    flare('arc',point.x,point.y-9,64+swell*24,23+swell*8,flash*.74,angle);
   }
  }else if(pattern===2){
   const focus=visible.find(point=>point.x===strike.focus.x&&point.y===strike.focus.y)??visible[0];
   const at=world(focus),wind=clamp((age+60)/225);
   flare('impact',at.x,at.y+1,109+wind*49,145+wind*47,flash,.03);
   graphics.lineStyle(2.2,0xffd698,power*.83).strokeEllipse(at.x,at.y+6,27+wind*78,14+wind*28);
   if(age<360&&visible.length>3){
    const fringe=world(visible[visible.length-1]);
    branch(fringe.x+8,fringe.y-86,fringe.x,fringe.y,flash*.63,seed,.72);
   }
  }else{
   const point=world(visible[0]);
   flare('impact',point.x,point.y+3,50+power*21,73+power*23,flash*.87);
  }

  for(let i=0;i<Math.min(14,visible.length);i++){
   const tile=visible[i],point=world(tile),localAge=age-(i%5)*18;
   if(localAge>=0)chargeMark(point.x,point.y,localAge,i,power);
  }
 }

 function update(state:AdventureSnapshot,now:number,canSee:(x:number,y:number)=>boolean,canSeeBody=canSee){
  graphics.clear();
  pictureCount=0;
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
   if(t<.42)drawRocWings(ceremony,'left',scene.time.now);
   else if(t<.86||!showFinale(ceremony,4,'landing',size,ceremony.originY))ceremony.setTexture(ROC_CEREMONY,[6,7,8,9,10,11,5,4,3,0,1,2][Math.min(11,Math.floor((t-.42)*21))]).setFlipX(false);
   ceremony.setPosition(x,y)
    .setVisible(canSeeBody(STORM_FLOOR.boss.x,STORM_FLOOR.boss.y)).setAngle(-11*(1-landing)).setAlpha(clamp(.25+t*4));
   ceremony.setDisplaySize(size,size);
   const corona=1-clamp((t-.42)/.57);
   graphics.fillStyle(0x775bfa,corona*.21).fillEllipse(x,y+8,112*landing,31*landing);
   graphics.lineStyle(2,0xbbe7ff,corona*.84).strokeEllipse(x,y+8,125*landing,37*landing);
   if(t>.4&&t<.87){
    const seed=Math.floor(t*11);
    if(t>.61)flare('impact',x,y+8,116,151,corona*.66);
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
     if((age>=225&&age<775)||!showFinale(ceremony,4,age<225?'hurt':'defeat',height,ceremony.originY)){
      ceremony.setTexture(ROC_CEREMONY,12+Math.min(5,Math.floor(age/155))).setFlipX(false);
     }
     ceremony.setPosition(x,y-t*33)
      .setVisible(canSeeBody(boss.x,boss.y)).setAngle(0).setAlpha(1-t);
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
  for(let i=pictureCount;i<pictures.length;i++)pictures[i].setVisible(false);
  return disappearing;
 }

 function activeCast(){
  return strikes.find(strike=>strike.warn.source===ROC&&scene.time.now-strike.born<420)?.warn;
 }

 return {introPose:ceremony,area,update,activeCast,destroy(){
  graphics.destroy();ceremony.destroy();strikes.length=0;
  for(const picture of pictures)picture.destroy();
  if(scene.textures.exists(ROC_ATTACK))scene.textures.remove(ROC_ATTACK);
 }};
}
