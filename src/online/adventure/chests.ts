import {DEEP_THEMES} from './deepThemes';
import type {BossChest} from './types';

export const BOSS_CHEST_IDS=new Set(['vesper_reward','snow_reward','magma_reward','storm_reward','dark_reward','sakura_reward','wind_reward','light_reward','water_reward','twin_reward',...DEEP_THEMES.map(t=>t[0]+'_reward')]);
export const CHEST_REACH=1;

export function fixedChestBlocks(id:string,opened?:readonly string[]){
 return !BOSS_CHEST_IDS.has(id)&&!opened?.includes(id);
}

export function bossChestBlocks(chest:BossChest|undefined,x:number,y:number){
 return !!chest?.eligible&&!chest.opened&&chest.x===x&&chest.y===y;
}
