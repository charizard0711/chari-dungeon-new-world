import type Phaser from 'phaser';
import {deepCombatTheme,deepShade,drawDeepSpecial,prismElements,prismElement} from './deepSpecial';
import {playSignature} from './arcBurst';
import {actionSoundVolume} from '../actionAudio';
import {elementalFloor, inElementalArena} from './elementalLayout';
import {drawElementalDefeat, drawElementalEnemy, drawElementalIntroduction, elementalEnemyArt} from './elementalMotion';
import type {AdventureEnemy, AdventureSnapshot} from './types';

type Point={x:number;y:number};
type Warning=AdventureSnapshot['telegraphs'][number]&{reversed?:boolean;element?:string};
type Scene=Phaser.Scene&{player:Point;combatImpactUntil?:number};
type Strike={warning:Warning;origin:Point;target:Point;at:number;duration:number;boss:boolean};
type Visible=(x:number,y:number)=>boolean;
type Graphics=Phaser.GameObjects.Graphics;
const T=48,INTRO=2800,ENDING=2350;
const pi=Math.PI,clamp=(x:number)=>Math.max(0,Math.min(1,x));
const pixel=(x:number)=>(x+.5)*T;
const dir={down:[0,1],up:[0,-1],left:[-1,0],right:[1,0]} as const;
const tint=[0x60ffc4,0xffdb52,0x41d7ff,0xff6828];
const frost=0x51ceff;
const cues=['brush','pulse','gel','flame'];

/** Match the server's lateral axis even after the dragon turns or reverses its elements. */
export function elementalWarningColor(id:number,warning:Warning,tile:Point){
 if(deepCombatTheme(id))return deepShade(id,tile.x,warning.originX??tile.x,warning);
 if(id===7)return 0x14be88;
 if(id===8)return 0xf6b42c;
 if(id===9)return 0x168fea;
 const [dx,dy]=dir[warning.dir??'down'];
 const side=dy*(tile.x-(warning.originX??tile.x))-dx*(tile.y-(warning.originY??tile.y));
 const ice=warning.kind==='twin_breath'?(side>0)!==!!warning.reversed:warning.element==='ice'||warning.name==='氷角突き';
 return ice?0x34bcff:0xf84d1b;
}

function star(g:Graphics,x:number,y:number,r:number,color:number,a:number){
 g.fillStyle(color,a).fillTriangle(x-r,y,x,y-2,x+r,y).fillTriangle(x-r,y,x,y+2,x+r,y)
  .fillTriangle(x,y-r,x-2,y,x,y+r).fillTriangle(x,y-r,x+2,y,x,y+r);
}
function sparks(g:Graphics,x:number,y:number,p:number,r:number,color:number,alpha:number,count:number){
 for(let i=0;i<count;i++){
  const angle=i*2.39996+p*.4,distance=r*p*(.56+(i%7)*.071);
  const px=x+distance*Math.cos(angle),py=y+distance*Math.sin(angle)*.41-p*(20+9*(i%8));
  const hue=i%4?color:0xfffbdc;
  if(i%3===0)star(g,px,py,2+i%6,hue,alpha);
  else g.fillStyle(hue,alpha).fillEllipse(px,py,2+i%4,2+(i%3)*2);
 }
}
function beam(g:Graphics,x:number,y:number,tx:number,ty:number,color:number,opacity:number,width=1){
 g.lineStyle(22*width,color,.18*opacity).lineBetween(x,y,tx,ty)
  .lineStyle(10*width,color,.58*opacity).lineBetween(x,y,tx,ty)
  .lineStyle(5*width,color,.92*opacity).lineBetween(x,y,tx,ty)
  .lineStyle(2.5*width,0xfffbe8,.98*opacity).lineBetween(x,y,tx,ty);
}
// A seven-gem arc lives on the existing ceremony layer. Its active stone
// gathers the other colors, leaving the dragon's face and warning tiles clear.
function prismCrown(g:Graphics,x:number,y:number,size:number,time:number,opacity:number,element?:string,charge=0){
 const focus=(element?prismElements.findIndex(e=>e.id===element):-1);
 const midX=x+Math.sin((focus-3)*.44)*size*.64;
 const midY=y-size*(.42+.61*Math.cos((focus-3)*.44));
 let lastX=0,lastY=0;
 for(let i=0;i<7;i++){
  const angle=(i-3)*.44,k=charge*charge;
  const cx=x+Math.sin(angle)*size*.64,cy=y-size*(.42+.61*Math.cos(angle))+Math.sin(time*.006+i)*4;
  const tx=cx+(midX-cx)*k,ty=cy+(midY-cy)*k;
  const color=prismElements[i].color,active=focus===i;
  const r=(active?12+8*k:7+Math.sin(time*.008+i)*1.5)*(active?1:1-.88*k);
  const a=opacity*(active?1:1-.94*k);
  if(i)g.lineStyle(1,color,a*.68).lineBetween(lastX,lastY,tx,ty);
  lastX=tx;lastY=ty;
  g.fillStyle(color,a*.29).fillCircle(tx,ty,1.6*r)
   .fillStyle(color,a).fillTriangle(tx,ty-r*1.65,tx-r,ty,tx,ty+r*1.65)
   .fillStyle(0xfffffa,a*.91).fillTriangle(tx,ty-r*1.65,tx+r,ty,tx,ty+r*1.65)
   .fillStyle(color,.88*a).fillTriangle(tx+r,ty,tx,ty+r*1.65,tx,ty);
  if(active)star(g,tx,ty,r*(1.7+k),0xffffff,a*.85);
 }
}
function sweep(g:Graphics,x:number,y:number,angle:number,p:number,color:number,alpha:number,reach:number){
 const a=angle-1.2+p*1.34,b=a+1.26;
 for(let i=0;i<3;i++){
  const radius=reach*(.45+.64*p)-i*4;
  g.lineStyle(i===0?16:i===1?6:2,i===2?0xffffff:color,alpha*(i===0?.31:.97))
   .beginPath().arc(x,y,Math.max(1,radius),a,b).strokePath();
 }
 sparks(g,x+Math.cos(b)*reach*p,y+Math.sin(b)*reach*p,p,reach*.63,color,alpha,12);
}

export function mountElementalCombat(scene:Scene,id:number){
 const plan=elementalFloor(id),boss=plan.boss,idx=id-7,theme=deepCombatTheme(id),color=theme?.primary??tint[idx],key='elemental'+id+'_';
 const art=elementalEnemyArt(boss.key)!;
 const figure=scene.add.image(0,0,art.texture,0).setOrigin(.5,.94).setVisible(false).setName(key+'boss-presentation');
 const unit={body:figure,size:art.size,dir:'down' as const,swingDir:'down' as const,moving:false,
  strideAt:0,stepDuration:390,swingAt:-Infinity,hitUntil:0};
 const floorFX=scene.add.graphics().setDepth(-.21).setName(key+'impact-ground');
 const impact=scene.add.graphics().setDepth(39).setName(key+'strike-impact');
 const crown=scene.add.graphics().setDepth(41).setName(key+'boss-ceremony');
 const halo=scene.add.image(0,0,key+'glow').setTint(color).setBlendMode('ADD').setDepth(-.6).setVisible(false);
 // Keep render objects local to the active floor. The dragon plumes are pre-rendered, never CPU-simulated during combat.
 const gusts=id===7?[0,1,2].map(n=>scene.add.image(0,0,key+'strike').setOrigin(.5,.97)
   .setDepth(36).setVisible(false).setName('wind-gale-'+n)):[];
 const swirl=id===9?scene.add.image(0,0,key+'strike').setDisplaySize(402,402):undefined;
 const vortex=swirl?scene.add.container(0,0,[swirl]).setDepth(-.18).setVisible(false).setName('water-vortex'):undefined;
 const jets=id===10?['fire','ice'].map(part=>scene.add.image(0,0,key+part,0).setOrigin(0,.5)
    .setDepth(36).setVisible(false).setName('twin-breath-'+part)):[];
 const strikes:Strike[]=[];
 let defeatAt:number|undefined,encounterAt:number|undefined,rageAt:number|undefined;
 let lastStrikeSound=-Infinity;

 function sound(cue:string,volume:number,rate=1){
  const level=actionSoundVolume(scene)*volume;
  if(level>0&&scene.cache.audio.exists(cue))scene.sound.play(cue,{volume:level,rate});
 }
 function area(warning:Warning,caster?:Point){
  const isBoss=warning.source===boss.id;
  const origin={x:warning.originX??caster?.x??boss.x,y:warning.originY??caster?.y??boss.y};
  const target={x:warning.targetX??warning.tiles[0]?.x??origin.x,y:warning.targetY??warning.tiles[0]?.y??origin.y};
  const now=scene.time.now;
  if(!isBoss&&Math.max(Math.abs(target.x-scene.player.x),Math.abs(target.y-scene.player.y))>13)return;
  if(isBoss&&!inElementalArena(id,scene.player.x,scene.player.y))return;
  const duration=!isBoss?300:id===101&&warning.pattern===0?590:id===30||warning.pattern===0?(theme?.duration??[940,810,1200,1060][idx]):610;
  strikes.push({warning,origin,target,at:now,duration,boss:isBoss});
  if(strikes.length>10)strikes.splice(Math.max(0,strikes.findIndex(s=>!s.boss)),1);
  if(isBoss&&now-lastStrikeSound>200){
   lastStrikeSound=now;
   if(warning.pattern===0&&playSignature(scene,id,actionSoundVolume(scene)))return;
   if(id>=21&&theme){
    if(id===30){
     sound('online-mob-attack-'+prismElement(warning.element).cue,.76,warning.pattern===0?.72:.94);
     if(warning.pattern===0)sound('online-mob-attack-beast',.4,.68);
    }else{
     let primary=false,secondary=false;
     for(const tile of warning.tiles){
      if(deepShade(id,tile.x,origin.x,warning)===theme.primary)primary=true;
      else secondary=true;
      if(primary&&secondary)break;
     }
     const volume=primary&&secondary ? .47 : .72;
     if(primary)sound('online-mob-attack-'+theme.cue,volume,warning.pattern===0?.78:1.02);
     if(secondary)sound('online-mob-attack-'+theme.secondaryCue,volume,warning.pattern===0?.91:1.11);
    }
    return;
   }
   const cue=warning.pattern===1?'blade':id===10&&warning.pattern===2?'frost':theme?.cue??cues[idx];
   sound('online-mob-attack-'+cue,.7,warning.pattern===0?.73:.93);
   if(id===15&&warning.pattern===0)sound('online-mob-attack-brush',.46,.74);
   if(id===20&&warning.pattern===0)sound('online-mob-attack-shade',.49,.83);
   if(id===10&&warning.pattern===0)sound('online-mob-attack-frost',.4,.86);
  }
 }

 function gale(s:Strike,p:number,alpha:number){
  const left=plan.arena.x,right=left+plan.arena.w-1;
  for(let i=0;i<3;i++){
   const y=s.target.y+3*(i-1);
   const begin=Math.min(right,s.target.x+8),end=Math.max(left,s.target.x-8);
   if(!inElementalArena(id,begin,y))continue;
   const x=begin-(begin-end)*clamp((p-i*.055)*1.16);
   if(plan.shelters.some(a=>a.y===y&&x<a.x+.3&&x>a.x-3.5))continue;
   const cx=pixel(x),cy=pixel(y);
   const gust=gusts[i];
   gust.setPosition(cx,cy+16).setDisplaySize(139,146).setAlpha(alpha).setVisible(true);
   for(let j=0;j<9;j++){
    const a=j*2.39-p*21;
    const dy=Math.sin(a)*18;
    impact.lineStyle(1+j%3,j%2?0xadffcd:0xd6ffea,alpha*.78)
     .lineBetween(cx+6,cy+dy,cx+66+(j*29%93),cy+dy-9);
    impact.fillStyle(j%2?0xc5ff6a:0x70db94,alpha).fillEllipse(cx+Math.cos(a)*(29+j*4),cy-j*16+dy,5+j%3,3);
   }
  }
 }
 function radiance(s:Strike,p:number,alpha:number,stun:boolean){
  const [dx,dy]=dir[s.warning.dir??'down'];
  const x=pixel(s.origin.x),y=pixel(s.origin.y)-19;
  for(const slope of [-1.6,-.92,-.29,.29,.92,1.6]){
   let dist=0;
   for(let d=1;d<=9;d++){
    const lateral=Math.round(slope*d);
    const tx=s.origin.x+dx*d+dy*lateral,ty=s.origin.y+dy*d-dx*lateral;
    if(!inElementalArena(id,tx,ty))break;
    dist=d;
    if(plan.shelters.some(a=>Math.abs(a.x-tx)<=1&&ty>=a.y&&ty<=a.y+2))break;
   }
   if(!dist)continue;
   const l=Math.round(dist*slope),length=T*clamp(p*5);
   const tx=x+(dx*dist+dy*l)*length,ty=y+(dy*dist-dx*l)*length+19;
   beam(impact,x,y,tx,ty,Math.abs(slope)>.8?0xffab37:0xffdf53,alpha,1.35);
   star(impact,tx,ty,10,0xfffdda,alpha);
  }
  if(stun&&p>.22)for(const anchor of plan.shelters){
   const ax=pixel(anchor.x),ay=pixel(anchor.y)-32,k=clamp((p-.22)*4.2);
   beam(impact,ax,ay,ax+(x-ax)*k,ay+(y-ay-71)*k,0x67deff,alpha,.9);
   star(impact,ax,ay,14,0xd8faff,alpha);
  }
 }
 function tide(s:Strike,p:number,alpha:number){
  if(!swirl||!vortex)return;
  const x=pixel(s.target.x),y=pixel(s.target.y),scale=clamp(p*6);
  vortex.setVisible(true).setPosition(x,y).setScale(scale,scale*.78).setAlpha(alpha*.94);
  swirl.setRotation(-p*4.58);
  for(let i=0;i<42;i++){
   const a=i*2.399-p*(4+i%3),r=(178+i%5*7)*scale;
   const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r*.76-Math.sin(pi*p)*i;
   impact.fillStyle(i%2?0x54daff:0xeeffff,alpha*.82).fillCircle(px,py,1+i%3);
  }
 }
 function breath(s:Strike,p:number,alpha:number){
  const [dx,dy]=dir[s.warning.dir??'down'];
  const x=pixel(s.origin.x),y=pixel(s.origin.y);
  for(const side of [-1,1]){
   const jet=jets[Number((side===1)!==!!s.warning.reversed)];
   const sx=x+(dx?dx*87:dy*side*(dy===1?39:35));
   const sy=y+(dx?-76-dx*side*18:dy===1?-95:-143);
   let dist=0;
   for(let i=1;i<=9;i++){
    const l=side*Math.ceil(i*.63);
    if(!inElementalArena(id,s.origin.x+dx*i+dy*l,s.origin.y+dy*i-dx*l))break;
    dist=i;
   }
   if(!dist)continue;
   const lateral=side*(1+dist*.56);
   const tx=pixel(s.origin.x+dx*dist+dy*lateral),ty=pixel(s.origin.y+dy*dist-dx*lateral);
   const len=Math.hypot(tx-sx,ty-sy);
   jet.setVisible(true).setAlpha(alpha).setFrame(Math.min(19,Math.floor(p*20)))
    .setPosition(sx,sy).setDisplaySize(len*1.09,Math.min(399,len*.74))
    .setRotation(Math.atan2(ty-sy,tx-sx));
   star(impact,sx,sy,10,0xffffff,alpha);
  }
  // The bright steam column marks the three-cell gap between the server's two cones.
  for(let i=0;i<24;i++){
   const d=i%9+1,side=Math.sin(i*13+p*14)*31;
   if(!inElementalArena(id,s.origin.x+dx*d,s.origin.y+dy*d))continue;
   const u=(i*.73+p*2.5)%1;
   const px=x+dx*d*T+dy*side,py=y+dy*d*T-dx*side-u*21;
   floorFX.fillStyle(0xe2f4ff,.24*alpha*Math.sin(pi*u)).fillEllipse(px,py,20+u*42,13+u*28);
  }
 }
 function tileFlash(s:Strike,p:number,alpha:number,see:Visible){
  const [dx,dy]=dir[s.warning.dir??'down'];
  let n=0;
  for(const tile of s.warning.tiles){
   if(!see(tile.x,tile.y))continue;
   const lateral=dy*(tile.x-s.origin.x)-dx*(tile.y-s.origin.y);
   const ice=s.warning.kind==='twin_breath'?(lateral>0)!==!!s.warning.reversed:s.warning.element==='ice';
   const shade=theme?deepShade(id,tile.x,s.origin.x,s.warning):ice?frost:color;
   const x=pixel(tile.x),y=pixel(tile.y);
   floorFX.fillStyle(shade,.28*alpha);
   if(id>=21)floorFX.fillRect(x-22,y-22,44,44);
   else floorFX.fillRoundedRect(x-22,y-22,44,44,4);
   if((id<21&&s.warning.pattern===2)||n%6===0){
    const phase=(n*.13+p)%1;
    floorFX.fillStyle(shade,alpha*.4).fillCircle(x,y,21*phase+3);
    star(impact,x,y-30*phase,9*(1-phase)+2,0xfffbef,alpha);
   }
   if(++n>=110&&id<21)break;
  }
 }
 // Iris's shape is chosen by the element, independent of the usual three
 // patterns. Follow marked cells so attacks never shoot through a safe zone.
 function prismImpact(s:Strike,p:number,alpha:number,see:Visible){
  const w=s.warning,[dx,dy]=dir[w.dir??'down'];
  const wave=Math.sin(pi*p),hue=prismElement(w.element).color;
  const tx=pixel(s.target.x),ty=pixel(s.target.y);
  if(w.element==='fire'||w.element==='wind'||w.element==='thunder'){
   const flame=w.element==='fire',bolt=w.element==='thunder';
   let shown=0;
   for(const tile of w.tiles){
    const forward=(tile.x-s.origin.x)*dx+(tile.y-s.origin.y)*dy;
    const front=bolt?Math.abs(tile.y-s.target.y)/7:Math.max(0,forward)/11;
    const strength=clamp(1-Math.abs(p*1.43-front)*2.8);
    if(!strength||!see(tile.x,tile.y))continue;
    const x=pixel(tile.x),y=pixel(tile.y),power=strength*alpha;
    if(flame){
     const jitter=13*Math.sin(29*p+tile.x*9+tile.y*4);
     const dx0=x-dx*21+dy*jitter,dy0=y-dy*21-dx*jitter;
     impact.fillStyle(hue,power*.57).fillCircle(x,y-9,28*strength);
     beam(impact,dx0,dy0-23,x+dx*23,y+dy*23-4,0xff9633,power,1.23);
    }else if(bolt){
     const side=(tile.x%2?1:-1)*24;
     beam(impact,x+side,y-210,x-side*.4,y-102,hue,power,.75);
     beam(impact,x-side*.4,y-102,x,y,hue,power,.91);
     star(impact,x,y,20*strength,0xffffff,power);
    }else{
     const angle=Math.atan2(dy,dx);
     impact.lineStyle(5,hue,power).beginPath().arc(x-dx*13,y-dy*13-15,28,angle-1.35,angle+1.35).strokePath()
      .lineStyle(2,0xe9fffb,power).beginPath().arc(x-dx*13,y-dy*13-15,31,angle-1.28,angle+1.28).strokePath();
    }
    if(++shown===12)break;
   }
   return;
  }
  if(!see(s.target.x,s.target.y)||!w.tiles.some(tile=>tile.x===s.target.x&&tile.y===s.target.y))return;
  if(w.element==='ice'){
   for(let j=0;j<8;j++){
    const a=j*pi/4,c=Math.cos(a),d=Math.sin(a),r=wave*64;
    impact.fillStyle(hue,.82*alpha).fillTriangle(tx+c*r,ty+d*r,tx+8*d,ty-8*c,tx,ty)
     .fillStyle(0xedfeff,.93*alpha).fillTriangle(tx+c*r,ty+d*r,tx-8*d,ty+8*c,tx,ty);
   }
  }else if(w.element==='water'){
   for(let j=0;j<5;j++){
    const a=p*4+j*pi*.4;
    floorFX.lineStyle(16-2*j,j%2?0xcbffff:hue,alpha*.7).beginPath()
     .arc(tx,ty,190+j*15,a,a+1.27).strokePath();
    star(impact,tx+Math.cos(a)*(190+j*15),ty+Math.sin(a)*(190+j*15)-15,13*wave,0xe9ffff,alpha);
   }
  }else if(w.element==='dark'){
   const cy=ty-51*wave;
   impact.fillStyle(0x100524,alpha).fillEllipse(tx,cy,171*wave,78*wave)
    .lineStyle(5,hue,alpha).strokeEllipse(tx,cy,171*wave,78*wave)
    .fillStyle(0xfe86ef,alpha).fillCircle(tx,cy,32*wave)
    .fillStyle(0x1d0534,alpha).fillEllipse(tx,cy,14*wave,68*wave);
   star(impact,tx+13*wave,cy-12*wave,11*wave,0xffffff,alpha);
  }else{
   // The final cross refracts the six previous colors into a white lance.
   for(let j=0;j<7;j++){
    const offset=(j-3)*(15+26*p);
    beam(impact,tx+offset,ty-219-46*wave,tx,ty,prismElements[j].color,wave*alpha*.62,.66);
   }
   beam(impact,tx,ty-288,tx,ty,hue,wave*alpha,2.81);
   beam(impact,tx-154*wave,ty-32,tx+154*wave,ty-32,hue,wave*alpha,1.64);
   star(impact,tx,ty-32,34*wave,0xffffff,alpha);
  }
  sparks(impact,tx,ty,p,155,hue,alpha,21);
 }
 // The impact clock runs backwards. Each arc sits on the resolved tile, leaving
 // the escape lanes between arcs visible even while the next wave counts down.
 function midnight(s:Strike,p:number,alpha:number,see:Visible){
  const {target,warning}=s,tx=pixel(target.x),ty=pixel(target.y);
  const radius=Math.max(...warning.tiles.map(t=>Math.hypot(t.x-target.x,t.y-target.y)));
  const center=radius<2, pulse=Math.sin(pi*p),tint=center?0xffe3a0:radius>4?0x75ebff:0xe3afff;
  for(const tile of warning.tiles){
   if(!see(tile.x,tile.y))continue;
   const a=Math.atan2(tile.y-target.y,tile.x-target.x),c=Math.cos(a),b=Math.sin(a);
   const x=pixel(tile.x),y=pixel(tile.y),d=Math.hypot(x-tx,y-ty);
   if(d>0){
    const r=d+12*(1-p)**3;
    floorFX.lineStyle(10,tint,alpha*.23).beginPath().arc(tx,ty,r,a-22/d,a+22/d).strokePath()
     .lineStyle(2,0xfff6c8,alpha).beginPath().arc(tx,ty,r,a-20/d,a+20/d).strokePath();
    floorFX.lineStyle(3,tint,alpha).lineBetween(x-8*c,y-8*b,x+8*c,y+8*b);
   }
   const rise=(24+(tile.x+tile.y*5)%6*7)*pulse;
   impact.lineStyle(2,tint,alpha*.83).lineBetween(x,y-2,x,y-rise);
   star(impact,x,y-rise,7*pulse,0xfffbe0,alpha);
  }
  if(!see(target.x,target.y))return;
  const r=center?42+64*p:27;
  floorFX.lineStyle(2,0xffd58d,alpha*.9).strokeCircle(tx,ty,r);
  for(let i=0;i<12;i++){
   const a=i*pi/6-p*.72,c=Math.cos(a),b=Math.sin(a),len=i%3?4:9;
   floorFX.lineStyle(2,0xffe9af,alpha).lineBetween(tx+r*c,ty+r*b,tx+(r-len)*c,ty+(r-len)*b);
  }
  for(const speed of [1,3]){
   const a=-pi*.5-p*speed*2.2;
   floorFX.lineStyle(2,tint,alpha).lineBetween(tx,ty,tx+r*.8*Math.cos(a),ty+r*.8*Math.sin(a));
  }
  if(center){star(impact,tx,ty,72*pulse,0xfff6dc,alpha);sparks(impact,tx,ty,p,150,tint,alpha,24);}
 }
 function render(s:Strike,p:number,see:Visible,stun:boolean){
  const w=s.warning;
  const alpha=Math.min(clamp(.36+p*9),clamp((1-p)*3.6));
  const tx=pixel(s.target.x),ty=pixel(s.target.y),x=pixel(s.origin.x),y=pixel(s.origin.y);
  const [dx,dy]=dir[w.dir??'down'];
  if(!s.boss){
   if(!see(s.target.x,s.target.y))return;
   const c=theme?deepShade(id,s.target.x,s.origin.x,w):w.name.includes('氷')?frost:color;
   if(theme)drawDeepSpecial(id,floorFX,impact,s,p,alpha*.82,see);
   if(id===8||id===10)beam(impact,x,y-25,tx,ty-13,c,alpha*.71,.46);
   if(id===9)impact.lineStyle(2,c,alpha).strokeEllipse(tx,ty,12+44*p,6+23*p);
   sweep(impact,x,y-11,Math.atan2(dy,dx),p,c,alpha,56);
   star(impact,tx,ty-15,13*(1-p),0xfffded,alpha);return;
  }
  tileFlash(s,p,alpha,see);
  // Keep the stroke and blast aligned with the same axes and element as the
  // danger overlay. The world-X boundary does not turn with the attacker.
  if(id>=21){
   if(!w.tiles.length)return;
   if(id===101&&w.pattern===0){midnight(s,p,alpha,see);return;}
   const hue=deepShade(id,s.target.x,s.origin.x,w);
   drawDeepSpecial(id,floorFX,impact,s,p,alpha,see);
   if(id===30){prismImpact(s,p,alpha,see);return;}
   if(w.pattern===1){
    const a=Math.atan2(dy,dx)-1.18+p*1.32,r=87+97*p;
    let ox=x+Math.cos(a)*r,oy=y-29+Math.sin(a)*r*.81;
    for(let j=1;j<=10;j++){
     const angle=a+j*.131;
     const ex=x+Math.cos(angle)*r,ey=y-29+Math.sin(angle)*r*.81;
     const tint=deepShade(id,(ex+ox)/2,x,w);
     impact.lineStyle(4+j*1.43,tint,.58*alpha).lineBetween(ox,oy,ex,ey)
      .lineStyle(1+j*.32,0xffffff,alpha).lineBetween(ox,oy,ex,ey);
     ox=ex;oy=ey;
    }
    star(impact,ox,oy,17*(1-p),0xffffff,alpha);
   }else if(w.pattern===2){
    const r=26+133*p;
    for(let j=0;j<24;j++){
     const angle=pi*j/12,c=Math.cos(angle),sine=Math.sin(angle);
     const tint=deepShade(id,tx+c*r,x,w);
     floorFX.lineStyle(j%3?3:5,tint,.9*alpha).lineBetween(
       tx+c*r,ty+sine*r*.75,tx+c*(r+17+9*(j%3)),ty+sine*(r+17+9*(j%3))*.75);
    }
    sparks(impact,tx,ty,p+.15,113,hue,alpha,15);
   }
   return;
  }
  if(w.pattern===1){
   sweep(impact,x,y-26,Math.atan2(dy,dx),p,color,alpha,156);
  }else if(w.pattern===2){
   const c=w.element==='ice'?frost:color;
   for(let j=0;j<3;j++){
    const d=(70+223*p)*(1-j*.16);
    floorFX.lineStyle(6-j*2,j===1?0xffffff:c,alpha*.71).strokeEllipse(tx,ty,d,d*.83);
   }
   sparks(impact,tx,ty,p+.15,177,c,alpha,28);
  }else if(theme)drawDeepSpecial(id,floorFX,impact,s,p,alpha,see);
  else if(id===7)gale(s,p,alpha);
  else if(id===8)radiance(s,p,alpha,stun);
  else if(id===9)tide(s,p,alpha);
  else breath(s,p,alpha);
 }

 function update(s:AdventureSnapshot,now:number,see:Visible,seeBody=see){
  const t=scene.time.now;
  const inside=inElementalArena(id,scene.player.x,scene.player.y);
  const encounter=s.bossEncounter,phase=encounter?.phase;
  floorFX.clear();impact.clear();crown.clear();halo.setVisible(false);figure.setVisible(false);
  for(const g of gusts)g.setVisible(false);
  for(const g of jets)g.setVisible(false);
  vortex?.setVisible(false);
  if(encounter?.phase==='opening'&&encounterAt!==encounter.at){
   encounterAt=encounter.at;defeatAt=undefined;rageAt=undefined;strikes.length=0;
   if(inside&&now-encounter.at<1400)sound('online-mob-attack-'+(theme?.cue??(id===7?'beast':id===10?'flame':'pulse')),.67,.71);
  }
  const enemy=(inside?s.enemies.find(e=>e.id===boss.id):undefined) as (AdventureEnemy&{stunnedUntil?:number})|undefined;
  const stunned=(enemy?.stunnedUntil??0)>now;
  for(let i=strikes.length-1;i>=0;i--){
   const strike=strikes[i],p=(t-strike.at)/strike.duration;
   if(p>=1||(strike.boss&&!inside))strikes.splice(i,1);
   else render(strike,p,see,stunned);
  }
  if(!inside)return false;
  if(encounter?.phase==='opening'&&seeBody(boss.x,boss.y)){
   const p=clamp((now-encounter.at)/INTRO),rise=1-Math.pow(1-clamp(p*2.3),2);
   const x=pixel(boss.x),y=pixel(boss.y)+20;
   const lift=theme?.lift??[54,97,-72,62][idx];
   unit.moving=id===7&&p<.46;
   unit.strideAt=t-((p*2520)%unit.stepDuration);
   if(unit.moving)drawElementalEnemy(unit,boss.key,t,now);
   else drawElementalIntroduction(figure,art.size,boss.key,now-encounter.at);
   const size=art.size*(.66+rise*.34);
   figure.setDisplaySize(size,size).setVisible(true).setAlpha(.19+.81*rise).setPosition(x,y-lift*(1-rise)).setDepth(boss.y+.84);
   const alpha=Math.sin(p*pi),angle=t*.002;
   if(id===30)prismCrown(crown,x,y-lift*(1-rise),size,t,alpha);
   halo.setPosition(x,y-size*.46).setDisplaySize(size*1.85,size*1.7).setAlpha(alpha*.65).setVisible(true);
   for(let k=0;k<3;k++){
    const r=72+rise*156+k*18;
    floorFX.lineStyle(3-k,color,alpha*.95).strokeEllipse(x,y,r,r*.4);
   }
   for(let j=0;j<12;j++){
    const a=angle+pi*j/6;
    const tx=x+Math.cos(a)*(size*.6),ty=y+Math.sin(a)*size*.19;
    const shade=id===30?prismElements[j%7].color:theme?(tx>x?theme.secondary:color):id===10&&tx>x?frost:color;
    if(theme||id===8||id===10)beam(floorFX,tx,ty,tx,ty-(40+j%3*39)*rise,shade,alpha*.54,.48);
    star(crown,tx,ty-112*p,5+j%4,shade,alpha*.94);
   }
   sparks(crown,x,y,p+.2,189,color,alpha,25);
   return false;
  }
  if(phase==='battle'&&enemy&&enemy.hp>0&&seeBody(enemy.x,enemy.y)){
   const x=pixel(enemy.x),y=pixel(enemy.y)+19;
   const pulse=.5+.5*Math.sin(t*.005);
   const cast=s.telegraphs.find(w=>w.source===boss.id&&(w.resolvesAt??0)>now);
   const chargeColor=cast&&id>=21?deepShade(id,cast.targetX??enemy.x,cast.originX??enemy.x,cast):color;
   if(cast||s.elementRage){
    if(id>=21)halo.setTint(chargeColor);
    halo.setPosition(x,y-art.size*.46).setDisplaySize(art.size*1.55,art.size*1.41).setAlpha(.24+pulse*.25).setVisible(true);
    floorFX.lineStyle(2,chargeColor,.5+pulse*.4).strokeEllipse(x,y,97+pulse*18,32+pulse*6);
   }
   if(cast){
    const duration=cast.durationMs??1200,ratio=clamp(1-((cast.resolvesAt??now)-now)/duration);
    if(id===30)prismCrown(crown,x,y,art.size,t,1,cast.element,ratio);
    for(let i=0;i<16;i++){
     const a=t*.003+i*2.399,r=34+(1-ratio)*132+i%4*9;
     const px=x+Math.cos(a)*r,py=y-79+Math.sin(a)*r*.8;
     const shade=id>=21?deepShade(id,px,x,cast):
       theme?(((px>x)!==!!s.elementRage)?theme.secondary:color):id===10&&((px>x)!==!!s.elementRage)?frost:color;
     star(crown,px,py,4+i%5,shade,.7);
    }
   }
   if(stunned){
    for(let j=0;j<5;j++){
     const a=j*pi*.4+t*.005;
     star(crown,x+Math.cos(a)*43,y-art.size*.93+Math.sin(a)*11,7,0xffdf72,.96);
    }
   }
   if(s.elementRage){
    rageAt??=t;
    const p=clamp((t-rageAt)/1130);
    if(p<1){
     if(p===0)sound('elemental_rage',.66);
     floorFX.lineStyle(4,color,.8*(1-p)).strokeEllipse(x,y,75+339*p,31+150*p);
     if(id===30)prismCrown(crown,x,y,art.size*(1+.25*p),t,1-p);
     sparks(crown,x,y,.15+p,195,chargeColor,1-p,33);
    }
   }
  }
  if(!encounter||phase!=='cleared'||!enemy||enemy.hp!==0||(defeatAt===undefined&&now-encounter.at>3100))return false;
  if(defeatAt===undefined&&t>=(scene.combatImpactUntil??0)){
   defeatAt=t;sound('boss_last_groan',.77,theme?.pitch??[.84,1.24,.71,.68][idx]);
  }
  const age=defeatAt===undefined?0:t-defeatAt;
  if(age>=ENDING)return false;
  if(seeBody(enemy.x,enemy.y)){
   const x=pixel(enemy.x),y=pixel(enemy.y)+18,rise=clamp((age-640)/(ENDING-640));
   const flare=Math.sin(rise*pi),height=y-rise*rise*114;
   drawElementalDefeat(figure,art.size,boss.key,age);
   figure.setPosition(x,height).setDepth(enemy.y+.78).setAlpha(1-rise).setVisible(true);
   halo.setVisible(true).setPosition(x,height-art.size*.35).setDisplaySize(340,350).setAlpha(flare*.91);
   sparks(crown,x,height,.08+rise,211,color,flare,43);
   if(id>=21)halo.setTint(color);
   const facets=id===30?3:2;
   for(let i=-facets;i<=facets;i++){
    const cx=x+i*25;
    const ray=id===30?prismElements[i+3].color:i%2?color:0xffffff;
    beam(crown,cx,y,cx,y-(1-Math.abs(i)*.15)*(93+251*rise),ray,flare*.42,.74);
   }
   floorFX.lineStyle(3,color,flare).strokeEllipse(x,y,108+rise*163,47+rise*56);
  }
  return true;
 }
 return {
  introPose:figure,area,update,
  activeCast:()=>strikes.find(s=>s.boss)?.warning,
  impactDuration:()=>strikes.find(s=>s.boss)?.duration,
  destroy(){
   strikes.length=0;figure.destroy();halo.destroy();floorFX.destroy();impact.destroy();crown.destroy();
   for(const g of gusts)g.destroy();
   for(const g of jets)g.destroy();
   vortex?.destroy();
  },
 };
}
