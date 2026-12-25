import type {WeaponType} from '../types';
import {PANEL_SKILL_OPTIONS} from './panelSkillSelection';
import {skillPortrait} from './skillPortrait';
import {families,sixSkill,weaponSix} from './weaponSix';
import {gear,iconURL} from './moonlit/gear.js';
import {WEAPON_DEFS} from '../data';
import {arcadiaArt} from '../astralWeapons';
import {weaponSkill} from '../weaponSkills';
import {getLanguage,translate as tr} from '../i18n';
import {skillName} from './skillNames';
import type {EquipmentInstance, OnlineCharacter} from './worldApi';
import './mastery.css';

export interface Mastery {xp:number;wake:number;bar:string[];traits:string[];roll:string[];legacy?:string;six?:string[];variants?:string[];autoE?:boolean}
type Weapon=EquipmentInstance & {master:Mastery};
export const sockets=['Q','E','R'];
const ultimate:Record<string,string>={hammer:'天墜震砕',greatsword:'断界',longsword:'聖輪',lance:'天穿',dual_sword:'双星乱舞',twin_daggers:'幻影葬',bow:'鳳凰雨',handgun:'流星弾',katana:'月華一閃',dagger:'夜葬'};
const second:Record<string,[string,string,number]>={
 hammer:['岩砕き','菱形 2',155],greatsword:['重断','菱形 2',160],longsword:['光刃','前方 3 × 2',140],
 lance:['疾風突き','直線 4',150],dual_sword:['双牙','周囲 1',135],twin_daggers:['影旋','周囲 1',140],
 bow:['疾風射','直線 6',135],handgun:['徹甲弾','直線 5',145],katana:['宵斬り','前方 3 × 2',145],dagger:['蛇牙','周囲 1',155]
};
const details:Record<string,[string,string]>={
 heal:['ラミルのヒール','6マス以内でHP割合が最低の味方を回復（自分含む）'],
 force:['剛力','ATK +4'],guard:['鉄壁','DEF +5'],grace:['慈愛','HP +30% · HEAL'],prism:['虹彩','ATK +6'],
 burst:['衝波','周囲 1 · 85%'],line:['閃光','直線 4 · 110%'],nova:['星環','周囲 2 · 130%'],pierce:['天撃','直線 7 · 145%'],
 drain:['吸命','与ダメージの20%を吸収'],surge:['烈火','190%'],starfall:['星降り','周囲 3 · 200%'],eclipse:['皆既月蝕','周囲 3 · 250%']
};
const passive=(key:string)=>['force','guard','grace','prism'].includes(key);
const common=(k:string)=>Object.prototype.hasOwnProperty.call(details,k)&&!passive(k);
const unlockLevels=[5,15,30,50,100];
const level=(w:Weapon)=>Math.min(100,1+Math.floor(Math.sqrt(w.master.xp/20)));
const definition=(w:Weapon)=>WEAPON_DEFS.find(a=>a.key===w.key.replace(/^star_/,''));
const family=(w:Weapon)=>w.key.includes('w_hammer_')?'hammer':definition(w)?.weaponType??'';
export function wielded(c?:OnlineCharacter|null){
 return c?.gear.weapon?c.instances?.weapon?.find(w=>w.id===c.gear.weapon_instance_id&&w.master) as Weapon|undefined:undefined;
}
function book(w:Weapon,known:string[]=[]){
 const m=w.master;
 const rolls=m.roll.length===3?{burst:15,line:20,[m.roll[0]]:30,[m.roll[1]]:50,[m.roll[2]]:75}
  :{[m.roll[0]]:15,[m.roll[1]]:30,[m.roll[2]]:50,[m.roll[3]]:75};
 const unlocks=m.six?.length===5?Object.fromEntries(m.six.map((key,i)=>[key,unlockLevels[i]]))
  :{second:5,ultimate:100};
 return {base:1,heal:5,force:10,guard:30,grace:50,...unlocks,...rolls,
 ...Object.fromEntries(known.map(k=>[k,1])),
 ...(w.key.startsWith('star_')?{prism:20}:{}),...(m.legacy?{[m.legacy]:1}:{})} as Record<string,number>;
}
function describe(w:Weapon,k:string){
 return describeSkill(family(w),k);
}
function localizedSkill(type:string,k:string){
 const basic=type==='hammer'?null:weaponSkill(type as WeaponType);
 if(k==='base')return [tr(type==='hammer'?'地砕き':basic?.name??'武器'),tr(type==='hammer'?'周囲8マスに衝撃波を放つ':basic?.description??'')];
 if(k==='second'){
  const [name,area,power]=second[type]??second.dagger;
  return [tr(name),tr(area).replace(/^(周囲|直線)/,word=>tr(word))+' · '+power+'%'];
 }
 if(k==='ultimate')return [tr(ultimate[type]??'奥義'),'320% · '+tr(['bow','handgun','lance'].includes(type)?'前方 3 × 7':type==='hammer'?'周囲 3':['greatsword','longsword'].includes(type)?'周囲 2':'菱形 4')];
 if(details[k])return details[k].map(s=>tr(s).replace(/^(周囲|直線)/,word=>tr(word)));
 const extra=sixSkill(type,k);
 return [tr(extra?.name??'？？？'),tr(extra?.description??'')];
}
// Keep the original localized strings as dictionary keys and searchable aliases.
// Gameplay and the voice library both identify a skill by its family and key.
export function describeSkill(type:string,k:string){
 const [previousName,description]=localizedSkill(type,k);
 const name=getLanguage()==='ja'?skillName(type,k)??previousName:previousName;
 return [name,description,previousName];
}
// A read-only view of every roll, independent of the equipped weapon.
export function skillCatalog(c?:OnlineCharacter){
 const names:Record<string,string>={hammer:'ハンマー',longsword:'片手剣',greatsword:'大剣',katana:'刀',dagger:'短剣',lance:'槍',bow:'弓',handgun:'銃',dual_sword:'二刀流',twin_daggers:'双短剣'};
 const unlock:Record<string,number>={heal:5,burst:15,line:15,nova:30,pierce:30,drain:50,surge:50,starfall:75,eclipse:75,force:10,guard:30,grace:50,prism:20};
 const rows:{group:string;type:string;key:string;name:string;previousName?:string;description:string;level:number|null;note:string;bonus?:string}[]=[];
 for(const [key,level] of Object.entries(unlock)){
  const [name,description,previousName]=describeSkill('',key);
  const note=passive(key)?key==='prism'?tr('色違い限定'):'':tr(c?.gear.learnedSkills?.includes(key)?'習得済み':'未習得');
  rows.push({group:passive(key)?'パッシブスキル':'共通スキル',type:'',key,name,previousName,description,level,note});
 }
 for(const type of families){
  for(const {key,bonus} of weaponSix[type]){
   const [name,description,previousName]=describeSkill(type,key);
   rows.push({group:'武器固有スキル',type,key,name,previousName,description,level:key==='base'?1:null,note:tr(names[type]),bonus:tr(bonus)});
  }
 }
 for(const [key,p] of Object.entries(PANEL_SKILL_OPTIONS)){
  rows.push({group:'パネルスキル',type:'',key:'panel_'+key,name:tr(p.name),description:tr(p.description),level:p.level,note:'F'});
 }
 return rows;
}
function bonusText(w:Weapon,k:string){
 const bonus=w.master.variants?.includes(k)&&sixSkill(family(w),k)?.bonus;
 return bonus?'✦ '+tr('色違い')+' · '+tr(bonus):'';
}
// Keep the old E placeholder in storage for tabs running the previous client.
function barSkill(m:Mastery,i:number){
 return i===1&&m.autoE&&m.bar[i]==='second'&&m.six?.[0]?m.six[0]:m.bar[i];
}
export function slotInfo(w:Weapon,i:number,known?:string[]){
 const k=barSkill(w.master,i),index=w.master.six?.indexOf(k)??-1;
 const need=k==='base'||(known?.includes(k)&&common(k))?1:index>=0?unlockLevels[index]:book(w)[k]??999;
 const [name,base]=describe(w,k),bonus=bonusText(w,k);
 return {k,need,locked:level(w)<need,name,desc:bonus?base+'\n'+bonus:base,family:family(w),variant:!!bonus};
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
 const known=(c.gear.learnedSkills??[]).filter(common);
 const heading=(title:string,count?:number)=>{
  const h=el('h4',tr(title)+(count==null?'':' · '+count));root.append(h);
 };
 if(!w){
  root.append(el('p',tr('武器を装備してください。')));
  heading('習得済みの共通スキル',known.length);
  for(const k of known){
   const row=el('div');row.append(skillPortrait(k),el('strong',' '+describeSkill('',k)[0]));root.append(row);
  }
  return root;
 }
 const m=w.master,l=level(w),levels=book(w,known),town=c.location==='town';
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
 const assigned=[...sockets.map((_,i)=>barSkill(m,i)),...m.traits,...(levels.prism?['prism']:[])];
 assigned.forEach((k,i)=>{
  const b=el('span'),locked=levels[k]>l;
  b.append(skillPortrait(k,family(w),locked,locked&&levels[k]>=40,m.variants?.includes(k)),el('b',i<sockets.length?sockets[i]:'P'+(i-sockets.length+1)),el('span',locked?'Lv.'+levels[k]:describe(w,k)[0]));summary.append(b);
 });
 root.append(summary,el('small',tr(town?'キーを選んでセット。武器ごとに保存されます。':'町でスキルを変更できます。')));
 const entries=Object.entries(levels).sort((a,b)=>a[1]-b[1]);
 const sections:[string,typeof entries][]=[
  ['習得済みの共通スキル',entries.filter(([k,n])=>common(k)&&n<=l)],
  ['武器固有スキル',entries.filter(([k])=>!common(k)&&!passive(k))],
  ['この武器で覚えられる共通スキル',entries.filter(([k,n])=>common(k)&&n>l)],
  ['パッシブスキル',entries.filter(([k])=>passive(k))]
 ];
 for(const [index,[title,rows]] of sections.entries()){
  if(index&&!rows.length)continue;
  heading(title,index===0?rows.length:undefined);
  if(!index)root.append(el('small',tr('一度覚えると、どの武器でも使えます。')));
  if(index===1&&m.six?.length===5)root.append(el('small',tr('Lv.1の技は固定。残りはLv.5・15・30・50・100でランダムに習得。各技に10%の確率で色違いが付きます。')));
  const list=el('div');list.className='zm-list';
  for(const [k,n] of rows){
   const row=el('div'),locked=n>l,[name,desc]=describe(w,k);
   row.className=locked?'locked':k==='ultimate'||k==='eclipse'?'rare':'';
   const text=el('div');text.append(el('strong',locked&&n>=40?'？？？':name),el('small',locked?'Lv.'+n:desc));
   const bonus=!locked&&bonusText(w,k);
   if(bonus){
    const note=el('small',bonus);note.className='skill-bonus';
    text.append(note);
   }
   row.append(skillPortrait(k,family(w),locked,locked&&n>=40,!!bonus),text);
   if(!locked&&k!=='prism'){
    const choices=el('div');
    (passive(k)?['P1','P2','P3']:sockets).forEach((key,slot)=>{
     const btn=el('button',key);btn.type='button';btn.disabled=!town;
     btn.className=(passive(k)?m.traits[slot]:barSkill(m,slot))===k?'selected':'';
     btn.onclick=()=>act('bind',{slot,skill:k,six:true});choices.append(btn);
    });row.append(choices);
   }
   list.append(row);
  }
  root.append(list);
 }
 if(town){
  const actions=el('div');actions.className='zm-actions';
  if(l<100||m.wake<3){
   const count=l<100?1:(m.wake+1)*5;
   const button=el('button',(l<100?'EXP +500':tr(['覚醒','真覚醒','極覚醒'][m.wake]))+' · '+tr('武器強化巻物')+' ×'+count+' + '+(l<100?200:count*1000)+' G');
   button.onclick=()=>act(l<100?'feed':'wake');actions.append(button);
  }
  if(!m.legacy){
   const choice=el('select');choice.append(el('option',tr('経験値を継承する素材武器を選択')));
   for(const donor of (c.instances?.weapon??[]) as Weapon[]){
    if(!donor.master||donor.id===w.id)continue;
    for(const [k,n] of Object.entries(book(donor))){
     if(n>level(donor)||!common(k)||!donor.master.xp)continue;
     const opt=el('option',tr(definition(donor)?.name??donor.key)+' +'+(donor.plus??0)+' Lv.'+level(donor)+'  +'+Math.floor(donor.master.xp*.8)+' EXP  #'+donor.id.slice(-5));
     opt.value=JSON.stringify({donor:donor.id,skill:k});choice.append(opt);break;
    }
   }
   if(choice.length>1){
    const inherit=el('button',tr('素材を消費して継承'));inherit.disabled=true;
    choice.onchange=()=>{inherit.disabled=choice.selectedIndex===0;};
    inherit.onclick=()=>{if(choice.selectedIndex>0&&confirm(choice.selectedOptions[0].text+'\n'+tr('素材武器は消滅します。習得済みの共通スキルは残ります。継承は一度だけです。')))act('inherit',JSON.parse(choice.value));};
    actions.append(choice,inherit);
   }
  }else actions.append(el('small',tr('継承済み')));
  root.append(actions);
 }
 return root;
}
