import type Phaser from 'phaser';

// Local pixels relative to the soles. Sword angles are clockwise from vertical.
export const VESPER_SWING_MS=570, VESPER_STRIKE_MS=170, VESPER_STAB_MS=1800;
export const SWORD_ART='assets/online/vesper-greatsword-v4/';
export const SWING_FRAMES=35, WALK_FRAMES=24;
type Point={x:number;y:number};
type Crop=readonly [number,number,number,number];
type Ctx=CanvasRenderingContext2D;
type Art={armor:CanvasImageSource;sword:CanvasImageSource};
export type Pose={direction:number;action:'idle'|'walk'|'swing'|'stab';frame:number};
const {PI,sin,cos,hypot}=Math;
const point=(x:number,y:number)=>({x,y});
const clamp=(t:number)=>Math.min(1,Math.max(0,t));
function offset(p:Point,a:number,x:number,y:number){
 return point(p.x+x*cos(a)-y*sin(a),p.y+x*sin(a)+y*cos(a));
}
const torsos:Crop[]=[[25,41,396,354],[496,38,285,357],[831,34,397,362]];
const lower:Crop[]=[[65,461,310,309],[450,458,323,315],[864,458,331,313]];
const bicep:Crop=[115,830,214,387],bracer:Crop=[518,851,199,357],fist:Crop=[891,888,267,244];
const blade:Crop=[151,23,421,2126];

export function combatPose(direction:number,stride:number|undefined,age:number,clock:number):Pose{
 if(age>=0&&age<VESPER_SWING_MS){
  // Sample wind-up and recovery separately; the hit pose starts at exactly 170ms.
  const frame=age<VESPER_STRIKE_MS?Math.floor(10*age/VESPER_STRIKE_MS)
   :10+Math.floor((SWING_FRAMES-10)*(age-VESPER_STRIKE_MS)/(VESPER_SWING_MS-VESPER_STRIKE_MS));
  return {direction,action:'swing',frame};
 }
 if(stride!==undefined)return {direction,action:'walk',frame:Math.round(clamp(stride)*WALK_FRAMES)%WALK_FRAMES};
 return {direction,action:'idle',frame:Math.floor(clock/50)%48};
}
export function stabPose(ms:number):Pose{
 return {direction:0,action:'stab',frame:Math.floor(clamp(ms/2700)*162)};
}
export function openingPose(t:number):Pose{
 if(t<6300)return combatPose(0,(clamp((t-650)/5650)*3)%1,-1,t);
 if(t<6500)return combatPose(0,undefined,-1,t);
 if(t<8370){
  // The introductory sweep connects at 7720ms.
  const age=t<7500?(t-6500)*.102:t<7720?102+(t-7500)*68/220:170+(t-7720)*400/650;
  return combatPose(0,undefined,age,t);
 }
 if(t<10570)return stabPose(t<9420?(t-8370)*1550/1050:t-7870);
 return combatPose(0,undefined,-1,t);
}

// Keys: frame, two-hand grip x/y, angle, projected length, hip x, compression, lean, lead foot.
type Key=[number,number,number,number,number,number,number,number,number];
const front:Key[]=[
 [0,-6,-50,-2.23,72,0,0,0,0],
 [2,-14,-55,-1.84,70,2,3,.04,0],
 [5,-20,-82,-.77,67,4,0,.075,.28],
 [6,-20,-89,-.53,66,4,-1,.08,.39],
 [7,-21,-88,-.61,67,3,-1,.055,.55],
 [8,-24,-78,-1.15,71,0,1,-.04,.8],
 [9,-21,-63,-2.08,76,-3,5,-.13,1],
 [10,-4,-47,-3.09,68,-5,9,-.16,1],
 [12,9,-46,-3.52,65,-5,10,-.125,1],
 [15,11,-45,-3.61,62,-4,9,-.10,.96],
 [21,5,-52,-3.36,52,-2,6,-.05,.8],
 [28,-6,-53,-2.44,65,1,1,.025,.3],
 [35,-6,-50,-2.23,72,0,0,0,0],
];
const profile:Key[]=[
 [0,-26,-51,-2.24,62,0,0,0,0],
 [2,-31,-59,-1.75,61,2,3,.04,0],
 [5,-24,-85,-.44,70,4,0,.105,.28],
 [6,-19,-91,-.16,68,5,-1,.11,.38],
 [7,-21,-90,-.225,69,4,-1,.07,.53],
 [8,-30,-81,-.61,71,0,1,-.056,.84],
 [9,-39,-68,-1.22,74,-4,5,-.16,.97],
 [10,-43,-53,-1.93,73,-7,8,-.218,1],
 [12,-42,-48,-2.24,69,-7,10,-.23,1],
 [15,-41,-48,-2.28,68,-7,10,-.22,1],
 [23,-34,-51,-2.32,58,-3,6,-.14,.65],
 [30,-25,-54,-2.18,61,0,1,0,.11],
 [35,-26,-51,-2.24,62,0,0,0,0],
];
const rear:Key[]=[
 [0,12,-50,2.22,70,0,0,0,0],
 [3,28,-59,1.48,66,3,2,.075,.18],
 [6,22,-84,.74,68,3,-1,.105,.5],
 [8,12,-95,.43,67,1,1,.046,.85],
 [10,0,-98,0,62,-1,5,-.04,1],
 [13,-12,-91,-.42,65,-4,7,-.092,1],
 [20,2,-75,.14,53,-2,6,-.06,.75],
 [28,23,-58,1.59,63,1,2,.044,.3],
 [35,12,-50,2.22,70,0,0,0,0],
];
const stab:Key[]=[
 [0,...front[0].slice(1)] as Key,
 [24,-9,-53,-2.56,65,1,4,.024,.22],
 [53,-2,-75,-3.04,66,0,0,.013,.65],
 [82,0,-100,-PI,68,0,-3,0,1],
 [93,0,-103,-PI,68,0,-3,0,1],
 [99,0,-97,-PI,68,0,-1,0,1],
 [105,0,-71,-PI,68,0,5,0,1],
 [108,0,-51,-PI,68,0,11,0,1],
 [114,0,-51,-PI,68,0,13,0,1],
 [125,0,-51,-PI,68,0,10,0,1],
 [141,-1,-66,-3.08,66,1,4,.018,.66],
 [162,...front[0].slice(1)] as Key,
];
function interpolate(keys:Key[],frame:number){
 let i=0;
 while(i<keys.length-2&&frame>keys[i+1][0])i++;
 const a=keys[i],b=keys[i+1],h=b[0]-a[0],u=clamp((frame-a[0])/h);
 function slope(k:number,j:number){
  if(k===0||k===keys.length-1)return 0;
  const x=keys[k-1],y=keys[k],z=keys[k+1];
  const m=(y[j]-x[j])/(y[0]-x[0]),n=(z[j]-y[j])/(z[0]-y[0]);
  return m*n>0?2*m*n/(m+n):0;
 }
 return a.map((v,j)=>v+(b[j]-v)*u*u*(3-2*u)+h*u*(1-u)*((1-u)*slope(i,j)-u*slope(i+1,j)));
}
export function joints(p:Pose){
 const side=p.direction===1||p.direction===2,back=p.direction===3;
 const keys=p.action==='stab'?stab:side?profile:back?rear:front;
 const phase=p.action==='walk'?p.frame*2*PI/WALK_FRAMES:0;
 const move=sin(phase),sway=sin(2*phase);
 const breath=p.action==='idle'?sin(p.frame*PI/24):0;
 const [_,x,y,angle,length,dx,down,tilt,step]=p.action==='walk'||p.action==='idle'?keys[0]:interpolate(keys,p.frame);
 const lean=tilt+sway*.018;
 const rise=breath*.9-Math.abs(move)*2;
 const waist=point(dx+move*1.5,-53+down+rise);
 const grip=point(x+move*2+sway*1.2,y+rise+breath*.5+sway*.7),rotation=angle+move*.047+breath*.012;
 const tip=offset(grip,rotation,0,-length);
 const arms=[-1,1].map(s=>{
  const shoulder=offset(waist,lean,s*(side?14:21),-19);
  const hand=offset(grip,rotation,0,s*6.25);
  const raised=clamp((-grip.y-57)/37);
  const elbow=point(shoulder.x+s*(9-4*raised)+(hand.x-shoulder.x)*.34,
   shoulder.y+20-14*raised+(hand.y-shoulder.y)*.43);
  return {shoulder,elbow,hand};
 });
 return {side,back,waist,move,sway,lean,step,arms,grip,rotation,length,tip};
}

function part(g:Ctx,img:CanvasImageSource,crop:Crop,at:Point,w:number,h:number,
              ax=.5,ay=.5,angle=0,flip=false){
 g.save();g.translate(at.x,at.y);g.rotate(angle);if(flip)g.scale(-1,1);
 g.drawImage(img,...crop,-w*ax,-h*ay,w,h);g.restore();
}
function joint(g:Ctx,img:CanvasImageSource,crop:Crop,a:Point,b:Point,w:number,flip:boolean){
 const dx=b.x-a.x,dy=b.y-a.y,h=hypot(dx,dy)+12;
 part(g,img,crop,a,w,h,.5,6/h,Math.atan2(-dx,dy),flip);
}
function edge(g:Ctx,p:Pose){
 if(p.action!=='swing'||p.frame<8||p.frame>15)return;
 g.save();g.globalCompositeOperation='lighter';g.lineCap='round';g.lineJoin='round';
 const start=joints(p).tip;
 g.beginPath();g.moveTo(start.x,start.y);
 let tail=start;
 for(let j=1;j<=32;j++){
  tail=joints({...p,frame:p.frame-3.6*j/32}).tip;
  g.lineTo(tail.x,tail.y);
 }
 const gradient=g.createLinearGradient(start.x,start.y,tail.x,tail.y);
 gradient.addColorStop(0,'#eccdff');gradient.addColorStop(.55,'#a954ffc0');gradient.addColorStop(1,'#862aff00');
 g.strokeStyle=gradient;
 const alpha=clamp((16-p.frame)/5);
 for(const w of [8,3,1]){
  g.globalAlpha=alpha*(w===8?.19:w===3?.5:.85);
  g.lineWidth=w;g.stroke();
 }
 g.restore();
}
export function renderSword(g:Ctx,art:Art,p:Pose){
 const {side,back,waist,move,sway,lean,step,arms,grip,rotation,length}=joints(p);
 const view=side?1:back?2:0,body=art.armor;
 g.save();if(p.direction===2)g.scale(-1,1);
 const weapon=()=>{
  // Keep the handle rigid; only the blade foreshortens as the slash turns towards the camera.
  g.save();g.translate(grip.x,grip.y);g.rotate(rotation);
  g.drawImage(art.sword,blade[0],blade[1],blade[2],1300,-13,-length,26,length-21);
  g.drawImage(art.sword,blade[0],1323,blade[2],826,-13,-21.1,26,39);
  g.restore();
  for(const [i,a] of arms.entries())part(g,body,fist,a.hand,14.5,13,.5,.5,rotation+PI/2,i===1);
 };
 const upper=(i:number)=>joint(g,body,bicep,arms[i].shoulder,arms[i].elbow,18,i===1);
 const fore=(i:number)=>joint(g,body,bracer,arms[i].elbow,arms[i].hand,17,i===1);
 edge(g,p);
 if(back){upper(0);upper(1);fore(0);fore(1);weapon()}
 // Articulated legs below the skirt. The boots rise alternately and settle at the same baseline.
 const [sx,sy,sw,sh]=lower[view],belt=side?.49:.5,w=side?65:63;
 const top=waist.y-5,seam=top+19;
 for(const s of [-1,1]){
  const cut=side?.486:.5,lo=s<0?0:cut,hi=s<0?cut:1;
  const toeLift=7*Math.max(0,s*move);
  const x=waist.x+w*(lo-belt);
  const spread=s<0?-step*6:step*2,walk=side?s*(move*5+sway*3):s*(move*1.45+sway*.7);
  const height=-seam-toeLift+(side?0:s*move*2);
  g.save();g.translate(x,seam);
  g.transform(1,0,(spread+walk-waist.x*.75)/height,1,0,0);
  g.drawImage(body,sx+sw*lo,sy+sh*.33,sw*(hi-lo),sh*.67,0,0,w*(hi-lo)+.12,height);
  g.restore();
 }
 g.drawImage(body,sx,sy,sw,sh*.387,waist.x-w*belt,top,w,22);
 if(!back){upper(0);upper(1)}
 part(g,body,torsos[view],waist,side?63:80,65,side?.395:.5,.916,lean);
 if(!back){
  if(side)upper(1);
  fore(0);fore(1);weapon();
 }
 g.restore();
}

const armorKey='vesper-armor-v4',swordKey='vesper-sword-v4';
export function preloadGreatsword(scene:Phaser.Scene){
 if(!scene.textures.exists(armorKey))scene.load.image(armorKey,SWORD_ART+'armor.png');
 if(!scene.textures.exists(swordKey))scene.load.image(swordKey,SWORD_ART+'sword.png');
}

const width=256,height=216,feet=176,quality=2;
type Image=Phaser.GameObjects.Image;
type Painter={texture:Phaser.Textures.CanvasTexture;art:Art;last:string};
let serial=0;
const painters=new WeakMap<Image,Painter>();
function makePainter(body:Image):Painter|undefined{
 const textures=body.scene.textures;
 if(!textures.exists(armorKey)||!textures.exists(swordKey))return;
 const key='vesper-greatsword-pose-'+(++serial);
 const texture=textures.createCanvas(key,width*quality,height*quality);
 if(!texture)return;
 texture.setFilter(0);
 const source=(k:string)=>textures.get(k).getSourceImage() as CanvasImageSource;
 const painter={texture,art:{armor:source(armorKey),sword:source(swordKey)},last:''};
 painters.set(body,painter);
 body.setTexture(key).setOrigin(.5,feet/height);
 // Transparent margins are for the sword only. Keep the released idle click bounds.
 body.input?.hitArea.setTo((width/2-69)*quality,(feet-151*.91)*quality,138*quality,151*quality);
 body.once('destroy',()=>{
  painters.delete(body);
  if(textures.exists(key))textures.remove(key);
 });
 return painter;
}
export function paintGreatsword(body:Image,p:Pose,scale=1){
 const painter=painters.get(body)??makePainter(body);
 if(!painter)return false;
 const stamp=p.direction+':'+p.action+':'+p.frame;
 if(body.scaleX!==scale/quality)body.setScale(scale/quality);
 if(painter.last!==stamp){
  const g=painter.texture.context;
  g.setTransform(quality,0,0,quality,width*quality/2,feet*quality);
  g.clearRect(-width/2,-feet,width,height);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  renderSword(g,painter.art,p);
  painter.texture.refresh();
  painter.last=stamp;
 }
 return true;
}
