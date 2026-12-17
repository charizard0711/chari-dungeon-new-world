import {drawMantle} from './mantle.js';
import {clearPaint as clearFabric} from './brocade.js';
import {raceArt,standing,raceFeatures,releaseRaceArt} from './raceArt.js';
export function clearPaint(){clearFabric();releaseRaceArt()}
import {decodeSheet} from './assets';
import {sheets} from './index-art.js';
import {gear,loadItem,paintStar} from './gear.js';
import {clipFemale} from './simpleFemale.js';
import {clipMale} from './simpleMale.js';
import {celestialAuraColor} from '../celestialAura';
import {relicGlow} from './relicGlow.js';
import {legendFX} from './legendFX.js';
import {thread,fabric} from './brocade.js';
import {bounds} from './bounds.js';
import {maleMarks} from './marksM.js';
import {femaleMarks} from './marksF.js';
import {coatMarks} from './marksC.js';
import {mistMarks} from './marksH.js';
import {keyframe} from './timing.js';
const marks={...maleMarks,...femaleMarks,...coatMarks,...mistMarks};


const costume={eclipse:0,shade:1,crimson:2,aqua:3,leather:4,chain:5,plate:6,arcane:7,dragon:8,dawn:9,pumpkin:10};
const heldScale=1.18;
const sizes={greatsword:194*1.2,lance:275*1.15,katana:169,longsword:151,dagger:96,dual_sword:117,twin_daggers:98,handgun:90,bow:206};
async function pumpkinHeads(look){
 const {armor,star}=look;
 const parts=await atlas('parts');
 return [0,1,2].map(i=>{
   const [x,y,w,h]=sheets.parts[12+i];
   const spr=document.createElement('canvas');spr.width=w;spr.height=h;
   const c=spr.getContext('2d');c.drawImage(parts,x,y,w,h,0,0,w,h);
   if(star.armor){
     const data=c.getImageData(0,0,w,h);paintStar(data,'armor',armor.key);c.putImageData(data,0,0);
   }
   return spr;
 });
}
// Pin the drawn string to a solid pixel near both ends of the equipped bow.
const bowTips=new WeakMap();
function bowEnds(held){
 const {image,grip,angle,length}=held;
 if(bowTips.has(image))return bowTips.get(image);
 const c=document.createElement('canvas'),w=c.width=image.width,h=c.height=image.height;
 const g=c.getContext('2d');g.drawImage(image,0,0);
 const d=g.getImageData(0,0,w,h).data,cs=Math.cos(angle),sn=Math.sin(angle),atoms=[];
 let lo=0,hi=0;
 for(let j=0;j<d.length;j+=4)if(d[j+3]>154){
   const x=(j/4)%w-grip[0],y=Math.floor(j/4/w)-grip[1];
   const u=(x*cs+y*sn)/length,v=(-x*sn+y*cs)/length;
   lo=Math.min(lo,v);hi=Math.max(hi,v);atoms.push([u,v]);
 }
 const out=[lo,hi].map(m=>{
    const band=atoms.filter(q=>Math.abs(q[1]-.92*m)<.016).sort((a,b)=>a[0]-b[0]);
    return band.length?band[Math.floor(.48*band.length)].map(v=>v*sizes.bow*heldScale):[-31*heldScale,m*161*heldScale];
 });
 bowTips.set(image,out);return out;
}

const sourceSheets=new Map();
function atlas(name){
 if(!sourceSheets.has(name)){
   // Only currently worn outfits hold their full atlases after cache eviction.
   if(sourceSheets.size>=9)sourceSheets.delete(sourceSheets.keys().next().value);
   sourceSheets.set(name,decodeSheet(name==='parts'?'./art/parts.png':'./art/'+(name.startsWith('base-')?'':'whole-')+name+'.png').catch(e=>{sourceSheets.delete(name);throw e;}));
 }
 return sourceSheets.get(name);
}
// Sample only the isolated garment, never the face from a concept portrait.
const textiles=new WeakMap();
async function textile(armor,star){
 const {image}=await loadItem(armor,star);
 if(!textiles.has(image)){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(image,0,0,128,128);
  textiles.set(image,ctx.getImageData(0,0,128,128).data);
 }
 return textiles.get(image);
}
// Only the hood and collar of the legendary sheets belong to the armor.
async function hoodPieces(look,portraitOnly){
 const female=look.gender==='female';
 const dye=thread(look);
 return Promise.all((portraitOnly?['south']:['south','north','east']).map(async direction=>{
   const sheet=(female&&direction!=='north'?'mist':'coat')+direction,im=await atlas(sheet),m=marks[sheet][0],rect=bounds[sheet][0];
   const cel=fabric({atlas:{[sheet]:im},hood:true,dye,female,bare:false},sheet,0,rect,m);
   const cv=document.createElement('canvas');cv.width=108;cv.height=90;
   const ctx=cv.getContext('2d');
   ctx.beginPath();ctx.moveTo(6,0);ctx.lineTo(102,0);ctx.lineTo(102,66);ctx.lineTo(54,87);ctx.lineTo(6,66);ctx.closePath();ctx.clip();
   ctx.drawImage(cel||im,54-m[4]+(cel?rect[0]:0),46-m[5]+(cel?rect[1]:0));
   return cv;
 }));
}
export async function outfit(look,portraitOnly=false){
 const art=look.race?await raceArt(look,portraitOnly):null;
 if(art&&look.bare){
  look={...look,bare:false,starter:true,
    boots:look.boots??gear.boots.find(item=>item.key==='boots_leather'),
    gloves:look.gloves??gear.gloves.find(item=>item.key==='gloves_leather')};
 }
 const {armor,weapon,shield,necklace,star,gender}=look,def=costume[armor.key.slice(6)];
 const female=gender==='female',hood=armor.grade==='SSS';
 const prefix=female?'f':'';
 const names={up:prefix+'north',down:female?'lady':prefix+'south',right:prefix+'east',rest:prefix+'rest'};
 const all=portraitOnly?[names.down]:Object.values(names);

 const bareOnly=look.bare&&!look.gloves&&!look.boots;
 const [held,guard,mantle,...images]=await Promise.all([look.unarmed?null:loadItem(weapon,star.weapon),loadItem(weapon.twoHanded?null:shield,star.shield),loadItem(necklace,star.necklace),...all.map(n=>bareOnly?null:atlas(n)),...all.map(n=>look.bare||!look.boots||!look.gloves||n.endsWith("north")?atlas("base-"+n):null)]);
 const woven=armor.key.startsWith('armor_weave_');
 const pattern=woven?await textile(armor,star.armor):null;
 const face=woven?thread({...look,armor:gear.armor.find(item=>item.key===(hood?'armor_aqua':'armor_leather')),star:{...star,armor:false}}).pal:null;
 const pumpkin=def===10?await pumpkinHeads(look):null;
 const hoods=hood?await hoodPieces(look,portraitOnly):null;
 return {hoods,art,starter:!!look.starter,names,pattern,face,bare:look.bare,base:Object.fromEntries(all.map((n,i)=>[n,images[all.length+i]])),atlas:Object.fromEntries(all.map((n,i)=>[n,images[i]])),dye:thread(look),held,guard,mantle,mantleGrade:necklace?.grade,weapon,
   auraColor:hood?celestialAuraColor(armor.key,star.armor):undefined,
   ends:weapon.type==='bow'&&!weapon.crossbow?bowEnds(held):null,star:!!star.weapon,def,hood,female,pumpkin};
}

// Body part coordinates are always read from the painted cel. The only
// independently oriented drawings are inventory items such as swords.
export function frame(suit,dir,action,t){
 const {weapon,names}=suit;
 const q=keyframe(weapon.type,action,t,dir,weapon.crossbow,!!suit.guard);
 const {cel,angle,offAngle,rest}=q;
 const sheet=rest?names.rest:names[dir];
 const m=marks[sheet][cel],rect=bounds[sheet][cel];
 const scale=300/(bounds[sheet][0][3]-4);
 const [ax,ay,bx,by,hx,hy,cx,cy,mx,my]=m;
 // Keep the painted grip, mantle and shield in the same local space as the fitted outfit.
 // A prone pose extends along X. Preserve its length as it rolls to the floor.
 const breadth=rest&&cel>=9 ? 1 : suit.art
   ? (suit.female ? .80 : .84) + (suit.hood ? .035 : 0)
   : !suit.female ? 1 : suit.hood ? .93 : .89;
 const at=(x,y)=>[(x-mx)*scale*breadth,(y-my)*scale];
 const head=at(hx,hy),chest=at(cx,cy);
 let hand=at(ax,ay),offHand=at(bx,by);
 // All four rear sheets register the left fist first, even when the
 // hands meet overhead. Neither the blade angle nor a shield changes it.
 if(!rest&&dir!=='up'){
    const side=dir==='right',front=dir==='down';
    if(weapon.type==='bow'&&!weapon.crossbow){
       if(front||cel>=12||side&&cel===7)[hand,offHand]=[offHand,hand];
    }else if(side&&(cel===12||cel===13&&(weapon.type==='handgun'||weapon.crossbow))||front&&cel===13&&!weapon.dual){
       [hand,offHand]=[offHand,hand];
    }
    if((cel===9||cel===10||cel===11)&&!weapon.dual&&!suit.guard){
       const sep=(hand[0]-offHand[0])*Math.cos(angle)+(hand[1]-offHand[1])*Math.sin(angle);
       if(sep<0)[hand,offHand]=[offHand,hand];
    }
 }
 const target=weapon.type,{tip,grip}=suit.held||{};
 const fraction=!suit.held ? 0 : target==='bow'&&!weapon.crossbow ? .26 :
   Math.hypot(tip[0]-grip[0],tip[1]-grip[1])/suit.held.length;
 let size=sizes[target]*heldScale;
 // Shorten the projection of a thrust toward us; the tip lands at the feet.
 const dy=Math.sin(angle)*fraction;
 if(target!=='bow'&&dy>.2)size=Math.min(size,Math.max(size*.60,(18-hand[1])/dy));
 const length=size*fraction;
 return {hand,offHand,head,chest,angle,offAngle,scale,breadth,length,size,cel,sheet,rect,m,rest};
}
function mount(c,im,x,y,width,height,rot=0,flip=false){
 c.save();c.translate(x,y);if(rot)c.rotate(rot);if(flip)c.scale(-1,1);
 c.drawImage(im,-width*.5,-height*.5,width,height);c.restore();
}
function heldItem(c,info,suit,q,off=false){
 if(!suit.held)return;
 const {image,grip,angle,length}=suit.held;
 const hand=off?q.offHand:q.hand,heading=off?q.offAngle:q.angle;
 const scale=q.size/length;
 c.save();
 if(info.charged){
   c.save();c.translate(...hand);c.rotate(heading);
   const reach=q.length,phase=Math.floor(info.ms/80);
   const halo=c.createLinearGradient(0,-26,0,26);
   halo.addColorStop(0,'#ffab0000');halo.addColorStop(.5,'#ffdf26bc');halo.addColorStop(1,'#ffab0000');
   c.fillStyle=halo;c.beginPath();c.ellipse(reach*.5,0,reach*.56,25,0,0,Math.PI*2);c.fill();
   c.shadowColor='#ffb300';c.shadowBlur=7;
   for(const sign of [-1,1]){
    c.beginPath();c.moveTo(0,0);
    for(let j=1;j<12;j++){
     const k=j/12,noise=Math.sin(j*37+phase*21+sign*6.7);
     c.lineTo(k*reach+noise*4,sign*(13+noise*10)*Math.sin(k*Math.PI));
    }
    c.lineTo(reach,0);c.lineWidth=5;c.strokeStyle='#ffc400';c.stroke();
    c.lineWidth=2;c.strokeStyle='#ffffd9';c.stroke();
   }
   c.restore();c.shadowColor='#ffd500';c.shadowBlur=6;
 }
 c.translate(...hand);c.rotate(heading-angle);c.scale(scale,scale);
 if(suit.weapon.grade==='SSS')relicGlow(c,suit.held,info.ms);
 c.drawImage(image,-grip[0],-grip[1]);
 c.restore();
 if(!suit.ends||off||info.t>.69)return;
 const rear=info.dir==='up';
 if(rear?q.cel!==9:q.cel<12)return;
 const cs=Math.cos(heading),sn=Math.sin(heading);
 const tips=suit.ends.map(([u,v])=>[hand[0]+u*cs-v*sn,hand[1]+u*sn+v*cs]);
 // Viewed from behind, the nock draws back behind the hood and releases
 // on the same axis as the projectile, not across the shoulders.
 const pull=info.t>.508?31:31+44*Math.min(1,Math.max(0,(info.t-.28)/.18));
 const end=rear||info.t>.508?[hand[0]-cs*pull,hand[1]-sn*pull]:q.offHand;
 c.save();
 c.lineWidth=1.6;c.strokeStyle='#ffeed3da';c.beginPath();c.moveTo(...tips[0]);c.lineTo(...end);c.lineTo(...tips[1]);c.stroke();
 if(info.t<.51){
  c.lineWidth=4;c.strokeStyle='#382536';c.beginPath();c.moveTo(...end);c.lineTo(hand[0]+cs*52,hand[1]+sn*52);c.stroke();
  c.strokeStyle='#f9cf94';c.lineWidth=1.55;c.stroke();
 }
 c.restore();
}
function guard(c,suit,q,dir){
 const {image}=suit.guard;
 const unit=140/Math.max(image.width,image.height);
 mount(c,image,...q.offHand,image.width*unit*(dir==='right'?.59:1),image.height*unit,dir==='right'?.08:0,dir==='up');
}
function fullCel(c,suit,dir,q,info){
 const {cel,sheet,m,scale,rect,rest}=q;
 const [sx,sy,w,h]=rect;
 const [,,,,,,,,mx,my]=m;
 const rgba=fabric(suit,sheet,cel,rect,m);
 const x=(sx-mx)*scale,y=(sy-my)*scale;
 const show=!rest&&info.action!=='chant',away=dir==='up'&&show,profile=dir==='right'&&show;
 const dual=suit.weapon.dual;
 // Hands are painted into the character. Redraw just the glove over the handle
 // using the very same pixels. No separate limb ever rotates across the face.
 function body(){
   c.save();
   c.scale(q.breadth,1);
   if(suit.hood&&suit.female&&!rest){
     const hx=q.head[0]/q.breadth,hy=q.head[1];
     c.beginPath();c.rect(-400,hy+44,800,500);c.moveTo(hx+42,hy+24);c.ellipse(hx,hy+24,42,28,0,0,Math.PI*2);c.clip();
   }
   // The outline clips only the painted costume. Held gear, attack trails,
   // pumpkin heads and the off hand stay on their own layers.
   if(!suit.bare&&suit.dye.boots&&!sheet.endsWith("north")){
     c.save();
     (suit.female?clipFemale:clipMale)(c,sheet,cel);
   }
   if(rgba)c.drawImage(rgba,x,y,w*scale,h*scale);
   else c.drawImage(suit.atlas[sheet],sx,sy,w,h,x,y,w*scale,h*scale);
   if(!suit.bare&&suit.dye.boots&&!sheet.endsWith("north"))c.restore();
   c.restore();
 }
 function hook(point,a){
    c.save();c.beginPath();c.ellipse(...point,10.3,12.6,a,0,Math.PI*2);c.clip();body();c.restore();
 }
 if(!away)drawMantle(c,suit,q,profile,info.ms);
 if(suit.art)raceFeatures(c,suit.art,dir,q,true);
 if(away)heldItem(c,info,suit,q);
 if((profile||away)&&dual)heldItem(c,info,suit,q,true);
 if((profile||away)&&suit.guard)guard(c,suit,q,dir);
 body();
 if(suit.art&&!suit.hood&&!suit.pumpkin)raceFeatures(c,suit.art,dir,q,false);
 if(suit.hoods){
   const falling=rest&&cel>=9;
   const angle=falling?(cel===11||cel===15?-1.52:cel===10||cel===14?-.9:cel===9||cel===13?-.4:0):0;
   mount(c,suit.hoods[away?1:profile||falling?2:0]||suit.hoods[0],q.head[0],q.head[1]+10,114,96,angle);
 }
 if(suit.pumpkin){
    const facing=(rest&&cel>=9||profile)?1:away?2:0;
    const fall=rest?(cel===11||cel===15?-1.52:cel===10||cel===14?-.9:cel===9||cel===13?-.4:0):0;
    mount(c,suit.pumpkin[facing],q.head[0],q.head[1]-6,77,81,fall);
 }
 if(away)drawMantle(c,suit,q,false,info.ms);
 if(!show)return;
 const both=cel>=9&&cel<=11&&!dual&&!suit.guard;
 if(!away){
    if(!profile&&dual)heldItem(c,info,suit,q,true);
    heldItem(c,info,suit,q);
    hook(q.hand,q.angle);
    if(both||dual&&!profile||suit.ends&&cel>=12)hook(q.offHand,q.offAngle);
    if(!profile&&suit.guard)guard(c,suit,q,dir);
 }
}
export function renderActor(c,x,y,size,suit,direction,action,t,ms,fx=true,charged=false){
 const dir=direction==='left'?'right':direction;
 const fight=action==='attack'||action==='skill';
 fx=fx&&!!suit.held;
 const q=frame(suit,dir,action,t);
 const info={...q,charged,dir,type:suit.weapon.type,action,t,ms,item:suit.weapon,star:suit.star,def:suit.def,original:false};
 if(fx&&fight){
    const target=frame(suit,dir,action,.51);
    info.hitHand=target.hand;info.hitAngle=target.angle;
    if(suit.weapon.dual){
       const off=frame(suit,dir,action,.668);
       info.offHitHand=off.offHand;info.offHitAngle=off.offAngle;
    }
 }
 c.save();
 c.translate(x,y);c.scale((direction==='left'?-1:1)*size/300,size/300);
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';

 if(fx&&fight)legendFX(c,info,'back');
 if(action==='idle'&&suit.art?.starter&&!suit.held&&!suit.guard&&!suit.mantle)standing(c,suit.art,dir);
 else fullCel(c,suit,dir,q,info);
 if(fx&&fight)legendFX(c,info,'front');
 c.restore();
 return q;
}
