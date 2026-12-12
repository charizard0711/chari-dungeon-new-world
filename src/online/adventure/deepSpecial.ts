import type Phaser from 'phaser';

type Point={x:number;y:number};
type Strike={warning:{tiles:readonly Point[];pattern?:number;reversed?:boolean;source:string;kind?:string};origin:Point;target:Point};
type Graphics=Phaser.GameObjects.Graphics;
type Theme={
 primary:number;
 secondary:number;
 cue:string;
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
export const deepCombatTheme=(floor:number):Theme|undefined=>themes[floor];

export function deepShade(floor:number,x:number,originX:number,warning:Pick<Strike['warning'],'source'|'kind'|'reversed'>){
 const theme=themes[floor];
 // Ordinary monsters keep their own element on either side of a two-element room.
 if(warning.kind==='hit'){
  return (floor===15&&warning.source.startsWith('tempest_ram_')||
    floor===20&&warning.source.startsWith('scales_guard_'))?theme.secondary:theme.primary;
 }
 // The server splits the field along world X, even when the boss changes facing.
 return (floor===15||floor===20)&&(x>=originX)!==!!warning.reversed?theme.secondary:theme.primary;
}

const tau=Math.PI*2;
const px=(v:number)=>(v+.5)*48;
const clamp=(v:number)=>Math.min(1,Math.max(0,v));

/** Decorative geometry is anchored on actual strike cells. Safe gaps remain legible. */
export function drawDeepSpecial(floor:number,ground:Graphics,air:Graphics,hit:Strike,age:number,alpha:number,
 see:(x:number,y:number)=>boolean){
 const {warning,origin,target}=hit,theme=themes[floor],accent=theme.secondary;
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
  switch(floor){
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
  if(++count===24)break;
 }
}
