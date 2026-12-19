import {aqua} from './aquabelle';
export const TOWN_INTERACTIONS = [
 {id:'forge',x:aqua?2:9,y:aqua?21:-19,label:'闇の鍛冶屋',cursor:'talk'},
 {id:'guide',x:aqua?17:16,y:aqua?15:11,label:'案内人リーフ',cursor:'talk'},
 {id:'merchant',x:aqua?3:18,y:aqua?14:4,label:'商人ミラ',cursor:'talk'},
 {id:'barber',x:7,y:aqua?21:18,label:'南門の床屋',cursor:'talk'},
 {id:'lottery',x:17,y:aqua?21:18,label:'星くじ売り場',cursor:'talk'},
 {id:'market',x:22,y:aqua?8:7,label:'冒険者マーケット',cursor:'interact'},
 {id:'inn',x:3,y:aqua?7:3,label:'マイハウス',cursor:'interact'},
 {id:'gacha',x:aqua?20:2,y:aqua?14:13,label:'魔法のガチャ',cursor:'interact'}
] as const;
export const WAREHOUSE_DOOR={id:'warehouse',x:22,y:aqua?21:3,label:'倉庫へ入る',cursor:'interact'} as const;
export type TownInteraction = typeof TOWN_INTERACTIONS[number]|typeof WAREHOUSE_DOOR;
export function interactionAt(x:number,y:number){if(x===22&&y===WAREHOUSE_DOOR.y)return WAREHOUSE_DOOR;return TOWN_INTERACTIONS.find(n=>n.id!=='inn'&&n.x===x&&n.y===y);}
export function canInteract(player:{x:number;y:number},npc:{x:number;y:number}){return Math.max(Math.abs(player.x-npc.x),Math.abs(player.y-npc.y))<=1;}
