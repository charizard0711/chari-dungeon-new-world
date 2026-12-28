import {elbow} from './joints.js';
import {trousers} from './trousers.js';
import {sheet} from './raceArt.js';
import {gear} from './gear.js';
import {paintVariant} from '../../equipmentVariants';
// Painted front pose UV rectangles, ordered by the equipment catalogue.
// Centre of throat, upper collar, shoulder line, lower hem, arm span (in source pixels).
const marks=[
 [135,35,65,304,5,262],[388,38,67,304,263,509],[628,35,68,304,509,747],[868,34,68,304,747,991],[1119,35,66,305,992,1246],
 [135,335,364,605,9,260],[388,336,372,606,261,505],[628,338,370,605,505,748],[870,350,388,604,748,994],[1120,334,366,611,995,1244],
 [132,639,672,921,7,258],[389,639,670,925,259,510],[628,637,670,921,511,747],[866,636,670,922,747,991],[1119,635,670,925,991,1242],
 [136,952,989,1236,4,265],[386,946,990,1237,265,501],[626,949,987,1238,501,751],[867,954,985,1237,751,989],[1122,951,986,1239,989,1254],
 [145,18,58,309,24,266],[407,16,57,304,295,519],[642,19,58,300,526,755],[880,17,57,299,756,1007],[1124,16,52,298,1009,1239],
 [143,317,364,610,21,267],[393,318,361,613,268,515],[638,323,364,614,516,765],[876,325,362,613,765,994],[1125,324,367,618,995,1254],
 [139,633,672,926,11,264],[389,636,674,923,264,514],[626,636,676,917,518,733],[870,628,673,924,735,1000],[1124,628,673,924,1002,1249],
 [144,950,987,1245,8,268],[389,941,990,1240,268,505],[632,950,991,1230,506,759],[879,958,991,1238,761,993],[1123,951,991,1239,1002,1247]
];

function fit(id,i,f,tex,mid,rear){
 const w=tex.width,h=tex.height;
 const full=[0,2,3,4,5,6,7,8,9].includes(id);
 const ornate=[22,25,26,30,33,34,35,36].includes(id);
 const length=full?(f?157:168):([1,10,11,12,14,15,16,18,19,20,24,38,39].includes(i)?(f?168:180):(f?183:196));
 const width=full?(f?161:185):ornate?(f?184:205):(f?157:183);
 const image=document.createElement("canvas");image.width=width;image.height=length;
 const g=image.getContext('2d',{willReadFrequently:true}),x=width/2,y=0;
  g.save();g.translate(x,y);
  g.beginPath();g.rect(-200,-100,400,420);const neck=f?13:16,depth=[0,1,3,10,11,12,14,15,18,19,20,24,28,31].includes(id)?24:18;g.moveTo(-neck,-40);g.lineTo(neck,-40);g.lineTo(neck,10);g.quadraticCurveTo(neck,depth-4,0,depth);g.quadraticCurveTo(-neck,depth-4,-neck,10);g.closePath();if(!rear)g.clip('evenodd');
  g.scale(width/w,length/h);
  g.drawImage(tex,-mid,0);
  g.restore();
 return image;
}

// The original nine garments precede the seven four-piece ranks in the painting.
export const catalogue=[...gear.armor.slice(-9),...gear.armor.slice(0,-9)];
const rearCuts=[
 [6,262,510,749,995,1246],[8,260,510,749,996,1246],
 [4,256,507,747,994,1247],[3,264,505,751,994,1253],
 [13,276,523,753,1005,1244],[9,271,517,760,998,1250],
 [8,265,513,736,1001,1254],[5,269,509,751,997,1252]
];
export async function tailor(armor,rare,f,portrait){
 const id=catalogue.findIndex(a=>a.key===armor.key);
 if(id<0)throw Error('Missing costume '+armor.key);
 const i=f&&id===1?38:f&&id===18?39:id;
 async function cut(rear){
  const src=await sheet((rear?'rear':'atelier')+(i<20?1:2));
  let [mid,t,,b,l,r]=marks[i];
  if(rear){
   const row=Math.floor(i/5),col=i%5;
   [l,r]=rearCuts[row].slice(col,col+2);
   mid=(l+r)/2;
   t=[28,331,634,950,6,315,626,941][row];
   b=[310,610,929,1240,309,624,930,1247][row];
  }
  const tex=document.createElement('canvas'),w=tex.width=r-l,h=tex.height=b-t;
  const g=tex.getContext('2d',{willReadFrequently:true});
  g.drawImage(src,l,t,w,h,0,0,w,h);
  if(rare){
   const pixels=g.getImageData(0,0,w,h);
   paintVariant(pixels,'armor',armor.key);
   g.putImageData(pixels,0,0);
  }
  return fit(id,i,f,tex,mid-l,rear);
 }
 const [front,back,pants]=await Promise.all([cut(false),portrait?null:cut(true),trousers(id,armor,rare)]);
 // Use a small sample of the actual sleeve for the folds between
 // shoulder and wrist during bent-arm poses.
 const long=id===0||id>=2&&id<=9;
 const lining=long?front.getContext('2d').getImageData(Math.floor(front.width*.12),Math.floor(front.height*.58),8,28).data:null;
 const tint=lining?[0,1,2].map(ch=>{
   let total=0;
   for(let i=ch;i<lining.length;i+=4)total+=lining[i];
   return total*4/lining.length;
 }):null;
 const seam=pants.image.getContext('2d',{willReadFrequently:true}).getImageData(Math.floor(pants.image.width*.25)-12,106,24,64).data;
 return {front,back,id,lining:tint,rare,pants,seam};
}

// Keep the collar relative to the eyes. Separate each sleeve below the
// shoulder so its cuff can follow the registered fist during a swing.
export function wear(c,suit,q,dir){
 const {front,back}=suit.garment;
 const side=dir==='right',img=dir==='up'?back:front;
 const f=suit.female,k=f?.635:.645;
 const w=img.width*k,h=img.height*k;
 const sitting=q.rest&&q.cel<=3,fall=q.rest&&q.cel>=9&&q.cel!==12;
 const angle=fall?[-.4,-.9,-1.52][(q.cel-9)%4]:0;
 const [hx,hy]=q.head;
 const offset=(f?20:25)*k;
 c.save();c.translate(hx,hy);c.rotate(angle);c.translate(side?-6:0,offset);
 if(sitting)c.scale(1,1-q.cel*.047);
 if(fall||sitting){
  c.drawImage(img,-w/2,0,w,h);
  c.restore();return;
 }
 const long=!!suit.garment.lining;
 const half=w*(side?.24:long?.298:.33);
 const hands=[q.hand,q.offHand].sort((a,b)=>a[0]-b[0]);
 function sleeve(sign){
  const hand=hands[sign>0?1:0];
  let sx=side?(sign<0?-w*.163:w*.115):sign*w*.36,sy=h*.22;
  const joint=elbow(q,hand);
  if(joint){
   // In a thrust the near shoulder is pulled well behind the collar.
   // Move the shoulder plate with the painted arm, including foreshortening.
   if(side&&sign<0){
     sx=[-36,-40,-23,-19,-22,-32,-33,-31,-34][q.cel-7]*q.breadth/.6+6;
     sy=(q.cel===9?25:31)-offset-7;
   }else{
     sy=(q.cel===9?29:38)-offset-7;
     if(!side)sx*=.85;
   }
   const ex=joint[0]-hx+(side?6:0),ey=joint[1]-hy-offset;
   const band=long?.235:.25;
   const edge=sign>0?img.width*(1-band):0;
   function segment(x,y,tx,ty,top,bottom,width,pad,overlap){
    const length=Math.hypot(tx-x,ty-y);
    if(length<1)return;
    c.save();c.translate(x,y);c.rotate(Math.atan2(x-tx,ty-y));
    c.beginPath();c.roundRect(-width/2,-pad,width,length+pad+overlap,Math.min(width*.42,(length+pad+overlap)*.42));c.clip();
    c.drawImage(img,edge,img.height*top,img.width*band,img.height*(bottom-top),
     -width/2,-pad,width,length+pad+overlap);
    c.restore();
   }
   const width=f?27:31;
   if(long){
    segment(ex,ey,hand[0]-hx+(side?6:0),hand[1]-hy-offset,.46,.985,width,7,1);
    segment(sx,sy+7,ex,ey,.10,.57,width+4,16,10);
   }else{
    segment(sx,sy+7,sx+(ex-sx)*.64,sy+7+(ey-sy-7)*.64,.08,.51,width+4,15,3);
   }
   if(side&&sign<0&&q.cel>=12){
    // Keep the near pauldron over the deltoid as the torso twists.
    sx-=f?7:3;
    sy-=3;
   }
   // A rounded shoulder cap covers the join through overhead rotations.
   c.save();c.translate(sx,sy+7);
   c.beginPath();c.ellipse(0,0,width*.68,width*.61,0,0,Math.PI*2);c.clip();
   c.drawImage(img,sign>0?img.width*.70:0,img.height*.09,img.width*.30,img.height*.31,-width*.70,-width*.62,width*1.40,width*1.24);
   c.restore();
   return;
  }
  const dx=hand[0]-hx-sx+(side?6:0),dy=hand[1]-hy-offset-sy;
  c.save();c.translate(sx,sy);
  c.rotate(Math.atan2(-dx,dy));
  const span=Math.min(Math.max(17,Math.hypot(dx,dy)-10),h*(long?1:.3));
  const band=long?.23:.25;
  c.drawImage(img,sign>0?img.width*(1-band):0,img.height*.12,img.width*band,img.height*(long?.87:.43),
    -w*band*.53,-12,w*band*1.06,span+12);
  c.restore();
 }
 c.save();
 c.beginPath();c.moveTo(-half,0);c.lineTo(half,0);
 for(const s of [1,-1]){
  if(s>0){c.lineTo(half,h*.65);c.lineTo(half*1.16,h);}
  else {c.lineTo(-half*1.16,h);c.lineTo(-half,h*.65);}
 }
 c.closePath();c.clip();
 if(side){
  for(const [tex,x] of [[back,-half*1.18],[front,0]])
   c.drawImage(tex,tex.width*.24,0,tex.width*.52,tex.height,x,0,half*1.19,h);
 }else c.drawImage(img,-w/2,0,w,h);
 c.restore();
 sleeve(1);
 sleeve(-1);
 c.restore();
}
