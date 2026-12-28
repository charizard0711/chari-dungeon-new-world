import {elbow} from './joints.js';
import {sheet} from './raceArt.js';
import {paintVariant} from '../../equipmentVariants';
import {hips} from './legProfile.js';

// Same ordering as the jacket paintings. No independent equipment or stats.
const styles=[
 0,1,2,3,4,5,3,4,10,
 1,6,7,0,2,6,7,0,3,6,9,8,5,6,8,9,4,3,8,9,5,4,11,9,3,6,11,10
];
// Source span and leg centres at waist, knee and cuff.
const cuts=[
 [73,256,42,44],[385,563,44,43],[690,874,43,41],[996,1185,45,46],
 [68,262,44,43],[373,573,46,46],[681,880,45,45],[966,1213,57,53],
 [54,277,54,49],[374,575,47,47],[679,886,49,46],[972,1209,56,50]
];

export async function trousers(id,armor,rare){
 const style=styles[id],row=Math.floor(style/4);
 const [l,r,knee,cuff]=cuts[style],top=[1,423,842][row];
 const source=await sheet('trousers');
 const image=document.createElement('canvas');
 image.width=r-l;image.height=402;
 const g=image.getContext('2d',{willReadFrequently:true});
 g.drawImage(source,l,top,r-l,402,0,0,r-l,402);
 const pixels=g.getImageData(0,0,image.width,402);
 if(rare)paintVariant(pixels,'armor',armor.key);
 // Reflections on the stitching stay bright even on dark cloth.
 const d=pixels.data;
 for(let i=0;i<d.length;i+=4){
   if(d[i+3]<100)d[i+3]=0;
 }
 g.putImageData(pixels,0,0);
 return {image,knee,cuff,style};
}

// Map each half of the painted trousers onto its own leg. At the waist
// the two halves meet. At the ankle the cuff follows the foot, not the toe.
function panel(g,pants,sign,a,b,start,end,from,to,half){
 const {image}=pants;
 const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
 if(length<2)return;
 const width=image.width/2;
 const scale=half/width;
 g.save();
 g.translate(...a);
 g.rotate(Math.atan2(-dx,dy));
 g.transform(scale,0,sign*(from-to)*scale/(end-start),length/(end-start),-sign*from*scale,0);
 g.drawImage(image,sign<0?0:width,start,width,end-start,sign<0?-width:0,0,width,end-start);
 g.restore();
}
export function standingLegs(g,suit){
 const {pants}=suit.garment,f=suit.female;
 const wide=pants.style===7||pants.style===8||pants.style===11;
 const half=(f?47:54)*(wide?1.09:1);
 for(const sign of [-1,1]){
   const hip=[0,f?-254:-250],knee=[sign*(f?24:32),-130],foot=[sign*(f?32:43),-22];
   panel(g,pants,sign,hip,knee,0,211,0,pants.knee,half);
   panel(g,pants,sign,knee,foot,209,402,pants.knee,pants.cuff,half);
 }
}

// Register the cloth once per cached cel, retaining the painted silhouette,
// fingers, separate greaves and the exposed feet outside the cuffs.
export function dressLegs(g,suit,sheetName,id,rect,m,points){
 const {pants}=suit.garment;
 const [sx,sy,w,h]=rect,[ax,ay,bx,by]=m;
 const rest=sheetName.endsWith('rest'),fallen=rest&&id>=9&&id!==12;
 const pelvis=hips[sheetName]?.[id]||hips[({south:'lady',east:'feast',north:'fnorth',rest:'frest'})[sheetName]][id];
 const layers=[];
 for(let i=0;i<points.length;i+=6){
   const [x,y,u,v]=points.slice(i,i+4);
   layers.push({x,y,u,v});
 }
 layers.sort((a,b)=>fallen?a.y-b.y:a.x-b.x);
 const original=g.getImageData(0,0,w,h);
 const d=original.data;
 const overlay=document.createElement('canvas');overlay.width=w;overlay.height=h;
 const c=overlay.getContext('2d',{willReadFrequently:true});c.translate(-sx,-sy);
 const half=suit.female?41:47;
 for(const [n,{x,y,u,v}] of layers.entries()){
   const sign=n===0?-1:1;
   const knee=[x,y],foot=[u+(u-x)*.10,v+(v-y)*.10];
   const hip=[pelvis[0],pelvis[1]];
   // The upper inner seam is shared, even with one knee raised.
   const centre=[hip[0]+(fallen?-16:0),hip[1]-(fallen?0:19)];
   panel(c,pants,sign,centre,knee,0,215,0,pants.knee,half);
   panel(c,pants,sign,knee,foot,207,402,pants.knee,pants.cuff,half*.94);
 }
 const fabric=c.getImageData(0,0,w,h).data;
 const [px,py]=pelvis;
 for(let i=0;i<w*h;i++){
   const j=i*4;
   if(!d[j+3])continue;
   const x=i%w+sx,y=(i/w|0)+sy;
   if((x-ax)**2+(y-ay)**2<245||(x-bx)**2+(y-by)**2<245)continue;
   let nearest=Infinity,level=0;
   for(const leg of layers){
     const dx=leg.u-leg.x,dy=leg.v-leg.y;
     const t=((x-leg.x)*dx+(y-leg.y)*dy)/Math.max(1,dx*dx+dy*dy);
     const k=Math.max(0,Math.min(1,t));
     const distance=(x-leg.x-k*dx)**2+(y-leg.y-k*dy)**2;
     if(distance<nearest){nearest=distance;level=t;}
   }
   if(suit.dye.boots&&!fallen&&y>m[9]-67)continue;
   if(!fallen&&nearest<620&&level>(suit.dye.boots?.22:1.08))continue;
   if(fabric[j+3]>100){
     for(let ch=0;ch<3;ch++)d[j+ch]=fabric[j+ch];
   }else{
     // Close small gaps at the split seam and on the outer bend of the knee.
     const lower=fallen?x>px-12:y>py-(sheetName.endsWith("east")?24:10);
     if(!lower||nearest>7600||level>1.12&&nearest<860)continue;
     if(!fallen&&y<py+5&&Math.abs(x-px)>52&&nearest>1450)continue;
     const tex=suit.garment.seam;
     const row=(y-py+512)%64;
     const col=(x+64)%24;
     const lum=.54+d[j+1]/410;
     for(let ch=0;ch<3;ch++)d[j+ch]=tex[4*(24*row+col)+ch]*lum;
   }
 }
 g.putImageData(original,0,0);
}
// Registered bounds of each independent greave and gauntlet painting.
const accessories=[
 [20,13,164,401,159,129,292,355],[321,16,467,402,462,126,604,356],
 [636,10,777,402,776,110,919,356],[947,11,1091,402,1085,113,1231,356],
 [12,419,160,816,153,524,294,776],[323,419,470,815,463,531,603,775],
 [632,418,785,812,781,529,924,776],[944,418,1095,814,1094,529,1237,775],
 [10,834,160,1245,153,946,297,1199],[320,835,467,1244,462,947,606,1196],
 [619,828,785,1246,767,925,921,1195],[945,832,1094,1247,1086,944,1240,1200]
];
export async function finish(item,rare,catalogue){
 if(!item)return null;
 const suffix=item.key.slice(item.slot.length+1);
 const id=catalogue.findIndex(a=>a.key==='armor_'+suffix.replace(/^pumpkin_.+$/,'pumpkin'));
 if(id<0)return null;
 const style=suffix==='pumpkin_witch'?9:styles[id];
 const boot=item.slot==='boots';
 const [x,y,r,b]=accessories[style].slice(boot?0:4);
 const source=await sheet('finishes');
 const image=document.createElement('canvas');
 const w=image.width=100,h=image.height=boot?260:167;
 const g=image.getContext('2d',{willReadFrequently:true});
 g.imageSmoothingQuality='high';
 g.drawImage(source,x,y,r-x,b-y,0,0,w,h);
 const pixels=g.getImageData(0,0,w,h);
 if(rare)paintVariant(pixels,'armor',catalogue[id].key);
 // Keep the trim, but shade the leather and metal to the individual set.
 const d=pixels.data;
 for(let i=0;i<d.length;i+=4){
   if(d[i+3]<105)d[i+3]=0;
 }
 g.putImageData(pixels,0,0);
 return image;
}

export function bootsOn(c,suit,q,standing,points){
 const image=suit.greave;
 if(!image)return;
 const f=suit.female;
 for(let i=0;i<points.length;i+=6){
   const [x,y,u,v,tx,ty]=points.slice(i,i+6),sign=i?-1:1;
   const dx=(u-x)*q.breadth,dy=v-y;
   if(!standing&&Math.hypot(dx,dy)<22)continue;
   c.save();
   const height=standing?91:(Math.hypot(dx,dy)+23)*q.scale;
   if(standing)c.translate(-sign*(f?20:27),-height);
   else{
     c.translate((x-q.m[8])*q.breadth*q.scale,(y-q.m[9])*q.scale);
     c.rotate(Math.atan2(-dx,dy));
   }
   c.scale(sign,1);
   const width=f?32:37;
   if(standing){
     c.drawImage(image,-width/2,0,width,height);
     c.restore();continue;
   }
   const ankle=height-23*q.scale;
   c.drawImage(image,0,0,image.width,image.height*.79,-width/2,0,width,ankle+8);
   c.restore();
   const toeX=(tx-u)*q.breadth*q.scale,toeY=(ty-v)*q.scale;
   const distance=Math.hypot(toeX,toeY);
   c.save();
   c.translate((u-q.m[8])*q.breadth*q.scale,(v-q.m[9])*q.scale);
   // For a planted foot keep the sole horizontal. Only the toe projects
   // forward, so a sideways stride never looks like a rolled ankle.
   const prone=q.rest&&q.cel>=9;
   if(prone)c.rotate(Math.atan2(-toeX,toeY));
   const reach=prone?0:toeX*.73;
   const toeWidth=width*.77+Math.abs(reach)*.82;
   const depth=prone?distance:Math.max(11,toeY);
   c.translate(reach*.53,0);c.scale(sign,1);
   c.drawImage(image,0,image.height*.69,image.width,image.height*.31,
     -toeWidth/2,-10,toeWidth,depth+16);
   c.restore();
 }
}
export function gloveOn(c,suit,q,hand,standing){
 if(!suit.gauntlet)return;
 const sign=hand[0]<q.chest[0]?1:-1;
 const joint=elbow(q,hand);
 const dx=hand[0]-(joint?.[0]??q.head[0]-sign*(suit.female?36:42));
 const dy=hand[1]-(joint?.[1]??q.head[1]+54);
 const width=suit.female?22:25;
 c.save();c.translate(...hand);
 if(q.rest&&q.cel<=3)c.translate(-sign*8,7);
 if(!standing)c.rotate(Math.atan2(-dx,dy));
 c.scale(sign,1);
 c.drawImage(suit.gauntlet,-width/2,-width*1.13,width,width*1.68);
 c.restore();
}
