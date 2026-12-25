import {skillPortrait} from './skillPortrait';
import {gear,iconURL} from './moonlit/gear.js';
import {WEAPON_DEFS} from '../data';
import {arcadiaArt} from '../astralWeapons';
import {weaponSkill} from '../weaponSkills';
import {translate as tr} from '../i18n';
import type {EquipmentInstance, OnlineCharacter} from './worldApi';
import './mastery.css';

export interface Mastery {xp:number;wake:number;bar:string[];traits:string[];roll:string[];legacy?:string}
type Weapon=EquipmentInstance & {master:Mastery};
export const sockets=['Q','E','R','F','X'];
const ultimate:Record<string,string>={hammer:'天墜震砕',greatsword:'断界',longsword:'聖輪',lance:'天穿',dual_sword:'双星乱舞',twin_daggers:'幻影葬',bow:'鳳凰雨',handgun:'流星弾',katana:'月華一閃',dagger:'夜葬'};
const details:Record<string,[string,string]>={
 heal:['ラミルのヒール','6マス以内でHP割合が最低の味方を回復（自分含む）'],
 force:['剛力','ATK +4'],guard:['鉄壁','DEF +5'],grace:['慈愛','HP +30% · HEAL'],prism:['虹彩','ATK +6'],
 burst:['衝波','周囲 1 · 85%'],line:['閃光','直線 4 · 110%'],nova:['星環','周囲 2 · 130%'],pierce:['天撃','直線 7 · 145%'],
 drain:['吸命','与ダメージの20%を吸収'],surge:['烈火','190%'],starfall:['星降り','周囲 3 · 200%'],eclipse:['皆既月蝕','周囲 3 · 250%']
};
const passive=(key:string)=>['force','guard','grace','prism'].includes(key);
const level=(w:Weapon)=>Math.min(100,1+Math.floor(Math.sqrt(w.master.xp/20)));
const definition=(w:Weapon)=>WEAPON_DEFS.find(a=>a.key===w.key.replace(/^star_/,''));
const family=(w:Weapon)=>w.key.includes('w_hammer_')?'hammer':definition(w)?.weaponType??'';
export function wielded(c?:OnlineCharacter|null){
 return c?.gear.weapon?c.instances?.weapon?.find(w=>w.id===c.gear.weapon_instance_id&&w.master) as Weapon|undefined:undefined;
}
function book(w:Weapon){
 const m=w.master;
 return {base:1,heal:5,force:10,burst:15,line:20,guard:30,[m.roll[0]]:40,grace:50,[m.roll[1]]:65,[m.roll[2]]:80,ultimate:100,
 ...(w.key.startsWith('star_')?{prism:20}:{}),...(m.legacy?{[m.legacy]:1}:{})} as Record<string,number>;
}
function describe(w:Weapon,k:string){
 const type=family(w),basic=weaponSkill(definition(w)?.weaponType);
 if(k==='base')return [tr(type==='hammer'?'地砕き':basic?.name??'武器'),tr(type==='hammer'?'周囲8マスに衝撃波を放つ':basic?.description??'')];
 if(k==='ultimate')return [tr(ultimate[type]??'奥義'),'320% · '+tr(['bow','handgun','lance'].includes(type)?'前方 3 × 7':type==='hammer'?'周囲 3':['greatsword','longsword'].includes(type)?'周囲 2':'菱形 4')];
 return details[k].map(s=>tr(s).replace(/^(周囲|直線)/,word=>tr(word)));
}
export function slotInfo(w:Weapon,i:number){
 const k=i===4?'ultimate':w.master.bar[i],need=book(w)[k]??999;
 const [name,desc]=describe(w,k);
 return {k,need,locked:level(w)<need,name,desc,family:family(w)};
}
function el<K extends keyof HTMLElementTagNameMap>(tag:K,text=''){
 const v=document.createElement(tag);v.textContent=text;return v;
}
function townReward(c:OnlineCharacter,rank:string){
 return rank!=='F'&&c.location==='town'&&!c.gear.rankClaims?.includes(rank);
}
export function masteryPanel(c:OnlineCharacter,send:(payload:Record<string,unknown>)=>void){
 const root=el('div');root.className='zero-mastery';
 const w=wielded(c);
 const rank=c.gear.rank??'F';
 const title=el('header');title.append(el('strong',tr('武器育成')),el('b','RANK  '+rank));root.append(title);
 const next=[2,4,7,10,15,20,25,30,72]['F E D C B A S SS SSS ZERO'.split(' ').indexOf(rank)];
 if(next)root.append(el('small',tr('次の冒険者ランク')+' · '+next+'F'+(next===72?' CLEAR':'')));
 if(townReward(c,rank)){
  const claim=el('button',tr('ランク報酬を受け取る')+' · '+rank+' · 500 G');
  claim.onclick=()=>send({op:'rank',rank});root.append(claim);
 }
 if(!w){root.append(el('p',tr('武器を装備してください。')));return root;}
 const m=w.master,l=level(w),levels=book(w),town=c.location==='town';
 const top=el('div');top.className='zm-top';
 const art=arcadiaArt(w.key);
 const gearItem=gear.weapon.find(a=>a.key===definition(w)?.key);
 if(art||gearItem){
  const img=el('img');img.alt='';
  if(art)img.src=((import.meta as any).env.BASE_URL??'./')+art;
  else if(gearItem)void iconURL(gearItem,w.key.startsWith('star_')).then(src=>{img.src=src;});
  top.append(img);
 }
 const info=el('div'),meter=el('progress');meter.max=l===100?1:20*(2*l-1);meter.value=l===100?1:m.xp-20*(l-1)**2;
 info.append(el('strong',tr(definition(w)?.name??w.key)+'  +'+(w.plus??0)+'   ·   Lv.'+l+' / 100   '+tr(['','覚醒','真覚醒','極覚醒'][m.wake])),
 meter,el('small',l===100?'MAX   ·   ATK +'+(24+m.wake*5):'EXP   '+meter.value+' / '+meter.max+'   ·   ATK +'+Math.floor((l-1)/4)));
 top.append(info);root.append(top);
 const act=(op:string,p:Record<string,unknown>={})=>send({op,id:w.id,...p});
 const summary=el('div');summary.className='zm-loadout';
 const assigned=[...m.bar,'ultimate',...m.traits,...(levels.prism?['prism']:[])];
 assigned.forEach((k,i)=>{
  const b=el('span'),locked=levels[k]>l;
  b.append(skillPortrait(k,family(w),locked,locked&&levels[k]>=40),el('b',i<5?sockets[i]:'P'+(i-4)),el('span',locked?'Lv.'+levels[k]:describe(w,k)[0]));summary.append(b);
 });
 root.append(summary,el('small',tr(town?'キーを選んでセット。武器ごとに保存されます。':'町でスキルを変更できます。')));
 const list=el('div');list.className='zm-list';
 for(const [k,n] of Object.entries(levels).sort((a,b)=>a[1]-b[1])){
  const row=el('div'),locked=n>l,[name,desc]=describe(w,k);
  row.className=locked?'locked':k==='ultimate'||k==='eclipse'?'rare':'';
  const text=el('div');text.append(el('strong',locked&&n>=40?'？？？':name),el('small',locked?'Lv.'+n:desc));
  row.append(skillPortrait(k,family(w),locked,locked&&n>=40),text);
  if(!locked&&k!=='ultimate'&&k!=='prism'){
   const choices=el('div');
   (passive(k)?['P1','P2','P3']:sockets.slice(0,4)).forEach((key,slot)=>{
    const btn=el('button',key);btn.type='button';btn.disabled=!town;
    btn.className=(passive(k)?m.traits:m.bar)[slot]===k?'selected':'';
    btn.onclick=()=>act('bind',{slot,skill:k});choices.append(btn);
   });row.append(choices);
  }
  list.append(row);
 }
 root.append(list);
 if(town){
  const actions=el('div');actions.className='zm-actions';
  if(l<100||m.wake<3){
   const count=l<100?1:(m.wake+1)*5;
   const button=el('button',(l<100?'EXP +500':tr(['覚醒','真覚醒','極覚醒'][m.wake]))+' · '+tr('武器強化巻物')+' ×'+count+' + '+(l<100?200:count*1000)+' G');
   button.onclick=()=>act(l<100?'feed':'wake');actions.append(button);
  }
  if(!m.legacy){
   const choice=el('select');choice.append(el('option',tr('継承する素材とスキルを選択')));
   for(const donor of (c.instances?.weapon??[]) as Weapon[]){
    if(!donor.master||donor.id===w.id)continue;
    for(const [k,n] of Object.entries(book(donor))){
     if(n>level(donor)||passive(k)||['ultimate','base'].includes(k))continue;
     const opt=el('option',tr(definition(donor)?.name??donor.key)+' +'+(donor.plus??0)+' Lv.'+level(donor)+' · '+describe(donor,k)[0]+'  +'+Math.floor(donor.master.xp*.8)+' EXP  #'+donor.id.slice(-5));
     opt.value=JSON.stringify({donor:donor.id,skill:k});choice.append(opt);
    }
   }
   if(choice.length>1){
    const inherit=el('button',tr('素材を消費して継承'));inherit.disabled=true;
    choice.onchange=()=>{inherit.disabled=choice.selectedIndex===0;};
    inherit.onclick=()=>{if(choice.selectedIndex>0&&confirm(choice.selectedOptions[0].text+'\n'+tr('素材武器は消滅します。継承は一度だけです。')))act('inherit',JSON.parse(choice.value));};
    actions.append(choice,inherit);
   }
  }else actions.append(el('small',tr('継承')+' · '+describe(w,m.legacy)[0]));
  root.append(actions);
 }
 return root;
}
