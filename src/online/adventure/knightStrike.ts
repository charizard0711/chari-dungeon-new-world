import type Phaser from 'phaser';

// Anchor points in the 192px standing frames (down, left, right, up).
// The far arm passes behind the shield on the left and behind the back on up.
type Point=[number,number];
type Rig={shoulder:Point;grip:Point;tip:Point;cut:number[]};
const swords:Rig[]=[
 {shoulder:[71,100],grip:[59,134],tip:[16,91],cut:[0,70,51,109,66,122,68,141,46,160,0,160]},
 {shoulder:[105,100],grip:[73,130],tip:[22,96],cut:[0,70,64,109,81,113,77,145,51,151,0,150]},
 {shoulder:[75,101],grip:[103,137],tip:[172,87],cut:[107,135,126,111,184,67,190,166,123,159,111,148]},
 {shoulder:[127,102],grip:[141,136],tip:[177,85],cut:[143,116,184,66,192,165,147,153]},
];
const maces:Rig[]=[
 {shoulder:[56,86],grip:[46,117],tip:[34,138],cut:[0,106,32,104,56,126,52,163,0,166]},
 {shoulder:[97,91],grip:[71,101],tip:[44,121],cut:[0,90,56,94,72,108,69,146,0,148]},
 {shoulder:[114,90],grip:[128,104],tip:[146,121],cut:[124,112,137,94,181,99,180,150,123,145]},
 {shoulder:[138,90],grip:[151,119],tip:[161,139],cut:[131,127,162,107,191,151,174,170,134,167]},
];
export const armedStrike=(key:string)=>key==='m_moss'||key==='m_guard';
export const contactMs=(key:string)=>key==='m_guard'?260:195;
export const strikeDuration=(heavy:boolean)=>heavy?660:520;
const frames=40,cell=192;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(v:number)=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t)};
const radians=(degrees:number)=>degrees*Math.PI/180;
function polygon(c:CanvasRenderingContext2D,p:number[]){
 c.beginPath();c.moveTo(p[0],p[1]);
 for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
 c.closePath();
}
// Independent shoulder, elbow and wrist timing. The shoulder starts the
// cut, the wrist catches up at contact and the guard settles last.
function pose(r:Rig,f:number,heavy:boolean,ms:number){
 const hit=contactMs(heavy?'m_guard':'m_moss'),end=strikeDuration(heavy);
 const side=f===1||f===2,sign=f===1?-1:1;
 const dx=side?sign:0,dy=f===0?1:f===3?-1:0;
 const [sx,sy]=r.shoulder,[gx,gy]=r.grip,[tx,ty]=r.tip;
 const base=Math.atan2(ty-gy,tx-gx);
 const phase=(start:number,finish:number)=>smooth((ms-start)/(finish-start));
 const load=phase(0,hit-78),drive=phase(hit-106,hit+24),settle=phase(hit+55,end-20);
 const weight=(drive*(heavy?1.16:1)-.26*load)*(1-settle);
 const lean=dx*weight*.24+(side?0:(f===0?-1:1)*.1*(load-1.7*drive)*(1-settle));
 const knee=phase(hit-62,hit+38)*(1-phase(hit+55,end-65));
 const bx=dx*weight*9,by=dy*weight*16+5*knee;
 const pivot=side?96+sign*14:96;
 const ax=pivot+bx+(sx-pivot)*Math.cos(lean)-(sy-176)*Math.sin(lean);
 const ay=176+by+(sx-pivot)*Math.sin(lean)+(sy-176)*Math.cos(lean);
 // Work in a right-facing local frame for both side views.
 const ox=(gx-sx)*sign,oy=gy-sy;
 const upper=29,lower=31;
 const bend=Math.acos(Math.max(-1,Math.min(1,(ox*ox+oy*oy-upper*upper-lower*lower)/(2*upper*lower))));
 const elbow=f===3?bend:-bend;
 const rest=Math.atan2(oy,ox)-Math.atan2(lower*Math.sin(elbow),upper+lower*Math.cos(elbow));
 const stroke=(home:number,raised:number,through:number,delay:number)=>{
  const start=hit-(heavy?105:90)+delay;
  const wind=phase(delay,start+10);
  const swing=phase(start,hit+(heavy?64:58)-delay);
  // Fold in first, then carry the blade back low instead of reversing the cut.
  const lag=delay===13?-24:delay===25?49:0;
  const recover=phase(hit+(heavy?107:82)+lag,end-34+lag*.5);
  return mix(mix(home,raised,wind)+(through-raised)*swing,home,recover);
 };
 const shoulder=stroke(rest,radians(side?4:f===0?178:4),radians(side?61:f===0?69:-103),0);
 const tuck=phase(hit+48,hit+145)*(1-phase(hit+145,end-48));
 const fold=stroke(elbow,radians(f===3?66:side?-88:-58),radians(f===3?30:side?-19:-36),13)+radians(f===3?26:-28)*tuck;
 const ex=ax+upper*Math.cos(shoulder)*sign,ey=ay+upper*Math.sin(shoulder);
 const x=ex+lower*Math.cos(shoulder+fold)*sign,y=ey+lower*Math.sin(shoulder+fold);
 const home=Math.atan2(ty-gy,(tx-gx)*sign);
 // Unwrap the downward swing through the left of the body, never over the head.
 const restBlade=f===0&&home<0?home+2*Math.PI:home;
 const angle=stroke(restBlade,radians(side?(heavy?-115:-106):f===0?190:12),
  radians(side?(heavy?68:56):f===0?31:-132),25)+radians(f===0?27:side?13:0)*tuck;
 const a=sign===1?angle:Math.PI-angle;
 const length=Math.hypot(tx-gx,ty-gy)*(1-.24*tuck);
 return {bx,by,lean,pivot,ax,ay,ex,ey,x,y,a,length,base};
}
function prepare(scene:Phaser.Scene,heavy:boolean,f:number){
 const key='knight-cut-'+Number(heavy)+'-'+f;
 if(scene.textures.exists(key))return key;
 const rig=(heavy?maces:swords)[f],source=scene.textures.getFrame(heavy?'adventure_mobs_c':'adventure_mobs_b',f+(heavy?12:0));
 const sheet=scene.textures.createCanvas(key,cell*8,cell*5)!;
 const c=sheet.getContext();
 const part=(arm:boolean)=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=192;
  const g=canvas.getContext('2d')!;
  g.drawImage(source.source.image as HTMLImageElement,source.cutX,source.cutY,192,192,0,0,192,192);
  g.globalCompositeOperation=arm?'destination-in':'destination-out';
  polygon(g,rig.cut);g.fill();return canvas;
 };
 const torso=part(false),weapon=part(true),[gx,gy]=rig.grip,[tx,ty]=rig.tip;
 // Hide the idle gauntlet under the moving arm. Keep the shield and legs intact.
 const plate=torso.getContext('2d')!;
 if(f===2&&!heavy){
  plate.save();plate.globalCompositeOperation='destination-out';
  polygon(plate,[64,122,92,105,116,120,133,146,105,155,86,143]);plate.fill();plate.restore();
  plate.save();plate.globalCompositeOperation='destination-over';
  plate.drawImage(torso,39,116,24,39,71,111,43,41);plate.restore();
 }
 if(f===3)plate.clearRect(heavy?157:145,116,47,45);
 const joint=(x:number,y:number,r:number)=>{
  const g=c.createRadialGradient(x-r*.32,y-r*.48,0,x,y,r);
  for(const [at,color] of [[0,'#fff5bf'],[.28,'#ba8742'],[.59,'#654321'],[.71,'#322318'],[.85,'#be904a'],[1,'#170f09']] as const)g.addColorStop(at,color);
  c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
 };
 function armor(x:number,y:number,x2:number,y2:number){
  c.save();c.translate(x,y);c.rotate(Math.atan2(y2-y,x2-x));
  const len=Math.hypot(y2-y,x2-x);
  const g=c.createLinearGradient(0,-12,0,12);
  for(const [at,color] of [[0,'#20180e'],[.13,'#80572c'],[.27,'#e1bd7e'],[.41,'#86633c'],[.68,'#392a20'],[.9,'#563521'],[1,'#161214']] as const)g.addColorStop(at,color);
  for(let i=0;i<3;i++){
   c.fillStyle=g;c.strokeStyle='#20170c';c.lineWidth=2;
   const start=i*len/3;
   polygon(c,[start-4,-11,start+len/3,-12,start+len/3+5,0,start+len/3,12,start-4,11]);
   c.fill();c.stroke();
  }
  c.restore();
 }
 for(let i=0;i<frames;i++){
  const col=(i%8)*cell,row=Math.floor(i/8)*cell,ms=i*strikeDuration(heavy)/(frames-1);
  sheet.add(i,0,col,row,cell,cell);
  const p=pose(rig,f,heavy,ms);
  c.save();c.translate(col+96,row+96);c.scale(.5,.5);c.translate(-96,-96);
  c.beginPath();c.rect(-96,-96,384,384);c.clip();
  const drawBody=()=>{
   c.save();c.translate(p.pivot+p.bx,176+p.by);c.rotate(p.lean);
   c.drawImage(torso,-p.pivot,-176);c.restore();
  };
  if(f===0||f===2)drawBody();
  // Jointed arm, gold cuff and the original weapon, rotating about the grip.
  armor(p.ax,p.ay,p.ex,p.ey);armor(p.ex,p.ey,p.x,p.y);
  joint(p.ex,p.ey,10);joint(p.ax,p.ay,12);
  c.save();c.translate(p.x,p.y);c.rotate(p.a);
  if(heavy){
   c.fillStyle='#352217';c.fillRect(-12,-6,p.length+12,12);
   c.fillStyle='#edb455';c.fillRect(-12,-4,p.length+12,3);
   c.drawImage(weapon,tx-19,ty-19,38,38,p.length-20,-20,40,40);
  }else{
   c.scale(p.length/Math.hypot(tx-gx,ty-gy),1);
   c.fillStyle='#704521';c.fillRect(-9,-4,31,8);
   c.rotate(-p.base);c.drawImage(weapon,-gx,-gy);
  }
  c.restore();
  joint(p.x,p.y,10);
  if(f===1||f===3)drawBody();
  const hit=contactMs(heavy?'m_guard':'m_moss');
  if(ms>hit-68&&ms<hit+122){
   for(let j=12;j>0;j--){
    const prev=pose(rig,f,heavy,ms-j*5),next=pose(rig,f,heavy,ms-j*5+5);
    const edge=(v:typeof p,d:number)=>[v.x+Math.cos(v.a)*v.length*d,v.y+Math.sin(v.a)*v.length*d];
    for(const [inner,color] of [[.48,heavy?'#52d9ff':'#b0e278'],[.94,'#ffffdc']] as const){
     c.globalAlpha=(1-j/13)*(inner>.9 ? .98 : .42)*(1-smooth((ms-hit-65)/57));
     c.fillStyle=color;polygon(c,[...edge(prev,inner),...edge(prev,1),...edge(next,1),...edge(next,inner)]);c.fill();
    }
   }
  }
  c.restore();
  // Match the original idle silhouette at the animation boundaries.
  const fade=smooth(Math.min(ms,strikeDuration(heavy)-ms)/50);
  if(fade<1){
   c.save();c.globalCompositeOperation='destination-out';c.globalAlpha=1-fade;
   c.fillRect(col,row,cell,cell);c.globalCompositeOperation='lighter';
   c.drawImage(source.source.image as HTMLImageElement,source.cutX,source.cutY,192,192,col+48,row+48,96,96);
   c.restore();
  }
 }
 sheet.refresh();return key;
}
type Fighter={body:Phaser.GameObjects.Image;size:number;swingAt:number;swingDir:string;hitUntil:number;strikeSprite?:Phaser.GameObjects.Image};
export function drawArmedStrike(n:Fighter,key:string,time:number){
 const heavy=key==='m_guard',age=time-n.swingAt,b=n.body;
 if(age<0||age>=strikeDuration(heavy)){
  if(n.strikeSprite?.visible){n.strikeSprite.setVisible(false);b.setAlpha(1)}
  return;
 }
 const f=n.swingDir==='left'?1:n.swingDir==='right'?2:n.swingDir==='up'?3:0;
 const texture=prepare(b.scene,heavy,f);
 if(!n.strikeSprite){
  n.strikeSprite=b.scene.add.image(0,-n.size/2,texture,0).setName('knight-swing');
  b.parentContainer.addAt(n.strikeSprite,2);
 }
 const sprite=n.strikeSprite;
 b.setAlpha(0);
 sprite.setVisible(true).setTexture(texture,Math.round(age/strikeDuration(heavy)*(frames-1))).setDisplaySize(n.size*2,n.size*2);
 if(time<n.hitUntil)sprite.setTint(0xffced5);else sprite.clearTint();
 return sprite;
}