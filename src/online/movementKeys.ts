import {isTextEntry} from './textInput';
const DIRECTIONS:Record<string,string>={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down'};
/** DOM key state survives Phaser modal capture changes; typing never moves the player. */
export function installMovementKeys(scene:any){
 const pressed=new Map<string,string>(),doc=scene.game.canvas.ownerDocument as Document;
 // Keep just the latest edge through a step cooldown, never replay a held key.
 let edge:string|null=null,at=0,lag=0,samples=0;
 const clear=()=>{pressed.clear();edge=null};
 const direction=()=>{let last:string|null=null;for(const d of pressed.values())last=d;return last};
 // Yield background reads for the first few frames only, even if a wall blocks movement.
 const pending=()=>edge!==null&&performance.now()-at<=50;
 const take=(backedUp=false)=>{
  if(backedUp)return null;
  const elapsed=performance.now()-at;
  const tap=edge&&elapsed<=185?edge:null;
  edge=null;
  if(tap){lag=Math.max(lag,elapsed);samples++}
  return tap??direction();
 };
 const stats=()=>{const result={keyWaitMaxMs:Math.round(lag),keySamples:samples};lag=samples=0;return result};
 const down=(e:KeyboardEvent)=>{
  const d=DIRECTIONS[e.code];
  if(!d||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||isTextEntry(e.target as Element)||
     !scene.scene.isActive()||scene.hud?.overlayMode!=='none')return;
  e.preventDefault();
  if(e.repeat||pressed.has(e.code))return;
  pressed.set(e.code,d);edge=d;at=performance.now();
 };
 const up=(e:KeyboardEvent)=>pressed.delete(e.code);
 const focus=()=>{if(isTextEntry(doc.activeElement))clear();};
 doc.addEventListener('keydown',down);doc.addEventListener('keyup',up);doc.addEventListener('focusin',focus);window.addEventListener('blur',clear);doc.addEventListener('visibilitychange',clear);
 return {direction,pending,fresh:()=>edge!==null&&performance.now()-at<=185,take,stats,clear,destroy(){clear();doc.removeEventListener('keydown',down);doc.removeEventListener('keyup',up);doc.removeEventListener('focusin',focus);window.removeEventListener('blur',clear);doc.removeEventListener('visibilitychange',clear);}};
}
