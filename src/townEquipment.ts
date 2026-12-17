import type {EquipmentGrade,Element,WeaponType} from './types';
export const NECKLACE_DEFS = [
 {key:'n_amber',name:'旅人のマント',grade:'D',defBonus:1},
 {key:'n_ash',name:'灰風のマント',grade:'D',defBonus:1},
 {key:'n_jade',name:'翡翠のマント',grade:'C',defBonus:2},
 {key:'n_wine',name:'紅葉のマント',grade:'C',defBonus:2},
 {key:'n_sapphire',name:'蒼剣のマント',grade:'B',defBonus:3},
 {key:'n_stag',name:'森王のマント',grade:'B',defBonus:3},
 {key:'n_amethyst',name:'紫晶のマント',grade:'A',defBonus:5},
 {key:'n_wolf',name:'銀狼のマント',grade:'A',defBonus:5},
 {key:'n_ruby',name:'不死鳥のマント',grade:'S',defBonus:7},
 {key:'n_moon',name:'月夜のマント',grade:'S',defBonus:7},
 {key:'n_opal',name:'日輪のマント',grade:'SS',defBonus:9},
 {key:'n_emperor',name:'紫竜帝のマント',grade:'SS',defBonus:9},
 {key:'n_celestial',name:'天使の羽',grade:'SSS',defBonus:12},
 {key:'n_fallen',name:'堕天使の羽',grade:'SSS',defBonus:12}
] as const;
export type Necklace = {key:string;name:string;grade:EquipmentGrade;defBonus:number};
export const NEW_ELEMENTS = ['light','dark'] as const;
const typeNames:Record<WeaponType,string>={dagger:'短剣',longsword:'片手剣',lance:'槍',bow:'弓',handgun:'銃',greatsword:'大剣',katana:'刀',dual_sword:'双剣',twin_daggers:'双短剣'};
/** Match each existing non-exclusive elemental type/grade exactly. */
export function addLightDarkWeapons<T extends {key:string;name:string;element?:Element;grade:EquipmentGrade;weaponType:WeaponType;exclusiveLoot?:boolean}>(defs:T[]):T[]{
 const prototypes=new Map<string,T>();for(const d of defs)if(d.element&&!NEW_ELEMENTS.includes(d.element as any)){const key=d.weaponType+':'+d.grade;if(!prototypes.has(key))prototypes.set(key,d);}
 return [...prototypes.values()].flatMap(d=>NEW_ELEMENTS.map(element=>({...d,key:`w_${element}_${d.weaponType}_${d.grade.toLowerCase()}`,name:`${element==='light'?'黎光':'宵闇'}の${typeNames[d.weaponType]} [${d.grade}]`,element,exclusiveLoot:false,passive:undefined,initialPlus:undefined})));
}
export function addLightDarkShields<T extends {key:string;name:string;element?:Element;grade:EquipmentGrade;exclusiveLoot?:boolean;passive:{key:string;name:string;description:string}}>(defs:T[]):T[]{
 const prototypes=new Map<string,T>();for(const d of defs)if(d.element&&!NEW_ELEMENTS.includes(d.element as any)&&!prototypes.has(d.grade))prototypes.set(d.grade,d);
 return [...prototypes.values()].flatMap(d=>NEW_ELEMENTS.map(element=>({...d,key:`s_${element}_${d.grade.toLowerCase()}`,name:`${element==='light'?'黎光':'宵闇'}の護盾 [${d.grade}]`,element,exclusiveLoot:false,passive:{...d.passive,key:'element_guard',name:element==='light'?'光明障壁':'暗影障壁',description:`${element==='light'?'光':'闇'}属性の攻撃に強い`}})));
}
export const expansionEquipmentKey=(key:string)=>/^(?:w|s)_(?:light|dark)_/.test(key.replace(/^star_/,''));
export const expansionArt=(key:string)=>/^(star_)?n_/.test(key)?'assets/online/mantles-v1/'+key.replace(/^star_/,'')+'.webp':/^w_dark_handgun_[cbs]$/.test(key.replace(/^star_/,''))?`assets/online/dark-gun-v4/${key.startsWith('star_')?'star':'normal'}.png`:`assets/online/equipment-v2/${key.replace(/^star_/,'')}.webp`;

import {wovenSets} from './armorSets';
export const ORIGINAL_BOOTS=[{"key": "boots_leather", "name": "旅人の革靴", "grade": "D", "defBonus": 1}, {"key": "boots_chain", "name": "鎖編みのブーツ", "grade": "C", "defBonus": 2}, {"key": "boots_plate", "name": "騎士の鋼靴", "grade": "B", "defBonus": 3}, {"key": "boots_arcane", "name": "秘術のブーツ", "grade": "A", "defBonus": 4}, {"key": "boots_dragon", "name": "竜鱗の重靴", "grade": "S", "defBonus": 6}, {"key": "boots_dawn", "name": "暁白の聖靴", "grade": "SS", "defBonus": 8}, {"key": "boots_aqua", "name": "蒼白の天聖靴", "grade": "SSS", "defBonus": 10}, {"key": "boots_crimson", "name": "紅黒の天聖靴", "grade": "SSS", "defBonus": 10}, {"key": "boots_pumpkin_knight", "name": "かぼちゃ騎士の靴", "grade": "A", "defBonus": 4}, {"key": "boots_pumpkin_witch", "name": "かぼちゃ魔女の靴", "grade": "A", "defBonus": 4}] as const;

export const ORIGINAL_GLOVES=ORIGINAL_BOOTS.map((b,i)=>({...b,key:b.key.replace("boots_","gloves_"),name:["旅人の革手袋","鎖編みの手袋","騎士の鋼手甲","秘術の手袋","竜鱗の手甲","暁白の聖手甲","蒼白の天聖手甲","紅黒の天聖手甲","かぼちゃ騎士の手甲","かぼちゃ魔女の手袋"][i]}));
export const EQUIPMENT_HASTE:Record<EquipmentGrade,number>={D:.05,C:.08,B:.12,A:.16,S:.20,SS:.25,SSS:.30};
export const NECKLACE_SKILL:Record<EquipmentGrade,number>={D:1.03,C:1.05,B:1.07,A:1.10,S:1.13,SS:1.16,SSS:1.20};

function wovenParts(slot:'boots'|'gloves'){
 return wovenSets.map(set=>{
  const style=['heavy','light','wa','special'].indexOf(set.armor.split('_')[1]);
  const suffix=(slot==='boots'?['重靴','軽靴','足袋','ブーツ']:['手甲','革手袋','籠手','手袋'])[style];
  return {key:set[slot],name:set.name+'の'+suffix,grade:set.grade,defBonus:ORIGINAL_BOOTS.find(b=>b.grade===set.grade)!.defBonus};
 });
}
export const BOOTS_DEFS=[...ORIGINAL_BOOTS,...wovenParts('boots')];
export const GLOVES_DEFS=[...ORIGINAL_GLOVES,...wovenParts('gloves')];
