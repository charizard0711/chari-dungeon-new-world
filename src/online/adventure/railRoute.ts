import {ELEMENTAL_FLOORS} from './elementalLayout';
import plan from './floor1-maze.json';
import snow from './floor2-snow.json';
import magma from './floor3-magma.json';
import storm from './floor4-storm.json';
import dark from './floor5-dark.json';
export interface RailTrip{started:number;duration:number;reverse:boolean;}
export const RAIL_ROUTE=plan.railway.route;
export const RAIL_CELLS=new Set(RAIL_ROUTE.map(p=>`${p.x},${p.y}`));
const railways=[plan.railway,snow.railway,magma.railway,storm.railway,dark.railway,undefined,...ELEMENTAL_FLOORS.map(f=>f.railway)];
const railCells=railways.map(rail=>new Set(rail?.route.map(({x,y})=>`${x},${y}`)));
export const railwayForFloor=(floor:number)=>railways[floor-1]??plan.railway;
export const railTrackAt=(floor:number,x:number,y:number)=>railCells[floor-1]?.has(`${x},${y}`)??false;
export const railStationAt=(floor:number,x:number,y:number)=>railways[floor-1]?.stations.find(s=>x>=s.x&&x<s.x+s.w&&y>=s.y&&y<s.y+s.h);
export const railPropSide=(id:string)=>id.endsWith('_entry')?'entry':'boss';
export function deepRailGateBlocked(floor:number,x:number,y:number,gates?:Record<string,boolean>){
 return railways[floor-1]?.stations.some(s=>y===s.gateY&&x>=s.gateX&&x<=s.gateX+1&&!gates?.[s.id])??false;
}
export function railProgress(t:number){return t<=0?0:t>=1?1:t<.15?t*t/.255:t>.85?1-(1-t)*(1-t)/.255:(t-.075)/.85;}
export function railPose(trip:RailTrip,now:number,floor=1){
 const {route}=railwayForFloor(floor);
 const t=Math.max(0,Math.min(1,(now-trip.started)/trip.duration)),distance=railProgress(t)*(route.length-1),v=trip.reverse?route.length-1-distance:distance;
 const i=Math.min(route.length-2,Math.floor(v)),a=route[i],b=route[i+1],f=v-i,sign=trip.reverse?-1:1;
 const dir=b.x!==a.x?(b.x-a.x)*sign>0?'right':'left':(b.y-a.y)*sign>0?'down':'up';
 return{x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,dir:dir as 'up'|'down'|'left'|'right',progress:t};
}
