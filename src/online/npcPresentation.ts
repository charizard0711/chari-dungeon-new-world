export const NPC_DIRECTION_FRAME={down:0,left:1,right:2,up:3} as const;
export const NPC_IDLE_INTERVAL=1000/24;

export function npcIdlePose(time:number,seed:number){
 const breath=(1-Math.cos(time*.0021+seed))/2;
 return {y:-breath*.45,scaleY:1+breath*.025,angle:Math.sin(time*.0011+seed)*.9};
}
