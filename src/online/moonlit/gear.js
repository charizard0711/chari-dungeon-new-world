import {moonAsset} from './assets';
import {paintVariant} from '../../equipmentVariants';
import source from './gear-ready.json';
import {HAMMERS} from '../../astralWeapons';
const hammerGrip={grip:[112,272],tip:[286,98],angle:-Math.PI/4,length:324};
export const gear={...source,weapon:[...source.weapon,...HAMMERS.map(({key,name,grade})=>({
 slot:'weapon',key,name,grade,type:'greatsword',twoHanded:true,dual:false,crossbow:false,element:null,
 icon:key+'.webp',starIcon:'star_'+key+'.webp',measure:hammerGrip,starMeasure:hammerGrip,
 colors:['#a46728','#ffc774','#fffce0'],starColors:['#395bdc','#47efff','#ffffff']
}))]};
export function paintStar(imageData,slot,key){
  paintVariant(imageData,slot,key);
  return imageData;
}
const images=new Map(),art=new Map(),icons=new Map();
function single(map,k,make){
 const hit=map.get(k);
 if(hit){map.delete(k);map.set(k,hit);return hit;}
 const p=make();
 map.set(k,p);
 p.catch(()=>{if(map.get(k)===p)map.delete(k);});
 const limit=map===icons?400:map===images?32:44;
 if(map.size>limit)map.delete(map.keys().next().value);
 return p;
}
function asset(file){
 return single(images,file,async()=>{
   const img=new Image();img.src=moonAsset('./gear/'+file);
   await img.decode();
   return img;
 });
}
function context(w,h){
 const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);
 const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';return g;
}
async function painted(item,star){
 const src=await asset(star&&item.starIcon?item.starIcon:item.icon);
 const {width,height}=src;
 if(item.slot==='weapon'&&star&&item.key==='w_katana_fire'){
   // The menu shows both finishes. The blue blade is isolated by the diagonal gutter.
   const g=context(width,height);
   g.beginPath();g.moveTo(0,0);g.lineTo(width*.731,0);g.lineTo(width*.69,height*.245);
   g.lineTo(width*.218,height*.982);g.lineTo(0,height);g.closePath();g.clip();g.drawImage(src,0,0);
   return g.canvas;
 }
 if(!star&&item.cell===undefined&&item.key!=='armor_dawn'||item.slot==='weapon')return src;
 let g;
 if(item.cell!==undefined){
   const w=width/5,h=height/2;
   g=context(w,h);
   g.drawImage(src,item.cell%5*w,Math.floor(item.cell/5)*h,w,h,0,0,g.canvas.width,g.canvas.height);
   if(item.slot==='gloves'){
     const px=g.getImageData(0,0,g.canvas.width,g.canvas.height);
     for(let i=3;i<px.data.length;i+=4)px.data[i]=(px.data[i]-196)*255/39;
     g.putImageData(px,0,0);
   }
 }else{
   g=context(width,height);
   if(item.key==='armor_dawn'){g.translate(width,0);g.scale(-1,1);}
   g.drawImage(src,0,0);
 }
 if(star){
   const px=g.getImageData(0,0,g.canvas.width,g.canvas.height);
   paintStar(px,item.slot,item.key);
   g.putImageData(px,0,0);
 }
 return g.canvas;
}
export async function loadItem(item,star=false){
 if(!item)return null;
 return single(art,item.key+(star?'*':''),async()=>{
   let image;
   if(item.type==='dual_sword'){
     image=await asset('regalia-'+(star?'star_':'')+item.key+'.webp');
     return {image,grip:[62,322],tip:[369,13],angle:-Math.PI/4,length:490,colors:star?item.starColors:item.colors};
   }
   if(item.dualPics){
     const {file,left,top,width,height}=item.dualPics[star?1:0];
     const src=await asset(file);
     const g=context(width,height);g.drawImage(src,left,top,width,height,0,0,width,height);image=g.canvas;
   }else image=await painted(item,star);
   const {width,height}=image;
   const reg=(star?item.starMeasure:item.measure)??{grip:[width/2,height/2],angle:-Math.PI/2,length:Math.max(width,height),tip:[width/2,0]};
   // Orion was measured along its string. Aim normal to the string, through the crystal.
   if(item.key==='w_forged_bow_ss')return {image,grip:[127,136],angle:Math.atan2(-232,-278),length:364,tip:[25,14],colors:star?item.starColors:item.colors};
   return {image,...reg,colors:star?item.starColors:item.colors};
 });
}
export async function iconURL(item,star=false){
 if(!item)return '';
 return single(icons,item.key+(star?'*':''),async()=>{
   if(item.slot==='weapon'||!star&&item.cell===undefined&&item.key!=='armor_dawn')return moonAsset('./gear/'+(star?item.starIcon:item.icon));
   const {image}=await loadItem(item,star);
   if(image.src)return image.src;
   const s=Math.min(1,384/Math.max(image.width,image.height)),g=context(image.width*s,image.height*s);
   g.drawImage(image,0,0,g.canvas.width,g.canvas.height);
   return g.canvas.toDataURL('image/png');
 });
}
