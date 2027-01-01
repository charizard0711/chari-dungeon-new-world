import type Phaser from 'phaser';
import {summit as summitSpecs} from './arcThemes';

type Point={x:number;y:number};
type Strike={warning:{tiles:readonly Point[];pattern?:number;element?:string;reversed?:boolean;source:string;kind?:string};origin:Point;target:Point};
type Graphics=Phaser.GameObjects.Graphics;
type Theme={
 primary:number;
 secondary:number;
 cue:string;
 secondaryCue?:string;
 duration:number;
 lift:number;
 pitch:number;
};
const themes:Record<number,Theme>={
 11:{primary:0x32efc0,secondary:0xb188ff,cue:'brush',duration:1050,lift:-74,pitch:1.18},
 12:{primary:0xffb73d,secondary:0x60d3f6,cue:'stone',duration:890,lift:-95,pitch:.73},
 13:{primary:0x57f0bc,secondary:0x8cceff,cue:'shade',duration:940,lift:74,pitch:.94},
 14:{primary:0xff882f,secondary:0xffdc83,cue:'stone',duration:1020,lift:128,pitch:.72},
 15:{primary:0x26dfaa,secondary:0xffce37,cue:'thunder',duration:965,lift:63,pitch:.86},
 16:{primary:0xa1ec46,secondary:0xffe793,cue:'brush',duration:1030,lift:-100,pitch:.69},
 17:{primary:0xff2855,secondary:0xb36af4,cue:'shade',duration:960,lift:92,pitch:.85},
 18:{primary:0x56d4fe,secondary:0xf1c2ff,cue:'frost',duration:860,lift:83,pitch:1.21},
 19:{primary:0xac55ff,secondary:0x4cf1ff,cue:'split',duration:880,lift:55,pitch:.72},
 20:{primary:0xffc454,secondary:0xb665fa,cue:'pulse',duration:1210,lift:126,pitch:.81},
};
// The sequence also determines the seven gems above Iris during the opening.
export const prismElements=[
 {id:'fire',color:0xff602f,cue:'flame'},
 {id:'ice',color:0x8eeaff,cue:'frost'},
 {id:'thunder',color:0xffcd43,cue:'thunder'},
 {id:'wind',color:0x43e497,cue:'brush'},
 {id:'water',color:0x3896ff,cue:'gel'},
 {id:'dark',color:0xb16bfa,cue:'shade'},
 {id:'light',color:0xfff2a0,cue:'pulse'},
] as const;
const elements=new Map<string,typeof prismElements[number]>(prismElements.map(e=>[e.id,e]));
export const prismElement=(name?:string)=>elements.get(name??'')??prismElements[6];

const summitTimings:Record<number,[duration:number,lift:number,pitch:number]>={
 21:[940,-73,.77],22:[910,70,.85],23:[920,113,.73],24:[965,122,1.08],
 25:[1020,109,1.19],26:[1130,-91,.64],27:[930,54,.76],28:[980,134,1.03],
 29:[945,97,.78],30:[1180,149,.59],
};
for(const {floor,colors,element,secondary} of summitSpecs){
 const [duration,lift,pitch]=summitTimings[floor]??[930+floor%5*56,floor%2?98:-85,.72+floor%6*.07];
 themes[floor]={
  primary:parseInt(colors[0].slice(1),16),secondary:parseInt(colors[1].slice(1),16),
  cue:prismElement(element).cue,secondaryCue:prismElement(secondary).cue,duration,lift,pitch,
 };
}
export const deepCombatTheme=(floor:number):Theme|undefined=>themes[floor];

type Attack=Pick<Strike['warning'],'source'|'kind'|'reversed'|'element'>;

function primarySide(floor:number,x:number,originX:number,warning:Attack){
 const plan=summitSpecs[floor-21];
 if(warning.kind==='hit'){
  return warning.element?warning.element===plan.element:!warning.source.startsWith(plan.guard+'_');
 }
 return (x<originX)!==!!warning.reversed;
}

export function deepShade(floor:number,x:number,originX:number,warning:Attack){
 const theme=themes[floor];
 if(floor===30&&warning.kind!=='hit')return prismElement(warning.element).color;
 if(floor>=21)return primarySide(floor,x,originX,warning)?theme.primary:theme.secondary;
 // Ordinary monsters keep their own element on either side of a two-element room.
 if(warning.kind==='hit'){
  const guard = warning.source.startsWith('wayguard_');
  return (floor===15&&(guard||warning.source.startsWith('tempest_ram_'))||
    floor===20&&(guard||warning.source.startsWith('scales_guard_')))?theme.secondary:theme.primary;
 }
 // The server splits the field along world X, even when the boss changes facing.
 return (floor===15||floor===20)&&(x>=originX)!==!!warning.reversed?theme.secondary:theme.primary;
}

const tau=Math.PI*2;
const px=(v:number)=>(v+.5)*48;
const clamp=(v:number)=>Math.min(1,Math.max(0,v));

// The hazard tint is painted for all visible cells. These short accents use only
// the two existing Graphics layers and never allocate sprites, tweens or timers.
function summitAccent(floor:number,element:string,ground:Graphics,air:Graphics,
 x:number,y:number,u:number,wave:number,a:number,seed:number,color:number){
 const side=seed%2?1:-1;
 const scale=floor===30?1.24:1;
 const h=wave*scale;
 switch(element){
  case 'fire':{
   // Three tapered tongues with independently curling tips and hot cores.
   for(let i=-1;i<=1;i++){
    const dx=x+i*10,tip=dx+9*Math.sin(seed+i*2-u*9),top=y-h*(i?36:61)*(1+.2*Math.sin(u*17+seed+i));
    air.fillStyle(color,a*.85).fillTriangle(dx-11*h,y,dx+11*h,y,tip,top)
     .fillStyle(0xffc43d,a).fillTriangle(dx-7*h,y,dx+7*h,y,tip,top+(y-top)*.28)
     .fillStyle(0xfff6b0,a).fillTriangle(dx-3*h,y,dx+3*h,y,dx,(top+y*2)/3);
   }
   if(floor===21){
    // The bathhouse vents white steam even through the fire.
    air.fillStyle(0xffffef,.46*a).fillEllipse(x+side*9,y-87*u,38*h,29*h);
   }else if(floor===27){
    air.lineStyle(2,0xffed95,a).strokeCircle(x,y-49*u,12*h);
   }
   break;
  }
  case 'ice':{
   const top=y-77*h,tip=x+side*13*h;
   air.fillStyle(color,.77*a).fillTriangle(x-15*h,y,x+14*h,y,tip,top)
    .fillStyle(0xe5feff,a).fillTriangle(x-15*h,y,x,y,tip,top)
    .lineStyle(2,0xffffff,a).lineBetween(x,y,tip,top);
   if(floor===22){
    // Vertical aurora curtain behind a shard.
    for(let j=0;j<3;j++){
     const tx=x+(j-1)*13;
     air.lineStyle(12,j===1?0xb589ff:color,.26*a).lineBetween(tx,y-9,tx+side*17,y-(92+22*Math.sin(u*8+j))*h);
    }
   }else{
    const k=y-54*u;
    air.fillStyle(0xffffff,a).fillTriangle(x+3,k,x+18,k-22*h,x+11,k+4);
   }
   break;
  }
  case 'thunder':{
   const j=10*Math.sin(seed+Math.floor(u*16)*31),sx=x+j,top=y-149*scale;
   for(let i=0;i<3;i++){
    air.lineStyle(i===0?16:i===1?6:2,i===0&&floor===29?0x863aff:i===2?0xffffff:color,a*(i===0?.29:1))
     .beginPath().moveTo(sx,top).lineTo(sx-8,y-97).lineTo(sx+11,y-83)
     .lineTo(sx-10,y-47).lineTo(x+7,y-42).lineTo(x,y).strokePath();
   }
   air.lineStyle(2,color,a).beginPath().moveTo(sx+11,y-83)
    .lineTo(sx+22*side,y-68).lineTo(x+26*side,y-38).strokePath();
   break;
  }
  case 'wind':{
   for(let j=0;j<3;j++){
    const angle=u*8+seed+j*2,r=(10+j*7)*h,cy=y-(8+18*j)*u;
    air.lineStyle(j===1?3:5,j===1?0xf2fff7:color,a).beginPath()
     .arc(x,cy,r,angle,angle+2.7).strokePath();
    const tip=x+Math.cos(angle)*r,ty=cy+Math.sin(angle)*r;
    air.fillStyle(floor===24?0xffbc41:0xe6ffff,a).fillTriangle(tip,ty,tip+side*14,ty-16*h,tip+side*6,ty-13*h);
   }
   break;
  }
  case 'water':{
   ground.lineStyle(2,color,a).strokeEllipse(x,y,52*u,24*u);
   for(let j=-1;j<=1;j++){
    const dx=x+19*j*u,top=y-h*(55+19*Math.sin(seed+j*2));
    air.fillStyle(color,.66*a).fillTriangle(x-10,y,x+10,y,dx,top)
     .fillStyle(0xe5fcff,a).fillEllipse(dx,top-6,6*h,10*h);
   }
   if(floor===26)air.lineStyle(1.5,0xc8faff,.84*a).strokeCircle(x+11*side,y-90*u,7*wave);
   break;
  }
  case 'dark':{
   ground.fillStyle(0x0d0325,.83*a).fillEllipse(x,y,42*h,20*h);
   if(floor===26){
    // A curling tentacle erupting from the ground.
    const tip=x+18*Math.sin(u*7+seed);
    for(let j=0;j<2;j++){
     air.lineStyle(j?8:13,j?0x270946:color,a).beginPath().moveTo(x,y)
      .lineTo(x-13*side,y-21*h).lineTo(x+8*side,y-49*h)
      .lineTo(tip,y-68*h).lineTo(tip-8*side,y-73*h).strokePath();
    }
    air.fillStyle(0xf7b7fa,a).fillCircle(x-8*side,y-21*h,3*wave).fillCircle(x+12*side,y-49*h,2*wave);
   }else{
    // Crescent claw marks become a broad black blade in the palace.
    const r=27*h;
    for(let j=0;j<3;j++){
     const dx=x+(j-1)*9;
     air.lineStyle(j===1?11:5,j===1?0x1b092e:color,a)
      .lineBetween(dx-side*r,y+5,dx+side*r,y-r*(floor===29?3.7:2.1));
    }
   }
   break;
  }
  case 'light':{
   const top=y-h*(floor===27?146:105);
   air.lineStyle(22,color,.28*a).lineBetween(x,y,x,top)
    .lineStyle(6,color,.93*a).lineBetween(x,y,x,top)
    .lineStyle(2,0xfffbe9,a).lineBetween(x,y,x,top)
    .lineBetween(x-12*h,top+14*h,x+12*h,top+14*h);
   if(floor===25){
    // Expanding rings echo the bells.
    for(let j=0;j<3;j++)ground.lineStyle(2,color,a).strokeEllipse(x,y-7*j,(53-11*j)*u,(30-6*j)*u);
   }else ground.lineStyle(2,color,a).strokeEllipse(x,y,51*u,31*u);
   break;
  }
 }
}

/** Decorative geometry is anchored on actual strike cells. Safe gaps remain legible. */
export function drawDeepSpecial(floor:number,ground:Graphics,air:Graphics,hit:Strike,age:number,alpha:number,
 see:(x:number,y:number)=>boolean){
 const {warning,origin,target}=hit,theme=themes[floor],accent=theme.secondary;
 const plan=summitSpecs[floor-21];
 const budget=plan?(warning.kind==='hit'?4:floor===30?10:warning.pattern===0?14:7):24;
 let count=0;
 for(const tile of warning.tiles){
  if(!see(tile.x,tile.y))continue;
  // Thin out the high detail overlay in a crowded arena. The warning/ground pass still covers every tile.
  const seed=Math.abs((tile.x*13+tile.y*7)%17);
  if(warning.tiles.length>20&&seed%3!==0)continue;
  const u=clamp((age-seed*.011)*1.31);
  if(!u||u>=1)continue;
  const x=px(tile.x),y=px(tile.y),wave=Math.sin(Math.PI*u),a=alpha*wave;
  const color=deepShade(floor,tile.x,origin.x,warning);
  if(plan){
   const element=floor===30&&warning.kind!=='hit'?prismElement(warning.element).id:
     color===theme.primary?plan.element:plan.secondary;
   summitAccent(floor,element,ground,air,x,y,u,wave,a,seed,color);
  }else switch(floor){
   case 11:{
    // Burst of floating phosphorescent spores.
    ground.fillStyle(color,.23*a).fillEllipse(x,y,48*wave,29*wave);
    for(let j=0;j<4;j++){
     const ox=x+Math.sin(seed+j*4+u*5)*(9+u*14),oy=y-(42+j*13)*u;
     air.fillStyle(j%2?accent:color,a*.25).fillCircle(ox,oy,9*wave)
       .fillStyle(j%2?0xf8d6ff:0xcaffc5,a).fillCircle(ox,oy,4*wave);
    }
    break;
   }
   case 12:{
    const shift=16*wave;
    air.fillStyle(color,a*.45).fillTriangle(x-shift,y,x+shift,y,x,y-33)
      .fillTriangle(x-shift,y-66,x+shift,y-66,x,y-33);
    for(let j=0;j<5;j++){
     const p=(u*1.6+j*.2)%1;
     air.fillStyle(j?0xffed98:accent,a).fillCircle(x+Math.sin(seed+j+u*7)*(p-.5)*25,y-66*p,j===0?3:1.7);
    }
    break;
   }
   case 13:{
    const side=tile.x<target.x?-1:1;
    const dx=x+side*127*(1-u)**3,dy=y-49*(1-u);
    air.lineStyle(9,color,.39*a).lineBetween(dx,dy,dx+33*side,dy-19)
      .lineStyle(3,0xb7fff9,a).lineBetween(dx,dy,dx+33*side,dy-19)
      .fillStyle(0xf0fff9,a).fillCircle(dx,dy,6*wave);
    ground.lineStyle(2,accent,a).strokeEllipse(x,y,44*u,21*u);
    break;
   }
   case 14:{
    const radius=19*wave,cy=y-16*wave;
    air.lineStyle(4,color,a).strokeCircle(x,cy,radius*.7);
    for(let j=0;j<8;j++){
     const angle=u*5+j*tau/8;
     air.lineStyle(5,accent,a).lineBetween(x+Math.cos(angle)*radius*.72,cy+Math.sin(angle)*radius*.72,x+Math.cos(angle)*radius,cy+Math.sin(angle)*radius);
    }
    break;
   }
   case 15:{
    if(color===theme.primary){
     for(let j=0;j<3;j++){
      const angle=u*7+j*2;
      air.lineStyle(4-j,j===1?0xe4fff3:color,a).beginPath()
       .arc(x,y-j*9-23*u,12+6*j,angle,angle+2.66).strokePath();
     }
    }else{
     const jitter=8*Math.sin(seed+Math.floor(u*16)*31);
     for(const width of [9,2])air.lineStyle(width,width===2?0xffffec:color,width===2?a:.64*a)
       .beginPath().moveTo(x+jitter,y-135).lineTo(x-8+jitter,y-82)
       .lineTo(x+12+jitter,y-73).lineTo(x-7,y-39).lineTo(x+7,y-35).lineTo(x,y).strokePath();
    }
    break;
   }
   case 16: case 17:{
    // Roots reach up from the floor. The rose version ends in sharp blood-red petals.
    const side=seed%2?-1:1,tip=x+side*15*wave,top=y-63*wave;
    air.lineStyle(6,floor===16?0x396831:0x571335,a).beginPath().moveTo(x,y)
      .lineTo(x-side*13,y-14*wave).lineTo(tip,top+17*wave).lineTo(x,top).strokePath();
    air.lineStyle(2,color,a).beginPath().moveTo(x,y)
      .lineTo(x-side*13,y-14*wave).lineTo(tip,top+17*wave).lineTo(x,top).strokePath();
    for(let i=0;i<3;i++){
     const k=i*.26+.15;
     const tx=x+9*Math.sin(k*6)*wave,ty=y-k*53*wave;
     air.fillStyle(i===2?accent:color,a).fillTriangle(tx,ty,tx+12,ty-17*wave,tx-5,ty-7*wave);
    }
    if(floor===17)air.fillStyle(0xff7497,a).fillEllipse(x,top,14*wave,10*wave);
    break;
   }
   case 18:{
    const w=12*wave,cy=y-33*wave;
    air.fillStyle(color,.57*a).fillTriangle(x-w,cy,x,cy-25*wave,x,cy+25*wave)
      .fillStyle(accent,.7*a).fillTriangle(x+w,cy,x,cy-25*wave,x,cy+25*wave)
      .lineStyle(2,0xf2ffff,a).lineBetween(x-w,cy,x,cy-25*wave);
    ground.lineStyle(2,0xb0faff,a).strokeEllipse(x,y,50*u,21*u);
    break;
   }
   case 19:{
    const dx=tile.x<target.x?1:-1,r=31*wave;
    for(const width of [14,7,2])air.lineStyle(width,width===14?color:width===7?0x180c35:0xd2ccff,width===14?.5*a:a)
      .lineBetween(x-dx*r,y+r*.5,x+dx*r,y-r*1.3);
    air.fillStyle(accent,a).fillTriangle(x-3,y-28*wave,x+3,y-28*wave,x+dx*5,y-48*wave);
    break;
   }
   case 20:{
    const top=y-136*wave;
    for(const width of [26,10,2])air.lineStyle(width,width===2?0xffffff:color,a*(width===26?.2:width===10?.57:.97))
      .lineBetween(x,y,x,top);
    air.lineStyle(2,color,a).strokeEllipse(x,y-86*u,32*wave,12*wave);
    ground.lineStyle(2,0xfff8e6,a).strokeEllipse(x,y,40*wave,18*wave);
    break;
   }
  }
  if(++count===budget)break;
 }
}
