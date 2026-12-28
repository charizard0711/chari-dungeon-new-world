import {MAX_DUNGEON_FLOOR} from './adventure/deepThemes';
import {bossStage,inStage} from './adventure/stage';
import type {AdventureState} from './adventure/types';

export function escortMoving(a:AdventureState){
 const r=a.snapshot.ramil;
 return a.floor===1&&a.creator&&a.snapshot.bossEncounter?.phase==='waiting'&&r&&'x' in r&&
  (r.castAt!==undefined||Math.abs(r.x-a.x)+Math.abs(r.y-a.y)>2);
}

export function combatSyncInterval(adventure:AdventureState|undefined|null){
 if(!adventure?.inside)return 0;
 if(adventure.railTrip)return 320;
 if(adventure.floor>MAX_DUNGEON_FLOOR)return 480;
 const {snapshot,x,y}=adventure;
 const defense=snapshot.bossEncounter?.nox;
 if(defense&&!defense.done&&bossStage(adventure))return 160;
 if(escortMoving(adventure)||snapshot.telegraphs?.length||snapshot.bossEncounter?.smash&&!snapshot.bossEncounter.smash.applied)return 160;
 const boss=bossStage(adventure);
 const nearby=snapshot.enemies.some(enemy=>
  enemy.hp>0&&(adventure.floor>=3||inStage(boss,enemy.x,enemy.y))&&Math.abs(enemy.x-x)+Math.abs(enemy.y-y)<=10
 );
 return nearby?160:480;
}

export function worldSyncInterval(inDungeon:boolean,elapsedSinceAction:number){
 if(inDungeon)return 3000;
 return elapsedSinceAction<8000?800:1200;
}

/** Compare server stamps only. Metadata can arrive without advancing simulation. */
export function needsCombatRefresh(adventure:AdventureState|undefined|null,serverNow:number){
 if(!adventure?.inside||adventure.floor!==1||adventure.railTrip||
   adventure.snapshot.bossEncounter?.phase==='opening')return false;
 const stamp=adventure.snapshot.realtimeAt;
 return combatSyncInterval(adventure)===160&&(!stamp||serverNow-stamp>=950);
}
