import {GAME_W,GAME_H,MAP_X,MAP_W,MAP_Y,MAP_H} from '../layout';
import {translate} from '../i18n';
import './mapMessages.css';

type Kind='speech'|'gain'|'hint'|'travel'|'turn';
const layers=new WeakMap<object,ReturnType<typeof mount>>();
export function mapMessages(scene:any){
 let layer=layers.get(scene);
 if(!layer){layer=mount(scene);layers.set(scene,layer)}
 return layer;
}
function mount(scene:any){
 const root=document.createElement('div'),canvas=scene.game.canvas as HTMLCanvasElement;
 root.className='map-messages';root.setAttribute('aria-live','polite');
 document.body.append(root);
 const fit=()=>{
  const r=canvas.getBoundingClientRect(),sx=r.width/GAME_W,sy=r.height/GAME_H;
  root.style.left=Math.round(r.left+(MAP_X+10)*sx)+'px';
  root.style.width=Math.round((MAP_W-20)*sx)+'px';
  root.style.bottom=Math.round(innerHeight-r.top-(MAP_Y+MAP_H-16)*sy)+'px';
  root.style.fontSize=Math.round(Math.max(14,Math.min(22,17*sx)))+'px';
 };
 const resize=new ResizeObserver(fit);resize.observe(canvas);fit();
 window.addEventListener('resize',fit);window.addEventListener('scroll',fit);
 const slots=new Map<Kind,{el:HTMLDivElement;timer?:number;last?:string}>();
 for(const kind of ['turn','travel','hint','gain','speech'] as const){
  const el=document.createElement('div');el.className='map-line '+kind;
  el.hidden=true;
  el.addEventListener('transitionend',event=>{
   if(event.propertyName==='opacity'&&!el.classList.contains('shown'))el.hidden=true;
  });
  slots.set(kind,{el});root.append(el);
 }
 function clear(kind:Kind){
  const slot=slots.get(kind)!;if(!slot.last)return;clearTimeout(slot.timer);slot.last=undefined;
  slot.el.classList.remove('shown');
 }
 function show(kind:Kind,text:string,color:string,ms:number,credit='',items?:{label:string;image?:HTMLImageElement}[]){
  const slot=slots.get(kind)!,el=slot.el;
  if(!text){if(slot.last)clear(kind);return}
  if(kind!=='gain'&&kind!=='speech'&&slot.last===text)return;
  clearTimeout(slot.timer);slot.last=text;el.style.color=color;
  if(items?.length){
   if(!el.classList.contains('shown')||!el.querySelector('.village-gain'))el.replaceChildren();
   for(const {label,image} of items){
    const part=document.createElement('span');part.className='village-gain';
    if(image?.src){image.onerror=()=>image.remove();part.append(image)}
    part.append(document.createTextNode(label));el.append(part);
    if(el.childElementCount>4)el.firstElementChild?.remove();
   }
  }else el.textContent=translate(text);
  if(credit){const by=document.createElement('small');by.textContent=credit;el.append(by)}
  if(el.hidden){el.hidden=false;void el.offsetWidth}
  el.classList.add('shown');
  if(ms)slot.timer=window.setTimeout(()=>el.classList.remove('shown'),ms);
 }
 scene.events.once('shutdown',()=>{
  for(const kind of slots.keys())clear(kind);
  resize.disconnect();window.removeEventListener('resize',fit);window.removeEventListener('scroll',fit);
  root.remove();layers.delete(scene);
 });
 return {show,clear};
}
