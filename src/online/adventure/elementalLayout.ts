import wind from './floor7-wind.json';
import light from './floor8-light.json';
import water from './floor9-water.json';
import twin from './floor10-twin.json';
import {buildAbyssWallCorners} from './abyssWallCorners';
import {fixedChestBlocks} from './chests';

export const ELEMENTAL_FLOORS=[wind,light,water,twin] as const;
export const isElementalFloor=(n?:number):n is 7|8|9|10=>n!==undefined&&Number.isInteger(n)&&n>=7&&n<=10;
export function elementalFloor(n:number){
 const plan=ELEMENTAL_FLOORS[n-7];
 if(!plan)throw new Error('Unknown elemental floor '+n);
 return plan;
}
type State={elementGateOpen?:boolean;elementAlt?:boolean;bossEncounter?:{phase:string};stairs?:boolean};
const props=ELEMENTAL_FLOORS.map(plan=>new Map(plan.props.map(p=>[p.y*plan.width+p.x,p])));
export const elementalTile=(n:number,x:number,y:number)=>elementalFloor(n).rows[y]?.[x]??'#';
const cornerMasks=ELEMENTAL_FLOORS.map(plan=>buildAbyssWallCorners(plan.width,plan.height,(x,y)=>plan.rows[y]?.[x]??'#'));
export const elementalWallCorners=(n:number,x:number,y:number)=>cornerMasks[n-7](x,y);
export const inElementalArena=(n:number,x:number,y:number)=>{
 const r=elementalFloor(n).arena;
 return x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h;
};
export function elementalGateClosed(_n:number,s?:State){
 const p=s?.bossEncounter?.phase;
 return !s?.elementGateOpen||p==='opening'||p==='battle';
}
export function elementalBarrier(n:number,x:number,y:number,s?:State){
 const v=elementalTile(n,x,y);
 return v==='#'||v==='R'&&elementalGateClosed(n,s);
}
export function elementalBlocked(n:number,x:number,y:number,s?:State,opened?:readonly string[]){
 const tile=elementalTile(n,x,y);
 if(tile==='M'||tile==='T'||elementalBarrier(n,x,y,s))return true;
 if(tile==='X'||tile==='Y')return (tile==='Y')===!!s?.elementAlt;
 const prop=props[n-7].get(y*elementalFloor(n).width+x);
 if(!prop)return false;
 if(prop.kind==='chest')return fixedChestBlocks(prop.id,opened);
 return prop.kind==='portal'||prop.kind==='stairs'&&!!s?.stairs;
}
