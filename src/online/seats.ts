import {entryCourt} from './adventure/entryCourt';
import {plazaObjects} from './gardenPlaza';
import {props} from './gardenMap';
import {benches} from './townMode';
import {houseFurniture,placedFurniture,type FurnishedRoom} from './housingCatalog';

/** The server position remains the free cell in front of a solid chair.
 * Paint the seated pelvis on the cushion, independently of that walk cell. */
export interface SeatSpot {
 id:string;x:number;y:number;standX:number;standY:number;
 cushionX:number;cushionY:number;
 bounds:{left:number;top:number;right:number;bottom:number};
}
function bench(id:string,x:number,y:number,width:number,bottom:number,height:number,slots:number,cushionY:number):SeatSpot[]{
 return Array.from({length:slots},(_,i)=>({id:`${id}:${i}`,x:x+i,y,standX:x+i,standY:y+1,
  cushionX:x+width*(i+.5)/slots,cushionY,
  bounds:{left:x,top:bottom-height,right:x+width,bottom}}));
}
export const entrySeats=bench('entry:camp',45,72,2,73,1.3,2,72.58);
export const snowSeats=[...bench('peak:camp',21,94,1,95,1.5,1,94.57),...bench('peak:bell',29,44,1,45,1.38,1,44.57)];
const landings=new Map<number,SeatSpot[]>();
export function waystationSeats(floor:number):SeatSpot[] {
 const c=entryCourt(floor);
 if(!c)return [];
 let result=landings.get(floor);
 if(!result){
  const {x,y}=c.bench;
  result=bench('landing:'+floor,x,y,2,y+1,1.36,2,y+.57);
  landings.set(floor,result);
 }
 return result;
}
const publicSeats=benches.flatMap(([x,y])=>bench(`public:${x}:${y}`,x,y,2,y+1,1.3,2,y+.58));
const aquaSeats=[
 ...bench('aqua:north',10,8,1,8.87,.77,1,8.58),
 ...bench('aqua:east',18,14,2,14.7,.92,2,14.36).map((s,i)=>({...s,cushionX:18.26+i*.78,bounds:{left:17.89,top:13.78,right:19.49,bottom:14.7}})),
 ...[5,19].flatMap(x=>bench(`aqua:south:${x}`,x,24,1,24.94,.82,1,24.62)
  .map(s=>({...s,bounds:{left:x-.235,top:24.12,right:x+1.235,bottom:24.94}}))),
];
const gardenSeats=[
 ...plazaObjects.filter(o=>o.key==='bench').flatMap(o=>bench(`garden:${o.x}:${o.y}`,o.x,o.y,o.w,o.y+1,o.artH,o.w,o.y+.58)),
 ...props.filter(p=>p.kind==='bench').flatMap(p=>bench(`garden:${p.x}:${p.y}`,p.x,p.y,2,p.y+1,p.h,2,p.y+.58)
  .map((s,i)=>({...s,cushionX:p.x+.1+i*.8,bounds:{left:p.x-.5,top:p.y+1-p.h,right:p.x+1.5,bottom:p.y+1}}))),
];
export const townSeats=(mode:'public'|'aqua'|'garden'):readonly SeatSpot[]=>mode==='public'?publicSeats:mode==='aqua'?aquaSeats:gardenSeats;
export function houseSeats(room:FurnishedRoom):SeatSpot[]{
 return [...(room.village?[]:houseFurniture(room.width,room.height,room.tier)),...placedFurniture(room).map(f=>({...f,kind:f.key}))]
  .filter(f=>['chair','sofa','couch','stool'].includes(f.kind)).flatMap(f=>bench(`house:${f.x}:${f.y}`,f.x,f.y,f.w,f.y+f.h,1.3,f.w,f.y+f.h-.42)
   .map(s=>({...s,y:f.y+f.h-1,standY:f.y+f.h})));
}
export function seatAtCell(seats:readonly SeatSpot[],x:number,y:number){return seats.find(s=>s.x===x&&s.y===y);}
export function seatAtPoint(seats:readonly SeatSpot[],x:number,y:number){
 return seats.filter(s=>x>=s.bounds.left&&x<s.bounds.right&&y>=s.bounds.top&&y<s.bounds.bottom)
  .sort((a,b)=>Math.abs(a.cushionX-x)-Math.abs(b.cushionX-x))[0];
}
export function seatBodyPosition(seat:SeatSpot,tile:number){
 // The down-facing sitting cel's pelvis is ~9px below the legacy body anchor
 // at the normal 64px body size. This is independent of the chair's height.
 return {x:seat.cushionX*tile,y:seat.cushionY*tile-9};
}
