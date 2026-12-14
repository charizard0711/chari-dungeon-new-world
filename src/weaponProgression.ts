import type {WeaponDef} from './data';
import type {EquipmentGrade,WeaponType} from './types';

const grades:EquipmentGrade[]=['D','C','B','A','S','SS','SSS'];
const power:Record<WeaponType,number[][]>={
 longsword:[[6,14],[8,17],[11,22],[14,27],[17,33],[21,40],[26,49]],
 greatsword:[[9,19],[12,24],[16,32],[21,41],[27,52],[34,65],[42,80]],
 katana:[[6,13],[8,16],[10,21],[13,26],[16,31],[20,38],[24,46]],
 dagger:[[4,10],[6,13],[8,16],[10,20],[12,24],[15,29],[18,35]],
 lance:[[7,15],[9,19],[12,24],[15,30],[19,37],[23,45],[29,55]],
 bow:[[8,17],[10,21],[13,27],[17,34],[21,42],[26,51],[32,63]],
 handgun:[[4,9],[5,12],[7,15],[9,18],[11,22],[14,27],[17,33]],
 dual_sword:[[3,7],[4,9],[5,11],[7,14],[8,17],[10,21],[13,26]],
 twin_daggers:[[3,6],[4,8],[5,10],[6,12],[7,15],[9,18],[11,22]],
};
const additions:[WeaponType,EquipmentGrade,string][]=[
 ['greatsword','SS','獅王大剣レグルス'],['lance','SS','神穿槍グングニル'],['dagger','SS','月蝕刃エクリプス'],['bow','SS','星天弓オリオン'],
 ['handgun','C','銀鉄のハンドガン'],['handgun','A','魔導銃バレット'],['handgun','SS','皇銃ジャッジメント'],
 ['dual_sword','D','鉄の双剣'],['dual_sword','C','兵士の双剣'],['dual_sword','B','銀翼の双剣'],['dual_sword','A','双月剣ルナ'],['dual_sword','SS','天魔双剣ディオス'],
 ['twin_daggers','D','鉄の双短剣'],['twin_daggers','C','盗賊の双牙'],['twin_daggers','B','影縫いの双牙'],['twin_daggers','A','毒牙ヴァイパー'],['twin_daggers','S','暗殺双牙ファントム'],['twin_daggers','SS','紅蓮双牙カーマイン'],
];
export const FORGED_WEAPONS:WeaponDef[]=additions.map(([weaponType,grade,name])=>{
 const i=grades.indexOf(grade),[atkMin,atkMax]=power[weaponType][i];
 return {key:'w_forged_'+weaponType+'_'+grade.toLowerCase(),weaponType,grade,name,atkMin,atkMax,durMax:150+i*25,minFloor:[1,1,1,4,7,11,16][i],rarity:[14,10,6,3,1,1,1][i],dual:weaponType==='dual_sword'||weaponType==='twin_daggers'};
});
export const weaponTraits:Record<WeaponType,string>={
 longsword:'被ダメージ−5%',greatsword:'会心ダメージ2倍',katana:'会心率＋5%',dagger:'背後攻撃＋25%',lance:'直線2マスを貫通',bow:'距離が1マス伸びるごとに＋5%',handgun:'同じ敵への連撃で最大＋20%',dual_sword:'2回攻撃',twin_daggers:'2回攻撃・初撃の2%を吸収'
};
const effects:Record<string,[string,string]>={
 w_wind_d:['若風','会心率＋1%'],
 w_wind_c:['風渡り','会心率＋2%'],
 w_forged_greatsword_ss:['獅王','3撃ごとに衝撃波（周囲2マス・50%）'],
 w_forged_lance_ss:['神穿','防御力を15%無視'],
 w_forged_dagger_ss:['月蝕','背後攻撃をさらに＋35%'],
 w_forged_bow_ss:['星天','4射ごとに追撃（100%）'],
 w_forged_handgun_a:['魔導','会心率＋3%'],
 w_forged_handgun_ss:['裁き','5発ごとに爆発（周囲2マス・70%）'],
 w_forged_dual_sword_b:['銀翼','攻撃速度＋2%'],
 w_forged_dual_sword_a:['双月','同じ敵への連撃で最大＋20%'],
 w_forged_dual_sword_ss:['天魔','6撃ごとに十字の追撃（80%）'],
 w_forged_twin_daggers_b:['影縫い','会心率＋2%'],
 w_forged_twin_daggers_a:['毒牙','毒で3回追撃（各15%）'],
 w_forged_twin_daggers_s:['暗殺','背後攻撃＋20%'],
 w_forged_twin_daggers_ss:['紅蓮','初撃の吸収率が4%になる'],
 w_hw_emedral:['氷翠の封縛','2撃ごとに1秒停止・5秒間攻撃力−30%（同じ敵に一度）'],
 w_katana_divine:['風神','5撃ごとに竜巻（周囲2マス・80%）'],
 w_wind_sss:['天嵐','攻撃速度＋15%'],
 w_light_bow_sss:['天罰','4射ごとに光の矢（周囲2マス・100%）'],
 w_dark_bow_sss:['影縫い','移動を1秒封印（ボスは移動速度−30%）'],
 w_astral_dagger:['幻影','25%で分身が追撃（100%）'],
 w_astral_lance:['太陽神','貫通した敵1体ごとに＋20%'],
 w_astral_handgun:['流星','6発ごとに星弾（周囲2マス・90%）'],
 w_astral_dual_sword:['疾風','2秒以内の連撃で攻撃速度が最大25%上昇'],
 w_astral_twin_daggers:['紅月','初撃の吸収率が6%になる'],
};
// Apply after the legacy light/dark expansion so saved equipment keys never change.
export function balanceWeapons(defs:WeaponDef[]){
 for(const w of defs){
  if(w.element && ['D','C'].includes(w.grade)){
   w.grade=w.grade==='D'||['fire','water'].includes(w.element)?'B':'A';
   w.minFloor=w.grade==='B'?1:4;
   w.rarity=w.grade==='B'?6:3;
  }
  const i=grades.indexOf(w.grade);
  [w.atkMin,w.atkMax]=power[w.weaponType][i];
  if(i<2)delete w.passive;
  if(effects[w.key]){
   const [name,description]=effects[w.key];
   w.passive={key:'signature',name,description};
  }
 }
}
