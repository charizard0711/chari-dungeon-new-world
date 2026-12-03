import type Phaser from 'phaser';
import {MAP_X,MAP_Y,MAP_W} from '../../layout';
import frames from './snowFrames.json';
import encounterFrames from './snowEncounterFrames.json';
import {SNOW_FLOOR as F, SNOW_RAIL_CELLS, inSnowArena, inSnowStation, snowTile, snowWallSurface} from './snowLayout';
import {streamTerrain,TERRAIN_CHUNK} from './terrainChunks';
import {railNow} from './railway';
import {mountEffectPanels} from './effectPanels';
import {drawPanelGloss} from './panelGloss';
import {BOSS_ENTRY_SEALED,mountRisingBridge,mountTriggerPanel} from './triggerPanels';
import {mountDungeonSign} from './dungeonSign';
import {preloadBossStairsArt} from './bossCinematic';
import {mountSnowGate,mountSnowHeat,preloadSnowStructures,snowPropArt} from './snowStructures';
import {applySnowBossMotion,preloadSnowBossMotion} from './snowBossMotion';
import type {AdventureSnapshot} from './types';
import {preloadCardinalMobs} from './mobCardinalArt';

const T=48;
const cold=0x91e7ff;
type SnowWarning=AdventureSnapshot['telegraphs'][number];
const FLOOR_ART='assets/online/snow-floor-polish-v1/';
const snowKeys=['snow_wolf','snow_raven','snow_hare','snow_golem'];
const usedFrames=Object.entries(frames).filter(([key])=>key!=='strike');
const encounterArt=Object.entries(encounterFrames).filter(([key])=>key!=='behemoth_motion');
const facings=['down','left','right','up'];
export const snowEnemyFrame=(enemy:{key:string;dir?:string})=>{
 const boss=enemy.key==='snow_behemoth'||enemy.key==='snow_glacio',bear=enemy.key==='snow_bear';
 const direction=Math.max(0,facings.indexOf(enemy.dir??'down'));
 if(boss)return {key:'snow_behemoth',frame:direction};
 if(enemy.key==='snow_healer')return {key:'snow_ice_wisp',frame:direction};
 if(enemy.key==='snow_retainer')return {key:'snow_company',frame:direction};
 const column=snowKeys.indexOf(enemy.key);
 return {key:bear?'snow_bosses':'snow_mobs', frame:bear?direction:direction*4+Math.max(0,column)};
};

export function preloadSnowArt(scene:Phaser.Scene){
 preloadCardinalMobs(scene,2);
 preloadBossStairsArt(scene);
 preloadSnowStructures(scene);
 if(!scene.textures.exists('snow_frost_stone'))scene.load.spritesheet('snow_frost_stone',FLOOR_ART+'frost-stone.png',{frameWidth:96,frameHeight:96});
 if(!scene.textures.exists('snow_slide_panel'))scene.load.image('snow_slide_panel',FLOOR_ART+'slide-panel.png');
 if(!scene.textures.exists('snow_ice_rock'))scene.load.image('snow_ice_rock','assets/online/snow-encounter-v2/ice-rock.png');
 if(!scene.textures.exists('snow_behemoth'))scene.load.spritesheet('snow_behemoth','assets/online/snow-encounter-v2/behemoth.png',{frameWidth:128,frameHeight:128});
 preloadSnowBossMotion(scene);
 for(const [name] of usedFrames)if(!scene.textures.exists('snow_'+name))scene.load.image('snow_'+name,`assets/online/snow-floor-v1/${name}.webp`);
 for(const [name] of encounterArt)if(!scene.textures.exists('snow_'+name))scene.load.image('snow_'+name,`assets/online/snow-encounter-v2/${name}.webp`);
}
function prepareSnowArt(scene:Phaser.Scene){
 for(const [name,parts] of [...usedFrames,...encounterArt]){
  const texture=scene.textures.get('snow_'+name);
  for(const [i,[x,y,w,h]] of parts.entries())if(!texture.has(String(i)))texture.add(String(i),0,x,y,w,h);
 }
}
function terrainFrame(tile:string,x:number,y:number){
 const variant=(x*19+y*37+x*y)%4;
 if(tile==='A')return x>=33&&x<=37?9:8;
 if(tile==='F')return 10;
 if(tile==='C'||tile==='H')return 11;
 if(tile==='V')return 9;
 if(SNOW_RAIL_CELLS.has(x+','+(y-1))||SNOW_RAIL_CELLS.has(x+','+(y+1)))return 14;
 if(inSnowStation(x,y))return 14;
 return variant;
}
export function drawSnowGround(scene:Phaser.Scene){
 prepareSnowArt(scene);
 const stone=scene.make.image({key:'snow_tiles',frame:'0',add:false}).setOrigin(0).setDisplaySize(T,T);
 const rock=scene.make.image({key:'snow_ice_rock',add:false}).setOrigin(0).setDisplaySize(T,T);
 const edges=scene.make.graphics({x:0,y:0},false);
 streamTerrain(scene,F.width,F.height,(cx,cy)=>{
  const rt=scene.add.renderTexture(cx*T,cy*T,TERRAIN_CHUNK*T,TERRAIN_CHUNK*T).setOrigin(0).setDepth(-5);
  edges.clear();
  rt.beginDraw();
  for(let y=cy;y<Math.min(cy+TERRAIN_CHUNK,F.height);y++)for(let x=cx;x<Math.min(cx+TERRAIN_CHUNK,F.width);x++){
   const tile=snowTile(x,y),sx=(x-cx)*T,sy=(y-cy)*T;
   if(tile==='B'||SNOW_RAIL_CELLS.has(x+','+y))continue;
   if(tile!=='#'){
    const frame=terrainFrame(tile,x,y);
    const key=tile==='I'?'snow_slide_panel':frame<4?'snow_frost_stone':'snow_tiles';
    stone.setTexture(key,tile==='I'?undefined:frame<4?frame:String(frame));
    stone.setTint(tile==='L'?0xe1f5ff:0xffffff);
    rt.batchDraw(stone,sx,sy);
    if(tile!=='I'){
     if(snowTile(x,y-1)==='#')edges.fillStyle(0x09121b,.32).fillRect(sx,sy,T,6)
      .fillStyle(0x09121b,.15).fillRect(sx,sy+6,T,4);
     if(snowTile(x-1,y)==='#')edges.fillStyle(0x09121b,.22).fillRect(sx,sy,3,T);
     if(snowTile(x+1,y)==='#')edges.fillStyle(0x09121b,.22).fillRect(sx+T-3,sy,3,T);
    }
    continue;
   }
   if(!snowWallSurface(x,y))continue;
   rock.setFlipX((x+y)%2===0);
   rt.batchDraw(rock,sx,sy);
  }
  rt.batchDraw(edges,0,0);
  rt.endDraw();
  return rt;
 });
 scene.events.once('shutdown',()=>{stone.destroy();rock.destroy();edges.destroy();});
}

export function mountSnowScenery(scene:any){
 const panels=mountEffectPanels(scene);
 const structures=mountSnowHeat(scene,F.props.find(p=>p.id==='snow_hearth')!,F.props.find(p=>p.id==='snow_furnace')!);
 const props=F.props.filter(p=>p.kind==='decor').map(p=>{
  const art=snowPropArt(scene,p);
  const img=scene.add.image((p.x+.5)*T,(p.y+1)*T,art?.key??'snow_props',art?undefined:String(p.frame))
   .setOrigin(.5,1).setDisplaySize(p.w!*T,p.h!*T).setDepth(p.y+.75);
  return {p,img};
 });
 const titles=F.areas.map(a=>mountDungeonSign(scene,(a.x+a.w/2)*T,(a.y+1.65)*T,a.name));
 const {bridge}=F,bossPad=F.props.find(p=>p.kind==='start')!;
 const bridgeView=mountRisingBridge(scene,bridge,true);
 const bridgePanel=mountTriggerPanel(scene,bridge.pad.x,bridge.pad.y,'bridge');
 const startPanel=mountTriggerPanel(scene,bossPad.x,bossPad.y,'boss');
 const gates=F.gateTiles.filter((p,i)=>i===0||p.y!==F.gateTiles[i-1].y)
  .map(p=>({p,gate:mountSnowGate(scene,p,T*2.05)}));
 const seals=[{x:34,y:25},{x:42,y:10}].map(p=>({p,gate:mountSnowGate(scene,p,T*1.8)}));
 const bossBody=scene.add.image((F.boss.x+.5)*T,(F.arena.y+1)*T,'snow_behemoth',0).setOrigin(.5,1).setTint(0xacc9fa).setDisplaySize(112,112).setDepth(20).setVisible(false).setName('snow-intro-behemoth');
 const particles=scene.add.graphics().setDepth(42);
 const lights=scene.add.graphics().setDepth(-.7);
 const flash=scene.add.graphics().setDepth(52);
 const heal=scene.add.graphics().setDepth(54);
 const walls=new Map<string,Phaser.GameObjects.Image>();
 let introText:Phaser.GameObjects.Text|undefined;
 const impactPool:{sprite:Phaser.GameObjects.Image;row:number;at:number;size:number;duration:number;tile:{x:number;y:number}}[]=[];
 const introPulse=scene.add.image(0,0,'snow_fx','8').setBlendMode(1).setDepth(41).setVisible(false).setName('snow-intro-frost');
 const chargeRing=scene.add.image(0,0,'snow_fx','8').setBlendMode(1).setDepth(41).setVisible(false).setName('snow-cast-frost');
 let releasedAt=-Infinity,bossCastRow:number|undefined;
 let wasIntro=false;
 let lastFX=-Infinity,wallSource:unknown;
 let lastFootprint={x:-1,y:-1};
 let skid:{x:number;y:number;dx:number;dy:number;at:number}|undefined;
 let newWallsAt=0;
 const bursts:{x:number;y:number;dx:number;dy:number;at:number;color:number}[]=[];
 const near=(tile:{x:number;y:number})=>Math.abs(tile.x-scene.player.x)+Math.abs(tile.y-scene.player.y);
 const castAnchor=(w:SnowWarning)=>{
  const caster=scene.packet.adventure.snapshot.enemies.find((e:{id:string})=>e.id===w.source);
  return w.originX!==undefined&&w.originY!==undefined?{x:w.originX,y:w.originY}:caster??w.tiles[0];
 };
 function impact(tile:{x:number;y:number},row:number,at:number,size:number,duration:number,offset=0){
  let effect=impactPool.find(n=>!n.sprite.visible);
  if(!effect&&impactPool.length<20){
   effect={sprite:scene.add.image(0,0,'snow_fx','0').setBlendMode(1).setDepth(47).setName('snow-impact-sprite'),
    row,at,size,duration,tile};
   impactPool.push(effect);
  }
  if(!effect)return;
  Object.assign(effect,{row,at,size,duration,tile});
  effect.sprite.setPosition((tile.x+.5)*T,(tile.y+.55)*T+offset).setAlpha(0).setVisible(true);
 }
 return {
  bossCastRow(){return bossCastRow;},
  slide(route:readonly {x:number;y:number}[]){
   const index=route.findIndex(p=>snowTile(p.x,p.y)==='I');
   const entry=route[index],exit=route[route.length-1];
   if(!entry||!exit||entry===exit)return;
   skid={x:(entry.x+.5)*T,y:(entry.y+.75)*T,dx:(exit.x-entry.x)*T,dy:(exit.y-entry.y)*T,at:scene.time.now};
  },
  area(w:SnowWarning){
   const at=scene.time.now;
   const color=w.kind==='wind'?0xe3f7ff:w.pattern===2?0xcfa9ff:0x87e9ff;
   const view=scene.cameras.main.worldView,tiles=w.tiles.filter(tile=>view.contains((tile.x+.5)*T,(tile.y+.5)*T))
    .sort((a,b)=>near(a)-near(b)).slice(0,10);
   const origin=castAnchor(w),boss=w.source===F.boss.id;
   if(boss)releasedAt=at;
   const pattern=w.pattern??0,row=pattern===1?2:pattern===2?1:0;
   if(origin&&boss&&pattern===1)impact(origin,2,at,166,680,10);
   for(const [index,tile] of tiles.entries()){
    const delay=boss&&pattern===0&&origin?Math.min(150,25*(Math.abs(tile.x-origin.x)+Math.abs(tile.y-origin.y))):index%3*18;
    if(w.kind!=='wind')impact(tile,row,at+delay,pattern===2?83:pattern===1?74:92,pattern===2?620:480);
    for(let i=0;i<3;i++){
     const angle=i*Math.PI*2/3+tile.x*.61;
     bursts.push({x:(tile.x+.5)*T,y:(tile.y+.5)*T,dx:Math.cos(angle),dy:Math.sin(angle),at:at+delay,color});
    }
   }
   if(bursts.length>66)bursts.splice(0,bursts.length-66);
  },
  update(canSee:(x:number,y:number)=>boolean,stairsOpen:boolean){
   const s=scene.packet.adventure.snapshot,{phase,at}=s.bossEncounter??{phase:'waiting',at:0},t:number=scene.time.now,now=railNow(scene);
   const inArena=inSnowArena(scene.player.x,scene.player.y),intro=phase==='opening'&&inArena;
   scene.bossCinematicActive=intro;
   panels.update(canSee);
   structures.update(canSee,!!s.snowHearthUsed?.includes(scene.packet.active?.id),!!(s.snowCore||s.snowGateOpen));
   const progress=intro?Math.max(0,Math.min(1,(now-at)/2400)):0;
   if(intro){
    const walk=Math.max(0,Math.min(1,(progress-.13)/.72));
    const emerge=walk*walk*(3-2*walk);
    applySnowBossMotion(bossBody,0,walk>0&&walk<1?(walk*4)%1:undefined,-1,118*(.62+.38*emerge));
    bossBody.setVisible(true).setPosition((F.boss.x+.5)*T,(F.arena.y+1.15+(F.boss.y-F.arena.y-.2)*emerge)*T)
     .setAlpha(Math.min(1,progress*4.4));
    introPulse.setVisible(progress>.12).setPosition(bossBody.x,bossBody.y-4)
     .setFrame(String(8+Math.min(3,Math.floor(progress*4)))).setDisplaySize(114+progress*82,51+progress*29)
     .setAlpha(Math.sin(progress*Math.PI)*.81);
   }else if(wasIntro){
    bossBody.setVisible(false);
    introPulse.setVisible(false);
   }
   const camera=scene.cameras.main,center=scene.actors.get(scene.packet.active?.id)?.anchor;
   if(intro&&center){
    scene.cameraFollow?.stop();
    const q=Math.pow(Math.max(0,(progress-.56)/.44),.85);
    camera.centerOn(bossBody.x*(1-q)+center.x*q,(bossBody.y-36)*(1-q)+center.y*q);
   }else if(wasIntro&&center)scene.cameraFollow?.follow(center);
   wasIntro=intro;
   const sealed=phase==='opening'||phase==='battle';
   const nearSealedEntry=!inArena&&sealed&&seals.some(({p})=>near(p)<=5);
   const showCue=scene.hud?.overlayMode==='none'&&(nearSealedEntry||inArena&&(phase==='cleared'?stairsOpen:phase!=='battle'));
   if(showCue&&!introText)introText=scene.hud.add.text(MAP_X+MAP_W/2,MAP_Y+12,'',{
    fontFamily:'Meiryo',fontSize:'16px',color:'#e4faff',backgroundColor:'#081523e5',padding:{x:13,y:7},
   }).setOrigin(.5,0).setDepth(890).setName('snow-cinematic-cue');
   introText?.setVisible(showCue);
   if(showCue)introText?.setText(nearSealedEntry?BOSS_ENTRY_SEALED:phase==='opening'?'氷晶王ベヒーモスが現れた！':phase==='cleared'?'討伐成功　地下への階段が開きました':'「ボス開始」を踏むと戦闘開始');
   for(const {p,img} of props)img.setVisible((p.id!=='snow_bell'||!s.stairs)&&canSee(p.x,p.y));
   titles.forEach((label,i)=>{
    const a=F.areas[i],fighting=a.id==='boss'&&(phase==='opening'||phase==='battle');
    label.setVisible(!fighting&&canSee(Math.floor(a.x+a.w/2),a.y+1));
   });
   for(const {p,gate} of gates)gate.update(!!s.snowGateOpen,canSee(p.x,p.y)||canSee(p.x+1,p.y));
   for(const {p,gate} of seals)gate.update(false,sealed&&(canSee(p.x,p.y)||canSee(p.x+1,p.y)));
   for(const effect of impactPool){
    if(!effect.sprite.visible)continue;
    const age=(t-effect.at)/effect.duration;
    if(age>=1){effect.sprite.setVisible(false);continue;}
    if(age<0)continue;
    const frame=String(effect.row*4+Math.min(3,Math.floor(age*4)));
    if(effect.sprite.frame.name!==frame)effect.sprite.setFrame(frame);
    const span=effect.size*(.52+.68*Math.sin(age*Math.PI*.64));
    effect.sprite.setDisplaySize(span,span*effect.sprite.height/effect.sprite.width)
     .setAlpha(canSee(effect.tile.x,effect.tile.y)?Math.min(1,age*11)*(1-age*.92):0);
   }
   const pending=inArena&&!intro?(s.telegraphs as SnowWarning[]).find(w=>w.source===F.boss.id&&(w.resolvesAt??0)>now):undefined;
   const castDuration=pending?.durationMs??1850;
   const releaseAge=t-releasedAt;
   bossCastRow=pending?(now>=pending.resolvesAt!-castDuration*.42?1:0):releaseAge<155?2:releaseAge<360?3:undefined;
   const anchor=pending?castAnchor(pending):undefined;
   chargeRing.setVisible(!!(pending&&anchor&&canSee(anchor.x,anchor.y)));
   if(pending&&anchor&&chargeRing.visible){
    const elapsed=Math.max(0,Math.min(1,(now-(pending.castAt??now))/Math.max(1,(pending.resolvesAt??now)-(pending.castAt??now))));
    const frame=String(8+Math.min(3,Math.floor(elapsed*4)));
    if(chargeRing.frame.name!==frame)chargeRing.setFrame(frame);
    chargeRing.setPosition((anchor.x+.5)*T,(anchor.y+.89)*T).setDisplaySize(75+elapsed*58,27+elapsed*27)
     .setTint(pending.pattern===2?0xdbb8ff:0xb8f6ff).setAlpha(.29+elapsed*.5);
   }
   const bridgePhase=s.bridge?.phase??'down';
   bridgeView.update(bridgePhase,canSee);
   bridgePanel.update(canSee(bridge.pad.x,bridge.pad.y),bridgePhase==='up'||bridgePhase==='rising');
   startPanel.update(phase==='waiting'&&canSee(bossPad.x,bossPad.y));
   if(wallSource!==s.iceWalls){wallSource=s.iceWalls;const keys=new Set((s.iceWalls??[]).map((p:{x:number;y:number})=>p.x+','+p.y));
    for(const [key,img] of walls)if(!keys.has(key)){walls.delete(key);scene.tweens.add({targets:img,alpha:0,duration:270,onComplete:()=>img.destroy()});}
    for(const p of s.iceWalls??[]){const key=p.x+','+p.y;if(walls.has(key))continue;
     const img=scene.add.image((p.x+.5)*T,(p.y+1)*T,'snow_ice_rock').setOrigin(.5,1).setDisplaySize(T*1.12,T*1.15).setDepth(p.y+.8).setData({tileX:p.x,tileY:p.y});
     walls.set(key,img);newWallsAt=t;
    }
   }
   for(const img of walls.values())img.setVisible(canSee(img.getData('tileX'),img.getData('tileY'))).setDisplaySize(T*1.12,T*1.15*Math.max(.1,Math.min(1,(t-newWallsAt)/300)));
   if(t-lastFX<50)return;
   lastFX=t;
   const v=scene.cameras.main.worldView;
   particles.clear();lights.clear();flash.clear();heal.clear();
   const cast=s.snowHealing,healed=s.snowHealed,boss=s.enemies.find((e:{boss?:boolean;hp:number})=>e.boss&&e.hp>0);
   if(cast&&boss){
    const p=Math.max(0,Math.min(1,(now-cast.startedAt)/(cast.endsAt-cast.startedAt)));
    for(const [tx,ty] of [[cast.x,cast.y],[boss.x,boss.y]])if(canSee(tx,ty)){
     const x=(tx+.5)*T,y=(ty+.83)*T;
     heal.lineStyle(2,0x91ffc6,.6).strokeEllipse(x,y,26+p*37,12+p*17);
     for(let i=0;i<6;i++){
      const a=t*.004+i*Math.PI/3,h=(p+i/6)%1;
      heal.fillStyle(i%2?0x79f0ac:0xe3ffdf,.65).fillCircle(x+Math.cos(a)*22,y+Math.sin(a)*8-h*46,1.6+i%2);
     }
    }
   }
   if(healed&&now-healed.at>=0&&now-healed.at<800&&canSee(healed.x,healed.y)){
    const a=(now-healed.at)/800,x=(healed.x+.5)*T,y=(healed.y+.85)*T;
    heal.lineStyle(6,0x7eefa3,.43*(1-a)).strokeEllipse(x,y,30+a*125,15+a*45);
    for(let i=0;i<7;i++){
     const fx=x+Math.cos(i*2.4)*(22+a*28),fy=y-35*a+Math.sin(i*2.4)*14;
     heal.lineStyle(2,0xc7ffde,.87*(1-a)).lineBetween(fx-3,fy,fx+3,fy).lineBetween(fx,fy-3,fx,fy+3);
    }
   }
   const W=v.width,H=v.height;
   const p=bridge.pad;
   if(canSee(p.x,p.y)){
    lights.fillStyle(cold,.17+Math.sin(t*.006)*.09).fillRoundedRect(p.x*T+5,p.y*T+5,T-10,T-10,5)
     .lineStyle(1,0xafedff,.8).strokeRoundedRect(p.x*T+5,p.y*T+5,T-10,T-10,5);
    drawPanelGloss(lights,p.x*T+5,p.y*T+5,t,p.x*.047,T-10);
   }
   if(!inArena&&W>0&&H>0){
    const wind=F.wind.some(p=>canSee(p.x,p.y));
    for(let i=0;i<(wind?24:12);i++){
     const speed=wind?.1:.022,x=v.x+((W+i*131+(t*speed*(1+i%3))%W)%W),y=v.y+((i*73+t*(.026+i%4*.006))%H);
     if(canSee(Math.floor(x/T),Math.floor(y/T)))particles.fillStyle(i%3?0xcfe7ff:0xffffff,.22+i%4*.08).fillCircle(x,y,i%9===0?2:1);
    }
    if(wind)for(let i=0;i<9;i++){
     const p=F.wind[i%F.wind.length];if(!canSee(p.x,p.y))continue;
     const d=(t*.13+i*19)%75,x=(p.x+.1)*T+d*.55,y=p.y*T+10+i*3.5;
     particles.lineStyle(1,i%2?0xb5e6f5:0xe4f9ff,.3).lineBetween(x-20,y+4,x,y);
    }
   }
   const px=scene.player.x,py=scene.player.y;
   for(let y=py-2;y<=py+2;y++)for(let x=px-2;x<=px+2;x++){
    if(snowTile(x,y)==='I'&&canSee(x,y))drawPanelGloss(lights,x*T,y*T,t,(x*17+y*7)%31/31);
   }
   if(skid){
    const age=(t-skid.at)/370;
    if(age>=1)skid=undefined;
    else{
     const span=Math.min(1,age*3),ox=skid.dy===0?0:4,oy=skid.dx===0?0:4;
     flash.lineStyle(2,0xc4f9ff,(1-age)*.8);
     for(const side of [-1,1])flash.lineBetween(skid.x+ox*side,skid.y+oy*side,
      skid.x+skid.dx*span+ox*side,skid.y+skid.dy*span+oy*side);
    }
   }
   const actor=scene.actors.get(scene.packet.active?.id),foot=snowTile(scene.player.x,scene.player.y),trip=scene.packet.adventure.railTrip;
   if(actor?.anchor&&trip){
    const x=actor.anchor.x,y=actor.anchor.y-37;
    for(let i=0;i<9;i++){
     const f=(t*.0011+i*.11)%1;
     particles.fillStyle(i%3?0xafc7d8:0xe1f4ff,(1-f)*.38).fillCircle(x-Math.sin(f*2+i*.3)*f*22,y-f*55,2+7*f);
    }
   }else if(actor?.anchor&&['.','I','L','W'].includes(foot)&&(lastFootprint.x!==scene.player.x||lastFootprint.y!==scene.player.y)){
    lastFootprint={x:scene.player.x,y:scene.player.y};
    const drag=foot==='I'?1.35:.45;
    for(let i=0;i<4;i++)bursts.push({x:actor.anchor.x,y:actor.anchor.y+19,dx:(i-1.5)*drag,dy:(i%2?1:-1)*drag,at:t,color:0xc8ecff});
   }
   if(intro&&progress>.42){const r=(progress-.42)/.58;flash.lineStyle(3,cold,(1-r)*.75).strokeEllipse(bossBody.x,bossBody.y,40+r*250,15+r*80);}
   for(let i=bursts.length-1;i>=0;i--){const b=bursts[i],u=(t-b.at)/500;if(u>=1){bursts.splice(i,1);continue;}if(u<0)continue;const x=b.x+b.dx*u*33,y=b.y+b.dy*u*30-Math.sin(u*Math.PI)*19;
    flash.fillStyle(b.color,(1-u)*.9).fillTriangle(x-3,y+4,x+3,y+3,x+1,y-8*(1-u));
   }
  },
  destroy(){structures.destroy();panels.destroy();bridgeView.destroy();bridgePanel.destroy();startPanel.destroy();
   for(const {gate} of [...gates,...seals])gate.destroy();
   introText?.destroy();
   [...props.map(p=>p.img),...titles,bossBody,particles,lights,flash,heal,introPulse,chargeRing,...impactPool.map(n=>n.sprite),...walls.values()].forEach(o=>o.destroy());}
 };
}
