import {escortMoving} from './syncCadence';
import type {WorldState} from './worldApi';

// Full snapshots list visible players; room frames include allies on other floors.
export function soloRoom(state:WorldState){
 const id=state.active?.id,roster=state.roomRoster;
 return !!id&&!!state.adventure?.inside&&roster?.length===1&&roster[0].id===id&&
  state.players.length===1&&state.players[0].character_id===id;
}

export function quietSolo(state:WorldState){
 const a=state.adventure;
 const defense=a?.snapshot.bossEncounter?.nox;
 if(!a||defense&&!defense.done||!soloRoom(state)||escortMoving(a)||a.railTrip||a.snapshot.telegraphs?.length||
    a.snapshot.bossEncounter?.smash&&!a.snapshot.bossEncounter.smash.applied)return false;
 return !a.snapshot.enemies.some(e=>e.hp>0&&Math.abs(e.x-a.x)+Math.abs(e.y-a.y)<=12);
}

// Visual displacement in pixels only. Never change the tile used for loot, combat or collisions.
export function previewStep(distance:number,dt:number,tile:number,stepMs:number,solo:boolean){
 const cap=tile*(solo ? .88 : .2);
 if(distance>cap)return Math.max(cap,distance-tile*dt/100);
 return Math.min(cap,Math.max(0,distance)+tile*Math.min(40,dt)/stepMs);
}

export function routeDuration(ms:number,remaining:number,tile:number,queued:number){
 // Shorten only confirmed catch-up animations. Input cadence remains server limited.
 return Math.max(20,ms*Math.min(1,remaining/tile)/(1+Math.min(2,queued)*.32));
}

export function enemyLead(age:number,interval:number){
 // At most a fraction of a tile; settle if the next step never arrives.
 if(age<=0||age>=interval)return 0;
 return .14*Math.sin(Math.PI*age/interval);
}
