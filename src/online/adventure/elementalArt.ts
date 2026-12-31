import {prismColors,summitHint} from './summitEvents';
import {DEEP_THEMES, hasShrine, accent, pathLabel, summitFloor} from './deepThemes';
import {mountDeepShrine} from './deepShrine';
import {railNow} from './railway';
import type Phaser from 'phaser';
import {elementalFloor, elementalGateClosed, inElementalArena} from './elementalLayout';
import {mountDungeonSign} from './dungeonSign';
import {drawPanelGloss} from './panelGloss';
import {streamTerrain, TERRAIN_CHUNK} from './terrainChunks';
import {BOSS_ENTRY_SEALED, mountTriggerPanel} from './triggerPanels';
import type {AdventureSnapshot} from './types';

const T = 48;
const PATH = 'assets/online/elemental-floor-v1/';
const primary = [0x8affe0, 0xffdb69, 0x63ebff, 0xff913b,...DEEP_THEMES.map(t=>t[2])];
const deviceName = ['風見塔', '星鏡', '真珠の祭壇', '双極の結晶',...DEEP_THEMES.map(t=>t[3])];
const gateName = ['風鳴りの門', '天光の門', '珊瑚の水門', '氷焔の封印',...DEEP_THEMES.map(t=>t[4])];
const eventName = ['金羽の宝島', '星の聖歌', '迷子の子ガメ', '双極の鍛冶場',...DEEP_THEMES.map(t=>t[6])];
const gateText = ['三つの風見塔を起動する', '左右の星鏡を灯す', '三つの祭壇で潮を変える', '火と氷の結晶を起動する',...DEEP_THEMES.map(t=>t[5])];
const center = (tile: number) => (tile + .5) * T;
const keyOf = (id: number, name: string) => 'elemental' + id + '_' + name;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const dirs = [[0,-1],[1,0],[0,1],[-1,0]] as const;
const edge = (v: string) => v === 'M' || v === '#' || v === 'T';
const seed = (x: number, y: number) => ((x * 241 + y * 751 + x * y * 577) ^ (x * 178 + y * 113)) >>> 0;

type Image = Phaser.GameObjects.Image;
type Graphics = Phaser.GameObjects.Graphics;
type Point = {x: number; y: number};
type Visibility = (x: number, y: number) => boolean;

export function preloadElementalArt(scene: Phaser.Scene, id: number) {
 const folder=id>30?'assets/online/arc50/':id>10?'assets/online/deep-floor-v1/':PATH;
 const image = (name: string, file = name + id) => {
  const key = keyOf(id, name);
  if (!scene.textures.exists(key)) scene.load.image(key, (name==='glow'?PATH:name==='column'&&id>30?'assets/online/deep-floor-v1/':name==='prop'||name==='sky'?'assets/online/arc50/':folder) + file + '.webp');
 };
 const sheet = (name: string, file: string, frameWidth: number, frameHeight: number) => {
  const key = keyOf(id, name);
  if (!scene.textures.exists(key)) scene.load.spritesheet(key, folder + file + '.webp', {frameWidth, frameHeight});
 };
 // Match shelter silhouettes to the destination (e.g. ships on 47F and ice on 48F).
 const column=[13,20,14,17,14,16,29,22,16,25,12,18,23,17,24,19,13,28,27,30][(id-31)%20];
 for (const name of ['sky','column','prop','event']) image(name,id>30&&name==='column'?'column'+column:name+id);
 image('glow','glow');
 if(hasShrine(id))for(const name of ['base','left','right',...(id===15?['rotor']:['beam','sun','moon'])])image(name);
 sheet('tiles', 'tiles' + id, T, T);
 sheet('arena', 'arena' + id, T, T);
 if (id === 7 || id === 9) image('strike');
 if (id === 9) image('bubble','bubble');
 if (id === 10) for (const kind of ['fire','ice']) sheet(kind,kind,280,160);
}

export function elementalPropArt(prop: {kind:string;chestType?:string}): {key:string;frame?:number;alpha?:number} {
 if (prop.kind === 'portal') return {key:'adventure_detail_v2',frame:14};
 if (prop.kind === 'stairs') return {key:'boss_stage_stairs'};
 // The station owns the visible grille; this image only receives the click.
 if (prop.kind === 'rail') return {key:'maze_rail_gate',alpha:.001};
 return {key:'online_chest_' + (prop.chestType === 'gold' ? 'rare' : prop.chestType ?? 'common')};
}

/** The atlas contains sixteen connected edge variants per material and a separate front face.
 * Only the cells of a raised/lowered path live outside the static terrain chunks. */
export function drawElementalGround(scene: Phaser.Scene, id: number) {
 const floor = elementalFloor(id), {arena} = floor;
 const tiles = keyOf(id,'tiles'), stage = keyOf(id,'arena');
 const stamp = scene.make.image({key:tiles,frame:0,add:false}).setOrigin(0);
 const cell = (x:number,y:number) => floor.rows[y]?.[x] ?? '#';
 const terrain = streamTerrain(scene, floor.width, floor.height, (cx,cy) => {
  const side = TERRAIN_CHUNK*T;
  const chunk = scene.add.renderTexture(cx*T,cy*T,side,side).setOrigin(0).setDepth(-5).setName('elemental-terrain');
  chunk.beginDraw();
  for (let y=cy;y<Math.min(floor.height,cy+TERRAIN_CHUNK);y++) {
   for (let x=cx;x<Math.min(floor.width,cx+TERRAIN_CHUNK);x++) {
    const tile = cell(x,y), px=(x-cx)*T, py=(y-cy)*T, variation=seed(x,y)%8;
    const icy = (id===10||hasShrine(id)||id>=21) && x>floor.boss.x;
    const ax=x-arena.x+1, ay=y-arena.y+1;
    if (tile==='X'||tile==='Y'||tile==='T') continue;
    if (tile!=='R' && tile!=='M' && ax>=0 && ax<arena.w+2 && ay>=0 && ay<arena.h+2) {
     // Side walls are in the outside cell of the arena atlas. The walkable cells remain 48 px.
     stamp.setTexture(stage,ay*(arena.w+2)+ax);
     if (tile==='#' && ax>=1&&ax<=arena.w && ay>=1&&ay<=arena.h) stamp.setTexture(tiles,8*16+15);
    } else if (edge(tile)) {
     // Perimeter masonry replaces the thin hanging fascia.
     continue;
    } else {
     let mask=0;
     for(let bit=0;bit<4;bit++) if(edge(cell(x+dirs[bit][0],y+dirs[bit][1]))) mask|=1<<bit;
     const material=(tile==='H'||tile==='B')?10:variation+(icy?12:0);
     stamp.setTexture(tiles,material*16+mask);
    }
    chunk.batchDraw(stamp,px,py);
   }
  }
  chunk.endDraw();
  return chunk;
 });
 scene.events.once('shutdown',()=>{terrain.destroy();stamp.destroy();});
}

function mountBackdrop(scene: Phaser.Scene, id: number, fog: Graphics) {
 const backdrop=scene.add.image(0,0,keyOf(id,'sky')).setDepth(-8).setName('elemental-sky');
 // Reuse exactly the same background above the opaque sight mask, never the hidden terrain.
 const covered=scene.add.image(0,0,keyOf(id,'sky')).setDepth(fog.depth+.3)
  .setMask(fog.createGeometryMask()).setName('elemental-sky-fog');
 const plan=elementalFloor(id);
 function update(){
  const view=scene.cameras.main.worldView;
  const width=Math.max(view.width+80,view.height+80),height=width;
  const offsetX=(view.centerX/(plan.width*T)-.5)*56;
  const x=view.centerX+offsetX,y=view.centerY+(view.centerY/(plan.height*T)-.5)*58;
  for(const image of [backdrop,covered]){
   image.setDisplaySize(width,height).setPosition(x,y).setTint(0x8995a9);
  }
 }
 update();
 return {update,destroy(){covered.clearMask(true);covered.destroy();backdrop.destroy();}};
}

function mountCauseways(scene: Phaser.Scene, id: number) {
 const floor=elementalFloor(id);
 const panels: {x:number;y:number;alt:boolean;image:Image}[]=[];
 floor.rows.forEach((row,y)=>{
  for(let x=0;x<row.length;x++){
   const v=row[x]; if(v!=='X'&&v!=='Y') continue;
   let mask=0;
   for(let i=0;i<4;i++) if(edge(floor.rows[y+dirs[i][1]]?.[x+dirs[i][0]]??'#'))mask|=1<<i;
   const material=id===9&&v==='Y'?10:(seed(x,y)%8)+((id===10||hasShrine(id)||id>=21)&&x>floor.boss.x?12:0);
   const image=scene.add.image(center(x),center(y),keyOf(id,'tiles'),material*16+mask)
    .setDepth(-4.85).setVisible(false).setName('elemental-bridge-'+v);
   image.setTint(id>10?accent(id,x>floor.boss.x):id===7?0xc5ffdd:id===8?0xffe39a:id===9?0xb5faff:x>floor.boss.x?0xcdf3ff:0xffc381);
   panels.push({x,y,alt:v==='X',image});
  }
 });
 const glow=scene.add.graphics().setDepth(-4.8);
 let current:boolean|undefined,changeAt=-Infinity,last=-Infinity;
 return {
  update(alt:boolean,see:Visibility,t:number){
   if(current!==alt){changeAt=current===undefined?-Infinity:t;current=alt;last=-Infinity;}
   if(t-last<43)return;
   last=t;glow.clear();
   const progress=clamp((t-changeAt)/400);
   for(const {x,y,alt:mode,image} of panels){
    const raised=alt===mode,amount=raised?1-Math.pow(1-progress,3):Math.pow(1-progress,3);
    const visible=see(x,y),px=center(x),py=center(y);
    image.setVisible(visible&&amount>.02);
    if(!visible)continue;
    image.setY(py+12*(1-amount)).setAlpha(amount);
    const color=id>10?accent(id,x>floor.boss.x):id===10&&x>floor.boss.x?0x98efff:primary[id-7];
    if(!raised){
     const u=(t/1700+(x+y)*.17)%1;
     glow.lineStyle(1,color,.55*(1-u)).strokeEllipse(px,py,8+u*40,3+u*19);
     continue;
    }
    glow.fillStyle(color,.1).fillRect(px-23,py-23,46,46);
    const f=(t/1100+(x+y)*.13)%1;
    if(id===7){
     for(const d of [-1,1]){
      glow.lineStyle(2,0xeefff5,.4+.52*f);
      if(mode)glow.lineBetween(px-14+f*16,py+d*10,px-7+f*16,py);
      else glow.lineBetween(px+d*10,py+14-f*16,px,py+7-f*16);
     }
    }else drawPanelGloss(glow,px-24,py-24,t,(x+y)*.11);
   }
  },
  destroy(){glow.destroy();for(const p of panels)p.image.destroy();},
 };
}

function gateGrille(scene: Phaser.Scene, id: number, rect: {x:number;y:number;w:number;h:number}, rear: boolean) {
 const g=scene.add.graphics().setDepth(rect.y+.47).setName(rear?'elemental-rear-seal':'elemental-gate');
 const x=rect.x*T,y=rect.y*T,w=rect.w*T,h=rect.h*T,color=primary[id-7];
 g.fillStyle(0x0d1424,.74).fillRect(x,y,w,h);
 const high=rear?0:26;
 for(let left=x+4;left<=x+w-4;left+=11){
  g.fillStyle(0x213142,.98).fillRect(left,y-high,5,h+high-4)
   .fillStyle(0xa87436,1).fillRect(left+1,y-high,3,h+high-4)
   .fillStyle(0xffde99,.8).fillRect(left+1,y-high,1,h+high-4);
 }
 for(const row of [y-high,y+h-13]){
  g.fillStyle(0x172233).fillRect(x,row,w,10).fillStyle(0xa77443).fillRect(x,row+1,w,7)
   .fillStyle(0xffe2ab).fillRect(x,row+2,w,1).fillStyle(color).fillRect(x,row+5,w,1);
 }
 const cx=x+w/2,cy=y+(h-high)/2;
 g.fillStyle(0x0b2335).fillCircle(cx,cy,15).lineStyle(2,0xffd385).strokeCircle(cx,cy,15)
  .fillStyle(color).fillTriangle(cx,cy-11,cx-7,cy,cx+7,cy)
  .fillStyle(color,.72).fillTriangle(cx,cy+11,cx-7,cy,cx+7,cy);
 return g.setVisible(false);
}

function sparkle(g:Graphics,x:number,y:number,r:number,color:number,alpha:number){
 g.fillStyle(color,alpha).fillTriangle(x-r,y,x,y-1.3,x+r,y)
  .fillTriangle(x-r,y,x,y+1.3,x+r,y).fillTriangle(x,y-r*1.4,x-1.5,y,x,y+r*1.4)
  .fillTriangle(x,y-r*1.4,x+1.5,y,x,y+r*1.4);
}

function mountAmbient(scene:Phaser.Scene,id:number) {
 const floor=elementalFloor(id);
 const particles=scene.add.graphics().setDepth(31).setName('elemental-weather');
 const quiet=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 let last=-Infinity;
 return {
  update(see:Visibility,now:number){
   if(quiet||now-last<53)return;
   last=now;particles.clear();
   const view=scene.cameras.main.worldView;
   const w=Math.max(1,view.width),h=Math.max(1,view.height);
   const count=Math.min(44,Math.max(15,Math.round(w*h/15800)));
   for(let i=0;i<count;i++){
    const speed=.65+(i%7)*.08,t=now*speed;
    const x=view.left+((i*293+t*(id===7||id===15||id===24||id===28?.13:id===12?.072:.009))%w)+Math.sin(i+t*.002)*7;
    const ice=id===10&&x>center(floor.boss.x);
    const y=view.top+((i*179+t*(ice||id===7||id===16||id===17||id===36||id===49||id===22||id===23||id===25||id===28?.046:-.042))%h+h)%h;
    if(!see(Math.floor(x/T),Math.floor(y/T)))continue;
    const alpha=.45+.25*Math.sin(i+now*.003);
    if(id>10){
     const c=summitFloor(id)?.event==='prism'?prismColors[i%7]:accent(id,x>center(floor.boss.x));
     if(id===21||id===26||id===31||id===38||id===42||id===47){
      const r=1+i%4;
      particles.lineStyle(1,c,alpha*.64).strokeCircle(x,y,r).fillStyle(0xffffff,.55).fillCircle(x-1,y-r*.55,.82);
     }else if(id===23||id===29||id===35||id===43||id===39){
      particles.lineStyle(1.3,c,alpha).lineBetween(x-3,y-5,x,y).lineBetween(x,y,x-2,y+2).lineBetween(x-2,y+2,x+1,y+5);
     }else if(id===24||id===27||id===33||id===34||id===37||id===45){
      particles.fillStyle(c,alpha*.4).fillEllipse(x,y,4,9).fillStyle(0xfff0ac,alpha).fillCircle(x,y,1.55);
     }else if(id===16||id===17){
      const r=Math.sin(i+t*.004)*4;
      particles.fillStyle(c,alpha+.14).fillTriangle(x-4,y+r,x,y-2,x+5,y-r).fillStyle(id===16?0xd7fb98:0xffbcba,alpha).fillTriangle(x-4,y+r,x,y+2,x+5,y-r);
     }else if(id===15||id===12||id===28||id===41||id===48){
      particles.lineStyle(1,c,.75*alpha).lineBetween(x,y,x-4-i%15,y-2);
     }else if(id===11||id===13){
      particles.fillStyle(c,alpha*.19).fillCircle(x,y,4).fillStyle(c,alpha).fillCircle(x,y,1.55);
     }else sparkle(particles,x,y,1+i%4,c,.8*alpha);
    }else if(id===7){
     const dy=Math.cos(i+t*.004)*4;
     particles.fillStyle(i%2?0x91df56:0x399965,alpha+.1).fillTriangle(x-5,y+dy,x,y-2,x+5,y-dy)
      .fillStyle(0xe8ffac,alpha).fillTriangle(x-5,y+dy,x,y+2,x+5,y-dy);
    }else if(id===9){
     const r=1+i%4;
     particles.lineStyle(1,0xbfffff,alpha).strokeCircle(x,y,r).fillStyle(0xffffff,.81).fillCircle(x-1,y-r*.56,.8);
    }else if(id===8||ice)sparkle(particles,x,y,1+i%4,ice?0xf4ffff:0xffefad,alpha);
    else particles.fillStyle(0xff5d18,alpha*.63).fillEllipse(x,y,4,8)
     .fillStyle(0xffdc69,alpha+.16).fillEllipse(x,y,2,5);
   }
  },
  destroy(){particles.destroy();},
 };
}

function mountDevices(scene:Phaser.Scene,id:number,reveal:(image:Image)=>void){
 const floor=elementalFloor(id),i=id-7;
 const glow=scene.add.graphics().setDepth(-.82);
 const energy=scene.add.graphics().setDepth(29);
 const list=[...floor.crests.map(p=>({...p,event:false})),...floor.eventPads.map(p=>({...p,event:true}))];
 const pads=list.map(p=>{
  const x=center(p.x),y=center(p.y),ice=id===10&&p.x>floor.boss.x;
  const plate=!p.event&&hasShrine(id);
  const texture=plate?(p.order===1?'left':'right'):p.event?'event':id===10&&!ice?'column':'prop';
  const body=scene.add.image(x,y,keyOf(id,texture)).setOrigin(.5,(p.event||plate) ? .5 : .99)
   .setDepth(p.event||plate?-.76:p.y-.15).setVisible(false).setName(p.id);
  const height=p.event||plate?47:100;
  body.setDisplaySize(height*body.width/body.height,height);
  const name=p.event&&floor.eventPads.length===1?eventName[i]:p.event?'':id===10?(ice?'氷の結晶':'火の結晶'):deviceName[i];
  const badge=scene.add.text(x+(plate?(p.order===1?16:-16):0),y+(p.event?(id>=21?-59:-32):38),'',{
   fontFamily:'"Yu Gothic", Meiryo, sans-serif',fontSize:'12px',fontStyle:'bold',color:'#ffefce',
   backgroundColor:'#0d1727ed',padding:{x:6,y:3},
  }).setOrigin(.5).setDepth(95).setVisible(false);
  return {p,body,badge,name,x,y,plate,color:summitFloor(id)?.event==='prism'?prismColors[p.order-1]:id>=21?accent(id,p.x>floor.boss.x):plate?accent(id,p.order===2):ice?0x71dcff:primary[i]};
 });
 const bridgeHint=id>10?[pathLabel(id,false),pathLabel(id,true)]:[
  ['北へ開通','東へ開通'],['西側へ開通','東側へ開通'],['満潮','干潮'],['溶岩が固まった','氷壁が融けた'],
 ][i];
 const eventHint=['風を東へ','星を順に踏む','潮を引かせる','火の炉 → 氷の泉'][i];
 let last=-Infinity;
 return {
  update(s:AdventureSnapshot,see:Visibility,t:number){
   const alt=!!s.elementAlt,done=s.elementCrests??[],steps=s.eventSteps??[];
   const redraw=t-last>=42;
   if(redraw){last=t;glow.clear();energy.clear();}
   const timeLeft=(id===18||summitFloor(id)?.event==='timed')&&steps.length===1&&s.eventAt?Math.max(0,Math.min(12,Math.ceil((s.eventAt+12000-railNow(scene))/1000))):0;
   for(const {body,badge,name,p,x,y,color,plate} of pads){
    const shown=see(p.x,p.y)&&(!p.event||id!==9||!s.eventDone);
    body.setVisible(shown);badge.setVisible(shown);
    if(!shown)continue;
    const hint=id>=21&&p.event&&!s.eventDone?summitHint(id,p.order,steps.length,alt,timeLeft):null;
    const active=p.event
     ? !!s.eventDone||(hint?.active??((id!==18||timeLeft>0)&&steps.includes(p.id)))
     : done.includes(p.id);
    let eligible=true;
    if(!p.event){
     if(id===11||id===15||summitFloor(id)?.order)eligible=p.order<=done.length+1;
    }else if(hint)eligible=hint.eligible;
    else if(id===18)eligible=p.order===(timeLeft?2:1);
    else if(id===7||id===9)eligible=alt;
    else eligible=p.order===steps.length+1&&(id!==17||alt===(p.order===1));
    body.setAlpha(p.event?(active?.43:eligible?1:.58):1);
    if(!p.event&&!plate)reveal(body);
    if(!redraw)continue;
    const pulse=.6+.4*Math.sin(t*.004),highlight=active?0x8af0bd:eligible?color:0x65728c;
    let label='';
    if(p.event){
     if(s.eventDone)label='宝箱解放';
     else if(hint)label=(active?'✓ ':'')+hint.text+(hint.eligible?'\n'+eventName[i]:'');
     else if(id===18)label=timeLeft?'双鏡 '+p.order+'・残り'+timeLeft+'秒':'双鏡 '+p.order+'・12秒以内';
     else if(id===17)label=(active?'✓ ':'')+'薔薇 '+p.order+'・'+pathLabel(id,p.order===1);
     else if(id>10)label=(active?'✓ ':'')+eventName[i]+' '+p.order;
     else if(id===9&&active)label='満潮に戻そう';
     else if(id===7||id===9)label=eligible?name:eventHint;
     else label=(active?'✓ ':'')+(id===10?(p.order===1?'① 火の炉':'② 氷の泉'):'星 '+p.order);
    }else if(plate)label=(active?'✓ ':'')+(id===15?(p.order===1?'① 風の印':'② 雷の印'):(p.order===1?'太陽の印':'月の印'));
    else label=(active?'✓ ':'')+name+(id>10?' '+p.order:'')+' · '+bridgeHint[Number(alt)];
    if(badge.text!==label)badge.setText(label);
    glow.fillStyle(0x101d2e,.93).fillRoundedRect(x-22,y-22,44,44,6)
     .lineStyle(2,highlight,.8).strokeRoundedRect(x-21,y-21,42,42,6)
     .lineStyle(1,0xf9d89d,.67).strokeCircle(x,y,17)
     .fillStyle(highlight,.15+.18*pulse).fillCircle(x,y,14);
    if(!active||!p.event)drawPanelGloss(glow,x-22,y-22,t,p.order*.25,44);
    if(plate){
     if(active||eligible)sparkle(energy,x+8,y-17-pulse*10,active?6:3,color,.93);
     continue;
    }
    if(p.event){
     if(id!==8)body.setY(y+2*Math.sin(t*.004));
     if(id>=21&&active){
      const n=summitFloor(id)?.event==='prism'?7:4;
      for(let j=0;j<n;j++){
       const a=j*Math.PI*2/n-t*.00064;
       const c=summitFloor(id)?.event==='prism'?prismColors[j]:accent(id,j%2===0);
       sparkle(energy,x+Math.cos(a)*20,y+Math.sin(a)*15,1.8+pulse,c,.85);
      }
     }
     if(!active&&eligible) {
      glow.lineStyle(1.5,highlight,.7*pulse).strokeCircle(x,y,28+pulse*5);
      sparkle(energy,x+15,y-15,4+pulse*3,0xffecac,.91);
     }
     continue;
    }
    body.setY(y-18);
    const focus=y-82;
    sparkle(energy,x,focus,5+4*pulse,0xfffadd,.81);
    if(id===8&&active){
     const dir=Math.sign(floor.boss.x-p.x);
     for(let step=1;step<=8;step++){
      if(!see(p.x+step*dir,p.y))break;
      const start=x+(step-1)*dir*T,end=start+dir*T;
      energy.lineStyle(10,0xffbc44,.21).lineBetween(start,focus,end,focus)
       .lineStyle(4,0xffda68,.75).lineBetween(start,focus,end,focus)
       .lineStyle(1.7,0xffffee,.97).lineBetween(start,focus,end,focus);
     }
    }
    if(id===9){
     const u=(t/1450)%1;
     glow.lineStyle(2,color,.9*(1-u)).strokeEllipse(x,y-18,44+76*u,12+25*u);
    }
    const amount=id===7?10:5;
    for(let j=0;j<amount;j++){
     const u=(j/amount+t*.00048)%1,angle=j*2.4+t*.003;
     const px=x+Math.cos(angle)*(id===7?27:13+11*u);
     if(id===7){
      const py=focus+Math.sin(angle)*27;
      energy.lineStyle(1.5,color,.74).lineBetween(px,py,x+Math.cos(angle+.29)*27,focus+Math.sin(angle+.29)*27);
     }else energy.fillStyle(color,Math.sin(u*Math.PI)*.8).fillCircle(px,y-35-u*83,1+j%2);
    }
   }
  },
  destroy(){glow.destroy();energy.destroy();for(const {body,badge} of pads){body.destroy();badge.destroy();}},
 };
}

function mountShelters(scene:Phaser.Scene,id:number,reveal:(image:Image)=>void){
 const floor=elementalFloor(id);
 const base=scene.add.graphics().setDepth(-1.31);
 const shelters=floor.shelters.map(point=>{
  const px=center(point.x),py=center(point.y);
  const prop=scene.add.image(px,py+(id===9?-10:21),keyOf(id,id===7||id>10?'column':id===8?'prop':'bubble'))
   .setOrigin(.5,id===9?.5:.98).setDepth(id===9?point.y+1:point.y-.25).setVisible(false).setName('elemental-shelter');
  const size=id===7?137:id===8?111:108;
  prop.setDisplaySize(size*prop.width/prop.height,size);
  const range:Point[]=[];
  for(let dx=-3;dx<=1;dx++)for(let dy=-1;dy<=2;dy++){
   if(id===7?dy===0&&dx<=0:id===8?Math.abs(dx)<=1&&dy>=0:Math.abs(dx)+Math.abs(dy)<=1)
    range.push({x:point.x+dx,y:point.y+dy});
  }
  return {point,prop,range};
 });
 let last=-Infinity;
 return {
  update(s:AdventureSnapshot,see:Visibility,t:number){
   if(!shelters.length)return;
   const redraw=t-last>=51;
   if(redraw){last=t;base.clear();}
   const target=s.telegraphs?.some(w=>w.source===floor.boss.id&&w.pattern===0);
   for(const {point,prop,range} of shelters){
    const shown=s.bossEncounter?.phase!=='cleared'&&see(point.x,point.y);
    prop.setVisible(shown);
    if(!shown)continue;
    reveal(prop);
    if(id===9)prop.setY(center(point.y)-10+Math.sin(t*.003+point.x)*3);
    if(redraw&&target){
     const strength=.7+.23*Math.sin(t*.008);
     for(const cell of range){
      if(!see(cell.x,cell.y))continue;
      base.fillStyle(0x17debe,.22).fillRect(cell.x*T+1,cell.y*T+1,T-2,T-2)
       .lineStyle(2.2,0x90fff3,strength).strokeRoundedRect(cell.x*T+2,cell.y*T+2,T-4,T-4,4);
     }
    }
   }
  },
  destroy(){base.destroy();for(const {prop} of shelters)prop.destroy();},
 };
}

export function mountElementalScenery(scene:Phaser.Scene,id:number,reveal:(image:Image)=>void,fog:Graphics){
 const floor=elementalFloor(id),index=id-7;
 const backdrop=mountBackdrop(scene,id,fog);
 const ambient=mountAmbient(scene,id);
 const devices=mountDevices(scene,id,reveal);
 const shrine=mountDeepShrine(scene,id,reveal);
 const spans=mountCauseways(scene,id);
 const shelters=mountShelters(scene,id,reveal);
 const {gate,railway:{rear},bossPad}=floor;
 const frontGate=gateGrille(scene,id,gate,false),rearGate=gateGrille(scene,id,rear,true);
 const seal=mountDungeonSign(scene,(gate.x+gate.w/2)*T,center(gate.y)+48,gateName[index],{message:gateText[index]});
 const side=mountDungeonSign(scene,center(rear.x+1),center(rear.y)-42,gateName[index],{message:gateText[index]});
 const start=mountTriggerPanel(scene,bossPad.x,bossPad.y,'boss');
 const signs=floor.areas.map(area=>({area,sign:mountDungeonSign(scene,center(area.sign.x),center(area.sign.y)-18,area.name)}));
 // On deep floors the interactive device already occupies the center of the room.
 const ornaments=id>30?floor.decor.filter(d=>d.art!=='prop'||!floor.crests.some(c=>Math.abs(c.x-d.x)<=2&&Math.abs(c.y-d.y)<=2)):floor.decor;
 const staticProps=[...ornaments,...[gate.x-1,gate.x+gate.w].map((x,n)=>({
  x,y:gate.y,size:127,art:n===1&&(id===10||hasShrine(id)||id>=21)?'prop':'column',
 }))];
 const decor=staticProps.map(prop=>{
  const x=center(prop.x),y=(prop.y+.97)*T;
  const shadow=scene.add.ellipse(x+3,y-4,prop.size*.56,prop.size*.13,0x061324,.37).setDepth(-1.27);
  const body=scene.add.image(x,y,keyOf(id,prop.art)).setOrigin(.5,.97).setDepth(prop.y+.45)
   .setName('elemental-'+prop.art).setVisible(false);
  body.setDisplaySize(prop.size*body.width/body.height,prop.size);
  return {body,shadow,prop};
 });
 return {
  update(s:AdventureSnapshot,see:Visibility){
   const now=scene.time.now,closed=elementalGateClosed(id,s);
   const phase=s.bossEncounter?.phase,battle=phase==='opening'||phase==='battle';
   const nearFront=see(gate.x+1,gate.y+1)||see(gate.x+1,gate.y-1)||see(gate.x+1,gate.y);
   const nearRear=see(rear.x+1,rear.y)||see(rear.x-1,rear.y)||see(rear.x,rear.y+1);
   frontGate.setVisible(nearFront&&closed);rearGate.setVisible(nearRear&&closed);
   seal.setVisible(nearFront&&closed);side.setVisible(nearRear&&closed);
   if(closed&&(nearRear||nearFront)){
    const label=battle?BOSS_ENTRY_SEALED:gateText[index]+'  '+(s.elementCrests?.length??0)+' / '+floor.crests.length;
    side.setMessage(label);seal.setMessage(label);
   }
   for(const {body,prop,shadow} of decor){
    const show=prop.y===gate.y&&Math.abs(prop.x-gate.x)<=gate.w?nearFront:see(prop.x,prop.y);
    body.setVisible(show);shadow.setVisible(show);
    if(show)reveal(body);
   }
   for(const {area,sign} of signs){
    const {x,y}=area.sign;
    sign.setVisible(see(x,y)&&!(inElementalArena(id,x,y)&&(battle||s.stairs)));
   }
   start.update(!!s.elementGateOpen&&phase==='waiting'&&see(bossPad.x,bossPad.y));
   backdrop.update();spans.update(!!s.elementAlt,see,now);ambient.update(see,now);
   devices.update(s,see,now);shrine?.update(s,see,now);shelters.update(s,see,now);
  },
  destroy(){
   start.destroy();seal.destroy();side.destroy();frontGate.destroy();rearGate.destroy();
   backdrop.destroy();spans.destroy();ambient.destroy();devices.destroy();shrine?.destroy();shelters.destroy();
   for(const {body,shadow} of decor){body.destroy();shadow.destroy();}
   for(const {sign} of signs)sign.destroy();
  },
 };
}
