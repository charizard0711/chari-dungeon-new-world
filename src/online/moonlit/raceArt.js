import {races,raceOf} from '../races';
import {HAIR_COLORS} from '../../motionLab/wardrobe';

// Feet and face anchors in the three independent 1536x1024 paintings.
const poses={
 down:[[0,505,[195,481,767,1055,1365],[66,66,70,66,66]],[507,1024,[201,485,769,1056,1372],[588,588,592,588,588]]],
 right:[[0,486,[181,481,779,1057,1382],[61,60,68,63,65]],[503,1018,[185,490,780,1064,1390],[585,580,586,586,583]]],
 up:[[0,472,[165,466,769,1067,1398],[53,55,62,55,54]],[504,1000,[175,470,772,1069,1405],[573,572,579,578,577]]]
};
const sheets=new Map(),portraits=new Map();
function lowerBody(source){
 const layer=document.createElement('canvas');layer.width=1536;layer.height=1024;
 const c=layer.getContext('2d');c.drawImage(source,0,0);
 const patch=c.getImageData(0,706,1536,262), dst=patch.data,src=dst.slice();
 function ease(x){x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
 for(const center of [201,486,769,1056,1372]){
  for(let y=706;y<968;y++){
   const hip=ease((y-706)/57)*(1-ease((y-797)/76));
   const leg=ease((y-782)/55)*(1-ease((y-924)/44));
   for(let x=center-61;x<=center+61;x++){
    const r=Math.abs(x-center);
    const shift=(hip*.077*r+leg*.059*(r-27))*ease((62-r)/11)*ease(r/15);
    const u=x+Math.sign(x-center)*shift,k=Math.floor(u),f=u-k;
    const j=((y-706)*1536+x)*4,a=j+4*(k-x);
    const alpha=src[a+3]*(1-f)+src[a+7]*f;
    for(let n=0;n<3;n++)dst[j+n]=(src[a+n]*src[a+3]*(1-f)+src[a+n+4]*src[a+7]*f)/(alpha||1);
    dst[j+3]=alpha;
   }
  }
 }
 c.putImageData(patch,0,706);
 return layer;
}
export function sheet(dir){
 if(!sheets.has(dir)){
  const image=new Image();
  image.src=import.meta.env.BASE_URL+'online/races/'+(dir==='down'?'front':dir)+'.png';
  sheets.set(dir,image.decode().then(()=>dir==='down'?lowerBody(image):image).catch(e=>{sheets.delete(dir);throw e;}));
 }
 return sheets.get(dir);
}
export function releaseRaceArt(){sheets.clear();portraits.clear()}
function sprite(src,dir,look,race){
 const i=races.indexOf(race),female=look.gender==='female';
 const [top,feet,cx,cy]=poses[dir][+female],left=[0,309,610,920,1210][i];
 const w=[309,301,310,290,326][i],h=feet-top;
 const x=cx[i]-left,y=cy[i]-top;
 const image=document.createElement('canvas');image.width=w;image.height=h;
 const ctx=image.getContext('2d');
 ctx.drawImage(src,left,top,w,h,0,0,w,h);
 if(look.hair!==race.hair){
  const rgb=HAIR_COLORS.find(h=>h.key===look.hair)?.rgb;
  const area=ctx.getImageData(0,0,w,Math.min(h,y+145)),d=area.data;
  for(let j=0;j<d.length;j+=4){
   if(!d[j+3])continue;
   const dx=j/4%w-x,dy=Math.floor(j/4/w)-y;
   const backLocks=dir==='up'&&(i===1||i===2);
   const tail=female&&i!==3&&dx<(backLocks?-9:-25)&&dx> -122&&dy<125&&dy>8;
   if(tail&&dy>33&&dx>-(dir==='right'?39:49)-(dy-33)*.26&&!backLocks)continue;
   if(!tail&&(dy>22||Math.abs(dx)>(i===4&&dx<0?118:43)))continue;
   if(i===2&&dy< -28||i===1&&dy< -14&&Math.abs(dx)>23)continue;
   if(dir!=='up'&&Math.abs(dx-(dir==='right'?16:0))<21&&dy> -8)continue;
   const r=d[j],g=d[j+1],b=d[j+2],light=(r+g*2+b)/4;
   if(i===0&&(r<b||g>b*1.6||tail&&b>g)||i===1&&r<g*1.55||i===2&&(b<g*.84||light<75)||i>=3&&b<r)continue;
   if(tail&&i===0&&light>158||tail&&i===1&&r>185&&g>80)continue;
   const factor=light/[100,107,196,172,78][i];
   for(let k=0;k<3;k++)d[j+k]=rgb[k]*factor+Math.max(0,factor-1.15)*32;
  }
  ctx.putImageData(area,0,0);
 }
 return {image,x,y,w,h};
}
export async function raceArt(look,portrait){
 const race=raceOf(look.race),directions=portrait?['down']:['down','right','up'];
 const art=Object.fromEntries(await Promise.all(directions.map(async d=>{
  const key=[race.id,look.gender,look.hair,d].join(':');
  const src=await sheet(d);
  if(!portraits.has(key)){
   if(portraits.size>=18)portraits.delete(portraits.keys().next().value);
   portraits.set(key,sprite(src,d,look,race));
  }
  return [d,portraits.get(key)];
 })));

 return {...art,id:race.id,female:look.gender==='female'};
}
export function raceFeatures(c,art,dir,q,behind){
 const {image,x,y}=art[dir],id=art.id;
 const [hx,hy]=q.head;
 c.save();
 if(behind){
  if(!q.rest&&id==='drake'){
   // Trace the full curl from the rear painting, including the tapered tip.
   // Coordinates use a 180px-wide reference and the top of each row.
   const female=art.female,side=dir==='right';

   const tail=new Path2D(female
    ? 'M94 146 Q83 158 76 167 L54 180 L56 183 L40 192 L43 195 Q22 218 44 248 Q54 266 82 268 Q106 267 113 278 Q110 262 92 263 Q48 263 49 235 Q49 211 75 196 Q103 178 102 146 Z'
    : 'M88 147 L78 165 L61 174 L64 177 L44 183 L49 187 L33 198 L38 199 Q18 223 35 256 Q43 278 80 269 Q100 265 107 282 Q106 260 85 263 Q45 272 47 246 Q46 222 77 202 Q104 179 102 144 Z');
   c.save();
   c.translate(q.chest[0]-(side?106:94),q.chest[1]+39-147);
   c.clip(tail);
   c.drawImage(art.up.image,0,0,art.up.image.width*.6,art.up.image.height*.6);
   c.restore();
  }
  if(!q.rest&&id==='prism'){
   for(const sign of [-1,1]){
    c.save();c.translate(hx+sign*58,hy+22);c.scale(sign,1);
    c.drawImage(art.down.image,art.down.x+58,art.down.y+8,36,72,0,0,27,54);c.restore();
   }
  }
 }else{
  c.translate(hx,hy);
  if(q.rest&&q.cel>=9&&q.cel!==12)c.rotate([-.4,-.9,-1.52][(q.cel-9)%4]);
  c.translate(0,2);c.scale(.643,.653);
  const radius=id==='shade'?122:id==='lunar'?102:art.female&&id!=='prism'?92:66;
  c.beginPath();c.moveTo(-radius,-105);c.lineTo(id==='lunar'?102:62,-105);c.lineTo(62,4);
  c.lineTo(24,24);c.lineTo(15,30);c.lineTo(-15,30);c.lineTo(-42,17);c.lineTo(-radius,21);c.closePath();c.clip();
  c.drawImage(image,-x,-y);
 }
 c.restore();
}
