import {coloredBootFrame,wornGearColor,wornGearFinish} from './wornGear';
import {verticalAttack} from './verticalAttack';
import {rangedPose,drawVerticalRanged} from './verticalRanged';
import {shieldBack} from './shieldBack';
import {ROW,type Atlas,type Facing,type Point} from './motion';
import {drawPortraitStand,portraitStance} from './portraitStand';
import type {ProfileArmArt} from './dawnProfileArm';
import {drawGreatswordLegs} from './greatswordLegs';
import {verticalGreatswordPose} from './greatswordMotion';
export const ORIGINAL_GRIPS:Record<string,{grip:Point;basis:number;height:number;second?:number}>={
 greatsword:{grip:[.5,.825],basis:-Math.PI/2,height:46,second:-3.6},
 longsword:{grip:[.5,.81],basis:-Math.PI/2,height:36},
 katana:{grip:[.25,.78],basis:-Math.PI/4,height:38},
 dagger:{grip:[.5,.81],basis:-Math.PI/2,height:23},
 lance:{grip:[.505,.75],basis:-Math.PI/2,height:62,second:11},
 dual_sword:{grip:[.5,.82],basis:-Math.PI/2,height:26},
 bow:{grip:[.49,.51],basis:0,height:42},
 handgun:{grip:[.23,.60],basis:0,height:26},
};
type Pose={hand:Point;angle:number;off:Point;lean:number};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(t:number)=>t*t*(3-2*t);
export function rigPose(type:string,t:number,attack:boolean,walk:boolean):Pose{
 const table:Record<string,number[][]>={
  greatsword:[[5,-22,-1.1,0],[2,-25,-1.7,-.04],[-3,-31,-2.3,-.1],[-2,-35,-1.6,-.12],[13,-17,.65,.12],[11,-12,1.05,.16],[7,-19,-.3,.04],[5,-22,-1.1,0]],
  longsword:[[7,-21,-1.1,0],[2,-25,-2,-.06],[-2,-29,-2.8,-.1],[4,-29,-1.6,-.05],[14,-21,.2,.1],[11,-15,.95,.12],[8,-19,-.4,.05],[7,-21,-1.1,0]],
  katana:[[0,-19,2.8,0],[-2,-20,2.8,-.05],[-3,-21,2.8,-.08],[4,-22,-2.8,0],[14,-22,-.15,.1],[12,-18,.5,.12],[4,-20,2.4,.03],[0,-19,2.8,0]],
  dagger:[[6,-21,-.8,0],[2,-22,-1.2,-.03],[0,-23,-1,-.06],[9,-22,-.2,.04],[14,-22,0,.1],[11,-21,.15,.08],[7,-21,-.5,.02],[6,-21,-.8,0]],
  lance:[[1,-21,-.35,0],[-3,-21,-.2,-.03],[-6,-22,-.08,-.07],[1,-22,0,0],[6,-22,0,.11],[4,-22,0,.09],[2,-21,-.2,.02],[1,-21,-.35,0]],
  dual_sword:[[6,-22,-1,0],[1,-25,-2,-.04],[-2,-28,-2.4,-.06],[13,-21,.3,.1],[5,-23,-.8,0],[9,-18,.7,.08],[7,-20,-.5,.02],[6,-22,-1,0]],
  bow:[[9,-22,0,0],[11,-24,0,0],[13,-26,0,-.02],[14,-26,0,-.03],[14,-26,0,-.03],[13,-25,0,0],[10,-23,0,0],[9,-22,0,0]],
  handgun:[[8,-22,0,0],[10,-24,0,0],[12,-25,0,0],[13,-25,0,-.02],[11,-27,-.13,-.04],[12,-25,-.03,0],[10,-24,0,0],[8,-22,0,0]],
 };
 const rows=table[type],f=attack?Math.min(7,t*7):0,i=Math.floor(f),u=smooth(f-i),a=rows[i],b=rows[Math.min(7,i+1)];
 let hand:Point=[mix(a[0],b[0],u),mix(a[1],b[1],u)+(walk?Math.sin(t*Math.PI*2)*.55:0)],angle=mix(a[2],b[2],u),lean=mix(a[3],b[3],u);
 if(attack){
  const heavy=type==='greatsword',ms=t*(heavy?460:268),windup=heavy?200:58,elapsed=Math.max(0,ms-windup),ranged=type==='bow'||type==='handgun';
  hand=[rows[0][0],rows[0][1]];lean=0;
  if(!ranged){
   const raised=heavy?-.5:-.7,target=heavy?1.65:Math.PI/2;
   const progress=Math.min(1,ms<windup?ms/(heavy?180:58):elapsed/(heavy?140:85));
   const ease=heavy&&ms>=windup?progress*progress:smooth(progress);
   angle=-Math.PI/2+(ms<windup?mix(.3,raised,ease):mix(raised,target,ease));
   if(heavy&&elapsed>170)angle=mix(-Math.PI/2+target,-Math.PI/2+.3,Math.min(1,(elapsed-170)/90));
   if(type==='lance'){angle=0;hand=[1+Math.sin(Math.min(1,elapsed/104)*Math.PI)*5,-22];}
   if(type==='katana'){const sweep=Math.min(1,elapsed/130),recover=Math.max(0,Math.min(1,(elapsed-145)/65));angle=-.85+sweep*1.7;hand=[3+9*Math.sin(sweep*Math.PI/2)*(1-recover),-22];}
  }else{hand=[12,-25];angle=type==='handgun'&&elapsed<70?-.08*Math.sin(elapsed/70*Math.PI):0;}
 }
 let off:Point=[-3,-15];const second=ORIGINAL_GRIPS[type].second;
 if(second!==undefined)off=[hand[0]+Math.cos(angle)*second,hand[1]+Math.sin(angle)*second];
 if(type==='bow')off=[attack?mix(8,-3,Math.sin(Math.min(1,t/.58)*Math.PI/2)):4,-25];
 if(type==='handgun')off=[hand[0]-2,hand[1]+1.5];
 if(type==='dual_sword')off=[attack?4+Math.sin(t*Math.PI*2)*7:-4,attack?-22+Math.sin(t*Math.PI*2)*3:-21];
 return {hand,off,angle,lean};
}
export function solveElbow(shoulder:Point,hand:Point,bend:number):Point{
 const dx=hand[0]-shoulder[0],dy=hand[1]-shoulder[1],distance=Math.hypot(dx,dy),length=Math.max(6.2,distance*.51),h=Math.min(2.4,Math.sqrt(Math.max(0,length*length-distance*distance/4)));
 return [(shoulder[0]+hand[0])/2-dy/Math.max(.001,distance)*h*bend,(shoulder[1]+hand[1])/2+dx/Math.max(.001,distance)*h*bend];
}
export function originalMuzzle(type:string,dir:Facing,t:number):Point{
 if((dir==='down'||dir==='up')&&(type==='bow'||type==='handgun')){const p=rangedPose(type,dir==='up',t,true);return [p.hand[0],p.hand[1]+(dir==='up'?-1:1)*(type==='bow'?3:13)];}
 const p=rigPose(type,t,true,false),side=dir==='left'?-1:1;
 if(dir==='down'||dir==='up')return [p.hand[0]*.55-2,p.hand[1]+(dir==='up'?-8:8)];
 if(type==='bow')return [side*p.hand[0],p.hand[1]];
 return [side*(p.hand[0]+20*Math.cos(p.angle)+5*Math.sin(p.angle)),p.hand[1]+20*Math.sin(p.angle)-5*Math.cos(p.angle)];
}
export type LimbParts=HTMLCanvasElement[] & {profileArm?:Record<'left'|'right',ProfileArmArt>};
export function parseLimbParts(image:HTMLImageElement):LimbParts{
 const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const g=c.getContext('2d',{willReadFrequently:true})!;g.drawImage(image,0,0);const pixels=g.getImageData(0,0,c.width,c.height),d=pixels.data,parts:LimbParts=[];
 // Discard low-opacity matte noise before measuring and drawing each limb.
 for(let i=3;i<d.length;i+=4)if(d[i]<128)d[i]=0;
 g.putImageData(pixels,0,0);
 for(let r=0;r<3;r++)for(let col=0;col<4;col++){const sx=Math.floor(col*c.width/4),sy=Math.floor(r*c.height/3),cw=Math.floor(c.width/4),ch=Math.floor(c.height/3);let x0=cw,y0=ch,x1=0,y1=0;
  for(let y=0;y<ch;y++)for(let x=0;x<cw;x++)if(d[((sy+y)*c.width+sx+x)*4+3]>30){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
  const out=document.createElement('canvas');out.width=x1-x0+1;out.height=y1-y0+1;out.getContext('2d')!.drawImage(c,sx+x0,sy+y0,out.width,out.height,0,0,out.width,out.height);parts.push(out);
 }return parts;
}
export function drawOriginalRig(g:CanvasRenderingContext2D,body:Atlas,parts:LimbParts,weapon:HTMLImageElement,type:string,directional:boolean,dir:Facing,t:number,attack:boolean,walk:boolean,magnify:number,debug:boolean,options:{grip?:Point;basis?:number;height?:number;verticalArt?:boolean;verticalFrames?:HTMLCanvasElement[];shield?:HTMLImageElement|HTMLCanvasElement;variantNecklace?:string;seated?:boolean;gloves?:string;boots?:string;externalWeapon?:boolean;portrait?:boolean}={}){
 const cut=type==='greatsword'&&(dir==='up'||dir==='down')&&!walk&&!options.seated&&!options.portrait&&!options.externalWeapon
  ?verticalGreatswordPose(dir,attack?t:0):undefined;
 const row=ROW[dir],phase=cut?.frame??Math.min(7,Math.floor(t*8)),scale=body.scale;
 const f=attack&&body.attackFrames?body.attackFrames[row*8+phase]:
  body.frames[row*8+(cut?phase:walk?Math.floor(t*8)%8:attack?[0,0,2,2,4,4,2,0][phase]:0)];
 const pose=rigPose(type,t,attack,walk),side=dir==='left'?-1:1,profile=dir==='left'||dir==='right';
 const profileArt=profile?parts.profileArm?.[dir]:undefined;
 const torsoLean=cut?.lean??(profile?pose.lean*side:0),torsoPivotY=-12;
 const torsoShift:Point=cut?.shift??[0,0];
 const transformTorso=([x,y]:Point):Point=>{
  const sin=Math.sin(torsoLean),cos=Math.cos(torsoLean);
  return [torsoShift[0]+x*cos-(y-torsoPivotY)*sin,torsoShift[1]+x*sin+(y-torsoPivotY)*cos+torsoPivotY];
 };
 const map=(p:Point):Point=>profile?[p[0]*side,p[1]]:[p[0]*.55-2,p[1]+(dir==='up'?-3:3)];
 const vertical=cut??(!profile&&type!=='lance'?(['bow','handgun'].includes(type)?rangedPose(type,dir==='up',t,attack):verticalAttack(type,dir==='up',t,attack)):undefined);
 const portrait=options.portrait&&dir==='down'?portraitStance(type,!options.externalWeapon,!!options.shield):undefined;
 const hand=portrait?.hand??vertical?.hand??map(pose.hand);
 const far:Point=profile?[0,-26]:[dir==='up'?-5:5,-26];
 const farShoulder=cut?transformTorso(far):far;
 let shoulder:Point=profile?(f.profileShoulder??[-side*1.5,-26]):[dir==='up'?5:-5,-26];
 if(torsoLean||cut)shoulder=transformTorso(shoulder);
 let off=portrait?.off??vertical?.off??map(pose.off);
 const angle=portrait?.angle??vertical?.angle??(profile?(dir==='left'?Math.PI-pose.angle:pose.angle):(dir==='up'?-Math.PI/2:Math.PI/2)+pose.angle*.35);
 const config={...ORIGINAL_GRIPS[type],...(options.grip?{grip:options.grip}:{}),...(options.basis!==undefined?{basis:options.basis}:{}),...(options.height!==undefined?{height:options.height}:{})};
 const showFarGrip=profile&&!options.shield&&(config.second!==undefined||type==='bow'||type==='handgun'||type==='dual_sword');
 if(!cut&&!portrait&&config.second!==undefined){const separation=config.second*(profile?1:.8);off=[hand[0]+Math.cos(angle)*separation,hand[1]+Math.sin(angle)*separation];}
 if(options.shield&&dir==='up')off=[-9.5,-22+(walk?Math.sin(t*Math.PI*2)*.7:0)];
 const drawWeapon=(at:Point,a:number)=>{const sw=directional?weapon.width/2:weapon.width,sh=directional?weapon.height/2:weapon.height,s=config.height/sh,sourceY=directional&&type==='handgun'?sh:0;
  if(!portrait&&!profile&&options.verticalFrames){const view=options.verticalFrames[dir==='up'?1:0],scale=type==='bow'?36/view.width:20/view.height,gy=type==='bow'?(dir==='up'?.34:.56):(dir==='up'?.77:.24);g.drawImage(view,at[0]-view.width*scale/2,at[1]-view.height*scale*gy,view.width*scale,view.height*scale);return;}
  if(!portrait&&!profile&&options.verticalArt!==false&&drawVerticalRanged(g,type,dir==='up',at))return;
  g.save();g.translate(...at);if(type==='bow'){if(dir!=='left')g.scale(-1,1);if(options.basis!==undefined)g.rotate(-Math.PI/2-config.basis);if(portrait)g.rotate(.15);else if(!profile)g.scale(.55,1);}else if(type==='handgun'&&dir==='left'){g.scale(-1,1);g.rotate(Math.PI-a-config.basis);}else{g.rotate(a-config.basis);if(!profile&&!portrait&&type==='lance')g.scale(1,.8);}
  g.drawImage(weapon,0,sourceY,sw,sh,-config.grip[0]*sw*s,-config.grip[1]*sh*s,sw*s,sh*s);g.restore();};
 const segment=(a:Point,b:Point,img:HTMLCanvasElement,width:number)=>{g.save();g.translate(...a);g.rotate(Math.atan2(b[1]-a[1],b[0]-a[0])-Math.PI/2);g.drawImage(img,-width/2,-1,width,Math.hypot(b[0]-a[0],b[1]-a[1])+2);g.restore();};
 const elbowAt=(s:Point,h:Point):Point=>{
  if(profileArt&&s===shoulder){
   // Let the upper arm hang from the pauldron before the bracer reaches forward.
   const dx=h[0]-s[0],dy=h[1]-s[1],distance=Math.hypot(dx,dy);
   const bend=Math.max(0,1-(distance/23)**2)*6.2;
   return [s[0]+dx*.24,(s[1]+h[1])/2+bend];
  }
  return solveElbow(s,h,portrait?(s===shoulder?1:-1):profile?side:Math.sign(h[0]-s[0])||side);
 };
 const arm=(s:Point,h:Point,far:boolean)=>{
  const elbow=elbowAt(s,h),art=far?undefined:profileArt;
  segment(s,elbow,art?.upper??parts[row],art?4.05:3.8);
  segment(elbow,h,art?.forearm??parts[4+row],art?4.55:3.2);
  if(debug){g.strokeStyle=far?'#ffb87b':'#78e8d5';g.lineWidth=.5;g.beginPath();g.moveTo(...s);g.lineTo(...elbow);g.lineTo(...h);g.stroke();}
 };
 const gloveFinish=wornGearFinish(options.gloves),handMaterial=gloveFinish?.dye??wornGearColor(options.gloves);
 const bootKey=options.boots,necklace=wornGearFinish(options.variantNecklace);
 const fittedGlove=(h:Point,shoulder:Point)=>{
  const elbow=elbowAt(shoulder,h);
  const [r,green,b]=handMaterial!;
  const trim=gloveFinish?`rgb(${gloveFinish.trim.join(',')})`:'rgba(255,245,218,.55)';
  g.save();g.translate(...h);g.rotate(Math.atan2(h[1]-elbow[1],h[0]-elbow[0])-Math.PI/2);
  if(profile){
   if(profileArt&&h===hand)g.scale(1.18,1.14);
   g.beginPath();g.moveTo(-1.2,-2.55);g.lineTo(1.2,-2.55);g.lineTo(1.65,-.45);
   g.lineTo(1.25,.9);g.lineTo(.55,1.3);g.lineTo(-.95,1.12);g.lineTo(-1.65,.4);g.closePath();
   g.fillStyle=`rgb(${r},${green},${b})`;g.fill();
   g.strokeStyle='#262027';g.lineWidth=.55;g.stroke();
   g.fillStyle=trim;g.fillRect(-1.1,-2.25,2.2,.48);
   g.fillStyle='rgba(24,15,25,.40)';g.fillRect(.64,-1.15,.67,1.78);
  }else{
   g.fillStyle='#262027';g.fillRect(-2.2,-2.8,4.4,3.9);
   g.fillStyle=`rgb(${r},${green},${b})`;g.fillRect(-1.8,-2.45,3.6,3.75);
   g.fillStyle=trim;g.fillRect(-1.8,-2.4,3.6,.65);
   g.fillStyle='rgba(24,15,25,.42)';g.fillRect(.8,-1.65,1,2.5);
  }
  g.restore();
 };
 const drawBody=(v:typeof f)=>{
  const x=-v.root[0]*scale,y=-v.root[1]*scale;
  g.drawImage(body.image,v.sx,v.sy,v.cw,v.ch,x,y,v.cw*scale,v.ch*scale);
  if(necklace&&dir!=='up'){
   const charmX=profile?side*3:0;
   g.fillStyle=`rgb(${necklace.trim.join(',')})`;g.fillRect(charmX-1.6,-25.6,3.2,3.1);
   g.fillStyle=`rgb(${necklace.dye.join(',')})`;g.fillRect(charmX-.75,-25,1.5,1.6);
  }
  if(!cut&&bootKey&&(wornGearFinish(bootKey)||wornGearColor(bootKey))){
   const boots=coloredBootFrame(body,v,bootKey);
   g.drawImage(boots,x,y+(v.ch-boots.height)*scale,boots.width*scale,boots.height*scale);
  }
 };
 const glove=(h:Point)=>{const s=h===hand?shoulder:farShoulder;if(handMaterial){fittedGlove(h,s);return;}g.save();g.translate(...h);
  if(portrait||profile){const elbow=elbowAt(s,h);g.rotate(Math.atan2(h[1]-elbow[1],h[0]-elbow[0])-Math.PI/2);}
  else g.rotate(angle+Math.PI/2);
  if(profileArt&&h===hand)g.drawImage(profileArt.fist,-1.75,-2.5,3.5,4.25);
  else g.drawImage(parts[8+row],-1.6,-1.6,3.2,3.2);
  g.restore();};
 const heldGear=(drawSleeve?:()=>void)=>{
  if(!options.externalWeapon)drawWeapon(hand,angle);
  if(!options.externalWeapon&&type==='dual_sword')drawWeapon(off,portrait||vertical?Math.PI-angle:angle+.8);
  drawSleeve?.();
  if(portrait){glove(hand);glove(off);}
  if(options.shield&&dir!=='up'){const size=22;g.drawImage(options.shield,off[0]-size/2,off[1]-size*.45,size,size);}
  if(!portrait){
   glove(hand);
   if(!profile||showFarGrip)glove(off);
  }
 };
 g.save();g.scale(magnify,magnify);
 if(dir==='up'&&options.shield){
  // North-facing: the shield stays ahead of the character and partly behind
  // the torso in screen space, with its strap facing the holder.
  g.drawImage(shieldBack(options.shield),off[0]-11.5,off[1]-12.5,20,23);
 }
 // Keep a relaxed hand and the hand under a shield with their arm behind the torso.
 if(dir!=='down'){arm(farShoulder,off,true);if(!showFarGrip)glove(off);}
 if(dir==='up'){arm(shoulder,hand,false);heldGear();}
 if(cut)drawGreatswordLegs(g,body,row,cut.leftFoot,cut.rightFoot,bootKey,transformTorso([0,-15]));
 g.save();g.translate(torsoShift[0],torsoShift[1]+torsoPivotY);g.rotate(torsoLean);g.translate(0,-torsoPivotY);
 if(cut){
  // The upper atlas can tuck its feet mid-swing. Draw only its waist and torso.
  g.beginPath();g.rect(-96,-96,192,83.65);g.clip();drawBody(f);
 }else if(options.seated){
  g.save();g.beginPath();g.rect(-100,-100,200,81);g.clip();drawBody(f);g.restore();
  g.save();g.translate(0,-19);g.scale(1.22,.53);g.translate(0,19);
  g.beginPath();g.rect(-100,-19,200,119);g.clip();drawBody(f);g.restore();
 }else if(portrait)drawPortraitStand(g,body,f,()=>drawBody(f));
 else if(walk&&!profile&&!body.attackFrames){
  // Front/back source gait repeats the same leading foot. Alternate only the legs;
  // the face, cape, belt and hand anchors keep their authored orientation.
  const leg=body.frames[row*8+(Math.floor(t*8)%4)];
  g.save();g.beginPath();g.rect(-100,-100,200,86);g.clip();drawBody(f);g.restore();
  g.save();g.beginPath();g.rect(-100,-14,200,114);g.clip();if(t%1>=.5)g.scale(-1,1);drawBody(leg);g.restore();
 }else drawBody(f);g.restore();
 // A side-on weapon guard passes behind the near sleeve and the gripping hand.
 if(dir==='down')arm(farShoulder,off,true);
 if(profileArt)heldGear(()=>arm(shoulder,hand,false));
 else if(dir!=='up'){arm(shoulder,hand,false);heldGear();}
 g.restore();
}
