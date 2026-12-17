import {moonLook, type MoonInput} from './look';
import type {Dir} from '../../types';
import {outfit, renderActor, clearPaint, type Outfit} from './renderer.js';

// Reuse outstanding decodes during entry and rapid inventory changes. The
// cache retains only a few full looks. Each visible actor owns its current one.
const recent = new Map<string,Promise<Outfit>>();

// Prime at most one cel per idle callback, alternating between visible
// characters. Browsers without idle scheduling paint only on demand.
let scratch:CanvasRenderingContext2D|null=null;
function warmStrike(suit:Outfit,dir:Dir,phase:number){
  if(!scratch){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=320;
    scratch=canvas.getContext('2d',{willReadFrequently:true});
    if(!scratch)return;
  }
  scratch.clearRect(0,0,320,320);
  renderActor(scratch,160,204,104,suit,dir,'attack',phase,0,true);
}
const phases=[.02,.51,.34,.12,.61,.74,.89,.24];
const queue=new Map<Outfit,{dir:Dir;active:()=>boolean;index:number}>();
let idle:number|undefined;
function schedulePaint(){
  if(idle!==undefined||!queue.size)return;
  idle=window.requestIdleCallback(deadline=>{
    idle=undefined;
    const first=queue.entries().next().value;
    if(first&&(deadline.timeRemaining()>2||deadline.didTimeout)){
      const [suit,job]=first;
      queue.delete(suit);
      if(job.active()){
        warmStrike(suit,job.dir,phases[job.index++]);
        if(job.index<phases.length)queue.set(suit,job);
      }
    }
    schedulePaint();
  },{timeout:45});
}
export function queueStrikePaint(suit:Outfit,dir:Dir,active:()=>boolean){
  if(typeof window.requestIdleCallback!=='function'||queue.size>=24)return;
  queue.set(suit,{dir,active,index:0});
  schedulePaint();
}
export function releaseOutfits(){
  queue.clear();
  scratch=null;
  if(idle!==undefined)window.cancelIdleCallback(idle);
  idle=undefined;
  recent.clear();
  clearPaint();
}
export function appearanceKey(look:MoonInput) {
  return [look.gender,look.race,look.hair,look.armor,look.weapon,look.shield,look.necklace,look.boots,look.gloves].join('|');
}
export function prepareOutfit(look:MoonInput, key=appearanceKey(look)){
  const found=recent.get(key);
  if(found)return found;
  const pending=outfit(moonLook(look));
  recent.set(key,pending);
  if(recent.size>4)recent.delete(recent.keys().next().value!);
  pending.catch(()=>{if(recent.get(key)===pending)recent.delete(key);});
  return pending;
}

export async function paintPortrait(look:MoonInput){
  const clothes=await outfit(moonLook(look),true);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=384;
  const g=canvas.getContext('2d')!;
  // The raised lance sits over the head. Frame its full tip in the card,
  // independently of the actor's scale in town and in the dungeon.
  const lance=clothes.weapon.type==='lance';
  renderActor(g,192,lance?347:334,lance?255:269,clothes,'down','idle',0,0,false);
  return canvas;
}
