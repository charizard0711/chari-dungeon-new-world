import {skillNames} from './online/skillNames';
import { isTwoHanded } from './equipmentRules';
import { ELEMENT_INFO, ITEM_DEFS, SHIELD_DEFS, WEAPON_DEFS } from './data';
import { armorTextureKey, PLAYER_ARMORS, PLAYER_ARMOR_DEFS } from './playerAppearance';
import { makeShield, weaponRarity } from './player';
import type { Element, EquipmentGrade, WeaponType } from './types';
import { armorTraitDescription } from './equipmentTraits';
import {BOOTS_DEFS,NECKLACE_DEFS,GLOVES_DEFS,EQUIPMENT_HASTE,NECKLACE_SKILL} from './townEquipment';
import { SPIRIT_EGGS } from './online/spiritEggs';

export const ITEM_CATALOG_CODE = '19960711';
export const CATALOG_TABS = [
  { key: 'all', label: 'すべて' }, { key: 'weapon', label: '武器' },
  { key: 'shield', label: '盾' }, { key: 'armor', label: '服' }, {key:'necklace',label:'マント'}, {key:'boots',label:'靴'}, {key:'gloves',label:'手袋'}, { key: 'item', label: '道具' }
] as const;
export type CatalogCategory = typeof CATALOG_TABS[number]['key'];
export interface CatalogClaimResult {
  status: 'received' | 'pending' | 'unavailable';
  message: string;
}
export interface CatalogEntry {
  key: string;
  category: Exclude<CatalogCategory, 'all'>;
  name: string;
  textureKey: string;
  grade?: EquipmentGrade;
  element?: Element;
  summary: string;
  description: string;
}
export const WEAPON_NAMES: Record<WeaponType, string> = {
  dagger: '短剣', longsword: '片手剣', lance: '槍', bow: '弓', handgun: '銃',
  greatsword: '大剣', katana: '刀', dual_sword: '二刀流', twin_daggers: '双短剣'
};
const affinity = (element?: Element) => element ? `${ELEMENT_INFO[element].name}属性` : '無属性';

// 所持状況や到達階で絞らず、ゲーム本体の定義から全種類を作る。
export const ITEM_CATALOG: readonly CatalogEntry[] = [
  ...GLOVES_DEFS.map(g=>({key:g.key,category:"gloves" as const,name:g.name,textureKey:g.key,grade:g.grade,summary:`${g.grade} / 手袋`,description:`攻撃速度 +${Math.round(EQUIPMENT_HASTE[g.grade]*100)}%\n装備するとキャラクターの見た目に反映されます。`})),
  ...BOOTS_DEFS.map(b=>({key:b.key,category:'boots' as const,name:b.name,textureKey:b.key,grade:b.grade,summary:`${b.grade} / 靴`,description:`移動速度 +${Math.round(EQUIPMENT_HASTE[b.grade]*100)}%\n装備するとキャラクターの見た目に反映されます。`})),
  ...NECKLACE_DEFS.map(n=>({key:n.key,category:'necklace' as const,name:n.name,textureKey:n.key,grade:n.grade,summary:`${n.grade} / マント`,description:`スキル威力 ×${NECKLACE_SKILL[n.grade]}`})),
  ...WEAPON_DEFS.map((weapon): CatalogEntry => ({
    key: weapon.key, category: 'weapon', name: weapon.name, textureKey: weapon.key,
    grade: weapon.grade, element: weapon.element,
    summary: `${weaponRarity(weapon)} / ${weapon.key.startsWith('w_hammer_')?'ハンマー':WEAPON_NAMES[weapon.weaponType]} / ${affinity(weapon.element)}`,
    description: [
      `攻撃力 ${weapon.atkMin}〜${weapon.atkMax}${weapon.element==='wind'?'':`　耐久 ${weapon.durMax}`}`,
      weapon.element==='wind'?'雷属性へのダメージ1.5倍。':'',
      weapon.dual ? '二刀流：1ターンに2回攻撃。盾は装備できません。' : isTwoHanded(weapon) ? '両手持ち。盾は装備できません。' : '',
      weapon.weaponType === 'katana' ? 'スキル：前方3マスに竜巻を送り、敵を空いているマスへ押し戻す。成功した敵1体につき次のチャージを5歩短縮。' : '',
      weapon.passive ? `${weapon.passive.name}：${weapon.passive.description}` : ''
    ].filter(Boolean).join('\n')
  })),
  ...SHIELD_DEFS.map((def): CatalogEntry => {
    const shield = makeShield(def.key);
    return {
      key: shield.key, category: 'shield', name: shield.name, textureKey: shield.key,
      grade: shield.grade, element: shield.element,
      summary: `${shield.grade} / 盾 / ${affinity(shield.element)}`,
      description: `防御力 +${shield.defBonus + shield.plus}${shield.element==='wind'?'':`　耐久 ${shield.durMax}`}${shield.plus ? `（初期強化 +${shield.plus}）` : ''}\n${def.passive.name}：${def.passive.description}`
    };
  }),
  ...PLAYER_ARMORS.map((key): CatalogEntry => {
    const armor = PLAYER_ARMOR_DEFS[key];
    return { key: `armor_${key}`, category: 'armor', name: armor.name, textureKey: armorTextureKey(key),
      grade: armor.grade, summary: `${armor.grade} / 服`, description: `最大HP +${armor.defBonus*5}\n入手時に追加効果を1つ抽選（HP・防御・スキル歩数・ポーション回復・特殊アイテムのドロップ率）\n${armorTraitDescription({...armor,plus:0,trait:'rare_drop'})}（付与率1%）` };
  }),
    {key:'ramil_pin',category:'item',name:'ラミルの髪飾り',textureKey:'ramil_pin',summary:'大切なもの',description:'ラミルが身につけていた髪飾り。かすかに、温かい魔力が残っている。'},
    {key:'back_key_1',category:'item',name:'裏鍵No1',textureKey:'back_key_1',summary:'封印の転送室',description:'1層・泉の大広間の北にある転送陣で使う。'},
  ...['heal','burst','line','nova','pierce','surge','great_heal'].map((key):CatalogEntry=>({
    key:'book_'+key,category:'item',name:'スキルの書 · '+skillNames[key],textureKey:'book_'+key,
    summary:'共通スキル',description:'一度覚えると、どの武器でも使えます。'
  })),
  ...Object.entries(ITEM_DEFS).map(([kind, item]): CatalogEntry => ({
    key: kind, category: 'item', name: item.name, textureKey: item.textureKey,
    summary: '道具', description: kind==='invis'?'10秒間、敵に狙われなくなります。攻撃すると解除されます。':item.desc
  })),
  ...Object.values(SPIRIT_EGGS).map((egg): CatalogEntry => ({
    key: egg.itemKey, category: 'item', name: egg.name, textureKey: egg.textureKey,
    summary: `${egg.label}属性・所持で発動`, description: egg.description
  }))
];

export function catalogPage(category: CatalogCategory, page: number, pageSize: number, equipmentOnly = false) {
  const entries = ITEM_CATALOG.filter((entry) => (!equipmentOnly || entry.category !== 'item') && (category === 'all' || entry.category === category));
  const size = Math.max(1, Math.floor(pageSize));
  const pageCount = Math.max(1, Math.ceil(entries.length / size));
  const index = Math.max(0, Math.min(pageCount - 1, Math.floor(page)));
  return { entries: entries.slice(index * size, (index + 1) * size), page: index, pageCount, total: entries.length };
}
