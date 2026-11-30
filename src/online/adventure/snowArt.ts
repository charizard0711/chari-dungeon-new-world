import type Phaser from 'phaser';
import frames from './snowFrames.json';
import encounterFrames from './snowEncounterFrames.json';
import {SNOW_FLOOR as F, SNOW_RAIL_CELLS, inSnowArena, inSnowStation, snowTile} from './snowLayout';
import {streamTerrain,TERRAIN_CHUNK} from './terrainChunks';
import {railNow} from './railway';
import {mountEffectPanels} from './effectPanels';
import {drawPanelGloss} from './panelGloss';

const T=48;
const CLEAR='#081621';
const cold=0x91e7ff;
const FLOOR_ART='assets/online/snow-floor-polish-v1/';
const snowKeys=['snow_wolf','snow_raven','snow_hare','snow_golem'];
const usedFrames=Object.entries(frames).filter(([key])=>key!=='strike');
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
 if(!scene.textures.exists('snow_frost_stone'))scene.load.spritesheet('snow_frost_stone',FLOOR_ART+'frost-stone.png',{frameWidth:96,frameHeight:96});
 if(!scene.textures.exists('snow_slide_panel'))scene.load.image('snow_slide_panel',FLOOR_ART+'slide-panel.png');
 if(!scene.textures.exists('snow_ice_rock'))scene.load.image('snow_ice_rock','assets/online/snow-encounter-v2/ice-rock.png');
 if(!scene.textures.exists('snow_behemoth'))scene.load.spritesheet('snow_behemoth','assets/online/snow-encounter-v2/behemoth.png',{frameWidth:128,frameHeight:128});
 for(const [name] of usedFrames)if(!scene.textures.exists('snow_'+name))scene.load.image('snow_'+name,`assets/online/snow-floor-v1/${name}.webp`);
 for(const name of Object.keys(encounterFrames))if(!scene.textures.exists('snow_'+name))scene.load.image('snow_'+name,`assets/online/snow-encounter-v2/${name}.webp`);
}
function prepareSnowArt(scene:Phaser.Scene){
 for(const [name,parts] of [...usedFrames,...Object.entries(encounterFrames)]){
  const texture=scene.textures.get('snow_'+name);
  if(!texture.has('0'))for(const [i,[x,y,w,h]] of parts.entries())texture.add(String(i),0,x,y,w,h);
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
   const north=snowTile(x,y-1)!=='#',south=snowTile(x,y+1)!=='#',west=snowTile(x-1,y)!=='#',east=snowTile(x+1,y)!=='#';
   if(!(north||south||west||east||snowTile(x-1,y+1)!=='#'||snowTile(x+1,y+1)!=='#'))continue;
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
 const props=F.props.filter(p=>p.kind==='decor').map(p=>({p,img:scene.add.image((p.x+.5)*T,(p.y+1)*T,'snow_props',String(p.frame)).setOrigin(.5,1).setDisplaySize(p.w!*T,p.h!*T).setDepth(p.y+.75)}));
 const titles=F.areas.map(a=>scene.add.text((a.x+a.w/2)*T,(a.y+1.2)*T,a.name,{fontFamily:'Meiryo',fontSize:'16px',color:'#deeff9',stroke:CLEAR,strokeThickness:5}).setOrigin(.5).setDepth(72));
 const {bridge}=F, links=Array.from({length:bridge.w},(_,i)=>scene.add.image((bridge.x+i+.5)*T,(bridge.y+.5)*T,'snow_props','8').setDisplaySize(T+1,T).setDepth(-1.1));
 const gates=F.gateTiles.filter((p,i)=>i===0||p.y!==F.gateTiles[i-1].y).map(p=>({p,
  sprite:scene.add.image((p.x+1)*T,(p.y+1)*T,'snow_props','4').setOrigin(.5,1).setDisplaySize(T*2.25,T*2.05).setDepth(p.y+.8)
 }));
 const seals=[{x:34,y:25},{x:42,y:10}].map(p=>({p,sprite:scene.add.image((p.x+1)*T,(p.y+1)*T,'snow_props','4').setOrigin(.5,1).setDisplaySize(T*2.25,T*1.8).setDepth(p.y+.9).setVisible(false)}));
 const bossBody=scene.add.image((F.boss.x+.5)*T,(F.arena.y+1)*T,'snow_behemoth',0).setOrigin(.5,1).setTint(0xacc9fa).setDisplaySize(112,112).setDepth(20).setVisible(false);
 const particles=scene.add.graphics().setDepth(42);
 const lights=scene.add.graphics().setDepth(-.7);
 const flash=scene.add.graphics().setDepth(52);
 const heal=scene.add.graphics().setDepth(54);
 const walls=new Map<string,Phaser.GameObjects.Image>();
 const introText=scene.add.text(18,100,'',{fontFamily:'Meiryo',fontSize:'17px',color:'#e4faff',backgroundColor:'#081523d8',padding:{x:12,y:8}}).setScrollFactor(0).setDepth(2100).setVisible(false);
 const impactPool:{sprite:Phaser.GameObjects.Image;row:number;at:number;size:number}[]=[];
 const introPulse=scene.add.image(0,0,'snow_fx','8').setBlendMode(1).setDepth(41).setVisible(false);
 let wasIntro=false;
 let lastFX=-Infinity,lastGate:boolean|undefined,wallSource:unknown;
 let lastFootprint={x:-1,y:-1};
 let skid:{x:number;y:number;dx:number;dy:number;at:number}|undefined;
 let newWallsAt=0,bridgePhase='',bridgeAt=0,bridgePrior=0;
 const bursts:{x:number;y:number;dx:number;dy:number;at:number;color:number}[]=[];
 const isNear=(x:number,y:number,extra=44)=>scene.cameras.main.worldView.contains(x,y)||Math.abs((x/T)-scene.player.x)+Math.abs((y/T)-scene.player.y)<extra/4;
 return {
  slide(route:readonly {x:number;y:number}[]){
   const index=route.findIndex(p=>snowTile(p.x,p.y)==='I');
   const entry=route[index],exit=route[route.length-1];
   if(!entry||!exit||entry===exit)return;
   skid={x:(entry.x+.5)*T,y:(entry.y+.75)*T,dx:(exit.x-entry.x)*T,dy:(exit.y-entry.y)*T,at:scene.time.now};
  },
  area(w:{name?:string;tiles:{x:number;y:number}[];pattern?:number;kind?:string}){
   const at=scene.time.now;
   const color=w.kind==='wind'?0xe3f7ff:w.pattern===2?0xcfa9ff:0x87e9ff;
   for(const tile of w.tiles.filter(t=>isNear(t.x*T,t.y*T,0)).slice(0,24)){
    for(let i=0;i<4;i++){const angle=i*Math.PI/2+tile.x*.61;bursts.push({x:(tile.x+.5)*T,y:(tile.y+.5)*T,dx:Math.cos(angle),dy:Math.sin(angle),at,color});}
   }
   if(w.kind!=='wind'){
    const row=w.pattern===1?1:w.pattern===2?2:0;
    for(const tile of w.tiles.filter(t=>isNear(t.x*T,t.y*T,0)).slice(0,18)){
     let effect=impactPool.find(n=>!n.sprite.visible);
     if(!effect&&impactPool.length<28){
      effect={sprite:scene.add.image(0,0,'snow_fx','0').setBlendMode(1).setDepth(47),row,at,size:0};
      impactPool.push(effect);
     }
     if(!effect)break;
     Object.assign(effect,{row,at,size:row===1?66:79});
     effect.sprite.setVisible(true).setPosition((tile.x+.5)*T,(tile.y+.55)*T).setAlpha(.93);
    }
   }
   if(bursts.length>160)bursts.splice(0,bursts.length-160);
  },
  update(canSee:(x:number,y:number)=>boolean,stairsOpen:boolean){
   const s=scene.packet.adventure.snapshot,{phase,at}=s.bossEncounter??{phase:'waiting',at:0},t:number=scene.time.now,now=railNow(scene);
   const inArena=inSnowArena(scene.player.x,scene.player.y),intro=phase==='opening'&&inArena;
   scene.bossCinematicActive=intro;
   panels.update(canSee);
   const progress=intro?Math.max(0,Math.min(1,(now-at)/2400)):0;
   if(intro){
    const step=Math.sin(progress*Math.PI*12),walkKey=progress<.96&&Math.abs(step)>.43?'snow_behemoth_motion':'snow_behemoth';
    if(bossBody.texture.key!==walkKey)bossBody.setTexture(walkKey,walkKey==='snow_behemoth'?0:'0');
    bossBody.setVisible(true).setPosition((F.boss.x+.5)*T,(F.arena.y+1.15+(F.boss.y-F.arena.y-.2)*progress)*T-Math.abs(step)*3)
     .setDisplaySize(104*(.62+.38*progress),118*(.62+.38*progress)).setAngle(step*1.6).setAlpha(Math.min(1,progress*5));
    introPulse.setVisible(progress>.18).setPosition(bossBody.x,bossBody.y-5)
     .setFrame(String(8+Math.min(3,Math.floor(progress*4)))).setDisplaySize(125+progress*48,53+progress*16);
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
   introText.setVisible(inArena&&(phase==='cleared'?stairsOpen:phase!=='battle')).setText(phase==='opening'?'氷鐘が鳴り、氷晶王ベヒーモスが現れる…':phase==='cleared'?'討伐成功　地下への階段が開きました':'誰かが光る床を踏むと戦闘開始');
   for(const {p,img} of props)img.setVisible((p.id!=='snow_bell'||!s.stairs)&&canSee(p.x,p.y));
   titles.forEach((label,i)=>{const a=F.areas[i];label.setVisible(canSee(Math.floor(a.x+a.w/2),a.y+1));});
   const gateOpen=!!s.snowGateOpen;
   for(const {p,sprite} of gates){
    if(gateOpen!==lastGate){
     sprite.setFrame(gateOpen?'5':'4').setDisplaySize(T*2.25,T*2.05);
     if(lastGate!==undefined)scene.tweens.add({targets:sprite,alpha:{from:.35,to:1},duration:420});
    }
    sprite.setVisible(canSee(p.x,p.y)||canSee(p.x+1,p.y));
   }
   lastGate=gateOpen;
   for(const {p,sprite} of seals)sprite.setVisible((phase==='opening'||phase==='battle')&&(canSee(p.x,p.y)||canSee(p.x+1,p.y)));
   for(const effect of impactPool){
    if(!effect.sprite.visible)continue;
    const age=(t-effect.at)/520;
    if(age>=1){effect.sprite.setVisible(false);continue;}
    effect.sprite.setFrame(String(effect.row*4+Math.min(3,Math.floor(age*4))));
    effect.sprite.setDisplaySize(effect.size,effect.size*effect.sprite.height/effect.sprite.width).setAlpha(1-age*.85);
   }
   const raised=s.bridge?.phase==='up';
   if(bridgePhase!==s.bridge?.phase){bridgePrior=bridgePhase==='up'?1:0;bridgePhase=s.bridge?.phase??'down';bridgeAt=t;}
   const ease=1-Math.pow(1-Math.min(1,(t-bridgeAt)/550),3),height=bridgePrior+(Number(raised)-bridgePrior)*ease;
   links.forEach((img,i)=>img.setVisible(height>.02&&canSee(bridge.x+i,bridge.y)).setAlpha(height).setY((bridge.y+.5)*T+18*(1-height)).setDisplaySize(T+1,T*(.4+.6*height)));
   if(wallSource!==s.iceWalls){wallSource=s.iceWalls;const keys=new Set((s.iceWalls??[]).map((p:{x:number;y:number})=>p.x+','+p.y));
    for(const [key,img] of walls)if(!keys.has(key)){walls.delete(key);scene.tweens.add({targets:img,alpha:0,duration:270,onComplete:()=>img.destroy()});}
    for(const p of s.iceWalls??[]){const key=p.x+','+p.y;if(walls.has(key))continue;
     const img=scene.add.image((p.x+.5)*T,(p.y+1)*T,'snow_ice_rock').setOrigin(.5,1).setDisplaySize(T*1.12,T*1.15).setDepth(p.y+.8).setData({tileX:p.x,tileY:p.y});
     walls.set(key,img);newWallsAt=t;
    }
   }
   for(const img of walls.values())img.setVisible(canSee(img.getData('tileX'),img.getData('tileY'))).setDisplaySize(T*1.12,T*1.15*Math.max(.1,Math.min(1,(t-newWallsAt)/300)));
   if(t-lastFX<33)return;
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
   const pad=F.props.find(p=>p.kind==='start')!,switchPad=bridge.pad;
   for(const p of [...(phase==='waiting'?[pad]:[]),switchPad])if(canSee(p.x,p.y)){
    lights.fillStyle(cold,.17+Math.sin(t*.006)*.09).fillRoundedRect(p.x*T+5,p.y*T+5,T-10,T-10,5)
     .lineStyle(1,0xafedff,.8).strokeRoundedRect(p.x*T+5,p.y*T+5,T-10,T-10,5);
    drawPanelGloss(lights,p.x*T+5,p.y*T+5,t,p.x*.047,T-10);
   }
   for(const {x,y} of [{x:31,y:65},{x:38,y:32}] as const)if(canSee(x,y)){
    lights.fillStyle(0xff932e,.1+Math.sin(t*.008)*.025).fillEllipse((x+.5)*T,(y+.72)*T,86,39);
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
   for(let i=bursts.length-1;i>=0;i--){const b=bursts[i],u=(t-b.at)/500;if(u>=1){bursts.splice(i,1);continue;}const x=b.x+b.dx*u*33,y=b.y+b.dy*u*30-Math.sin(u*Math.PI)*19;
    flash.fillStyle(b.color,(1-u)*.9).fillTriangle(x-3,y+4,x+3,y+3,x+1,y-8*(1-u));
   }
  },
  destroy(){panels.destroy();[...props.map(p=>p.img),...titles,...links,...gates.map(g=>g.sprite),...seals.map(g=>g.sprite),bossBody,particles,lights,flash,heal,introText,introPulse,...impactPool.map(n=>n.sprite),...walls.values()].forEach(o=>o.destroy());}
 };
}
