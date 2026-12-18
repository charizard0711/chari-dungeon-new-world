import {RAIL_ROUTE} from './railRoute';
import {stationAt,STATIONS} from './stations';
import type {AdventureSnapshot} from './types';
/** Shared server coordinates retain encounter progress; clients mount only their current area. */
export const BOSS_ROOM={x:41,y:3,right:58,bottom:22};
export const BOSS_ASCENT_MS=3000;
export function defeatedBoss(snapshot:AdventureSnapshot|undefined,id:string){
 if(snapshot?.bossEncounter?.phase!=='cleared')return;
 return snapshot.enemies.find(enemy=>enemy.id===id&&enemy.hp===0);
}
export function bossStairsVisible(snapshot:AdventureSnapshot|undefined,now:number,id='vesper',playing=false){
 const encounter=snapshot?.bossEncounter;
 if(!snapshot?.stairs||playing)return false;
 if(encounter?.phase!=='cleared')return true;
 return !snapshot.enemies.some(enemy=>enemy.id===id&&enemy.hp>0)&&now-encounter.at>=BOSS_ASCENT_MS;
}
export function inBossRoom(x:number,y:number){return x>=41&&x<=58&&y>=3&&y<=22;}
export function bossStage(adventure?:{inside:boolean;floor:number;x:number;y:number}|null){return !!adventure?.inside&&adventure.floor===1&&inBossRoom(adventure.x,adventure.y);}
export function inStage(boss:boolean,x:number,y:number){return inBossRoom(x,y)===boss;}
export const BOARDING_PANELS=STATIONS.map(s=>({id:s.id,x:s.padX,y:s.padY}));

export function stationDecorVisible(x:number,y:number,players:readonly {x:number;y:number}[]){
 const station=STATIONS.find(s=>{
  const siding=s.id==='entry'?RAIL_ROUTE[0]:RAIL_ROUTE[RAIL_ROUTE.length-1];
  return x>=s.x-1&&x<s.x+s.w+1&&y>=s.y-2&&y<s.y+s.h+1
   ||Math.abs(x-siding.x)<=3&&Math.abs(y-siding.y)<=2;
 });
 if(!station)return false;
 const siding=station.id==='entry'?RAIL_ROUTE[0]:RAIL_ROUTE[RAIL_ROUTE.length-1];
 // Reveal the station facade together as the player enters the narrow approach.
 return players.some(p=>station.id==='entry'&&p.x===station.gateX&&p.y>=station.gateY-3&&p.y<=station.gateY
  ||stationAt(p.x,p.y)?.id===station.id||Math.abs(p.x-siding.x)<=3&&Math.abs(p.y-siding.y)<=2);
}
