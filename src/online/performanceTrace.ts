import type Phaser from 'phaser';
import {recentRequestTimings} from './requestTiming';

const key='zero.performance.v1';
const actions=new Set(['poll','combat_pulse','dungeon_walk','move','attack','online_town_walk','online_town_live','online_town_metadata','side_event']);

/** Bounded local diagnostics. No accounts, coordinates, chat, inventory or network upload. */
export function mountPerformanceTrace(scene:Phaser.Scene){
 const samples:unknown[]=[];
 try{
  const saved=sessionStorage.getItem(key);
  if(saved&&saved.length<20000){
   const parsed=JSON.parse(saved);
   if(Array.isArray(parsed))samples.push(...parsed.slice(-24));
  }
 }catch{}
 let frames=0,elapsed=0,last=performance.now(),slow=0,maxFrame=0,since=Date.now();
 const reset=()=>{
  frames=elapsed=slow=maxFrame=0;
  last=performance.now();
  since=Date.now();
 };
 const update=()=>{
  const now=performance.now(),dt=now-last;
  last=now;
  if(document.hidden)return;
  frames++;
  elapsed+=dt;
  maxFrame=Math.max(maxFrame,dt);
  if(dt>250)slow++;
  if(elapsed<5000)return;
  const s=scene as any,a=s.packet?.adventure,snapshot=a?.snapshot;
  const at=Date.now();
  // Use completions in this window only. Stale spikes must not follow a player into another map.
  const recent=recentRequestTimings().filter(r=>r.at>=since&&r.at<at);
  const requests=recent.filter(r=>r.status!=='deferred').sort((a,b)=>a.ms-b.ms);
  const worst=requests[requests.length-1];
  samples.push({
   ...s.movementKeys?.stats?.(),at,dungeon:!!a?.inside,frameMeanMs:Math.round(elapsed/frames*10)/10,frameMaxMs:Math.round(maxFrame),
   slowFrames:slow,objects:scene.children.length,textures:Object.keys(scene.textures.list).length,
   tweens:scene.tweens.getTweens().length,updateListeners:scene.events.listenerCount('postupdate'),
   enemies:snapshot?.enemies?.length??0,webs:snapshot?.webs?.length??0,
   deferredCount:recent.length-requests.length,requestCount:requests.length,requestP95Ms:requests[Math.ceil(requests.length*.95)-1]?.ms??0,
   requestMaxMs:worst?.ms??0,slowestAction:worst?(actions.has(worst.action)?worst.action:'other'):null,
   requestFailures:requests.filter(r=>r.status!=='ok').length,queuedMoves:s.moveQueue?.length??0,
   pollBusy:!!s.pollBusy,combatBusy:!!s.combatPulseBusy,moveSending:!!s.moveSending,
   heapMB:Math.round(((performance as any).memory?.usedJSHeapSize??0)/1048576)
  });
  if(samples.length>24)samples.shift();
  const value=JSON.stringify(samples);
  scene.game.canvas.dataset.performanceReport=value;
  try{sessionStorage.setItem(key,value);}catch{}
  frames=elapsed=slow=maxFrame=0;
  since=at;
 };
 document.addEventListener('visibilitychange',reset);
 scene.events.on('postupdate',update);
 const destroy=()=>{
  document.removeEventListener('visibilitychange',reset);
  scene.events.off('postupdate',update);
  scene.events.off('shutdown',destroy);
 };
 scene.events.once('shutdown',destroy);
 return {destroy};
}
