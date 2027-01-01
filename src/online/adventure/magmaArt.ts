import {preloadRouteScenery,mountRouteScenery,ROUTE_STONES} from './routeScenery';
import type Phaser from 'phaser';
import {mountDungeonSign} from './dungeonSign';
import {BOSS_ENTRY_SEALED,mountTriggerPanel} from './triggerPanels';
import {MAGMA_FLOOR as F,magmaGateClosed,magmaTile,magmaWallSurface,type MagmaSnapshot} from './magmaLayout';
import {streamTerrain,TERRAIN_CHUNK} from './terrainChunks';
import {mountMagmaFlame,preloadMagmaFlame} from './magmaFlame';
import {paintMagmaEmbers,paintVolcanicAsh} from './magmaEmbers';

const TILE=48;
const PATH='assets/online/magma-floor-v1/';
const REFINED='assets/online/magma-floor-v2/';
const objects={
 magma_crystal:'crystal',magma_vent:'vent',magma_statue:'statue',
 'magma-valve':'valve','magma-gate-arch':'arch','magma-gate-bars':'bars',
};

export function preloadMagmaArt(scene:Phaser.Scene){
 preloadRouteScenery(scene,3);
 preloadMagmaFlame(scene);
 if(!scene.textures.exists('magma_hearth'))scene.load.image('magma_hearth','assets/online/magma-floor-v3/hearth-shell.webp');
 if(!scene.textures.exists('magma-lava-motion'))scene.load.spritesheet('magma-lava-motion','assets/online/magma-floor-v3/lava-motion.webp',
  {frameWidth:192,frameHeight:192});
 if(!scene.textures.exists('magma_wall'))scene.load.image('magma_wall',PATH+'wall.webp');
 for(const [key,name] of Object.entries(objects)){
  if(!scene.textures.exists(key))scene.load.image(key,REFINED+name+'.webp');
 }
 for(const [name,size] of [['floor',64],['face',64],['lava',32],['arena',36]] as const){
  const key='magma_'+name;
  if(!scene.textures.exists(key))scene.load.spritesheet(key,REFINED+name+'.webp',{frameWidth:size,frameHeight:size});
 }
}

export function magmaPropArt(prop:{kind:string;chestType?:string}):{key:string;frame?:number;alpha?:number}{
 if(prop.kind==='portal')return {key:'adventure_detail_v2',frame:14};
 if(prop.kind==='hearth')return {key:'magma_hearth'};
 if(prop.kind==='valve')return {key:'magma_valve_hit',alpha:.001};
 if(prop.kind==='stairs')return {key:'boss_stage_stairs'};
 return {key:'online_chest_'+(prop.chestType??'common')};
}

const floorTint:Record<string,number>={H:0xd7cbc3,B:0xd4af9b,V:0xd9bba7,A:0xe5c8b6,P:0xcfb7a9,R:0xc8a18d};
const edges=[
 {dx:0,dy:-1,ex:0,ey:0,w:TILE,h:3},{dx:0,dy:1,ex:0,ey:TILE-3,w:TILE,h:3},
 {dx:-1,dy:0,ex:0,ey:0,w:3,h:TILE},{dx:1,dy:0,ex:TILE-3,ey:0,w:3,h:TILE},
];
export function drawMagmaGround(scene:Phaser.Scene){
 const atlas=scene.make.image({key:'magma_floor',frame:0,add:false}).setOrigin(0);
 const detail=scene.make.graphics({x:0,y:0},false);
 const chunks=streamTerrain(scene,F.width,F.height,(cx,cy)=>{
  const dimension=TERRAIN_CHUNK*TILE;
  const layer=scene.add.renderTexture(cx*TILE,cy*TILE,dimension,dimension)
   .setOrigin(0).setDepth(-5).setName('magma-terrain-chunk');
  detail.clear();
  layer.beginDraw();
  for(let y=cy;y<Math.min(F.height,cy+TERRAIN_CHUNK);y++)for(let x=cx;x<Math.min(F.width,cx+TERRAIN_CHUNK);x++){
   const tile=magmaTile(x,y),sx=(x-cx)*TILE,sy=(y-cy)*TILE,variation=(x*13+y*9+x*y*5)%8;
   atlas.setFlip(false,false);
   if(tile==='#'){
    if(!magmaWallSurface(x,y))continue;
    atlas.setTexture('magma_wall').setFlipX(variation%2===1).setTint(variation%3?0xffe7d9:0xecc6b4).setDisplaySize(TILE,TILE);
    layer.batchDraw(atlas,sx,sy);
    continue;
   }
   if(tile==='M'){
    const flipX=Math.floor(x/12)%2!==0,flipY=Math.floor(y/12)%2!==0;
    const tx=flipX?11-x%12:x%12,ty=flipY?11-y%12:y%12;
    atlas.setTexture('magma_lava',ty*12+tx).setFlip(flipX,flipY).setTint(0xfbc5ab).setDisplaySize(TILE,TILE);
    layer.batchDraw(atlas,sx,sy);
    for(const {dx,dy,ex,ey,w,h} of edges){
     if(magmaTile(x+dx,y+dy)==='M')continue;
     detail.fillStyle(0x2c100c,.83).fillRect(sx+ex,sy+ey,w,h);
     detail.fillStyle(0xff7136,.46).fillRect(sx+ex+(dx>0?-1:dx<0?3:0),sy+ey+(dy>0?-1:dy<0?3:0),dx?1:w,dy?1:h);
    }
    continue;
   }
   const ax=x-F.boss.x+4,ay=y-F.boss.y;
   const arena=tile==='A'&&ax>=0&&ax<9&&ay>=0&&ay<9;
   if(tile==='.'||tile==='H')atlas.setTexture(ROUTE_STONES,variation*16).clearTint().setDisplaySize(TILE,TILE);
   else atlas.setTexture(arena?'magma_arena':tile==='P'||tile==='R'?'magma_face':'magma_floor',arena?ay*9+ax:tile==='P'||tile==='R'?variation%4:variation)
    .setTint(floorTint[tile]??0xd5c0b7).setDisplaySize(TILE,TILE);
   layer.batchDraw(atlas,sx,sy);
   if(magmaTile(x,y-1)==='#'){
    detail.fillStyle(0x10090a,.42).fillRect(sx,sy,TILE,5).fillStyle(0x13080b,.20).fillRect(sx,sy+5,TILE,5);
   }
   if(magmaTile(x-1,y)==='#')detail.fillStyle(0x13080b,.3).fillRect(sx,sy,3,TILE);
   if(tile==='P'||tile==='R'){
    detail.fillStyle(0x211916,.22).fillRect(sx+1,sy+1,TILE-2,TILE-2);
    detail.lineStyle(1,0xc18d5b,.7).strokeRect(sx+2,sy+2,TILE-4,TILE-4);
    for(const [dx,dy] of [[7,7],[41,7],[7,41],[41,41]])detail.fillStyle(0xcd944f,.9).fillCircle(sx+dx,sy+dy,1.25);
   }
   for(const {dx,dy,ex,ey,w,h} of edges){
    if(magmaTile(x+dx,y+dy)!=='M')continue;
    detail.fillStyle(0x20110d,.92).fillRect(sx+ex,sy+ey,w,h);
    const distance=dx>0?-3:dx<0?3:0,rise=dy>0?-3:dy<0?3:0;
    detail.fillStyle(0xf2753b,.61).fillRect(sx+ex+distance,sy+ey+rise,dx?2:w,dy?2:h);
    detail.fillStyle(0xe67e4d,.18).fillRect(sx+ex+distance*2,sy+ey+rise*2,dx?3:w,dy?3:h);
   }
  }
  layer.batchDraw(detail,0,0);
  layer.endDraw();
  return layer;
 });
 scene.events.once('shutdown',()=>{atlas.destroy();detail.destroy();});
 chunks.update();
}

function prepareClickTarget(scene:Phaser.Scene){
 if(scene.textures.exists('magma_valve_hit'))return;
 const target=scene.add.graphics();
 target.fillStyle(0xffffff).fillRect(0,0,12,12);
 target.generateTexture('magma_valve_hit',12,12);
 target.destroy();
}

function mountLavaCurrent(scene:Phaser.Scene){
 const camera=scene.cameras.main;
 const key='magma-lava-motion';
 const blockTiles=12,blockSize=blockTiles*TILE,blockColumns=Math.ceil(F.width/blockTiles);
 const shape=scene.add.graphics().setVisible(false);
 const lava=scene.add.container(0,0).setDepth(-4.8).setVisible(false).setName('magma-lava-current');
 lava.setMask(shape.createGeometryMask());
 const pool:Phaser.GameObjects.Image[]=[];
 let bounds='',count=0,previousFrame=-1;
 function collectVisibleBlocks(left:number,right:number,top:number,bottom:number){
  const used=new Set<number>();
  shape.clear().fillStyle(0xffffff);
  for(let y=top;y<bottom;y++){
   let x=left;
   while(x<right){
    if(magmaTile(x,y)!=='M'){x++;continue;}
    const edge=x++;
    while(x<right&&magmaTile(x,y)==='M')x++;
    const near=magmaTile(edge-1,y)==='M'?0:3,far=magmaTile(x,y)==='M'?0:3;
    shape.fillRect(edge*TILE+near,y*TILE+1,(x-edge)*TILE-near-far,TILE-2);
    const row=Math.floor(y/blockTiles)*blockColumns;
    for(let bx=Math.floor(edge/blockTiles);bx<=Math.floor((x-1)/blockTiles);bx++)used.add(row+bx);
   }
  }
  count=0;
  for(const block of used){
   const x=block%blockColumns,y=Math.floor(block/blockColumns);
   let image=pool[count];
   if(!image){
    image=scene.make.image({key,frame:0,add:false}).setDisplaySize(blockSize,blockSize);
    lava.add(image);
    pool.push(image);
   }
   image.setPosition((x+.5)*blockSize,(y+.5)*blockSize).setFlip(x%2!==0,y%2!==0).setVisible(true);
   count++;
  }
  for(let i=count;i<pool.length;i++)pool[i].setVisible(false);
  lava.setVisible(count>0);
  previousFrame=-1;
 }
 return {
  update(clock:number){
   if(!scene.textures.exists(key))return;
   const view=camera.worldView;
   const left=Math.max(0,Math.floor(view.x/TILE)-1),right=Math.min(F.width,Math.ceil(view.right/TILE)+1);
   const top=Math.max(0,Math.floor(view.y/TILE)-1),bottom=Math.min(F.height,Math.ceil(view.bottom/TILE)+1);
   const signature=left+','+right+','+top+','+bottom;
   if(signature!==bounds){
    bounds=signature;
    collectVisibleBlocks(left,right,top,bottom);
   }
   if(!count)return;
   // Each phase moves only the heat in the existing channels. Geometry and opacity stay fixed.
   const frame=Math.floor(clock/68)%16;
   if(frame===previousFrame)return;
   previousFrame=frame;
   for(let i=0;i<count;i++)pool[i].setFrame(frame);
  },
  destroy(){lava.clearMask(true);lava.destroy();shape.destroy();},
 };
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
  active?:{id:string};
 }
};

export function mountMagmaScenery(scene: MagmaScene, reveal?: (image: Phaser.GameObjects.Image) => void, fog?: Phaser.GameObjects.Graphics){
 const route=mountRouteScenery(scene,3,F,reveal,fog);
 prepareClickTarget(scene);
 const current=mountLavaCurrent(scene);
 const visibleFire=(x:number,y:number)=>{
  const view=scene.cameras.main.worldView;
  return x+39>=view.left&&x-39<=view.right&&y+8>=view.top&&y-102<=view.bottom;
 };
 const titleSigns=F.areas.filter(a=>a.id!=='approach').map(a=>{
  const x=a.sign.x+.5,y=a.sign.y+.15;
  const message=a.id==='entry'?'西の冷却弁を回して橋を渡る':undefined;
  return {id:a.id,x,y,view:mountDungeonSign(scene,x*TILE,y*TILE,a.name,{message,depth:1002})};
 });
 const decor=F.decor.map(p=>{
  const art=decorArt[p.art]??decorArt.crystal;
  const img=scene.add.image((p.x+.5)*TILE,(p.y+1)*TILE,art.key)
   .setOrigin(.5,1).setDepth(p.y+.6).setVisible(false).setName(`magma-decor-${p.art}-${p.x}-${p.y}`);
  img.setScale(art.size/Math.max(img.width,img.height));
  return {p,img};
 });
 const valves=F.valves.map((p,i)=>{
  const img=scene.add.image((p.x+.5)*TILE,(p.y+1)*TILE,'magma-valve')
   .setOrigin(.5,1).setTint(0xc7aaa2).setDepth(p.y+.72).setVisible(false).setName(p.id);
  img.setScale(85/Math.max(img.width,img.height));
  const sign=mountDungeonSign(scene,img.x,img.y-113,i===0?'西の冷却弁':'東の冷却弁',{message:'焼鉄工房の番兵を倒す',depth:1002});
  return {p,img,sign,color:0xb25c39};
 });
 const gateX=(F.gate.x+F.gate.w*.5)*TILE,gateY=(F.gate.y+1)*TILE;
 const doorY=gateY+7;
 const bars=scene.add.image(gateX,doorY,'magma-gate-bars').setOrigin(.5,1).setDisplaySize(126,43)
  .setDepth(F.gate.y+.57).setName('magma-sluice-doors');
 const arch=scene.add.image(gateX,gateY+26,'magma-gate-arch').setOrigin(.5,1).setDisplaySize(176,73)
  .setDepth(F.gate.y+.82).setName('magma-sluice-arch');
 const gateSign=mountDungeonSign(scene,gateX,gateY+48,'熔冠の大門',{message:'番兵を倒し、東西の弁を作動させる',depth:1002});
 const bridges=F.bridges.map(b=>{
  const tiles:Phaser.GameObjects.Image[]=[];
  for(let x=b.x;x<b.x+b.w;x++)for(let y=b.y;y<b.y+b.h;y++)
   tiles.push(scene.add.image((x+.5)*TILE,(y+.5)*TILE,'magma_lava',(y%12)*12+x%12)
    .setDepth(-4).setDisplaySize(TILE,TILE));
  return {b,tiles};
 });
 const start=mountTriggerPanel(scene,F.bossPad.x,F.bossPad.y,'boss');
 const particles=scene.add.graphics().setDepth(41).setName('magma-ambient-embers');
 const light=scene.add.graphics().setDepth(-4.4).setName('magma-local-firelight');
 const emitters=decor.filter(({p})=>p.art==='vent'||p.art==='brazier').map(({p,img})=>{
  const vent=p.art==='vent';
  const y=img.y-img.displayHeight*(vent ? .54 : .48);
  const fire=mountMagmaFlame(scene,{tileX:p.x,tileY:p.y,x:img.x,y,
   depth:p.y+.66,width:vent?76:62,height:vent?101:83});
  return {p,img,y,fire};
 });
 const hearth=F.props.find(p=>p.kind==='hearth');
 const hearthFire=hearth&&mountMagmaFlame(scene,{
  tileX:hearth.x,tileY:hearth.y,x:(hearth.x+.5)*TILE,y:(hearth.y+1)*TILE-(hearth.size??76)*.48,
  depth:hearth.y+.82,width:63,height:85,
 });

 let previousGate:boolean|undefined,lastFX=-Infinity;
 return {
  update(canSee:(x:number,y:number)=>boolean,stairsOpen:boolean){
   route.update(canSee);
   const state=scene.packet.adventure.snapshot;
   const clock=scene.time.now;
   const serverNow=(scene.packet.serverTime??Date.now())+performance.now()-
    (scene.packet.clockReceivedAt??performance.now());
   const phase=state.bossEncounter?.phase;
   for(const {b,tiles} of bridges){
    const open=state.magmaGateOpen||!!state.magmaValves?.[b.id];
    for(const tile of tiles)tile.setVisible(canSee(Math.floor(tile.x/TILE),Math.floor(tile.y/TILE)))
      .setTexture(open?'magma_face':'magma_lava',open?2:Math.floor(clock/115+tile.x+tile.y)%144)
      .setDisplaySize(TILE,TILE).setTint(open?0x81d4e7:0xffffff);
   }
   for(const sign of titleSigns)sign.view.setVisible(
    (sign.id!=='boss'||phase!=='opening'&&phase!=='battle')&&canSee(Math.floor(sign.x),Math.floor(sign.y)));
   for(const {p,img} of decor)img.setVisible(canSee(p.x,p.y));

   for(const valve of valves){
    const {p,img,sign}=valve;
    const visible=canSee(p.x,p.y),charge=Math.max(0,Math.ceil(((state.magmaValves?.[p.id]??0)-serverNow)/1000));
    img.setVisible(visible);
    sign.setVisible(visible);
    if(!visible)continue;
    const synchronized=!!state.magmaGateOpen;
    const color=synchronized||charge?0xffd997:state.magmaMidbossDown?0xe5ba8e:0xc7aaa2;
    if(img.tintTopLeft!==color)img.setTint(color);
    valve.color=synchronized||charge?0xffce70:state.magmaMidbossDown?0xff9342:0xb25c39;
    sign.setMessage(synchronized||charge?'冷却完了':p.x===57||state.magmaMidbossDown?'弁を回して橋を冷やす':'焼鉄工房の番兵を倒す');
   }

   const closed=magmaGateClosed(state),gateSeen=canSee(F.gate.x+1,F.gate.y)||canSee(F.gate.x+1,F.gate.y+1);
   arch.setVisible(gateSeen);bars.setVisible(gateSeen);
   gateSign.setVisible(gateSeen&&canSee(F.gate.x+1,F.gate.y+1));
   gateSign.setMessage(state.magmaGateOpen?(closed?BOSS_ENTRY_SEALED:'東西の圧力がそろい、開門済み'):
    state.magmaMidbossDown?'東西の弁を作動させる':'番兵を倒し、東西の弁を作動させる');
   if(closed!==previousGate){
    scene.tweens.killTweensOf(bars);
    const y=doorY-(closed?0:33),alpha=Number(closed);
    if(gateSeen&&previousGate!==undefined)scene.tweens.add({targets:bars,y,alpha,duration:480,ease:'Cubic.easeOut'});
    else bars.setY(y).setAlpha(alpha);
    previousGate=closed;
   }
   const waiting=state.magmaGateOpen&&!state.stairs&&!stairsOpen&&
    (!state.bossEncounter||state.bossEncounter.phase==='waiting')&&canSee(F.bossPad.x,F.bossPad.y);
   start.update(!!waiting);

   const camera=scene.cameras.main.worldView;
   const used=!!(scene.packet.active&&state.magmaHearthUsed?.includes(scene.packet.active.id));
   for(const {img,y,fire} of emitters){
    fire.update(clock,img.visible&&visibleFire(img.x,y));
   }
   const hearthSeen=!!(hearth&&canSee(hearth.x,hearth.y)&&visibleFire((hearth.x+.5)*TILE,hearth.y*TILE));
   hearthFire?.update(clock,hearthSeen,used);
   current.update(clock);

   if(clock-lastFX<50)return;
   lastFX=clock;
   particles.clear();
   light.clear();
   paintVolcanicAsh(particles,clock,camera,TILE,canSee);
   const glow=(x:number,y:number,intensity:number)=>{
    light.fillStyle(0xe15c20,intensity*.08).fillEllipse(x,y,102,48)
     .fillStyle(0xffa053,intensity*.10).fillEllipse(x,y,68,30)
     .fillStyle(0xffcc86,intensity*.05).fillEllipse(x,y,38,18);
   };
   for(const {p,img,y} of emitters){
    const x=img.x;
    if(!visibleFire(x,y)||!img.visible)continue;
    const wave=Math.sin(clock*.009+p.x*1.9);
    glow(x,img.y-13,.83+wave*.17);
    paintMagmaEmbers(particles,clock,x,y-12,p.y*F.width+p.x);
   }
   if(hearth&&hearthSeen){
    const x=(hearth.x+.5)*TILE,y=(hearth.y+1)*TILE;
    const intensity=(used ? .55 : 1)*(.8+.2*Math.sin(clock*.009));
    glow(x,y-12,intensity);
    paintMagmaEmbers(particles,clock,x,y-48,hearth.y*F.width+hearth.x,intensity);
   }
   for(const {p,img,color} of valves){
    if(!img.visible||!camera.contains(img.x,img.y))continue;
    particles.fillStyle(color,.18+Math.sin(clock*.004+p.x)*.05)
     .fillCircle(img.x,img.y-img.displayHeight*.66,10);
   }
  },
  destroy(){
   route.destroy();
   bridges.forEach(({tiles})=>tiles.forEach(t=>t.destroy()));
   titleSigns.forEach(v=>v.view.destroy());
   decor.forEach(v=>v.img.destroy());
   valves.forEach(v=>{v.img.destroy();v.sign.destroy();});
   gateSign.destroy();
   scene.tweens.killTweensOf(bars);
   emitters.forEach(({fire})=>fire.destroy());
   hearthFire?.destroy();
   [arch,bars,start,light,particles].forEach(o=>o.destroy());
   current.destroy();
  },
 };
}
