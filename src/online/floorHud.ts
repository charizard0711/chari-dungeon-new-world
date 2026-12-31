import {floorBadge} from './adventure/floorLabels';
import {panelIcons} from './adventure/effectPanels';
import {getSpiritEgg} from './spiritEggs';
import {GAME_W,GAME_H,MAP_X,MAP_Y,MAP_H,IS_MOBILE} from '../layout';
import type {WorldState} from './worldApi';
import './floorHud.css';

export const floorItemEffects:Record<string,string>={
 potion:'自分のHPを回復',skill_drink:'武器・共通・パネルの全スキルのクールダウンを即座にリセット。',
 warp:'いまいる階層の入口へ戻る',invis:'10秒間透明になる。攻撃すると解除',
 mystery_bread:'同じ部屋・同じ階層の全員を全回復し、2分間無敵にする',
 dynamite:'近くの雑魚を倒す。近衛に最大HPの30%、ボスに10%のダメージ',
};

export function attachFloorTooltip(button:HTMLButtonElement,text:string,tooltip:HTMLElement){
 const initialized=button.dataset.floorTooltip!==undefined;
 button.dataset.floorTooltip=text;
 if(initialized){
  if(!tooltip.hidden&&button.matches(':hover, :focus'))tooltip.textContent=text;
  return;
 }
 const show=()=>{
  const rect=button.getBoundingClientRect();
  tooltip.textContent=button.dataset.floorTooltip??'';tooltip.hidden=false;
  const left=Math.max(6,Math.min(rect.left+rect.width/2-tooltip.offsetWidth/2,innerWidth-tooltip.offsetWidth-6));
  tooltip.style.left=left+'px';
  tooltip.style.top=Math.max(6,rect.top-tooltip.offsetHeight-8)+'px';
 };
 button.addEventListener('pointerenter',show);
 button.addEventListener('focus',show);
 for(const event of ['pointerleave','blur','pointerdown'])button.addEventListener(event,()=>{tooltip.hidden=true;});
 button.setAttribute('aria-describedby',tooltip.id);
}

export function mountFloorRoster(canvas:HTMLCanvasElement,inspect:(id:string)=>void){
 const root=document.createElement('section');
 root.className='zero-floor-roster';
 root.setAttribute('aria-label','同じ部屋の冒険者');
 root.hidden=true;
 document.body.append(root);
 const fit=()=>{
  const r=canvas.getBoundingClientRect();
  root.style.left=r.left+(MAP_X+7)*r.width/GAME_W+'px';
  root.style.top=r.top+(MAP_Y+(IS_MOBILE?34:66))*r.height/GAME_H+'px';
  root.style.maxHeight=Math.min(MAP_H-50,IS_MOBILE?140:310)+'px';
  root.style.transform=`scale(${r.width/GAME_W},${r.height/GAME_H})`;
 };
 const resize=new ResizeObserver(fit);
 resize.observe(canvas);window.addEventListener('resize',fit);window.addEventListener('scroll',fit);fit();
 let signature='',previous:WorldState|undefined,refreshAt=0;
 return {
  update(state:WorldState,hide:boolean){
   const rows=state.adventure?.inside?state.roomRoster:undefined;
   const a=state.adventure,own=state.active?.id;
   if(hide||!rows?.length||!a||!own){root.hidden=true;previous=undefined;return;}
   const time=performance.now();
   if(previous===state&&time<refreshAt)return;
   previous=state;refreshAt=time+500;
   const now=(state.serverTime??Date.now())+(time-(state.clockReceivedAt??time));
   const members=rows.filter(r=>r.id!==own);
   root.hidden=!members.length;
   const urls=panelIcons.get(canvas);
   const effects=members.map(row=>{
    const icons:[string,string,string?][]=[];
    const add=(label:string,symbol:string,url?:string)=>icons.push([label,symbol,url]);
    for(const el of row.eggBuffs?.split(',')??[]){const egg=getSpiritEgg(el);
    if(egg)add(egg.name,'◆',egg.asset);}
    if((row.invulnerableUntil??0)>now)add('無敵','✦');
    if((row.invisibleUntil??0)>now)add('透明','◌');
    const s=a.snapshot,id=row.id;
    if(row.floor===a.floor){
     if((s.fountainBuffs?.[id]??1)>1)add('泉の祝福','♨');
     if((s.speedPanelUntil?.[id]??0)>now)add('移動速度アップ','»',urls?.speed_up);
     if((s.lightTurns?.[id]??0)>0)add('光','☀');
     if((s.panelParalysis?.[id]??0)>0)add('麻痺','ϟ',urls?.paralysis);
     const buffs=s.panelBuffs?.[id];
     for(const [key,label] of Object.entries({attack_up:'攻撃アップ',defense_up:'防御アップ',attack_down:'攻撃ダウン',defense_down:'防御ダウン'}))
      if(buffs?.[key])add(label,key.endsWith('up')?'↑':'↓',urls?.[key]);
    }
    return icons;
   });
   const next=JSON.stringify([a.floor,members,effects.map(list=>list.map(([label])=>label))]);
   if(next===signature)return;
   signature=next;
   root.replaceChildren();
   for(const [index,row] of members.entries()){
    const b=document.createElement('button'),name=document.createElement('span'),hp=document.createElement('progress');
    b.type='button';
    name.textContent=row.name+(row.floor===state.adventure?.floor?'':` · ${floorBadge(row.floor)}`);
    if(Number.isFinite(row.hpMax)&&row.hpMax>0&&Number.isFinite(row.hp)){
     hp.max=row.hpMax;hp.value=Math.max(0,row.hp);
     hp.setAttribute('aria-label',`HP ${row.hp} / ${row.hpMax}`);
    }else{
     hp.hidden=true;
    }
    b.append(name,hp);
    if(effects[index].length){
     const line=document.createElement('div');line.className='ally-buffs';
     for(const [label,symbol,url] of effects[index]){
      const icon=document.createElement('i');icon.title=label;icon.setAttribute('aria-label',label);
      if(url){const img=document.createElement('img');img.alt='';img.src=url;icon.append(img);}else icon.textContent=symbol;
      line.append(icon);
     }
     b.append(line);
    }
    b.onclick=()=>inspect(row.id);root.append(b);
   }
  },
  destroy(){resize.disconnect();window.removeEventListener('resize',fit);window.removeEventListener('scroll',fit);root.remove();},
 };
}
