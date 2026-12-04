export type ActorFall={kind:'death'|'knockback';at:number;side:-1|1};
type PaintedFrame='hurt'|'down';

export const ACTOR_FALL_DURATION={death:850,knockback:760} as const;

interface FallKeyframe {
 from:number;
 frame:number;
 fallback:PaintedFrame;
 drift:number;
 shadowWidth:number;
}

const KNOCKBACK:readonly FallKeyframe[]=[
 {from:0,frame:0,fallback:'hurt',drift:0,shadowWidth:1},
 {from:84,frame:1,fallback:'hurt',drift:2,shadowWidth:1.13},
 {from:165,frame:2,fallback:'down',drift:4,shadowWidth:1.36},
 {from:490,frame:3,fallback:'hurt',drift:1,shadowWidth:1.12},
];

const DEATH:readonly FallKeyframe[]=[
 {from:0,frame:4,fallback:'hurt',drift:0,shadowWidth:1},
 {from:96,frame:5,fallback:'hurt',drift:2,shadowWidth:1.16},
 {from:198,frame:6,fallback:'down',drift:4,shadowWidth:1.46},
 {from:320,frame:7,fallback:'down',drift:6,shadowWidth:1.74},
];

/** Swap painted poses while the authoritative knockback moves the actor anchor. */
export function actorFallPose(fall:ActorFall,time:number) {
 const age=Math.max(0,time-fall.at);
 const phases=fall.kind==='death'?DEATH:KNOCKBACK;
 const keyframe=age>=phases[3].from?phases[3]:age>=phases[2].from?phases[2]:age>=phases[1].from?phases[1]:phases[0];
 return {frame:keyframe.frame,fallback:keyframe.fallback,x:fall.side*keyframe.drift,shadowWidth:keyframe.shadowWidth};
}
