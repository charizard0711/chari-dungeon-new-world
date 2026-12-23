export const SOLO_TOWN='水都アクアベル';
export const PUBLIC_TOWN='噴水広場リュミエール';
export let publicPlaza=false;
export function setTownMode(mode:'solo'|'public'|'join'){publicPlaza=mode!=='solo'}
let current=SOLO_TOWN;
export function setVillageRace(r:string){current=villageName(r)}
export function villageName(r:string){return ({drake:'ヴァルガロス',lunar:'ルナリーフ',prism:'クリスタリア',shade:'ノクターン'} as Record<string,string>)[r]??SOLO_TOWN}
export function townName(){return current}

// Service entrances share the same coordinates as Aquabelle, including the crystal and barrel.
export const benches=[[6,14],[18,14],[5,24],[19,24]] as const;
export const lamps=[[7,9],[18,9],[9,14],[15,14],[10,21],[14,21]] as const;
export const planters=[[0,10],[24,10],[0,16],[24,16],[9,21],[15,21]] as const;
export const plazaSeat=(x:number,y:number)=>benches.some(([bx,by])=>by===y&&(bx===x||bx+1===x));
import {shopLotBlocked,TOWN_SOUTH} from './villageShops';
export function plazaSolid(x:number,y:number){
 if(x<0||x>24||y<8||y>TOWN_SOUTH)return true;
 if(y>=26)return shopLotBlocked(x,y);
 if(y===8&&x>=20||y===9&&(x===12||x===13))return true;
 if(y>=12&&y<=14&&x>=11&&x<=13)return true;
 if(y===14&&(x>=2&&x<=4||x===20||x===21)||x===17&&y===15||x===12&&y===20)return true;
 if(y>=19&&y<=21&&(x>=1&&x<=3||x>=6&&x<=8||x>=16&&x<=18||x>=20))return true;
 return plazaSeat(x,y)||lamps.some(([a,b])=>x===a&&y===b)||planters.some(([a,b])=>x===a&&y===b);
}
