import {attackPose,showVesperPose,VESPER_POSES,walkPose} from './vesperPoses';
import type Phaser from 'phaser';

export const VESPER_ART='vesper_greatsword';
export const RETAINER_ART='vesper_retainer';
export const VESPER_SWING_MS=570;
export const VESPER_STRIKE_MS=170;
type Sheet={key:string;columns:number[];rows:number[];hipX:number[];soleY:number[]};
const swing:Sheet={
 key:RETAINER_ART+'_swing',columns:[0,276,602,897,1199],rows:[0,313,665,977,1312],
 hipX:[165,453,741,1030],soleY:[293,634,932,1257],
};
const walk:Sheet={
 key:RETAINER_ART+'_walk',columns:[0,297,600,896,1199],rows:[0,328,656,984,1312],
 hipX:[166,457,736,1032],soleY:[296,625,955,1283],
};
const artScale=138/299;

export function preloadVesper(scene:Phaser.Scene){
 if(!scene.textures.exists(VESPER_ART)){
  scene.load.spritesheet(VESPER_ART,'assets/online/vesper-greatsword-v1/poses.png',{frameWidth:299,frameHeight:328});
 }
}

export function preloadVesperMotion(scene:Phaser.Scene){
 if(!scene.textures.exists(RETAINER_ART))scene.load.spritesheet(RETAINER_ART,'assets/online/vesper-retainer-v1/poses.webp',{frameWidth:299,frameHeight:328});
 for(const name of ['walk','swing'])if(!scene.textures.exists(RETAINER_ART+'_'+name))scene.load.image(RETAINER_ART+'_'+name,'assets/online/vesper-retainer-v1/'+name+'.webp');
}

export function prepareVesperMotion(scene:Phaser.Scene){
 for(const sheet of [walk,swing]){
  if(!scene.textures.exists(sheet.key))continue;
  const texture=scene.textures.get(sheet.key);
  if(texture.has('0'))continue;
  for(let row=0;row<4;row++)for(let direction=0;direction<4;direction++){
   const x=sheet.columns[direction],y=sheet.rows[row];
   const width=sheet.columns[direction+1]-x,height=sheet.rows[row+1]-y;
   texture.add(String(row*4+direction),0,x,y,width,height);
  }
 }
}

function ease(t:number){
 t=Math.min(1,Math.max(0,t));
 return t*t*(3-2*t);
}

export function applyVesperMotion(body:Phaser.GameObjects.Image,direction:number,stride:number|undefined,swingAge:number,retainer=false){
 const attacking=swingAge>=0&&swingAge<VESPER_SWING_MS;
 const sheet=attacking?swing:stride!==undefined?walk:undefined;
 const base=retainer?RETAINER_ART:VESPER_ART,scale=retainer?.52:1;
 if(!retainer&&body.scene.textures.exists(VESPER_POSES)){
  const frame=attacking?attackPose(direction,swingAge,VESPER_STRIKE_MS,VESPER_SWING_MS):walkPose(direction,stride);
  let dx=0,dy=0,scale=.304;
  if(attacking){
   const lean=13*(ease((swingAge-100)/112)-ease((swingAge-262)/277));
   if(direction===1||direction===2)dx=direction===1?-lean:lean;
   else dy=(direction===0?1:-1)*lean*.6;
  }else if(stride!==undefined){
   dy=-1.55*(1-Math.cos(stride*4*Math.PI));
   dx=1.5*Math.sin(stride*2*Math.PI);
  }else{
   scale*=1+Math.sin(body.scene.time.now*.0034)*.007;
  }
  showVesperPose(body,frame,direction===2,scale,dx,dy);
 }else if(retainer&&sheet&&body.scene.textures.exists(sheet.key)){
  const phase=Math.min(3,Math.floor((stride??0)*4));
  const row=attacking?(swingAge<76?0:swingAge<VESPER_STRIKE_MS?1:swingAge<260?2:3)
   :direction===0||direction===3?[0,2,3,1][phase]:phase;
  const frame=String(row*4+direction);
  if(body.texture.key===sheet.key&&body.frame.name===frame)return;
  body.setTexture(sheet.key,frame).setScale(artScale*scale).setOrigin(
   (sheet.hipX[direction]-sheet.columns[direction])/body.frame.width,
   (sheet.soleY[row]+8-sheet.rows[row])/body.frame.height,
  );
 }else{
  const frame=direction+(attacking?(swingAge<VESPER_STRIKE_MS?8:12):stride!==undefined&&stride>=.5?4:0);
  if(body.texture.key===base&&String(body.frame.name)===String(frame))return;
  body.setTexture(base,frame).setOrigin(.5,.91).setDisplaySize(138*scale,151*scale);
 }
}

// Elliptical trail in the plane of the blade. Contact occurs at age zero.
export function drawVesperSweep(g:Phaser.GameObjects.Graphics,x:number,y:number,direction:number,age:number,intro=false){
 const u=(age+(intro?119:68))/(intro?317:196);
 if(u<0||u>=1.92)return;
 const head=Math.min(u,1),tail=Math.max(0,(u-.58)/1.34);
 const angle=[0,Math.PI/2,-Math.PI/2,Math.PI][direction];
 const h=intro?155:118,scale=h/130,fade=1-ease((u-.77)/1.15);
 const point=(n:number,r:number,first=false)=>{
  const a=Math.PI*(1.03-n*1.02)+angle;
  const px=x+Math.cos(a)*r*scale,py=y-h*.42+Math.sin(a)*r*scale*.56;
  if(first)g.moveTo(px,py);else g.lineTo(px,py);
 };
 for(const [offset,width,color,alpha] of [[0,27,0x752cf6,.30],[2,14,0xa04cfe,.58],[4,5,0xffe8ff,.9],[6,1,0xddbaef,.56]]){
  g.fillStyle(color,alpha*fade).beginPath();
  for(let j=0;j<=36;j++)point(tail+(head-tail)*j/36,110+offset,j===0);
  for(let j=36;j>=0;j--)point(tail+(head-tail)*j/36,110+offset-width*Math.sin(Math.PI*j/36));
  g.closePath().fillPath();
 }
}

export function drawVesperCharge(g:Phaser.GameObjects.Graphics,x:number,y:number,untilImpact:number,clock:number){
 const amount=ease((900-untilImpact)/700)*(1-ease(-untilImpact/100));
 if(amount<=0)return;
 g.lineStyle(1.1,0xe0acff,amount*.86).strokeEllipse(x,y,146-52*amount,52-20*amount);
 for(let i=0;i<28;i++){
  const v=(clock*.001+i*.371)%1,u=i*2.4+v;
  g.fillStyle(0xf7c4ff,amount*Math.sin(Math.PI*v)).fillEllipse(x+Math.cos(u)*(59-53*v),y+Math.sin(u)*22-47*v,2,4);
 }
}

export function drawVesperSlash(graphics:Phaser.GameObjects.Graphics,x:number,y:number,direction:number,progress:number,retainer=false){
 const heading=[Math.PI/2,Math.PI,0,-Math.PI/2][direction];
 const sweep=!retainer&&direction===0?-1:1;
 const end=heading+sweep*(-.85+2.2*Math.min(1,progress*2.2));
 const start=heading+sweep*Math.max(-1.15,(end-heading)*sweep-1.8);
 const fade=Math.max(0,1-progress);
 for(const [radius,width,color,alpha] of [[53,14,0x7531c8,.38],[52,6,0xb977ff,.82],[50,2,0xffe8ff,1]]){
  graphics.lineStyle(width*(retainer?.64:1),retainer?(width===2?0xedffbd:0xafdd51):color,fade*alpha);
  graphics.beginPath();
  for(let i=0;i<=20;i++){
   const angle=start+(end-start)*i/20,px=x+Math.cos(angle)*radius*(retainer?.65:1),py=y+Math.sin(angle)*radius*(retainer?.42:.65);
   if(i===0)graphics.moveTo(px,py);else graphics.lineTo(px,py);
  }
  graphics.strokePath();
 }
 for(let i=0;i<7;i++){
  const angle=heading+(i-3)*.24,distance=35+progress*(36+i*3);
  graphics.fillStyle(i%2?0xf9c5ff:0x9e6aff,fade*.85).fillCircle(x+Math.cos(angle)*distance,y+Math.sin(angle)*distance*.66,2.3-progress);
 }
}
