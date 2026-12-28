import {inBossRoom} from './stage';
import {isElementalFloor,inElementalArena} from './elementalLayout';
import {FLOOR_BGM, type BgmName} from '../../audio/config';
import type {AdventureState} from './types';
import {inSnowArena} from './snowLayout';
import {inMagmaArena} from './magmaLayout';
import {inStormArena} from './stormLayout';
import {inDarkArena} from './darkLayout';
import {inSakuraArena} from './sakuraLayout';
import {adventureAreaAt, ADVENTURE_MONSTERS} from './layout';

const localArenas: Readonly<Record<number,(x:number,y:number)=>boolean>> = {
  2:inSnowArena, 3:inMagmaArena, 4:inStormArena, 5:inDarkArena, 6:inSakuraArena
};

/** Bosses and the Nox encounter have dedicated tracks. */
export function adventureBgm(adventure?:AdventureState|null):BgmName {
  if(!adventure?.inside)return 'town';
  const {floor,x,y}=adventure;
  const n=adventure.snapshot.bossEncounter?.nox;
  if(floor===1&&n&&!n.done&&inBossRoom(x,y)&&
     (adventure.snapshot.realtimeAt??0)>=n.start-15000)return 'darkBoss';
  const tracks=FLOOR_BGM[floor];
  if(tracks){
    const phase=adventure.snapshot.bossEncounter?.phase;
    if(phase!=='opening'&&phase!=='battle')return tracks.explore;
    const local=isElementalFloor(floor)?inElementalArena(floor,x,y):localArenas[floor]?.(x,y);
    return local?tracks.boss:tracks.explore;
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
