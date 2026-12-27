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

export interface Mastery {wake:number;bar:string[];traits:string[];family?:string;draws?:string[];variants?:string[]}
type Weapon=EquipmentInstance & {master:Mastery};
export const sockets=['Q','E','R'];
const ultimate:Record<string,string>={hammer:'天墜震砕',greatsword:'断界',longsword:'聖輪',lance:'天穿',dual_sword:'双星乱舞',twin_daggers:'幻影葬',bow:'鳳凰雨',handgun:'流星弾',katana:'月華一閃',dagger:'夜葬'};
const second:Record<string,[string,string,number]>={
 hammer:['岩砕き','菱形 2',155],greatsword:['重断','菱形 2',160],longsword:['光刃','前方 3 × 2',140],
 lance:['疾風突き','直線 4',150],dual_sword:['双牙','周囲 1',135],twin_daggers:['影旋','周囲 1',140],
 bow:['疾風射','直線 6',135],handgun:['徹甲弾','直線 5',145],katana:['宵斬り','前方 3 × 2',145],dagger:['蛇牙','周囲 1',155]
};
const details:Record<string,[string,string]>={
 heal:['ラミルのヒール','自分のHPを回復する。'],
 force:['剛力','ATK +4'],guard:['鉄壁','DEF +5'],grace:['慈愛','HP +30% · HEAL'],prism:['虹彩','ATK +6'],
 burst:['ショックヘイト','10×10マスの敵を挑発し、5秒間自分に引きつける。'],
 line:['ソニックラッシュ','光になって前方へ最大4マス移動。障害物の手前で止まる。'],
 nova:['スターノヴァ','5秒間、発動地点の周囲1マスにドームを展開。中の味方はダメージを受けない。'],
 pierce:['チェーンエクリプス','前方7マスの最初の敵か味方を目の前に引き寄せる。ボスは無効。対象がいなければ空振り。'],
 surge:['フレイムサージ','周囲2マスを1秒間炎で包み、敵に190%のダメージ。'],
 great_heal:['グレートヒール','自分と6マス以内の味方全員のHPを回復する。']
};
const passive=(key:string)=>['force','guard','grace','prism'].includes(key);
const common=(k:string)=>Object.prototype.hasOwnProperty.call(details,k)&&!passive(k);
const definition=(w:Weapon)=>WEAPON_DEFS.find(a=>a.key===w.key.replace(/^star_/,''));
export const family=(w:Weapon)=>w.master.family??(w.key.includes('w_hammer_')?'hammer':definition(w)?.weaponType??'');
export function wielded(c?:OnlineCharacter|null){
 return c?.gear.weapon?c.instances?.weapon?.find(w=>w.id===c.gear.weapon_instance_id&&w.master) as Weapon|undefined:undefined;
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
const fieldNotes:Record<string,string[]>={
 longsword:["","光の刻印が弾け、周囲にも追撃","","隣の敵にも電撃が伝わり麻痺","光の道にいる味方を継続回復","聖域が味方を癒やし、敵に継続ダメージ"],
 greatsword:["","スタンで詠唱を中断","亀裂で防御を下げ、時間差で追撃","凍結させ、手前の空きマスに氷壁を作る","炎が床に残り、離れてもやけどで3回追撃","亀裂で防御を下げ、時間差で追撃"],
 katana:["","鈍足と呪い。残りHPが少ないほど追撃が強化","出血で3回追撃","","隣の敵にも電撃が伝わり麻痺","桜の印が散ると一斉に追撃"],
 dagger:["","毒で3回追撃。徐々に威力が上がる","","","","影の鎖で移動を封じ、刃で追撃"],
 lance:["","1マス押し出し、押せないときは追撃","凍結が解けると氷が砕けて追撃","雷塔が再放電し、範囲内の敵を麻痺","印が弾けて追撃","雷塔が再放電し、範囲内の敵を麻痺"],
 bow:["","逆風の道に入った敵を減速","凍結が解けると氷が砕けて追撃","隣の敵にも電撃が伝わり麻痺","重力場が敵を中心に引き寄せる","炎が床に残り、離れてもやけどで3回追撃"],
 handgun:["","亀裂で防御を下げ、時間差で追撃","跳弾で麻痺","","雷塔が再放電し、範囲内の敵を麻痺","炎が床に残り、離れてもやけどで3回追撃"],
 dual_sword:["出血で3回追撃","与ダメージの10%を吸収","離れた敵を引き寄せて追撃","炎が床に残り、離れてもやけどで3回追撃","","隣の敵にも電撃が伝わり麻痺"],
 twin_daggers:["毒で3回追撃。徐々に威力が上がる","分身が反対側から追撃","凍結が解けると氷が砕けて追撃","","鈍足と呪い。残りHPが少ないほど追撃が強化","分身が四方から4連撃"],
 hammer:["スタンで詠唱を中断","防御を10%下げる","鐘が鳴るたびに障壁を更新","隣の敵にも電撃が伝わり麻痺","敵を押しのけ、空いたマスに岩を残す。砕けると周囲に追撃","炎が床に残り、離れてもやけどで3回追撃"],
};
// Keep the original localized strings as dictionary keys and searchable aliases.
// Gameplay and the voice library both identify a skill by its family and key.
export function describeSkill(type:string,k:string){
 const [previousName,description]=localizedSkill(type,k);
 const name=getLanguage()==='ja'?skillName(type,k)??previousName:previousName;
 const alias:Record<string,string>={burst:'衝波 ショックウェーブ',pierce:'天撃 スカイピアス',line:'閃光 フラッシュレイ',nova:'星環',surge:'烈火'};
 const index=sixSkill(type,k)?.index;
 const note=index===undefined?'':fieldNotes[type]?.[index];
 return [name,note?description+' · '+tr(note):description,getLanguage()==='ja'?alias[k]??previousName:previousName];
}
// A read-only view of every roll, independent of the equipped weapon.
export function skillCatalog(c?:OnlineCharacter){
 const names:Record<string,string>={hammer:'ハンマー',longsword:'片手剣',greatsword:'大剣',katana:'刀',dagger:'短剣',lance:'槍',bow:'弓',handgun:'銃',dual_sword:'二刀流',twin_daggers:'双短剣'};
 const unlock:Record<string,number>={heal:5,burst:15,line:15,nova:30,pierce:30,surge:50,great_heal:75,force:10,guard:30,grace:50,prism:20};
 const rows:{group:string;type:string;key:string;name:string;previousName?:string;description:string;level:number|null;note:string;bonus?:string}[]=[];
 for(const [key,level] of Object.entries(unlock)){
  const [name,description,previousName]=describeSkill('',key);
  const note=c?.gear.skillsOpen&&!passive(key)?tr('全開放中'):passive(key)?key==='prism'?tr('色違い限定'):'':tr(c?.gear.learnedSkills?.includes(key)?'習得済み':'未習得');
  rows.push({group:passive(key)?'パッシブスキル':'共通スキル',type:'',key,name,previousName,description,level:passive(key)?level:null,note});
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
export function skillLevel(w:Weapon,k:string,known:string[]=[],ranks:Record<string,number>={},open=false){
 if(k==='base')return 1;
 if(common(k))return Number(open||known.includes(k));
 const type=family(w);
 if(!sixSkill(type,k))return 0;
 return Math.max(open?1:0,ranks[type+'/'+k]??0);
}
export function slotInfo(w:Weapon,i:number,known:string[]=[],ranks:Record<string,number>={},open=false){
 const k=w.master.bar[i]||'',lv=skillLevel(w,k,known,ranks,open);
 const [name,base]=describeSkill(family(w),k),bonus=bonusText(w,k);
 return {k,lv,locked:!lv,name,desc:[base,lv>1?'Lv.'+lv+' · '+tr('威力')+' +'+(lv-1)*5+'%':'',bonus].filter(Boolean).join('\n'),family:family(w),variant:!!bonus};
}
function el<K extends keyof HTMLElementTagNameMap>(tag:K,text=''){
 const v=document.createElement(tag);v.textContent=text;return v;
}
export function masteryPanel(c:OnlineCharacter,send:(payload:Record<string,unknown>)=>void,tab:'weapon'|'common'='weapon'){
 const root=el('div');root.className='zero-mastery';
 const open=c.gear.skillsOpen===true;
 const w=wielded(c),known=c.gear.learnedSkills??[],ranks=c.gear.weaponSkills??{},town=c.location==='town';
 const type=w?family(w):'';
 const act=(op:string,p:Record<string,unknown>={})=>send({op,id:w?.id,...p});
 if(tab==='weapon'){
  if(!w){root.append(el('p',tr('武器を装備してください。')));return root;}
  const top=el('div');top.className='zm-top';
  const art=arcadiaArt(w.key);
  const gearItem=gear.weapon.find(a=>a.key===definition(w)?.key);
  if(art||gearItem){
   const img=el('img');img.alt='';
   if(art)img.src=((import.meta as any).env.BASE_URL??'./')+art;
   else if(gearItem)void iconURL(gearItem,w.key.startsWith('star_')).then(src=>{img.src=src;});
   top.append(img);
  }
  const info=el('div'),track=el('div');track.className='zm-track';
  info.append(el('strong',tr(definition(w)?.name??w.key)+'  +'+(w.plus??0)+'  '+tr(['','覚醒','真覚醒','極覚醒'][w.master.wake]||'')));
  for(const [i,n] of [10,20,30,40,50].entries()){
   const key=w.master.draws?.[i],step=el('span','+'+n);
   step.className=key?'done':i===Math.floor((w.plus??0)/10)?'next':'';
   if(key){
    const name=describeSkill(type,key)[0];
    step.title=name;step.append(skillPortrait(key,type,false,false,w.master.variants?.includes(key)));
   }
   track.append(step);
  }
  info.append(track);top.append(info);root.append(top,el('small',tr(open?'すべての武器スキルが使えます。強化と抽選の記録は残ります。':'強化＋10ごとに基本技以外の5技から1つ抽選。同じ武器種で重複すると技のレベルが上がり、威力が5%増えます。')));
 }else{
  const header=el('header');header.append(el('strong',tr('共通スキル')),el('b',open?tr('全開放中'):known.filter(common).length+' / 7'));
  root.append(header,el('small',tr(open?'すべての共通スキルが使えます。スキルの書は不要です。':'商人ミラや宝箱からスキルの書を入手。読むと、どの武器でも使えます。')));
 }
 if(w){
  const summary=el('div');summary.className='zm-loadout';
  sockets.forEach((key,i)=>{
   const {k,name,locked,variant}=slotInfo(w,i,known,ranks,open),b=el('span');
   b.append(el('b',key),skillPortrait(k,type,locked,locked,variant),el('span',locked?tr('空き'):name));summary.append(b);
  });
  root.append(summary);
 }
 const list=el('div');list.className='zm-list';
 const keys=tab==='weapon'?(weaponSix[type]??[]).map(s=>s.key):Object.keys(details).filter(common);
 for(const k of keys){
  const lv=w?skillLevel(w,k,known,ranks,open):Number(open||known.includes(k));
  const locked=!lv,secret=locked&&tab==='weapon';
  const row=el('div'),text=el('div'),[name,desc]=describeSkill(type,k);
  row.className=locked?'locked':k==='ultimate'||k==='great_heal'?'rare':'';
  const title=el('strong',secret?'？？？':name);
  if(!locked&&tab==='weapon')title.append(el('b','　Lv.'+lv));
  text.append(title,el('small',secret?tr('未解放'):desc));
  if(lv>1)text.append(el('b',tr('威力')+' +'+(lv-1)*5+'%'));
  const bonus=w&&!locked&&bonusText(w,k);
  if(bonus){const note=el('small',bonus);note.className='skill-bonus';text.append(note);}
  row.append(skillPortrait(k,type,locked,secret,!!bonus),text);
  if(locked&&common(k)){
   const n=c.inventory?.['book_'+k]??0;
   if(n){
    const read=el('button',tr('読む')+' ×'+n);read.onclick=()=>act('read',{skill:k});row.append(read);
   }else text.append(el('small',tr('スキルの書が必要です。')));
  }else if(!locked&&w){
   const choices=el('div');choices.className='zm-keys';
   sockets.forEach((key,slot)=>{
    const btn=el('button',key);btn.type='button';btn.disabled=!town;
    const selected=w.master.bar[slot]===k;
    btn.className=selected?'selected':'';btn.setAttribute('aria-pressed',String(selected));
    btn.onclick=()=>act('bind',{slot,skill:k,six:true});choices.append(btn);
   });row.append(choices);
  }
  list.append(row);
 }
 root.append(list);
 if(w&&tab==='weapon'){
  const rank=c.gear.rank??'F',m=w.master;
  const actions=el('div');actions.className='zm-actions';
  actions.append(el('b','RANK '+rank));
  const next=[2,4,7,10,15,20,25,30,72]['F E D C B A S SS SSS ZERO'.split(' ').indexOf(rank)];
  if(next)actions.append(el('small',tr('次の冒険者ランク')+' · '+next+'F'+(next===72?' CLEAR':'')));
  if(rank!=='F'&&town&&!c.gear.rankClaims?.includes(rank)){
   const claim=el('button',tr('ランク報酬を受け取る')+' · 500 G');
   claim.onclick=()=>act('rank',{rank});actions.append(claim);
  }
  if(town&&(w.plus??0)>=50&&m.wake<3){
   const count=(m.wake+1)*5;
   const wake=el('button',tr(['覚醒','真覚醒','極覚醒'][m.wake])+' · '+tr('武器強化巻物')+' ×'+count+' + '+count*1000+' G');
   wake.onclick=()=>act('wake');actions.append(wake);
  }
  root.append(actions);
  const traits={force:10,guard:30,grace:50,...(w.key.startsWith('star_')?{prism:20}:{})};
  const passiveInfo=el('small',Object.entries(traits).map(([k,n])=>(open?'':'+'+n+' ')+describeSkill('',k)[0]+(open||(w.plus??0)>=n?' ✓':'')).join('　'));
  root.append(passiveInfo);
 }
 return root;
}
