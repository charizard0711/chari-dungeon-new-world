import {online}from '../api';
import {boundedRequest,recordRequest}from '../requestTiming';
import type {CombatPulse}from './realtimePulse';
export interface MotionReply extends CombatPulse{ack:{sequence:number;accepted:number;stopped:boolean;retryAfterMs:number;route?:{x:number;y:number}[]};}
export async function dungeonWalk(
 payload:{session:string;sequence:number;roomId:string;floor:number;bossWarpRevision?:number;steps:{x:number;y:number}[]},
 shouldPause?:()=>boolean,
):Promise<MotionReply|undefined>{
 if(!online)throw Error('オンラインに接続できません。');
 const client=online,start=performance.now();
 let uncertain=false,misses=0;
 for(;;){
  const attemptStart=performance.now();
  try{
   const {data,error}=await boundedRequest(signal=>client.rpc('online_dungeon_walk',{payload}).abortSignal(signal),2500);
   if(error)throw Error(error.message);
   if(data?.deferred){
    recordRequest('dungeon_walk',performance.now()-attemptStart,'deferred');
    // A busy response rules out writes by this attempt only. A previous timed-out
    // attempt may have committed, so keep recovering its original receipt.
    if(!uncertain&&shouldPause?.())return;
    if(performance.now()-start>4000)throw Error('通信が混み合っています。少し待ってからお試しください。');
    const base=Math.max(80,Math.min(250,Number(data.ack?.retryAfterMs)||120));
    // Retain the same receipt for retries. Stagger clients on persistent contention.
    const delay=misses++===0?base:Math.min(650,base*2**Math.min(3,misses-1)+Math.round(Math.random()*65));
    await new Promise(r=>setTimeout(r,delay));
    if(!uncertain&&shouldPause?.())return;
    continue;
   }
   const received=performance.now();
   recordRequest('dungeon_walk',received-start,'ok');
   return {...data,clockReceivedAt:received,clockLatencyMs:Math.min(250,(received-start)/2)};
  }catch(error){
   const message=(error as Error).message;
   if(!uncertain&&/状態を再確認|fetch|network|lock timeout/i.test(message)){uncertain=true;await new Promise(r=>setTimeout(r,100+Math.round(Math.random()*100)));continue;}
   recordRequest('dungeon_walk',performance.now()-start,'error');
   throw error;
  }
 }
}
