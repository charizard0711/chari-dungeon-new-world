import catalog from './furnishings.json';
import {houses as gardenHouses} from './gardenMap';
export const HOUSE_PRICES=[500_000,750_000,1_000_000,1_500_000,2_500_000,4_000_000,6_000_000,8_000_000,10_000_000] as const;
export const HOUSE_TYPES=['小さなコテージ','木組みの家','石造りの家','庭付きの家','二階建ての家','広い邸宅','塔付きの邸宅','貴族の屋敷','王宮の大邸宅'] as const;
export const HOUSING_DISTRICTS=[{id:'north',name:'北・蒼樹住宅区',x:-22,y:-21},{id:'east',name:'東・朝陽住宅区',x:16,y:-21},{id:'south',name:'南・花灯住宅区',x:16,y:24},{id:'west',name:'西・夕月住宅区',x:-22,y:24}] as const;
export const HOUSING_STALL={x:7,y:3,approachX:7,approachY:4};
export const HOUSES=[...gardenHouses].sort((a,b)=>HOUSING_DISTRICTS.findIndex(d=>d.id===a.district)-HOUSING_DISTRICTS.findIndex(d=>d.id===b.district)||a.tier-b.tier).map(g=>{const d=HOUSING_DISTRICTS.find(d=>d.id===g.district)!,i=g.tier-1;return {...g,name:`${d.name.slice(0,1)}${g.tier}番地 · ${HOUSE_TYPES[i]}`,districtName:d.name,width:[10,11,12,13,14,16,18,20,24][i],height:[9,9,10,11,12,13,14,16,18][i]};});
export type HouseDefinition=typeof HOUSES[number];
export function houseAtDoor(x:number,y:number){return HOUSES.find(h=>h.doorX===x&&h.doorY===y);}
export function houseFurniture(width:number,height:number,tier:number){return [
 {kind:'bed',x:2,y:2,w:tier>=5?3:2,h:3,frame:tier>=7?1:0},
 {kind:'desk',x:width-4,y:4,w:2,h:1,frame:tier>=7?3:2},
 {kind:'chair',x:width-4,y:5,w:1,h:1,frame:4},
 {kind:'bookcase',x:1,y:1,w:3,h:1,frame:5},
 {kind:'crystal',x:width-3,y:2,w:1,h:1,frame:6},
 {kind:'plant',x:1,y:height-3,w:1,h:1,frame:7},
 ...(tier>=6?[{kind:'sofa',x:2,y:height-4,w:3,h:1,frame:8}]:[]),
 ...(tier===9?[{kind:'piano',x:width-5,y:height-5,w:3,h:2,frame:9}]:[])
 ];}

export type Furnishing={id:string; key:string; x:number|null; y:number|null};
export type FurnishedRoom={width:number; height:number; tier:number; village?:boolean; furnishings?:Furnishing[]};
export const furnitureByKey = new Map(catalog.map(f=>[f.key,f]));
export function placedFurniture(house:FurnishedRoom,skip?:string){
 return (house.furnishings??[]).flatMap(f=>{
  const item=furnitureByKey.get(f.key);
  return item && f.id!==skip && f.x!=null && f.y!=null ? [{...item,...(house.village?{w:1,h:1}:{}),id:f.id,x:f.x,y:f.y}] : [];
 });
}
function inside(x:number,y:number,f:{x:number;y:number;w:number;h:number}){
 return x>=f.x&&x<f.x+f.w&&y>=f.y&&y<f.y+f.h;
}
export function houseBlocked(x:number,y:number,house:FurnishedRoom){
 if(x<1||y<1||x>=house.width-1||y>=house.height-1||
    (!house.village&&houseFurniture(house.width,house.height,house.tier).some(f=>inside(x,y,f))))return true;
 return house.furnishings?.some(f=>{
  if(f.x==null||f.y==null)return false;
  const item=furnitureByKey.get(f.key);
  return !!item&&x>=f.x&&x<f.x+(house.village?1:item.w)&&y>=f.y&&y<f.y+(house.village?1:item.h);
 })??false;
}
// Mirror the transaction's path check. Only evaluate when the selected grid position changes.
export function placementError(house:FurnishedRoom,itemId:string,x:number,y:number,players:readonly {x:number;y:number}[]){
 const {width:w,height:h,tier}=house;
 const item=furnitureByKey.get(house.furnishings?.find(f=>f.id===itemId)?.key??'');
 if(!item)return '家具を選んでください。';
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<1||y<1||x+item.w>=w||y+item.h>=h)return '壁の内側に置いてください。';
 const dest={x,y,w:item.w,h:item.h},door=Math.floor(w/2);
 if(inside(w-3,3,dest))return 'クリスタルの前を空けてください。';
 if(inside(door,h-2,dest)||inside(door,h-3,dest))return '出入口を空けてください。';
 if(players.some(p=>inside(p.x,p.y,dest)))return 'そこには人がいます。';
 const occupied=new Uint8Array(w*h);
 for(const f of [...houseFurniture(w,h,tier),...placedFurniture(house,itemId)]){
  for(let j=f.y;j<f.y+f.h;j++)for(let i=f.x;i<f.x+f.w;i++){
   if(inside(i,j,dest))return '家具が重なっています。';
   occupied[j*w+i]=1;
  }
 }
 for(let j=y;j<y+item.h;j++)occupied.fill(1,j*w+x,j*w+x+item.w);
 const queue=[(h-3)*w+door];
 occupied[queue[0]]=1;
 for(let i=0;i<queue.length;i++)for(const d of [-w,w,-1,1]){
  const next=queue[i]+d;
  if(next%w>0&&next%w<w-1&&next>w&&next<w*(h-1)&&!occupied[next]){
   occupied[next]=1;queue.push(next);
  }
 }
 for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++)if(!occupied[j*w+i])return '通れなくなる場所があります。通路を確保してください。';
 return '';
}
