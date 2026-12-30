import type Phaser from 'phaser';

const TILE=48;
const ASSETS='assets/online/snow-structures-v2/';
const STRUCTURES=['hearth','core','bell','gate'] as const;
type Structure=typeof STRUCTURES[number];
type Tile={x:number;y:number;w?:number;h?:number};
type Sight=(x:number,y:number)=>boolean;

const key=(name:Structure)=>'snow-structure-'+name;
const flameKey='snow-hearth-flames';
const glowKey='snow-structure-glow';
const grateKey='snow-structure-grate';

export function preloadSnowStructures(scene:Phaser.Scene){
 for(const name of STRUCTURES){
  if(!scene.textures.exists(key(name)))scene.load.image(key(name),ASSETS+name+'.webp');
 }
}

export function snowPropArt(scene:Phaser.Scene,prop:{kind:string;frame?:number}):{key:string;frame?:number|string;alpha?:number}|undefined{
 if(prop.kind==='portal')return {key:'peakCrystal'};
 if(prop.kind==='hearth')return {key:'whitepeak',frame:'fire' as const};
 if(prop.kind==='reset')return {key:'whitepeak',frame:'plate' as const};
 const name=prop.kind==='furnace'||prop.frame===7?'core':prop.frame===10?'bell':undefined;
 return name&&scene.textures.exists(key(name))?{key:key(name)}:undefined;
}

function prepareStructureEffects(scene:Phaser.Scene){
 if(!scene.textures.exists(glowKey)){
  const texture=scene.textures.createCanvas(glowKey,64,64)!;
  const context=texture.context,gradient=context.createRadialGradient(32,32,0,32,32,31);
  gradient.addColorStop(0,'rgba(255,247,220,.9)');
  gradient.addColorStop(.28,'rgba(255,241,200,.44)');
  gradient.addColorStop(1,'rgba(255,241,200,0)');
  context.fillStyle=gradient;context.fillRect(0,0,64,64);texture.refresh();
 }
 if(!scene.textures.exists(flameKey)){
  const width=48,count=8,texture=scene.textures.createCanvas(flameKey,width*count,width)!;
  const ctx=texture.context;
  for(let frame=0;frame<count;frame++){
   ctx.save();ctx.translate(frame*width,0);
   const angle=frame*Math.PI/4,sway=Math.sin(angle)*6,tip=6+Math.cos(angle*2)*3;
   const flame=ctx.createLinearGradient(0,39,0,9);
   flame.addColorStop(0,'rgba(255,105,21,.94)');
   flame.addColorStop(.56,'rgba(255,167,42,.92)');
   flame.addColorStop(1,'rgba(255,211,105,.13)');
   ctx.fillStyle=flame;ctx.beginPath();ctx.moveTo(24,43);
   ctx.bezierCurveTo(7,44,9,30,17,23);
   ctx.bezierCurveTo(20,20,21+sway,14,24+sway,tip);
   ctx.bezierCurveTo(29+sway,16,34,23,33,29);
   ctx.bezierCurveTo(39,27,40,24,39,20);
   ctx.bezierCurveTo(44,31,41,44,24,43);ctx.fill();
   ctx.fillStyle='rgba(255,232,136,.88)';ctx.beginPath();ctx.moveTo(24,42);
   ctx.bezierCurveTo(16,42,17,34,26+sway*.35,25+tip*.36);
   ctx.bezierCurveTo(31,31,36,42,24,42);ctx.fill();
   ctx.fillStyle='rgba(255,247,180,.77)';ctx.beginPath();ctx.ellipse(24,39,6,3.8,0,0,Math.PI*2);ctx.fill();
   ctx.restore();
   texture.add(frame,0,frame*width,0,width,width);
  }
  texture.refresh();
 }
 if(!scene.textures.exists(grateKey)){
  const texture=scene.textures.createCanvas(grateKey,96,80)!;
  const ctx=texture.context;
  ctx.beginPath();ctx.moveTo(4,79);ctx.lineTo(4,34);
  ctx.bezierCurveTo(4,1,91,1,92,34);ctx.lineTo(92,79);ctx.closePath();ctx.clip();
  ctx.fillStyle='#0c1828';ctx.fillRect(0,0,96,80);
  for(let x=3;x<=90;x+=12){
   const metal=ctx.createLinearGradient(x,0,x+10,0);
   metal.addColorStop(0,'#23374d');metal.addColorStop(.35,'#a4c3cf');metal.addColorStop(.55,'#527285');metal.addColorStop(1,'#233241');
   ctx.fillStyle=metal;ctx.fillRect(x,0,9,80);
  }
  for(const y of [30,57,73]){
   ctx.fillStyle='#785733';ctx.fillRect(1,y,94,8);
   ctx.fillStyle='#d6b28a';ctx.fillRect(1,y,94,2);
   ctx.fillStyle='#513a29';ctx.fillRect(1,y+6,94,2);
   for(let x=9;x<96;x+=12){ctx.fillStyle='#b9b5a7';ctx.fillRect(x,y+3,2,2);}
  }
  texture.refresh();
 }
}

export function mountSnowGate(scene:Phaser.Scene,p:Tile,height:number){
 const x=(p.x+1)*TILE,y=(p.y+1)*TILE;
 const painted=scene.textures.exists(key('gate'));
 const arch=scene.add.image(x,y,painted?key('gate'):'snow_props',painted?undefined:'4')
  .setOrigin(.5,1).setDisplaySize(TILE*2.25,height).setDepth(p.y+.8).setVisible(false).setName('snow-ice-gate');
 const bars=painted?scene.add.image(x,y-4,grateKey).setOrigin(.5,1)
  .setDisplaySize(63,height*.73).setDepth(p.y+.79).setVisible(false).setName('snow-ice-gate-bars'):undefined;
 let previous:boolean|undefined;
 return {
  update(open:boolean,visible:boolean){
   arch.setVisible(visible);bars?.setVisible(visible);
   if(open===previous)return;
   if(bars){
    scene.tweens.killTweensOf(bars);
    const target=open?.07:1;
    const closedScale=height*.73/bars.height;
    if(previous===undefined||!visible)bars.setScale(bars.scaleX,closedScale*target).setAlpha(Number(!open));
    else scene.tweens.add({targets:bars,scaleY:closedScale*target,alpha:Number(!open),duration:430,ease:'Cubic.easeOut'});
   }else arch.setFrame(open?'5':'4').setDisplaySize(TILE*2.25,height);
   previous=open;
  },
  destroy(){if(bars)scene.tweens.killTweensOf(bars);arch.destroy();bars?.destroy();},
 };
}

export function mountSnowHeat(scene:Phaser.Scene,hearth:Tile,core:Tile){
 prepareStructureEffects(scene);
 const at=(p:Tile,v:number)=>({x:(p.x+.5)*TILE,y:(p.y+1+((v-1)*(p.h??1)))*TILE});
 const focus=at(hearth,.35),crystal=at(core,.27);
 const glow=scene.add.image(focus.x,focus.y,glowKey).setTint(0xff7c2f).setDepth(hearth.y+.79)
  .setDisplaySize(105,59).setName('snow-hearth-glow');
 const flame=scene.add.image(focus.x,focus.y,flameKey,0).setOrigin(.5,.9).setDepth(hearth.y+.83)
  .setDisplaySize(32,29).setName('snow-hearth-flame');
 const furnace=scene.add.image(crystal.x,crystal.y,glowKey).setTint(0xffc47c).setDepth(core.y+.83)
  .setDisplaySize(54,62).setName('snow-core-glow');
 const embers=scene.add.graphics().setDepth(hearth.y+.84).setName('snow-hearth-embers');
 let last=-Infinity,frame=-1;
 return {
  update(canSee:Sight,spent:boolean,charged:boolean){
   const now=scene.time.now;
   if(now-last<70)return;
   last=now;
   const hearthSeen=canSee(hearth.x,hearth.y),coreSeen=canSee(core.x,core.y);
   flame.setVisible(hearthSeen);glow.setVisible(hearthSeen);furnace.setVisible(coreSeen);
   embers.clear();
   if(hearthSeen){
    const strength=spent?.48:1,wave=.83+.12*Math.sin(now*.009)+.05*Math.sin(now*.017);
    const next=Math.floor(now/88)%8;
    if(next!==frame){frame=next;flame.setFrame(frame).setDisplaySize(32,29);}
    flame.setAlpha(strength*wave);glow.setAlpha(strength*(.24+.24*wave));
    for(let i=0;i<4;i++){
     const age=(now*.0011+i*.25)%1;
     embers.fillStyle(i%3?0xff9b4e:0xffe9a2,(1-age)*.62*strength)
      .fillCircle(focus.x+Math.sin(age*4.3+i*2)*age*14,focus.y-9-age*33,1.2+(.7*(1-age)));
    }
   }
   if(coreSeen)furnace.setAlpha((charged?.58:.23)+Math.sin(now*.004)*.11)
    .setTint(charged?0xffbc78:0x9ee9ff);
  },
  destroy(){glow.destroy();flame.destroy();furnace.destroy();embers.destroy();},
 };
}
