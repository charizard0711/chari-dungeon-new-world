import {races,raceOf} from '../races';
import {HAIR_COLORS} from '../../motionLab/wardrobe';

// Feet and face anchors in the three independent 1536x1024 paintings.
const poses={
 down:[[0,464,[176,478,775,1065,1380],[56,56,60,57,58]],[501,990,[184,486,777,1074,1388],[576,577,590,575,577]]],
 right:[[0,486,[181,481,779,1057,1382],[61,60,68,63,65]],[503,1018,[185,490,780,1064,1390],[585,580,586,586,583]]],
 up:[[0,472,[165,466,769,1067,1398],[53,55,62,55,54]],[504,1000,[175,470,772,1069,1405],[573,572,579,578,577]]]
};
const sheets=new Map(),portraits=new Map();
function sheet(dir){
 if(!sheets.has(dir)){
  const image=new Image();
  image.src=import.meta.env.BASE_URL+'online/races/'+dir+'.png';
  sheets.set(dir,image.decode().then(()=>image).catch(e=>{sheets.delete(dir);throw e;}));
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
 const cloth=document.createElement('canvas');cloth.width=cloth.height=128;
 const g=cloth.getContext('2d');
 g.drawImage(image,x-60,y+31,120,175,0,0,128,128);
 return {image,x,y,w,h,cloth:g.getImageData(0,0,128,128).data};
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
 if(race.id==='drake'&&!art.up)art.up=sprite(await sheet('up'),'up',look,race);
 return {...art,id:race.id,female:look.gender==='female',starter:look.bare&&!look.boots&&!look.gloves};
}
export function standing(c,art,dir){
 const {image,x,w,h}=art[dir];
 const scale=298/h;
 c.drawImage(image,-x*scale,-298,w*scale,298);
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
  c.scale(.78,.80);
  const radius=id==='shade'?122:id==='lunar'?102:art.female&&id!=='prism'?92:66;
  c.beginPath();c.moveTo(-radius,-105);c.lineTo(id==='lunar'?102:62,-105);c.lineTo(62,4);
  c.lineTo(24,24);c.lineTo(15,30);c.lineTo(-15,30);c.lineTo(-42,17);c.lineTo(-radius,21);c.closePath();c.clip();
  c.drawImage(image,-x,-y);
 }
 c.restore();
}
