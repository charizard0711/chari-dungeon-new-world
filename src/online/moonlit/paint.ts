import {portraitMist} from '../celestialAura';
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

export async function paintPortrait(look:MoonInput,charged=false){
  const clothes=await prepareOutfit(look);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=384;
  const g=canvas.getContext('2d')!;
  const lance=clothes.weapon.type==='lance';
  const feet=lance?347:334,size=lance?255:269;
  let mist:Awaited<ReturnType<typeof portraitMist>>|undefined;
  const animate=!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const moving=clothes.mantleGrade==='SSS'||charged||clothes.weapon.grade==='SSS';
  const fade=g.createLinearGradient(0,0,0,64);
  fade.addColorStop(0,'black');
  fade.addColorStop(1,'transparent');
  function layer(ms:number,front:boolean){
    if(!mist)return;
    g.save();
    g.translate(192,feet);
    g.scale(size/57.6,size/57.6);
    mist(g,ms,front);
    g.restore();
  }
  function draw(ms:number){
    g.clearRect(0,0,384,384);
    layer(ms,false);
    if(mist){
      g.save();
      // Erase only at the top edge. destination-in also cleared the aura below the strip.
      g.globalCompositeOperation='destination-out';
      g.fillStyle=fade;
      g.fillRect(0,0,384,64);
      g.restore();
    }
    renderActor(g,192,feet,size,clothes,'down','idle',0,ms,false,charged);
    layer(ms,true);
  }
  let last=0,scheduled=false;
  function tick(ms:number){
    if(!canvas.isConnected)return;
    if(ms-last>=(clothes.mantleGrade==='SSS'?40:75)){draw(ms);last=ms;}
    requestAnimationFrame(tick);
  }
  function start(){
    if(animate&&!scheduled){scheduled=true;requestAnimationFrame(tick);}
  }
  draw(0);
  if(moving)start();
  if(clothes.auraColor)void portraitMist(clothes.auraColor).then(layer=>{
    mist=layer;draw(0);start();
  }).catch(()=>{/* A missing effect must not hide the equipped character. */});
  return canvas;
}
