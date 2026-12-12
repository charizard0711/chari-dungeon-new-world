import {isElementalFloor,inElementalArena} from './elementalLayout';
import type {BgmName} from '../../audio/config';
import type {AdventureState} from './types';
import {inSnowArena} from './snowLayout';
import {inMagmaArena} from './magmaLayout';
import {inStormArena} from './stormLayout';
import {inDarkArena} from './darkLayout';
import {inSakuraArena} from './sakuraLayout';
import {adventureAreaAt, ADVENTURE_MONSTERS} from './layout';

/** Only the living floor boss changes music; key guardians retain exploration music. */
export function adventureBgm(adventure?:AdventureState|null):BgmName {
  if(!adventure?.inside)return 'title';
  if (adventure.floor===2) {
    const phase=adventure.snapshot.bossEncounter?.phase;
    return inSnowArena(adventure.x,adventure.y)&&(phase==='opening'||phase==='battle') ? 'snowBoss' : 'snowExplore';
  }
  if(adventure.floor===3){
    const phase=adventure.snapshot.bossEncounter?.phase;
    return inMagmaArena(adventure.x,adventure.y)&&(phase==='opening'||phase==='battle')?'magmaBoss':'magmaExplore';
  }
  if(adventure.floor===4){
    const phase=adventure.snapshot.bossEncounter?.phase;
    return inStormArena(adventure.x,adventure.y)&&(phase==='opening'||phase==='battle')?'stormBoss':'stormExplore';
  }
  if(adventure.floor===5){
    const phase=adventure.snapshot.bossEncounter?.phase;
    return inDarkArena(adventure.x,adventure.y)&&(phase==='opening'||phase==='battle')?'darkBoss':'darkExplore';
  }
  if(isElementalFloor(adventure.floor)){
    const phase=adventure.snapshot.bossEncounter?.phase;
    const arena=inElementalArena(adventure.floor,adventure.x,adventure.y)&&(phase==='opening'||phase==='battle');
    const track=adventure.floor-7;
    return arena?(['stormBoss','boss','snowBoss','magmaBoss'] as const)[track]
                :(['stormExplore','floor01','snowExplore','magmaExplore'] as const)[track];
  }
  if(adventure.floor===6){
    const phase=adventure.snapshot.bossEncounter?.phase;
    return inSakuraArena(adventure.x,adventure.y)&&(phase==='opening'||phase==='battle')?'boss':'floor01';
  }
  if(adventure.status!=='active'||adventure.snapshot.stairs)return 'floor01';
  if(adventure.snapshot.bossEncounter&&!['opening','battle'].includes(adventure.snapshot.bossEncounter.phase))return 'floor01';
  if(adventure.snapshot.bossEncounter?.phase==='opening'&&adventureAreaAt(adventure.x,adventure.y)?.id==='boss')return 'boss';
  const area=adventure.floor===1?adventureAreaAt(adventure.x,adventure.y):undefined;
  const fighting=adventure.snapshot.enemies.some(enemy=>{
    if(!enemy.boss||enemy.hp<=0)return false;
    const spawn=ADVENTURE_MONSTERS.find(candidate=>candidate.id===enemy.id);
    const bossArea=adventure.floor===1?adventureAreaAt(spawn?.x??enemy.x,spawn?.y??enemy.y):undefined;
    return bossArea?area?.id===bossArea.id:Math.abs(adventure.x-enemy.x)+Math.abs(adventure.y-enemy.y)<=8;
  });
  return fighting?'boss':'floor01';
}
