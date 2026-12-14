import './wingHud.css';

export function wingHud(parent:HTMLElement){
 const shell=document.createElement('div');
 shell.className='wing-hud';
 shell.innerHTML=`
 <div class="wing-status compact">
   <div class="wing-plate"></div>
   <div class="wing-level">LV<b></b></div>
   <span class="wing-name"></span>
   <div class="wing-life"><i></i></div><strong></strong>
   <small></small><div class="wing-exp"><i></i></div>
 </div>
 <div class="combat-readout">${['⚔ 攻撃','⛨ 防御','➶ 攻速','➤ 移速'].map(label=>'<div>'+label+'<b></b></div>').join('')}</div>
 <div class="wing-edge field-edge"></div><div class="wing-edge equipment-edge"></div><div class="wing-edge map-edge"></div>
 <div class="wing-edge skills-edge"></div><div class="wing-edge shortcuts-edge"></div>`;
 parent.prepend(shell);
 const bar=shell.querySelector<HTMLElement>('.wing-status')!,hp=bar.querySelector('strong')!,xp=bar.querySelector('small')!;
 const name=bar.querySelector('span')!,level=bar.querySelector('b')!;
 const stats=shell.querySelectorAll('.combat-readout b');
 let previous='';
 return (p:any,attack:number,step:number,dungeon:boolean)=>{
  const key=[p.name,p.level,p.hp,p.hpMax,p.exp,p.expNext,p.atkMin,p.atkMax,p.def,attack,step,dungeon].join('|');
  if(key===previous)return;
  previous=key;
  const life=Math.max(0,Math.min(1,p.hp/Math.max(1,p.hpMax)));
  bar.style.setProperty('--life',life*100+'%');
  bar.style.setProperty('--xp',Math.min(100,100*p.exp/Math.max(1,p.expNext))+'%');
  bar.classList.toggle('wounded',life<=.2);

  hp.textContent=p.hp+' / '+p.hpMax;
  hp.style.fontSize=hp.textContent.length>9?'14px':'17px';
  const progress=p.exp+' / '+p.expNext;
  xp.title='EXP '+progress;
  xp.textContent=progress.length>12?Math.floor(p.exp/p.expNext*100)+'%':progress.length>9?progress:'EXP '+progress;
  xp.style.fontSize=progress.length>=9?'11px':'';
  name.textContent=p.name;level.textContent=p.level;
  [p.atkMin+'–'+p.atkMax,String(p.def),(1000/attack).toFixed(1)+'/s',(1000/step).toFixed(1)+'/s'].forEach((v,i)=>stats[i].textContent=v);
 };
}
