import type Phaser from 'phaser';
import {mountDungeonSign} from './dungeonSign';
import {MAGMA_FLOOR as F,magmaGateClosed,magmaTile,magmaWallSurface,type MagmaSnapshot} from './magmaLayout';
import {streamTerrain,TERRAIN_CHUNK} from './terrainChunks';

const TILE=48;
const PATH='assets/online/magma-floor-v1/';
const images={
 magma_wall:'wall.webp',magma_lava:'lava.png',magma_crystal:'crystal.png',
 magma_vent:'vent.png',magma_statue:'statue.png',magma_hearth:'brazier.png',
};

export function preloadMagmaArt(scene:Phaser.Scene){
 for(const [key,name] of Object.entries(images)){
  if(!scene.textures.exists(key))scene.load.image(key,PATH+name);
 }
 for(const name of ['floor','arena']){
  const key='magma_'+name;
  if(!scene.textures.exists(key))scene.load.spritesheet(key,PATH+name+'.png',{frameWidth:64,frameHeight:64});
 }
}

export function magmaPropArt(prop:{kind:string;chestType?:string}):{key:string;frame?:number;alpha?:number}{
 if(prop.kind==='portal')return {key:'adventure_detail_v2',frame:14};
 if(prop.kind==='hearth')return {key:'magma_hearth'};
 if(prop.kind==='valve')return {key:'magma_valve_hit',alpha:.001};
 if(prop.kind==='stairs')return {key:'boss_stage_stairs'};
 return {key:'online_chest_'+(prop.chestType??'common')};
}

const floorTint:Record<string,number>={H:0x9c8476,B:0xa89689,V:0xbe8b70,A:0xd8aa91,P:0x7e6a5f,R:0xab786a};
export function drawMagmaGround(scene:Phaser.Scene){
 const atlas=scene.make.image({key:'magma_floor',frame:0,add:false}).setOrigin(0);
 const detail=scene.make.graphics({x:0,y:0},false);
 streamTerrain(scene,F.width,F.height,(cx,cy)=>{
  const dimension=TERRAIN_CHUNK*TILE;
  const layer=scene.add.renderTexture(cx*TILE,cy*TILE,dimension,dimension)
   .setOrigin(0).setDepth(-5).setName('magma-terrain-chunk');
  detail.clear();
  layer.beginDraw();
  for(let y=cy;y<Math.min(F.height,cy+TERRAIN_CHUNK);y++)for(let x=cx;x<Math.min(F.width,cx+TERRAIN_CHUNK);x++){
   const tile=magmaTile(x,y),sx=(x-cx)*TILE,sy=(y-cy)*TILE,variation=(x*13+y*9+x*y)%13;
   if(tile==='#'){
    if(!magmaWallSurface(x,y))continue;
    atlas.setTexture('magma_wall').setFlipX(variation%2===1).setTint(0xffe7d9).setDisplaySize(TILE,TILE);
    layer.batchDraw(atlas,sx,sy);
    continue;
   }
   atlas.setFlipX(false);
   if(tile==='M'){
    atlas.setTexture('magma_lava').setTint(variation%5===2?0xbfa298:0xddb9a6).setDisplaySize(TILE,TILE);
    layer.batchDraw(atlas,sx,sy);
    for(const [dx,dy,nx,ny,w,h] of [[0,-1,0,0,TILE,4],[0,1,0,TILE-4,TILE,4],[-1,0,0,0,4,TILE],[1,0,TILE-4,0,4,TILE]]){
     if(magmaTile(x+dx,y+dy)!=='M')detail.fillStyle(0x2c100c,.85).fillRect(sx+nx,sy+ny,w,h);
    }
    continue;
   }
   const frame=variation<3?2+variation%2:variation%2;
   atlas.setTexture(tile==='A'?'magma_arena':'magma_floor',frame).setTint(floorTint[tile]??0xc0a7a0).setDisplaySize(TILE,TILE);
   layer.batchDraw(atlas,sx,sy);
   if(magmaTile(x,y-1)==='#'){
    detail.fillStyle(0x10090a,.42).fillRect(sx,sy,TILE,5).fillStyle(0x13080b,.20).fillRect(sx,sy+5,TILE,5);
   }
   if(magmaTile(x-1,y)==='#')detail.fillStyle(0x13080b,.3).fillRect(sx,sy,3,TILE);
   if(tile==='P'||tile==='R'){
    detail.fillStyle(0x35211d,.68).fillRect(sx+1,sy+1,TILE-2,TILE-2);
    detail.lineStyle(1,0x9b7350,.9).strokeRect(sx+2,sy+2,TILE-4,TILE-4);
    for(const [dx,dy] of [[7,7],[41,7],[7,41],[41,41]])detail.fillStyle(0xcd944f,.9).fillCircle(sx+dx,sy+dy,1.25);
    detail.lineStyle(1,0x8d6452,.54).lineBetween(sx+11,sy+23,sx+37,sy+23);
   }
  }
  layer.batchDraw(detail,0,0);
  layer.endDraw();
  return layer;
 });
 scene.events.once('shutdown',()=>{atlas.destroy();detail.destroy();});
}

function texture(scene:Phaser.Scene,key:string,w:number,h:number,paint:(g:Phaser.GameObjects.Graphics)=>void){
 if(scene.textures.exists(key))return;
 const g=scene.add.graphics();
 paint(g);
 g.generateTexture(key,w,h);
 g.destroy();
}

function prepareMechanisms(scene:Phaser.Scene){
 texture(scene,'magma_valve_hit',12,12,g=>{g.fillStyle(0xffffff).fillRect(0,0,12,12);});
 const valveColors={locked:0x983326,ready:0xeb9b42,charged:0x85dbab};
 for(const [phase,light] of Object.entries(valveColors)){
  texture(scene,'magma-valve-'+phase,68,76,g=>{
   g.fillStyle(0x130609,.65).fillEllipse(34,68,63,13);
   g.fillStyle(0x241715).fillRoundedRect(12,36,44,34,9)
    .fillStyle(0x52312a).fillRoundedRect(16,32,36,32,7)
    .lineStyle(2,0xae794c).strokeRoundedRect(16,32,36,32,7);
   g.fillStyle(0x6c4e3c).fillRoundedRect(8,47,15,12,4).fillRoundedRect(45,47,15,12,4)
    .lineStyle(2,0xc78b60).lineBetween(9,47,21,47).lineBetween(47,47,59,47);
   g.fillStyle(0x180e13).fillCircle(34,34,22).lineStyle(3,0x72473b).strokeCircle(34,34,21)
    .fillStyle(0x7c543b).fillCircle(34,32,18).lineStyle(2,0xe4b177).strokeCircle(34,31,20);
   g.fillStyle(0x25131a).fillCircle(34,32,15);
   g.lineStyle(3,0xc68f66).lineBetween(34,17,34,46).lineBetween(19,32,49,32)
    .lineBetween(23,21,45,43).lineBetween(45,21,23,43);
   g.fillStyle(light,.25).fillCircle(34,32,11);
   g.fillStyle(light).fillCircle(34,32,6).fillCircle(34,59,3);
   g.fillStyle(0xffead3,.86).fillCircle(32,30,1.7);
   g.lineStyle(1,0xf9cea6,.8).lineBetween(22,16,34,12).lineBetween(34,12,44,15);
  });
 }
 texture(scene,'magma-gate-arch',166,100,g=>{
  g.fillStyle(0x18090d,.58).fillEllipse(83,91,163,15);
  for(const side of [6,130]){
   g.fillStyle(0x211719).fillRoundedRect(side,31,30,63,4)
    .fillStyle(0x553937).fillRoundedRect(side+5,32,21,57,3)
    .lineStyle(2,0xa57450).strokeRoundedRect(side+5,32,21,57,3);
   for(let y=44;y<=79;y+=11)g.lineStyle(1,0x1e1318).lineBetween(side+6,y,side+25,y);
   g.fillStyle(0xd38952).fillCircle(side+15,42,2.6).fillCircle(side+15,79,2.6);
  }
  g.fillStyle(0x24151c).fillRoundedRect(5,17,156,29,8)
   .fillStyle(0x755749).fillRoundedRect(10,19,146,22,7)
   .lineStyle(2,0xc18c49).strokeRoundedRect(10,19,146,22,7);
  g.lineStyle(1,0xf9cf83,.77).lineBetween(21,20,145,20);
  g.fillStyle(0x9a503d).fillTriangle(83,9,98,27,68,27).fillTriangle(83,43,98,27,68,27);
  g.fillStyle(0xfa872d).fillTriangle(83,15,90,27,76,27).fillTriangle(83,39,90,27,76,27);
  g.fillStyle(0xffef98).fillCircle(82,25,3);
 });
 texture(scene,'magma-gate-bars',110,60,g=>{
  g.fillStyle(0x170d12,.98).fillRect(0,0,110,60);
  for(let x=0;x<110;x+=11){
   g.fillStyle(x%22?0x513438:0x634241).fillRoundedRect(x+1,0,8,57,2);
   g.lineStyle(1,0xc0865b,.75).lineBetween(x+1,4,x+1,54);
   g.fillStyle(0x9d4c33).fillCircle(x+5,52,1.7);
  }
  g.fillStyle(0x2f1b1c).fillRoundedRect(0,22,110,12,2).fillRoundedRect(0,49,110,8,2);
  g.lineStyle(1,0xb6754d,.85).lineBetween(0,22,110,22).lineBetween(0,49,110,49);
  g.fillStyle(0xe7a15e).fillCircle(54,28,6).fillStyle(0x301721).fillCircle(54,28,2.5);
 });
 texture(scene,'magma-start-pad',48,48,g=>{
  g.fillStyle(0x2d1720).fillRoundedRect(2,2,44,44,6)
   .fillStyle(0x61423c).fillRoundedRect(5,5,38,38,5)
   .lineStyle(2,0xc5906c).strokeRoundedRect(5,5,38,38,5)
   .lineStyle(1,0xeeb776).strokeCircle(24,24,14);
  g.fillStyle(0x492131).fillCircle(24,24,12);
  g.fillStyle(0xf56a2a).fillTriangle(23,11,31,30,17,30).fillTriangle(28,19,34,29,26,35)
   .fillTriangle(20,20,14,29,21,35).fillCircle(24,29,6);
  g.fillStyle(0xffdc78).fillTriangle(24,20,28,29,20,29).fillCircle(24,29,4);
 });
}

const decorArt:Record<string,{key:string;size:number}>={
 crystal:{key:'magma_crystal',size:80},vent:{key:'magma_vent',size:106},
 statue:{key:'magma_statue',size:106},brazier:{key:'magma_hearth',size:76},
};
type MagmaScene=Phaser.Scene&{
 packet:{
  adventure:{snapshot:MagmaSnapshot};
  serverTime?:number;
  clockReceivedAt?:number;
 }
};

export function mountMagmaScenery(scene:MagmaScene){
 prepareMechanisms(scene);
 const titleSigns=F.areas.map(a=>{
  const x=a.sign.x+.5,y=a.sign.y+.15;
  const message=a.id==='entry'?'番兵を倒し、東西の圧力弁で大門を開く':undefined;
  return {id:a.id,x,y,view:mountDungeonSign(scene,x*TILE,y*TILE,a.name,{message})};
 });
 const decor=F.decor.map(p=>{
  const art=decorArt[p.art]??decorArt.crystal;
  return {p,img:scene.add.image((p.x+.5)*TILE,(p.y+1)*TILE,art.key)
   .setDisplaySize(art.size,art.size).setOrigin(.5,1).setDepth(p.y+.6).setVisible(false)};
 });
 const valves=F.valves.map((p,i)=>{
  const img=scene.add.image((p.x+.5)*TILE,(p.y+1)*TILE,'magma-valve-locked')
   .setOrigin(.5,1).setDepth(p.y+.72).setVisible(false).setName(p.id);
  const sign=mountDungeonSign(scene,img.x,img.y-85,i===0?'西の圧力弁':'東の圧力弁',{message:'焼鉄工房の番兵を倒す'});
  return {p,img,sign};
 });
 const gateX=(F.gate.x+F.gate.w*.5)*TILE,gateY=(F.gate.y+1)*TILE;
 const bars=scene.add.image(gateX,gateY+5,'magma-gate-bars').setOrigin(.5,1).setDisplaySize(110,42)
  .setDepth(F.gate.y+.57).setName('magma-sluice-doors');
 const arch=scene.add.image(gateX,gateY+15,'magma-gate-arch').setOrigin(.5,1).setDisplaySize(166,65)
  .setDepth(F.gate.y+.82).setName('magma-sluice-arch');
 const gateSign=mountDungeonSign(scene,gateX,gateY+46,'圧力錠',{message:'番兵を倒し、東西の弁を作動させる'});
 const padX=(F.bossPad.x+.5)*TILE,padY=(F.bossPad.y+.5)*TILE;
 const start=scene.add.image(padX,padY,'magma-start-pad').setDepth(-1.1).setVisible(false).setName('magma-start-floor');
 const padSign=mountDungeonSign(scene,padX,padY-37,'ボス開始',{message:'パネルを踏むと熔冠竜が目を覚ます'});
 const particles=scene.add.graphics().setDepth(41).setName('magma-ambient-embers');
 const glyph=scene.add.graphics().setDepth(-2.2);
 const gx=(F.boss.x+.5)*TILE,gy=(F.boss.y+3)*TILE;
 glyph.lineStyle(2,0xf28649,.42).strokeCircle(gx,gy,86).strokeCircle(gx,gy,70)
  .lineStyle(1,0xffae64,.45).strokeCircle(gx,gy,80).strokeCircle(gx,gy,64);
 for(let i=0;i<8;i++){
  const angle=Math.PI*i/4,dx=Math.cos(angle),dy=Math.sin(angle),x=gx+80*dx,y=gy+80*dy;
  glyph.lineStyle(2,0xfa9057,.52).lineBetween(gx+63*dx,gy+63*dy,x,y);
  glyph.fillStyle(0xe18346,.38).fillTriangle(x+dx*13,y+dy*13,x-dy*4,y+dx*4,x+dy*4,y-dx*4);
 }
 const emitters=[...F.decor.filter(p=>p.art==='vent'||p.art==='brazier'),{x:37,y:46,art:'brazier'}];

 let previousGate:boolean|undefined,lastFX=-Infinity;
 return {
  update(canSee:(x:number,y:number)=>boolean,stairsOpen:boolean){
   const state=scene.packet.adventure.snapshot;
   const clock=scene.time.now;
   const serverNow=(scene.packet.serverTime??Date.now())+performance.now()-
    (scene.packet.clockReceivedAt??performance.now());
   const phase=state.bossEncounter?.phase;
   for(const sign of titleSigns)sign.view.setVisible(
    (sign.id!=='boss'||phase!=='opening'&&phase!=='battle')&&canSee(Math.floor(sign.x),Math.floor(sign.y)));
   for(const {p,img} of decor)img.setVisible(canSee(p.x,p.y));

   for(const {p,img,sign} of valves){
    const visible=canSee(p.x,p.y),charge=Math.max(0,Math.ceil(((state.magmaValves?.[p.id]??0)-serverNow)/1000));
    img.setVisible(visible);
    sign.setVisible(visible);
    if(!visible)continue;
    const synchronized=!!state.magmaGateOpen;
    const k=synchronized||charge?'charged':state.magmaMidbossDown?'ready':'locked';
    if(img.texture.key!=='magma-valve-'+k)img.setTexture('magma-valve-'+k);
    sign.setMessage(synchronized?(state.magmaValvesSynchronized?'協力で圧力を同期済み':'圧力を同期済み'):charge?`作動中　残り ${charge} 秒`:
     state.magmaMidbossDown?'もう一方の弁も作動させる':'焼鉄工房の番兵を倒す');
   }

   const closed=magmaGateClosed(state),gateSeen=canSee(F.gate.x+1,F.gate.y)||canSee(F.gate.x+1,F.gate.y+1);
   arch.setVisible(gateSeen);bars.setVisible(gateSeen);
   gateSign.setVisible(gateSeen&&canSee(F.gate.x+1,F.gate.y+1));
   gateSign.setMessage(state.magmaGateOpen?(closed?'戦闘中のため閉鎖':'東西の圧力がそろい、開門済み'):
    state.magmaMidbossDown?'東西の弁を制限時間内に作動':'番兵を倒し、東西の弁を作動させる');
   if(closed!==previousGate){
    scene.tweens.killTweensOf(bars);
    const scaleX=closed?1:.16,alpha=Number(closed);
    if(gateSeen&&previousGate!==undefined)scene.tweens.add({targets:bars,scaleX,alpha,duration:480,ease:'Cubic.easeOut'});
    else bars.setScale(scaleX,bars.scaleY).setAlpha(alpha);
    previousGate=closed;
   }
   const waiting=state.magmaGateOpen&&!state.stairs&&!stairsOpen&&
    (!state.bossEncounter||state.bossEncounter.phase==='waiting')&&canSee(F.bossPad.x,F.bossPad.y);
   start.setVisible(!!waiting);
   if(waiting)start.setAlpha(.88+.12*Math.sin(clock*.005));
   padSign.setVisible(!!waiting);

   if(clock-lastFX<100)return;
   lastFX=clock;
   particles.clear();
   const camera=scene.cameras.main.worldView;
   for(const p of emitters){
    const x=(p.x+.5)*TILE,y=(p.y+.25)*TILE;
    if(!camera.contains(x,y)||!canSee(p.x,p.y))continue;
    for(let i=0;i<3;i++){
     const age=((clock*.025+p.x*11+i*11)%35)/35;
     const dx=Math.sin(age*4+p.y+i)*13,dy=age*33;
     particles.fillStyle(i===1?0xff8f3b:0xffdb8a,(1-age)*.65)
      .fillCircle(x+dx,y-dy,1.2+(i%2)*.6);
    }
   }
  },
  destroy(){
   titleSigns.forEach(v=>v.view.destroy());
   decor.forEach(v=>v.img.destroy());
   valves.forEach(v=>{v.img.destroy();v.sign.destroy();});
   [gateSign,padSign].forEach(o=>o.destroy());
   scene.tweens.killTweensOf(bars);
   [arch,bars,start,particles,glyph].forEach(o=>o.destroy());
  },
 };
}
