import type { ShieldDef, WeaponDef } from './data';
import type { EquipmentGrade } from './types';

const tiers: readonly {
 grade: EquipmentGrade;
 floor: number;
 rarity: number;
 weapon: readonly [name: string, min: number, max: number];
 shield: readonly [name: string, defence: number];
}[] = [
 {grade:'D', floor:1, rarity:14, weapon:['若風の小剣',6,14], shield:['風樫の円盾',2]},
 {grade:'C', floor:3, rarity:10, weapon:['風渡りの細剣',9,18], shield:['そよ風の革盾',4]},
 {grade:'B', floor:8, rarity:6, weapon:['翠流剣シルフィド',11,22], shield:['翠羽盾フェザー',6]},
 {grade:'A', floor:13, rarity:3, weapon:['疾翼剣ケストレル',13,26], shield:['風帆盾アルゼイル',8]},
 {grade:'S', floor:21, rarity:1, weapon:['烈風剣ガルーダ',15,30], shield:['烈風盾ハルピュイア',10]},
 {grade:'SS', floor:25, rarity:1, weapon:['裂雲剣ヴェント',17,33], shield:['天翔盾シルフィーネ',12]},
 {grade:'SSS', floor:30, rarity:1, weapon:['天嵐剣エアリア',19,36], shield:['風天盾アネモリア',16]},
];

export const WIND_WEAPONS: WeaponDef[] = tiers.map(({grade,floor,rarity,weapon:[name,atkMin,atkMax]},index)=>({
 key:'w_wind_'+grade.toLowerCase(),name,atkMin,atkMax,durMax:150+15*index,minFloor:floor,rarity,
 grade,element:'wind',weaponType:'longsword',
}));

export const WIND_SHIELDS: ShieldDef[] = tiers.map(({grade,floor,rarity,shield:[name,defBonus]},index)=>({
 key:'s_wind_'+grade.toLowerCase(),name,defBonus,durMax:65+12*index,minFloor:floor,rarity,grade,element:'wind',
 passive:{key:'element_guard',name:'風の守り',description:'風属性の攻撃を25%軽減。氷属性の攻撃は1.5倍。'},
}));

export const windEquipmentKey=(key:string)=>/^[ws]_wind_(?:d|c|b|a|s|ss|sss)$/.test(key);
export const windEquipmentArt=(key:string)=>'assets/online/'+(key.startsWith('held_')?'wind-equipment-v1/':'regalia-v1/')+key+'.webp';
