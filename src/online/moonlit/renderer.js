import {standingLegs,finish,bootsOn,gloveOn} from './trousers.js';
import {tailor,wear,catalogue} from './garment.js';
import {drawMantle} from './mantle.js';
import {clearPaint as clearFabric} from './brocade.js';
import {raceArt,raceFeatures,releaseRaceArt} from './raceArt.js';
export function clearPaint(){clearFabric();releaseRaceArt();clothing.clear()}
import {decodeSheet} from './assets';
import {sheets} from './index-art.js';
import {loadItem,paintStar} from './gear.js';
import {celestialAuraColor} from '../celestialAura';
import {requestWeaponAura,drawWeaponAura,weaponTrail} from './weaponAura.js';
import {legendFX} from './legendFX.js';
import {thread,fabric,legs} from './brocade.js';
import {bounds} from './bounds.js';
import {maleMarks} from './marksM.js';
import {femaleMarks} from './marksF.js';
import {coatMarks} from './marksC.js';
import {mistMarks} from './marksH.js';
import {keyframe} from './timing.js';
const marks={...maleMarks,...femaleMarks,...coatMarks,...mistMarks};


const costume={eclipse:0,shade:1,crimson:2,aqua:3,leather:4,chain:5,plate:6,arcane:7,dragon:8,dawn:9,pumpkin:10};
const heldScale=1.18;
const sizes={greatsword:194*1.2,lance:275*1.15,katana:169,longsword:151,dagger:96,dual_sword:156,twin_daggers:98,handgun:90,bow:206};
async function pumpkinHeads(look){
 const {armor,star}=look;
 const parts=await atlas('parts');
 return [0,1,2].map(i=>{
   const [x,y,w,h]=sheets.parts[12+i];
   const spr=document.createElement('canvas');spr.width=w;spr.height=h;
   const c=spr.getContext('2d',{willReadFrequently:true});c.drawImage(parts,x,y,w,h,0,0,w,h);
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
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);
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

// A weapon change leaves the painted clothing unchanged. Share pending work
// across visible actors and bound the number of retained garment canvases.
const clothing=new Map();
function garmentFor(armor,rare,female,portrait){
 const id=[armor.key,!!rare,female,portrait].join(':');
 if(clothing.has(id))return clothing.get(id);
 const pending=tailor(armor,rare,female,portrait);
 clothing.set(id,pending);
 if(clothing.size>12)clothing.delete(clothing.keys().next().value);
 pending.catch(()=>{if(clothing.get(id)===pending)clothing.delete(id)});
 return pending;
}

export async function outfit(look,portraitOnly=false){
 const {armor,weapon,shield,necklace,star,gender}=look,def=costume[armor.key.slice(6)];
 const female=gender==='female',hood=armor.grade==='SSS';
 const prefix=female?'f':'';
 const names={up:prefix+'north',down:female?'lady':prefix+'south',right:prefix+'east',rest:prefix+'rest'};
 const all=portraitOnly?[names.down]:Object.values(names);

 const bareOnly=!look.gloves&&!look.boots;
 const [greave,gauntlet,art,garment,held,guard,mantle,...images]=await Promise.all([
   finish(look.boots,star.boots,catalogue),finish(look.gloves,star.gloves,catalogue),
   raceArt({...look,race:look.race??"human"},portraitOnly),look.bare?null:garmentFor(armor,star.armor,female,portraitOnly),look.unarmed?null:loadItem(weapon,star.weapon),loadItem(weapon.twoHanded?null:shield,star.shield),loadItem(necklace,star.necklace),...all.map(n=>bareOnly?null:atlas(n)),...all.map(n=>atlas("base-"+n))]);
 const pumpkin=!look.bare&&def===10?await pumpkinHeads(look):null;
 return {greave,gauntlet,art,garment,names,bare:true,base:Object.fromEntries(all.map((n,i)=>[n,images[all.length+i]])),atlas:Object.fromEntries(all.map((n,i)=>[n,images[i]])),dye:thread({...look,bare:true}),held,guard,mantle,mantleGrade:necklace?.grade,weapon,
   weaponAura:held&&weapon.grade==='SSS'?requestWeaponAura(held,weapon.key,star.weapon):null,
   auraColor:hood?celestialAuraColor(armor.key,star.armor):undefined,
   ends:weapon.type==='bow'&&!weapon.crossbow?bowEnds(held):null,star:!!star.weapon,def,hood:false,female,pumpkin};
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
 const breadth=rest&&cel>=9 ? 1 : suit.female ? .84 : .78;
 const at=(x,y)=>[(x-mx)*scale*breadth,(y-my)*scale];
 const head=at(hx,hy),chest=at(cx,cy);
 let hand=at(ax,ay),offHand=at(bx,by);
 if(!rest&&dir==='down'&&cel===0){
   const span=suit.female?42:47;
   hand=[-span,-134];offHand=[span,-134];
 }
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
 c.translate(...hand);
 if(suit.weaponAura?.sheet){
   c.rotate(heading);
   drawWeaponAura(c,suit.weaponAura.sheet,info.ms,q.size);
 }else{
   c.rotate(heading-angle);c.scale(scale,scale);
   c.drawImage(image,-grip[0],-grip[1]);
 }
 c.restore();
 if(!suit.ends||off||info.t>.69)return;
 const rear=info.dir==='up';
 if(rear?q.cel!==9:q.cel<12)return;
 const cs=Math.cos(heading),sn=Math.sin(heading);
 const tips=suit.ends.map(([u,v])=>[hand[0]+u*cs-v*sn,hand[1]+u*sn+v*cs]);
 // In front and rear views, keep the string centered and release
 // on the same axis as the projectile, not across the shoulders.
 const pull=info.t>.508?31:31+44*Math.min(1,Math.max(0,(info.t-.28)/.18));
 const end=rear||info.dir==='down'||info.t>.508?[hand[0]-cs*pull,hand[1]-sn*pull]:q.offHand;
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
 const standing=dir==='down'&&!rest&&cel===0;
 const facing=rest?(cel>=12?'right':'down'):dir;
 const rgba=standing?null:fabric(suit,sheet,cel,rect,m);
 const x=(sx-mx)*scale,y=(sy-my)*scale;
 const show=!rest&&info.action!=='chant',away=dir==='up'&&show,profile=dir==='right'&&show;
 const dual=suit.weapon.dual;
 // Hands are painted into the character. Redraw just the glove over the handle
 // using the very same pixels. No separate limb ever rotates across the face.
 function body(){
   c.save();
   if(standing){
     const {image,x:cx,y:cy}=suit.art.down;
     const k=suit.female?.635:.645;
     c.save();
     if(suit.dye.boots){
       c.beginPath();c.rect(-180,-360,360,304);
       c.rect(-180,-56,129,70);c.rect(51,-56,129,70);c.clip();
     }
     c.scale(k,k);
     c.drawImage(image,-cx,-(suit.female?494:485));
     if(suit.garment)standingLegs(c,suit);
     if(suit.garment)c.drawImage(suit.garment.front,-suit.garment.front.width/2,cy-(suit.female?494:485)+(suit.female?20:25));
     c.restore();
     c.restore();return;
   }
   c.scale(q.breadth,1);
   c.drawImage(rgba,x,y,w*scale,h*scale);
   c.restore();
 }
 function hook(point,a){
    if(suit.gauntlet){gloveOn(c,suit,q,point,standing);return;}
    c.save();c.beginPath();c.ellipse(...point,10.3,12.6,a,0,Math.PI*2);c.clip();body();c.restore();
 }
 if(!away)drawMantle(c,suit,q,profile,info.ms,info.action,info.t);
 if(!standing)raceFeatures(c,suit.art,facing,q,true);
 if(away)heldItem(c,info,suit,q);
 if((profile||away)&&dual)heldItem(c,info,suit,q,true);
 if((profile||away)&&suit.guard)guard(c,suit,q,dir);
 body();
 bootsOn(c,suit,q,standing,legs[sheet][cel]);
 if(!standing){
   if(suit.garment){
     wear(c,suit,q,facing);
     if(!rest){
       if(!suit.gauntlet){hook(q.hand,0);hook(q.offHand,0);}
     }
   }
   if(!suit.pumpkin)raceFeatures(c,suit.art,facing,q,false);
 }
 gloveOn(c,suit,q,q.hand,standing);
 gloveOn(c,suit,q,q.offHand,standing);
 if(suit.pumpkin){
    const facing=(rest&&cel>=9||profile)?1:away?2:0;
    const fall=rest?(cel===11||cel===15?-1.52:cel===10||cel===14?-.9:cel===9||cel===13?-.4:0):0;
    mount(c,suit.pumpkin[facing],q.head[0],q.head[1]-4,72,76,fall);
 }
 if(away)drawMantle(c,suit,q,false,info.ms,info.action,info.t);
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
 if(fx&&action==='attack'&&suit.weaponAura?.sheet&&!['lance','bow','handgun'].includes(info.type)){
    const pose=phase=>frame(suit,dir,action,phase);
    const color=suit.held.colors[0];
    weaponTrail(c,pose,t,false,color);
    if(suit.weapon.dual)weaponTrail(c,pose,t,true,color);
 }
 // The mirror, lobby and in-world idle use the same fitted cel as movement.
 fullCel(c,suit,dir,q,info);
 if(fx&&fight)legendFX(c,info,'front');
 c.restore();
 return q;
}
