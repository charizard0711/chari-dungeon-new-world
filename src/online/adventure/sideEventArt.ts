import type Phaser from 'phaser';
import type {SideEvent} from './sideEvents';
import {WALL_MATERIAL_KEY} from './wallMasonry';

const TILE = 48;
const PREFIX = 'side-event-art-';
const MIMIC_HP = 3;

export const SIDE_EVENT_ASSETS = {
  'side-event-booth': 'assets/online/housing-v1/booth.webp',
  'side-event-mole': 'assets/monsters/m_mole.png',
  'side-event-gate': 'assets/treasury/golden-door.png',
} as const;

type Point = {x:number; y:number};
export type SideEventTarget = Point & {
  action:'interact'|'strike'|'claim'|'push'|'catch'|'gem';
  index?:number;
};
type Prop = Point & {
  id:string;
  art:string;
  size:number;
  floor?:boolean;
  target?:SideEventTarget;
  moving?:boolean;
  flip?:boolean;
  hp?:number;
  angle?:number;
};
type View = {
  prop:Prop;
  image:Phaser.GameObjects.Image;
  zone:Phaser.GameObjects.Zone;
  health?:Phaser.GameObjects.Graphics;
  motion?:{x:number;y:number;at:number};
  enabled:boolean;
};
type Painter = (ctx:CanvasRenderingContext2D) => void;
type PaintFrame = Phaser.Textures.Frame;

const clamp = (value:number) => Math.min(1, Math.max(0, value));
const palette = {
  0: WALL_MATERIAL_KEY,
  1: WALL_MATERIAL_KEY,
  2: 'snow_ice_rock',
  3: 'magma_wall',
  4: 'storm_rock',
  5: 'dark_rock',
} as const;

function polygon(ctx:CanvasRenderingContext2D, points:readonly number[][], close = true) {
  const [start, ...rest] = points;
  ctx.moveTo(start[0],start[1]);
  for (const [x,y] of rest) ctx.lineTo(x,y);
  if (close) ctx.closePath();
}

function gradient(ctx:CanvasRenderingContext2D, y:number, height:number, top:string, bottom:string) {
  const fill = ctx.createLinearGradient(0,y,0,y+height);
  fill.addColorStop(0,top);
  fill.addColorStop(1,bottom);
  return fill;
}

function glow(ctx:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,color:string) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(rx,ry);
  const light = ctx.createRadialGradient(0,0,0,0,0,1);
  light.addColorStop(0,color);
  light.addColorStop(1,'transparent');
  ctx.fillStyle = light;
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}

function jewel(ctx:CanvasRenderingContext2D,x:number,y:number,size:number,top:string,mid:string,deep:string) {
  ctx.beginPath();
  polygon(ctx,[[x,y-size],[x+size*.73,y-size*.37],[x+size*.55,y+size*.52],[x,y+size], [x-size*.63,y+size*.4],[x-size*.75,y-size*.37]]);
  ctx.fillStyle = deep;
  ctx.fill();
  ctx.beginPath();
  polygon(ctx,[[x,y-size],[x+size*.73,y-size*.37],[x,y+size*.42],[x-size*.75,y-size*.37]]);
  ctx.fillStyle = mid;
  ctx.fill();
  ctx.beginPath();
  polygon(ctx,[[x,y-size],[x-size*.13,y+size*.1],[x-size*.75,y-size*.37]]);
  ctx.fillStyle = top;
  ctx.fill();
}

function drawFrame(ctx:CanvasRenderingContext2D,frame:PaintFrame|undefined,x:number,y:number,width:number,height:number) {
  if (frame) ctx.drawImage(frame.source.image as CanvasImageSource,frame.cutX,frame.cutY,frame.cutWidth,frame.cutHeight,x,y,width,height);
}

const cracks = [
  [[-11,-24],[-8,-16],[-10,-10],[-3,-5],[2,-7],[6,-1],[2,7],[9,11],[8,18],[14,24]],
  [[-3,-5],[-9,0],[-15,1],[-18,8],[-24,11]],
  [[6,-1],[12,-7],[18,-8],[20,-14],[24,-16]],
  [[2,7],[-2,12],[-1,18],[-7,24]],
  [[-8,-16],[-1,-18],[2,-24]],
  [[9,11],[15,10],[20,15],[24,13]],
  [[-9,0],[-12,-6],[-18,-7],[-24,-12]],
  [[12,-7],[12,-15],[17,-19],[17,-24]],
];

function paintWall(ctx:CanvasRenderingContext2D,frame:PaintFrame|undefined,hits:number,open:boolean) {
  ctx.translate(34,34);
  function stone() {
    ctx.fillStyle = '#51474a';
    ctx.fillRect(-24,-24,48,48);
    if (frame?.texture.key === WALL_MATERIAL_KEY) {
      ctx.drawImage(frame.source.image as CanvasImageSource,73,0,52,61,-24,-24,48,48);
    } else drawFrame(ctx,frame,-24,-24,48,48);
    ctx.fillStyle = gradient(ctx,-24,48,'rgba(101,91,93,.19)','rgba(10,6,16,.68)');
    ctx.fillRect(-24,-24,48,48);
  }
  if (open) {
    const rims = [
      [[-24,-24],[-16,-24],[-13,-18],[-18,-11],[-13,-7],[-17,3],[-14,9],[-20,16],[-17,24],[-24,24]],
      [[24,-24],[17,-24],[19,-18],[15,-12],[18,-4],[13,1],[18,6],[16,12],[21,16],[18,24],[24,24]],
    ];
    for (const rim of rims) {
      ctx.save();
      ctx.beginPath();
      polygon(ctx,rim);
      ctx.clip();
      stone();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#b09aa8';
      ctx.stroke();
      ctx.restore();
    }
    for (const [x,y,size] of [[-15,18,2.8],[14,16,3.6],[17,21,2.1],[-16,-16,2.8]]) {
      jewel(ctx,x,y,size,'#b4a0b0','#756574','#412f43');
    }
    return;
  }
  stone();
  ctx.fillStyle = 'rgba(12,8,17,.72)';
  ctx.fillRect(-24,22,48,2);
  ctx.fillStyle = 'rgba(167,147,133,.42)';
  ctx.fillRect(-24,8,48,1);
  glow(ctx,0,0,34,33,'rgba(151,51,223,.32)');
  ctx.beginPath();
  for (const points of cracks.slice(0,2+hits*3)) polygon(ctx,points,false);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.lineWidth = 2.7+hits;
  ctx.strokeStyle = '#1a0729';
  ctx.stroke();
  ctx.shadowColor = '#a324f1';
  ctx.shadowBlur = 4+hits*3;
  ctx.lineWidth = 1.7+hits*.64;
  ctx.strokeStyle = '#bd60fc';
  ctx.stroke();
  ctx.lineWidth = .53+hits*.38;
  ctx.strokeStyle = 'rgba(251,224,255,.82)';
  ctx.stroke();
  ctx.shadowBlur = 0;
  if (hits) jewel(ctx,6,-1,2+hits,'#fff2ff','#d68dfa','#883eb6');
  if (hits>1) jewel(ctx,9,11,2.8,'#fff2ff','#d68dfa','#883eb6');
}

function paintPlate(ctx:CanvasRenderingContext2D,amber:boolean,lit:boolean) {
  const mid = amber?'#e1a545':'#41cad5';
  const light = amber?'#fff2bd':'#c0ffff';
  ctx.fillStyle = '#080a13';
  ctx.fillRect(4,4,40,41);
  ctx.fillStyle = gradient(ctx,5,37,'#535366','#1c1e27');
  ctx.fillRect(5,5,38,37);
  ctx.strokeStyle = '#7c6d6d';
  ctx.strokeRect(6.5,6.5,35,34);
  ctx.strokeStyle = lit?light:mid;
  ctx.globalAlpha = lit?.95:.43;
  ctx.strokeRect(10.5,10.5,27,26);
  ctx.globalAlpha = 1;
  for (const x of [8,40]) for (const y of [8,39]) {
    ctx.fillStyle = '#c7aa83';
    ctx.fillRect(x-1,y-1,2,2);
  }
  if (lit) glow(ctx,24,23,24,22,amber?'rgba(255,170,56,.70)':'rgba(72,233,255,.74)');
  else ctx.globalAlpha = .72;
  ctx.beginPath();
  ctx.ellipse(24,24,11.5,10.8,0,0,Math.PI*2);
  ctx.strokeStyle = mid;
  ctx.stroke();
  jewel(ctx,24,23,8,light,mid,amber?'#80511b':'#246277');
}

function paintWeight(ctx:CanvasRenderingContext2D) {
  glow(ctx,24,38,19,8,'rgba(0,0,0,.70)');
  ctx.beginPath();
  polygon(ctx,[[8,30],[12,18],[20,13],[35,19],[41,30],[37,39],[12,39]]);
  ctx.fillStyle = gradient(ctx,13,26,'#8d8d9a','#3c3540');
  ctx.fill();
  ctx.strokeStyle = '#25212c';
  ctx.stroke();
  ctx.beginPath();
  polygon(ctx,[[8,30],[19,24],[36,26],[41,30],[37,39],[12,39]]);
  ctx.fillStyle = gradient(ctx,24,15,'#62525b','#2f2a31');
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(24,21,5,6,0,Math.PI,Math.PI*2);
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#c09258';
  ctx.stroke();
}

function paintDen(ctx:CanvasRenderingContext2D) {
  glow(ctx,24,30,23,17,'rgba(0,0,0,.65)');
  ctx.beginPath();
  ctx.ellipse(24,24,16,12,0,0,Math.PI*2);
  ctx.fillStyle = gradient(ctx,13,25,'#130d20','#4d334e');
  ctx.fill();
  for (let i=0; i<12; i++) {
    const angle = i*Math.PI/6;
    const x = 24+Math.cos(angle)*18;
    const y = 24+Math.sin(angle)*12;
    jewel(ctx,x,y,3+i%3,'#8d737d','#57444d','#33253a');
  }
}

function paintMimic(ctx:CanvasRenderingContext2D,chest:PaintFrame|undefined) {
  glow(ctx,30,49,25,11,'rgba(0,0,0,.7)');
  for (const side of [-1,1]) {
    ctx.beginPath();
    polygon(ctx,[[30+side*13,39],[30+side*24,48],[30+side*25,53],[30+side*20,52],[30+side*17,47],[30+side*12,44]]);
    ctx.fillStyle = gradient(ctx,39,14,'#51303a','#1f111d');
    ctx.fill();
    ctx.strokeStyle = '#d79658';
    ctx.stroke();
  }
  drawFrame(ctx,chest,4,4,52,52);
  glow(ctx,30,26,16,8,'rgba(219,59,29,.60)');
  for (let i=0; i<7; i++) {
    const x = 17+i*4;
    ctx.beginPath();
    polygon(ctx,[[x,23],[x+3.4,23],[x+1.8,28]]);
    ctx.fillStyle = '#ffe7b8';
    ctx.fill();
  }
  ctx.fillStyle = '#ff8651';
  ctx.fillRect(24,19,3,1.8);
  ctx.fillRect(33,19,3,1.8);
}

function paintMole(ctx:CanvasRenderingContext2D,mole:PaintFrame|undefined) {
  glow(ctx,28,48,22,8,'rgba(0,0,0,.6)');
  drawFrame(ctx,mole,0,0,54,54);
  glow(ctx,44,21,17,17,'rgba(75,225,247,.44)');
  jewel(ctx,42,19,8,'#ebffff','#53d9e7','#20748d');
  jewel(ctx,49,24,4,'#f1ffff','#65ddeb','#2f637e');
}

function paintGate(ctx:CanvasRenderingContext2D,door:PaintFrame|undefined,open:boolean) {
  if (!open) {
    glow(ctx,32,46,31,17,'rgba(220,153,47,.33)');
    drawFrame(ctx,door,4,3,56,60);
    return;
  }
  if (!door) return;
  const {cutX,cutY,cutWidth,cutHeight,source} = door;
  const image = source.image as CanvasImageSource;
  const jamb = cutWidth*.19;
  ctx.drawImage(image,cutX,cutY,jamb,cutHeight,4,4,10,56);
  ctx.drawImage(image,cutX+cutWidth-jamb,cutY,jamb,cutHeight,50,4,10,56);
}

function describe(event:SideEvent): Prop[] {
  const {kind,state,layout,claimed} = event;
  const n = layout.nodes;
  const sprites:Prop[] = [];
  function add(id:string,point:Point|undefined,art:string,size:number,action?:SideEventTarget['action']) {
    if (!point) return;
    const prop:Prop = {id,x:point.x,y:point.y,art,size};
    if (action) prop.target = {action,x:point.x,y:point.y};
    sprites.push(prop);
    return prop;
  }
  function reward() {
    add('reward',n.reward,claimed?'online_chest_rare-open':'online_chest_rare',45,claimed?undefined:'claim');
  }
  if (kind==='A') {
    const wall = add('wall',n.wall,PREFIX+'wall-'+(state.open?'open':Math.min(2,state.hits??0)),68,state.open?undefined:'strike');
    if (wall&&state.open&&n.reward&&Math.abs(n.reward.x-wall.x)>Math.abs(n.reward.y-wall.y)) wall.angle = 90;
    if (state.open) reward();
  } else if (kind==='B') {
    add('merchant',n.merchant,PREFIX+'merchant',88,'interact');
    if (event.bought.includes('map')) reward();
  } else if (kind==='C') {
    if (state.phase==='won') reward();
    else if (state.phase==='active') {
      const mimic = add('mimic',n.mimic,PREFIX+'mimic',59,'strike');
      if (mimic) {mimic.moving = true;mimic.hp = state.hp??MIMIC_HP;}
    } else add('mimic',n.mimic,'online_chest_rare',45,'interact');
  } else if (kind==='D') {
    add('gate',n.gate,PREFIX+'gate-'+(state.open?'open':'closed'),64);
    const first = add('plate-a',n.plateA,PREFIX+'plate-a-'+Number(!!state.plateA),48);
    const second = add('plate-b',n.plateB,PREFIX+'plate-b-'+Number(!!state.plateB),48);
    if (first) first.floor = true;
    if (second) second.floor = true;
    add('weight',state.weighted?n.plateB:n.weight,PREFIX+'weight',48,state.open||state.weighted?undefined:'push');
    if (state.open) reward();
  } else {
    const active = state.phase==='active';
    const den = add('den',n.den,PREFIX+'den',48);
    if (den) den.floor = true;
    if (!state.phase || state.phase==='idle' || active) {
      const mole = add('mole',state.mole??n.mole,PREFIX+'mole',56,active?'catch':'interact');
      if (mole) mole.moving = active;
    }
    for (const [index,point] of (state.trail??[]).entries()) {
      if (event.picked.includes(index)) continue;
      const gem = add('gem-'+index,point,PREFIX+'gem',43,'gem');
      if (gem?.target) gem.target.index = index;
    }
  }
  return sprites;
}

export function mountSideEventArt(
  scene:Phaser.Scene,
  floor:number,
  interact:(target:SideEventTarget)=>void,
  hover:(id:string|undefined)=>void,
) {
  const views = new Map<string,View>();
  const generated = new Set<string>();
  let event:SideEvent|undefined;
  let blocker:Point|undefined;
  let concealed:Point[] = [];
  let sightKey = '';
  let hovered:View|undefined;
  let warnings:Phaser.GameObjects.Graphics|undefined;
  let debris:Phaser.GameObjects.Graphics|undefined;
  let lastWarning = '';
  let lastParticles = -Infinity;

  function frame(key:string,frameId?:number) {
    return scene.textures.exists(key)?scene.textures.getFrame(key,frameId):undefined;
  }
  function texture(key:string,size:number,painter:Painter) {
    const canvas = scene.textures.createCanvas(key,size,size);
    if (!canvas) return;
    painter(canvas.getContext());
    canvas.refresh();
    generated.add(key);
  }
  function assureArt(key:string) {
    if (!key.startsWith(PREFIX)||scene.textures.exists(key)) return;
    const symbol = key.slice(PREFIX.length);
    if (symbol.startsWith('wall-')) {
      const stage = symbol.slice(5);
      const wallKey = palette[floor as keyof typeof palette]??palette[0];
      const rock = frame(wallKey,floor>=4?0:undefined);
      texture(key,68,ctx=>paintWall(ctx,rock,Number(stage)||0,stage==='open'));
    } else if (symbol.startsWith('gate-')) {
      texture(key,64,ctx=>paintGate(ctx,frame('side-event-gate'),symbol==='gate-open'));
    } else if (symbol.startsWith('plate-')) {
      texture(key,48,ctx=>paintPlate(ctx,symbol.startsWith('plate-b'),symbol.endsWith('-1')));
    } else if (symbol==='weight') texture(key,48,paintWeight);
    else if (symbol==='mimic') texture(key,60,ctx=>paintMimic(ctx,frame('online_chest_rare-open')));
    else if (symbol==='mole') texture(key,56,ctx=>paintMole(ctx,frame('side-event-mole')));
    else if (symbol==='merchant') texture(key,88,ctx=>{
      glow(ctx,44,48,43,39,'rgba(249,164,55,.52)');
      drawFrame(ctx,frame('side-event-booth'),6,4,76,76);
      glow(ctx,44,43,25,21,'rgba(255,189,101,.30)');
    });
    else if (symbol==='den') texture(key,48,paintDen);
    else if (symbol==='gem') texture(key,48,ctx=>{
      glow(ctx,24,25,21,19,'rgba(75,229,255,.48)');
      jewel(ctx,24,24,8,'#eaffff','#50dbe1','#20758d');
    });
  }

  function clearHover(view:View) {
    if (hovered!==view) return;
    hovered = undefined;
    hover(undefined);
  }
  function destroyProp(view:View) {
    clearHover(view);
    view.health?.destroy();
    view.zone.destroy();
    view.image.destroy();
  }
  function center(point:Point) {
    return [(point.x+.5)*TILE,(point.y+.5)*TILE] as const;
  }
  function place(view:View) {
    const {prop,image,zone} = view;
    const [x,y] = center(prop);
    const depth = prop.floor?-1.2:prop.y+.78;
    const rise = prop.id==='merchant'?15:prop.id==='gate'?10:0;
    image.setPosition(x,y-rise).setDepth(depth).setDisplaySize(prop.size,prop.size).setAngle(prop.angle??0);
    zone.setPosition(x,y-(prop.id==='merchant'?13:0)).setDepth(depth+.01);
  }
  function updateHealth(view:View) {
    const {prop,image} = view;
    if (prop.hp===undefined) {view.health?.setVisible(false);return;}
    const hp = view.health??(view.health=scene.add.graphics());
    hp.clear()
      .fillStyle(0x160d17,.95).fillRect(-21,-34,42,5)
      .fillStyle(0xe87856).fillRect(-20,-33,40*clamp(prop.hp/MIMIC_HP),3)
      .setPosition(image.x,image.y).setDepth(image.depth+.1).setVisible(false);
  }
  function create(prop:Prop) {
    assureArt(prop.art);
    const image = scene.add.image(0,0,prop.art).setName('side-event-'+prop.id).setVisible(false);
    const zone = scene.add.zone(0,0,42,prop.id==='merchant'?62:44).setInteractive({useHandCursor:true});
    const view:View = {prop,image,zone,enabled:false};
    zone.input!.enabled = false;
    zone.on('pointerover',()=>{
      if (!view.enabled||!view.prop.target) return;
      hovered = view;
      hover('side-event-'+view.prop.id);
    }).on('pointerout',()=>clearHover(view)).on('pointerdown',(
      pointer:Phaser.Input.Pointer,_x:number,_y:number,data:Phaser.Types.Input.EventData,
    )=>{
      if (!view.enabled||!view.prop.target || !(pointer.wasTouch||pointer.leftButtonDown()||pointer.rightButtonDown())) return;
      data.stopPropagation();
      interact(view.prop.target);
    });
    place(view);
    updateHealth(view);
    return view;
  }
  function sync(next:SideEvent|null|undefined) {
    if (event===(next??undefined)) return;
    event = next??undefined;
    const nodes = event?.layout.nodes;
    blocker = event?.state.open?undefined:nodes?.wall??nodes?.gate;
    concealed = blocker&&event?.kind==='A'?(event.layout.blocked??[]).filter(p=>p.x!==blocker?.x||p.y!==blocker.y):[];
    sightKey = blocker?event!.id+':'+blocker.x+','+blocker.y:'';
    const props = event?describe(event):[];
    const live = new Set(props.map(prop=>prop.id));
    for (const [id,view] of views) if (!live.has(id)) {destroyProp(view);views.delete(id);}
    for (const prop of props) {
      const view = views.get(prop.id);
      if (!view) {views.set(prop.id,create(prop));continue;}
      const before = view.prop;
      if (prop.id==='mole') {
        if (before.x!==prop.x||before.y!==prop.y) {
          view.motion = {x:view.image.x,y:view.image.y,at:scene.time.now};
        }
        prop.flip = before.x===prop.x?before.flip:prop.x>before.x;
      }
      view.prop = prop;
      if (prop.art!==before.art) {assureArt(prop.art);view.image.setTexture(prop.art);}
      if (prop.x!==before.x||prop.y!==before.y||prop.art!==before.art) place(view);
      if (prop.hp!==before.hp) updateHealth(view);
      if (!prop.target) clearHover(view);
    }
  }

  function paintWarnings(canSee:(x:number,y:number)=>boolean,now:number) {
    const state = event?.state;
    const remaining = (state?.resolveAt??0)-now;
    const tiles = state?.warning;
    if (!tiles?.length||remaining<0) {
      warnings?.setVisible(false);
      lastWarning = '';
      return;
    }
    const visible = tiles.filter(({x,y})=>canSee(x,y));
    const key = visible.map(tile=>tile.x+','+tile.y).join(';');
    if (key!==lastWarning) {
      lastWarning = key;
      warnings ??= scene.add.graphics().setDepth(34).setName('side-event-mimic-telegraph');
      warnings.clear();
      for (const tile of visible) {
        const [x,y] = center(tile);
        warnings.fillStyle(0xa94f2c,.45).fillRect(x-22,y-22,44,44)
          .lineStyle(1.6,0xffbd7b,.9).strokeRect(x-21,y-21,42,42)
          .lineBetween(x-6,y+7,x,y-7).lineBetween(x,y-7,x+6,y+7);
      }
    }
    warnings?.setVisible(visible.length>0).setAlpha(.76+Math.sin(remaining*.022)*.2);
  }

  function wallFragments(canSee:(x:number,y:number)=>boolean,now:number) {
    if (event?.kind!=='A') return;
    const wall = event.layout.nodes.wall;
    const hitAt = event.state.open?event.state.openedAt:event.state.hitAt;
    if (!wall||hitAt==null) return;
    const age = now-hitAt;
    const broken = !!event.state.open;
    const duration = broken?650:430;
    if (age<0||age>duration||!canSee(wall.x,wall.y)) {debris?.setVisible(false);return;}
    if (now-lastParticles<32) return;
    lastParticles = now;
    const [x,y] = center(wall);
    const fade = 1-age/duration;
    const spread = 1-fade*fade;
    debris ??= scene.add.graphics().setName('side-event-wall-shards');
    debris.setVisible(true).setDepth(wall.y+.81).clear()
      .fillStyle(0xc049ee,.24*fade).fillEllipse(x,y+4,53+spread*26,18+spread*21);
    for (let i=0; i<(broken?13:7); i++) {
      const angle = i*2.39996;
      const range = (7+spread*(broken?37:21))*(.6+(i%4)*.16);
      const px = x+Math.cos(angle)*range;
      const py = y+Math.sin(angle)*range+spread*12;
      debris.fillStyle(i%3?0xd390ff:0xb1a0a6,fade)
        .fillTriangle(px-3,py+2,px+1,py-4,px+3,py+1);
    }
  }

  function update(canSee:(x:number,y:number)=>boolean,now:number) {
    if (!event&&!views.size) {warnings?.setVisible(false);debris?.setVisible(false);return;}
    for (const view of views.values()) {
      const {prop,image,zone} = view;
      const visible = canSee(prop.x,prop.y);
      const enabled = visible&&!!prop.target;
      if (image.visible!==visible) image.setVisible(visible);
      if (view.enabled!==enabled) {
        view.enabled = enabled;
        if (zone.input) zone.input.enabled = enabled;
        if (!enabled) clearHover(view);
      }
      view.health?.setVisible(visible&&prop.hp!==undefined);
      if (!visible) continue;
      if (prop.id==='mole') {
        const x = (prop.x+.5)*TILE,y = (prop.y+.5)*TILE;
        const progress = view.motion?clamp((scene.time.now-view.motion.at)/145):1;
        const from = view.motion;
        image.setPosition(from?from.x+(x-from.x)*progress:x,(from?from.y+(y-from.y)*progress:y)-Math.abs(Math.sin(now*.023))*(prop.moving?3:1));
        if (progress>=1) view.motion = undefined;
        image.setFlipX(!!prop.flip);
      } else if (prop.id==='mimic') {
        image.y = (prop.y+.5)*TILE-(prop.moving?Math.max(0,Math.sin(now*.016))*4:Math.max(0,Math.sin(now*.0047))*.7);
      }
    }
    paintWarnings(canSee,now);
    wallFragments(canSee,now);
  }

  return {
    sync, update,
    get sightKey() {return sightKey;},
    sightBlocked(x:number,y:number) {return blocker?.x===x&&blocker.y===y;},
    conceals(x:number,y:number) {return concealed.some(tile=>tile.x===x&&tile.y===y);},
    at(x:number,y:number) {
      for (const view of views.values()) {
        if (view.enabled&&view.prop.x===x&&view.prop.y===y) return view.prop.target;
      }
      return undefined;
    },
    destroy() {
      for (const view of views.values()) destroyProp(view);
      views.clear();
      warnings?.destroy();
      debris?.destroy();
      for (const key of generated) scene.textures.remove(key);
      generated.clear();
    },
  };
}
