import {GAME_W,GAME_H,IS_MOBILE,MAP_X,MAP_Y,MAP_W,MAP_H} from '../layout';
import './firstSteps.css';
import {getLanguage,translate} from '../i18n';
import {skillName} from './skillNames';

export const lessonSkillName=()=>getLanguage()==='ja'?skillName('longsword','base')??'扇斬り':translate('扇斬り');

export function lessonMessage(text:string){return translate(text).replace('{skill}',lessonSkillName())}

export function mountLessonGuide(gs:any,replay:()=>void){
 const root=document.createElement('section');
 root.className='sanctuary-guide';
 root.innerHTML='<div class="san-focus"></div><button class="san-line" type="button" title="もう一度聞く"><b></b><span aria-live="polite"></span><i>↻</i></button>';
 const focus=root.querySelector<HTMLElement>('.san-focus')!,bar=root.querySelector<HTMLButtonElement>('button')!;
 const step=bar.querySelector('b')!,label=bar.querySelector('span')!;
 bar.onclick=()=>{bar.blur();replay()};
 document.body.append(root);
 let next=0,prev='',inBag=false;
 const canvas=gs.game.canvas as HTMLCanvasElement;
 const find=(s:string)=>document.querySelector<HTMLElement>(s);
 return {destroy(){root.remove()},update(stage:number,message:string,blade:boolean,coat:boolean,skill:'weapon'|'panel'|undefined,facingUp:boolean){
  const mode=gs.hud?.overlayMode, key=[getLanguage(),stage,message,mode,blade,coat,skill,facingUp,gs.skillArmed].join('|');
  if(key===prev&&performance.now()<next)return;
  prev=key;next=performance.now()+75;
  const rect=canvas.getBoundingClientRect(),dx=rect.width/GAME_W,dy=rect.height/GAME_H;
  const bag=mode==='townInventory';
  if(!bag)inBag=false;
  let target:DOMRect|undefined;
  let text=message;
  if(skill&&mode==='none'&&gs.skillArmed){text='上のマスを選ぼう';}
  else if(skill&&mode==='none'){
   const button=find('.town-skill-socket[data-skill-socket="'+skill+'"]');
   if(button?.offsetWidth)target=button.getBoundingClientRect();
   text=skill==='panel'?'F キーか、光っている「回復」を押そう'
    :facingUp?'Q または「{skill}」を押そう':'上を向いて Q で「{skill}」を使おう';
  }else if(stage===3&&mode==='none'){
   text='光っている「持ち物」を開こう';
   target=new DOMRect(rect.left+(IS_MOBILE?12:1044)*dx,rect.top+(IS_MOBILE?802:420)*dy,(IS_MOBILE?42:108)*dx,(IS_MOBILE?32:41)*dy);
  }else if(stage===3&&bag){
   inBag=true;
   const key=blade?'leather':'w_soldier_blade',name=blade?'旅人の革装':'兵士の直剣';
   const item=find('.town-icon-grid [data-item-key="'+key+'"]');
   const equip=find('.town-detail-actions [data-lesson-equip="'+key+'"]');
   if(item?.offsetWidth){
    const use=item.classList.contains('selected')&&equip?.offsetWidth;
    target=(use?equip!:item).getBoundingClientRect();
    text=use?'「装備する」を押そう':'「'+name+'」を選ぼう';
   }else text='「すべて」に戻して、検索条件を解除しよう';
  }else if(stage===4&&bag&&inBag){
   text='装備完了！　持ち物を閉じて進もう';
   target=find('[data-lesson-close]')?.getBoundingClientRect();
  }
  root.hidden=gs.busy||!mode||mode!=='none'&&!target&&!(stage===3&&bag);
  if(root.hidden)return;
  focus.hidden=!target;
  if(target)Object.assign(focus.style,{left:target.left-3+'px',top:target.top-3+'px',width:target.width+6+'px',height:target.height+6+'px'});
  const center=rect.left+(MAP_X+MAP_W/2)*dx;
  const top=bag?rect.top+rect.height*.48:rect.top+(MAP_Y+MAP_H-37)*dy;
  Object.assign(bar.style,{left:center+'px',top:top+'px',fontSize:Math.max(13,Math.min(23,17*dx))+'px',maxWidth:MAP_W*dx-14+'px'});
  bar.title=translate('もう一度聞く');text=lessonMessage(text);if(label.textContent!==text)label.textContent=text;
  const number=stage===4&&bag&&inBag?4:stage+1;
  const count=stage===8?'完了':String(number).padStart(2,'0')+' / 08';
  const speaker=translate('ラミル')+'　'+count;if(step.textContent!==speaker)step.textContent=speaker;
 }};
}
