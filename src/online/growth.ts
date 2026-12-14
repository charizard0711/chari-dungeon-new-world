import './growth.css';
import type {OnlineCharacter} from './worldApi';

// Keep integer rounding identical to online_xp_needed in the combat RPC.
export function xpNeeded(level:number){
 const n=Math.max(0,Math.trunc(level)-1);
 return 20+4*n+Math.floor(n*n/10);
}
export const growthBudget=(lv:number)=>3*(lv-1)+5*Math.floor(lv/10);
const sum=(points:number[])=>points.reduce((a,b)=>a+b,0);
const rows=[
 ['STR','筋力','攻撃力',.5,'#ff887c'],
 ['DEX','器用さ','攻撃速度',.3,'#ffbe70'],
 ['VIT','体力','最大HP',3,'#72e3ad'],
 ['DEF','防御力','被ダメージ',-.2,'#78cfff'],
 ['INT','知力','武器・卵スキルのダメージ',.7,'#d2acff'],
 ['LUK','幸運','通常攻撃のクリティカル率',.15,'#ffda70'],
] as const;
const effect=(i:number,n:number)=> (rows[i][3]<0?'−':'+')+Number(Math.abs(rows[i][3]*n).toFixed(2))+(i===2?'':i===5?'ポイント':'%');
export function growthButton(root:HTMLElement,open:()=>void){
 const btn=document.createElement('button');
 btn.type='button';btn.className='growth-button';btn.onclick=open;
 btn.innerHTML='ステータス<b></b>';btn.hidden=true;root.append(btn);
 const badge=btn.querySelector('b')!;
 let key='';
 return (c:OnlineCharacter|null|undefined,hide:boolean)=>{
  if(btn.hidden!==hide)btn.hidden=hide;
  if(hide||!c)return;
  const left=growthBudget(c.level??1)-sum(c.growth??[]);
  const next=left+'|'+!!c.growth;
  if(key===next)return;key=next;
  badge.hidden=!c.growth||left<=0;badge.textContent=String(left);
  btn.title='能力の割り振り'+(c.growth?' · 未使用 '+left+'pt':'');
 };
}

export function mountGrowth(body:HTMLElement,c:OnlineCharacter,save:(action:string,payload:Record<string,unknown>)=>Promise<unknown>){
 const lv=c.level??1,budget=growthBudget(lv),previous=c.growth;
 if(!previous){body.textContent='ステータスを取得できません。町に入り直してください。';return;}
 const points=previous.slice();
 body.innerHTML=`<div class="growth-board">
 <div class="growth-top"><strong></strong><span>レベルごとに3pt　10レベルごとに追加で5pt</span><b></b></div>
 <div class="growth-grid"></div>
 <div class="growth-actions"><button type="button">振り直す · 1,000G</button><span role="status"></span><button type="button">変更を戻す</button><button type="button">割り振りを確定</button></div></div>`;
 const title=body.querySelector('strong')!,left=body.querySelector('b')!,grid=body.querySelector('.growth-grid')!;
 title.textContent=c.name+'　Lv.'+lv+'　最大HP +'+(lv-1);
 const [reset,undo,apply]=Array.from(body.querySelectorAll('button'));
 const message=body.querySelector<HTMLElement>('[role=status]')!;
 let busy=false,confirm=false;
 const controls=rows.map(([code,label,desc,,color],i)=>{
  const card=document.createElement('section');
  card.style.setProperty('--tone',color);
  card.innerHTML=`<div><strong>${code}</strong> ${label} <b></b></div><progress max="100"></progress><div>${desc} <em></em></div><small>1pt　${effect(i,1)}</small><nav></nav>`;
  const buttons=[-10,-1,1,10].map(n=>{
   const button=document.createElement('button');
   button.type='button';button.textContent=(n>0?'+':'')+n;
   button.setAttribute('aria-label',code+' '+button.textContent);
   button.onclick=()=>{points[i]+=Math.max(previous[i]-points[i],Math.min(n,100-points[i],budget-sum(points)));confirm=false;refresh();};
   card.querySelector('nav')!.append(button);return button;
  });
  grid.append(card);
  return (available:number)=>{
   card.querySelector('b')!.textContent=points[i]+' / 100';
   card.querySelector('em')!.textContent=effect(i,points[i]);
   card.querySelector('progress')!.value=points[i];
   buttons.forEach((b,j)=>b.disabled=busy||(j<2?points[i]===previous[i]:points[i]>=100||available<=0));
  };
 });
 function refresh(){
  const available=budget-sum(points);
  left.textContent='未使用 '+available+' / '+budget+' pt';
  controls.forEach(fn=>fn(available));
  undo.disabled=apply.disabled=busy||sum(previous!)===sum(points);
  reset.disabled=busy||!sum(previous!)||c.location!=='town'||(c.gold??0)<1000;
  reset.textContent=confirm?'1,000Gで確定':'振り直す · 1,000G';
  message.textContent=busy?'保存中…':confirm?'全能力を初期化します。もう一度押すと確定。':c.location!=='town'?'振り直しは町で可能です。':'各能力の上限は100です。';
 }
 async function submit(action:string){
  if(busy)return;
  busy=true;refresh();
  try{await save(action,{id:c.id,previous,points});}
  catch(e){busy=false;confirm=false;refresh();message.textContent=(e as Error).message;}
 }
 reset.onclick=()=>{if(confirm)void submit('growth_reset');else{confirm=true;refresh();}};
 undo.onclick=()=>{points.splice(0,6,...previous);confirm=false;refresh();};
 apply.onclick=()=>void submit('growth_save');
 refresh();
}
