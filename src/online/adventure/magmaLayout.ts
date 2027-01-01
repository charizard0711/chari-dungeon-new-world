import {withExpedition} from './expeditions';
import {entryCourtBlocked} from './entryCourt';
import original from './floor3-magma.json';
import {fixedChestBlocks} from './chests';
import {WALL_SURFACE_NEIGHBORS} from './visibility';

const plan=withExpedition(original,3);
export const MAGMA_FLOOR=plan;
export interface MagmaSnapshot {
 magmaGateOpen?:boolean;
 magmaMidbossDown?:boolean;
 magmaValves?:Record<string,number>;
 magmaValvesSynchronized?:boolean;
 magmaHearthUsed?:string[];
 bossEncounter?:{phase:string};
 stairs?:boolean;
}

type MagmaProp=(typeof plan.props)[number];
const props=new Map(plan.props.map(p=>[p.y*plan.width+p.x,p]));
export const magmaTile=(x:number,y:number)=>plan.rows[y]?.[x]??'#';
export const magmaGround=(x:number,y:number)=>magmaTile(x,y)!=='#';
export const magmaPropAt=(x:number,y:number):MagmaProp|undefined=>
 x>=0&&x<plan.width&&y>=0&&y<plan.height?props.get(y*plan.width+x):undefined;
export function inMagmaArena(x:number,y:number){
 const a=plan.arena;
 return x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h;
}

export function magmaWallSurface(x:number,y:number){
 return !magmaGround(x,y)&&WALL_SURFACE_NEIGHBORS.some(([dx,dy])=>magmaGround(x+dx,y+dy));
}
export function magmaGateClosed(state?:MagmaSnapshot){
 const phase=state?.bossEncounter?.phase;
 return !state?.magmaGateOpen||phase==='opening'||phase==='battle';
}
/** Lava pools block feet but remain visible. Rock and the furnace gate block sight. */
export function magmaBarrier(x:number,y:number,state?:MagmaSnapshot){
 const tile=magmaTile(x,y);
 return tile==='#'||tile==='R'&&magmaGateClosed(state)||
  !state?.magmaGateOpen&&plan.bridges.some(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h&&!state?.magmaValves?.[b.id]);
}
export function magmaBlocked(x:number,y:number,state?:MagmaSnapshot,opened?:readonly string[]){
 if(entryCourtBlocked(3,x,y))return true;
 if(magmaTile(x,y)==='T'||magmaTile(x,y)==='M'||magmaBarrier(x,y,state))return true;
 const prop=magmaPropAt(x,y);
 if(!prop)return false;
 if(prop.kind==='chest')return fixedChestBlocks(prop.id,opened);
 if(prop.id==='magma_exit')return !!state?.stairs;
 return prop.kind==='portal'||prop.kind==='hearth'||prop.kind==='valve';
}
