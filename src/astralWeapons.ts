import {FORGED_WEAPONS} from './weaponProgression';
import type {WeaponDef} from './data';

const base={grade:'SSS',minFloor:30,rarity:1,durMax:300} as const;
export const ASTRAL_WEAPONS:WeaponDef[]=[
 {...base,key:'w_astral_dagger',name:'幻晶刃アメシス',weaponType:'dagger',atkMin:13,atkMax:24},
 {...base,key:'w_astral_lance',name:'天陽槍ヘリオス',weaponType:'lance',atkMin:21,atkMax:40},
 {...base,key:'w_astral_handgun',name:'星銃アステリア',weaponType:'handgun',atkMin:12,atkMax:23},
 {...base,key:'w_astral_dual_sword',name:'翠翼双剣シルフィア',weaponType:'dual_sword',atkMin:11,atkMax:21,dual:true},
 {...base,key:'w_astral_twin_daggers',name:'紅月双牙ルナリア',weaponType:'twin_daggers',atkMin:10,atkMax:18,dual:true},
];

export const ATLAS_WEAPONS=[...ASTRAL_WEAPONS,...FORGED_WEAPONS];
// Arcadia itself keeps the original finish. Lower grades use their own art.
export function arcadiaArt(key:string){
 if(/^(star_)?w_forged_/.test(key))return 'assets/online/forged-v1/'+key+'.webp';
 if(/^(star_)?w_astral_/.test(key)||/^star_w_(katana_divine|hw_emedral|light_bow_sss|dark_bow_sss|wind_sss)$/.test(key))
  return (key.startsWith('star_')?'assets/online/arcadia-v2/':'assets/online/arcadia-v1/')+key+'.webp';
}
