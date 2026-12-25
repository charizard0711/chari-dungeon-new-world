import './growth.css';
import type {OnlineCharacter} from './worldApi';

// Keep integer rounding identical to online_xp_needed in the combat RPC.
export function xpNeeded(level:number){
 const n=Math.max(0,Math.trunc(level)-1);
 return 10*(220+4*n+Math.floor(n*n/10));
}
export const growthBudget=(lv:number)=>3*(lv-1)+5*Math.floor(lv/10);
const sum=(points:number[])=>points.reduce((a,b)=>a+b,0);
const rows=[
 ['STR','筋力','攻撃力',.5,'#ff887c'],
 ['DEX','器用さ','攻撃速度',1.6,'#ffbe70'],
 ['VIT','体力','最大HP',3,'#72e3ad'],
 ['DEF','防御力','被ダメージ',-.2,'#78cfff'],
 ['INT','知力','武器スキル威力',.7,'#d2acff'],
 ['LUK','幸運','通常クリティカル率',.15,'#ffda70'],
 ['AGI','敏捷','移動速度',.2,'#79deff'],
] as const;
const effect=(i:number,n:number)=> n===0?(i===2?'0':'0%'): (rows[i][3]<0?'−':'+')+Number(Math.abs(rows[i][3]*n).toFixed(2))+(i===2?'':i===5?'pt':'%');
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
 <div class="growth-top"><strong></strong> Lv.${lv} <small>最大HP +${lv-1}</small><span title="レベルごとに3pt、10レベルごとに追加5pt">残り <b></b> pt <small>/ ${budget}</small></span></div>
 <div class="growth-units">能力値　／　各上限 100<span>振り分け単位</span><button type="button" aria-pressed="true">1 pt</button><button type="button" aria-pressed="false">10 pt</button></div>
 <div class="growth-grid"></div>
 <div class="growth-actions"><button type="button">振り直す · 1,000G</button><span role="status"></span><button type="button">元に戻す</button><button type="button">振り分け確定</button></div></div>`;
 const title=body.querySelector('strong')!,left=body.querySelector('b')!,grid=body.querySelector('.growth-grid')!;
 title.textContent=c.name+' · '+(c.gear.rank??'F');
 let unit=1;
 const icons=['M3 21l5-5m-4-4 8 8m-5-5L18 3h3v4L10 18','M3 11 12 2m-7 14L18 3m-9 17L21 8m-6 13 6-6M13 3h6v6','M12 21 3 12C-2 4 7 0 12 7 17 0 26 4 21 12L12 21M3 12h6l2-3 2 6 2-3h6','M12 2 3 6v5q0 7 9 11 9-4 9-11V6L12 2v16M7 10h10','M3 8 8 3h8l5 5-9 14L3 8h18M12 3 8 8l4 14 4-14-4-5','M12 12C-2 14 3 2 8 5Q12 0 12 12C10-2 22 3 19 8Q24 12 12 12C26 10 21 22 16 19Q12 24 12 12L4 21'];
 const units=Array.from(body.querySelectorAll('.growth-units button'));
 units.forEach((b,i)=>b.addEventListener('click',()=>{unit=i?10:1;units.forEach(u=>u.setAttribute('aria-pressed',String(b===u)));refresh()}));
 const [reset,undo,apply]=Array.from(body.querySelectorAll<HTMLButtonElement>('.growth-actions button'));
 const message=body.querySelector<HTMLElement>('[role=status]')!;
 let busy=false,confirm=false;
 icons.push("M2 6h10l-3-3m-5 8h13l-3-3M6 16h16l-5 5");
 const controls=rows.slice(0,previous.length).map(([code,label,desc,,color],i)=>{
  const card=document.createElement('section');
  if(i===5)card.title='LUK +1 · DROP +0.05%';
  if(i===4)card.title='INT +1 · HEAL +2';
  card.style.setProperty('--tone',color);
  card.innerHTML=`<div><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}"/></svg><strong>${code}</strong>${label}</div><progress aria-label="${label}" max="100"></progress><div><b></b><small> /100</small></div><div>${desc} <em></em></div><nav></nav>`;
  const buttons=[-1,1].map(n=>{
   const button=document.createElement('button');
   button.type='button';button.textContent=n>0?'＋':'−';
   button.setAttribute('aria-label',code+' '+button.textContent);
   button.onclick=()=>{points[i]+=Math.max(previous[i]-points[i],Math.min(n*unit,100-points[i],budget-sum(points)));confirm=false;refresh();};
   card.querySelector('nav')!.append(button);return button;
  });
  grid.append(card);
  return (available:number)=>{
   card.querySelector('b')!.textContent=String(points[i]);
   card.querySelector('em')!.textContent=effect(i,points[i]);
   card.querySelector('progress')!.value=points[i];
   buttons.forEach((b,j)=>b.disabled=busy||(j===0?points[i]===previous[i]:points[i]>=100||available<=0));
  };
 });
 function refresh(){
  const available=budget-sum(points);
  left.textContent=String(available);
  controls.forEach(fn=>fn(available));
  undo.disabled=apply.disabled=busy||sum(previous!)===sum(points);
  reset.disabled=busy||!sum(previous!)||c.location!=='town'||(c.gold??0)<1000;
  reset.textContent=confirm?'1,000Gで確定':'↻ 振り直し　1,000 G';
  message.textContent=busy?'保存中…':confirm?'全能力を初期化します。もう一度押すと確定。':c.location!=='town'?'振り直しは町で可能です。':'';
 }
 async function submit(action:string){
  if(busy)return;
  busy=true;refresh();
  try{await save(action,{id:c.id,previous,points});}
  catch(e){busy=false;confirm=false;refresh();message.textContent=(e as Error).message;}
 }
 reset.onclick=()=>{if(confirm)void submit('growth_reset');else{confirm=true;refresh();}};
 undo.onclick=()=>{points.splice(0,points.length,...previous);confirm=false;refresh();};
 apply.onclick=()=>void submit('growth_save');
 refresh();
}
