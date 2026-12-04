import plan from './floor2-snow.json';
import type {AdventureSnapshot} from './types';
import {WALL_SURFACE_NEIGHBORS} from './visibility';
import {fixedChestBlocks} from './chests';

export const SNOW_FLOOR=plan;
export const NEXT_CHAMBER={width:13,height:11};
export const nextChamberGround=(x:number,y:number)=>x>=1&&x<NEXT_CHAMBER.width-1&&y>=1&&y<NEXT_CHAMBER.height-1;
export const NEXT_CHAMBER_PROPS=[{id:'entry_crystal',kind:'portal',x:5,y:6,frame:14,size:86}];
export const snowRailPanels=plan.railway.stations.map(p=>({id:p.id,x:p.padX,y:p.padY}));
export const SNOW_RAIL_CELLS=new Set(plan.railway.route.map(p=>p.x+','+p.y));
const layoutKey=(x:number,y:number)=>y*plan.width+x;
const propGrid=new Map(plan.props.map(p=>[layoutKey(p.x,p.y),p]));
const gateGrid=new Set(plan.gateTiles.map(p=>layoutKey(p.x,p.y)));
export const snowPropAt=(x:number,y:number)=>propGrid.get(layoutKey(x,y));
export const inSnowStation=(x:number,y:number)=>plan.railway.stations.some(s=>x>=s.x&&x<s.x+s.w&&y>=s.y&&y<s.y+s.h);
export const inSnowArena=(x:number,y:number)=>x>=plan.arena.x&&x<plan.arena.x+plan.arena.w&&y>=plan.arena.y&&y<plan.arena.y+plan.arena.h;
export const snowTile=(x:number,y:number)=>plan.rows[y]?.[x]??'#';
export function snowWallSurface(x:number,y:number){
 return snowTile(x,y)==='#'&&WALL_SURFACE_NEIGHBORS.some(([dx,dy])=>snowTile(x+dx,y+dy)!=='#');
}
export function snowBarrier(x:number,y:number,s?:Partial<AdventureSnapshot>){
 if(snowTile(x,y)==='#')return true;
 if(!s?.snowGateOpen&&gateGrid.has(layoutKey(x,y)))return true;
 if(s?.iceWalls?.some(p=>p.x===x&&p.y===y))return true;
 const phase=s?.bossEncounter?.phase;
 return (phase==='opening'||phase==='battle')&&
  (y===plan.arena.y+plan.arena.h&&x>=34&&x<=35||y===plan.arena.y-1&&x>=42&&x<=43);
}
export function snowBlocked(x:number,y:number,s?:Partial<AdventureSnapshot>&{railGates?:Record<string,boolean>},opened?:readonly string[]){
 if(snowBarrier(x,y,s)||SNOW_RAIL_CELLS.has(x+','+y)||snowTile(x,y)==='B'&&s?.bridge?.phase!=='up')return true;
 if(plan.railway.stations.some(p=>p.gateY===y&&x>=p.gateX&&x<=p.gateX+1&&!s?.railGates?.[p.id]))return true;
 const prop=snowPropAt(x,y);
 return !!prop&&(['portal','hearth','furnace'].includes(prop.kind)||prop.kind==='chest'&&fixedChestBlocks(prop.id,opened)||prop.kind==='decor'&&prop.frame!==10||prop.kind==='stairs'&&!!s?.stairs);
}
