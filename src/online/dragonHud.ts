import './dragonHud.css';

export function dragonHud(parent:HTMLElement){
 const shell=document.createElement('div');
 shell.className='dragon-hud';
 shell.innerHTML=`
 <div class="ruby">
   <div class="empty-ruby"></div><strong></strong>
   <svg viewBox="0 0 1784 864" aria-hidden="true">
    <path d="M858 499 Q1060 472 1238 566" fill="none" stroke="#ffbb46" stroke-width="21" stroke-linecap="round" pathLength="1"/>
   </svg>
   <small></small><div class="seal"><span></span><b></b></div>
 </div>
 <div class="combat-readout">${['⚔ 攻撃','⛨ 防御','➶ 攻速','➤ 移速'].map(label=>'<div>'+label+'<b></b></div>').join('')}</div>
 <div class="dragon-border"></div><div class="dragon-equipment"></div><div class="dragon-map"></div>
 <div class="dragon-skills"></div><div class="dragon-shortcuts"></div>`;
 parent.prepend(shell);
 const orb=shell.querySelector<HTMLElement>('.ruby')!,hp=orb.querySelector('strong')!,xp=orb.querySelector('small')!;
 const name=orb.querySelector('span')!,level=orb.querySelector('b')!,arc=orb.querySelector('path')!;
 const stats=shell.querySelectorAll('.combat-readout b');
 let previous='';
 return (p:any,attack:number,step:number)=>{
  const key=[p.name,p.level,p.hp,p.hpMax,p.exp,p.expNext,p.atkMin,p.atkMax,p.def,attack,step].join('|');
  if(key===previous)return;
  previous=key;
  const life=Math.max(0,Math.min(1,p.hp/Math.max(1,p.hpMax)));
  orb.style.setProperty('--remaining',life*100+'%');
  orb.classList.toggle('wounded',life<=.2);
  hp.textContent=p.hp+'/'+p.hpMax;
  hp.style.fontSize=hp.textContent.length>7?'16px':'21px';
  xp.textContent='EXP '+p.exp+' / '+p.expNext;
  arc.style.visibility=p.exp?'visible':'hidden';
  arc.style.strokeDasharray=Math.max(0,Math.min(1,p.exp/Math.max(1,p.expNext)))+' 1';
  name.textContent=p.name;level.textContent='Lv.'+p.level;
  [p.atkMin+'–'+p.atkMax,String(p.def),(1000/attack).toFixed(1)+'/s',(1000/step).toFixed(1)+'/s'].forEach((v,i)=>stats[i].textContent=v);
 };
}
