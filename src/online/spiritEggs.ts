export const SPIRIT_ELEMENTS = ['fire', 'ice', 'thunder', 'wind', 'water', 'dark', 'light'] as const;
export type SpiritElement = typeof SPIRIT_ELEMENTS[number];

const ELEMENT_LABELS: Record<SpiritElement, string> = {
  fire: '炎', ice: '氷', thunder: '雷', wind: '風', water: '水', dark: '闇', light: '光',
};

export interface SpiritEgg {
  element: SpiritElement;
  label: string;
  name: string;
  itemKey: `spirit-egg-${SpiritElement}`;
  textureKey: `icon_spirit-egg-${SpiritElement}`;
  asset: string;
  weakness: SpiritElement;
  floor: number | null;
  description: string;
}

function spiritEgg(element: SpiritElement, weakness: SpiritElement, floor: number | null): SpiritEgg {
  const label = ELEMENT_LABELS[element];
  return {
    element, label, name: `${label}の精霊の卵`, itemKey: `spirit-egg-${element}`,
    textureKey: `icon_spirit-egg-${element}`, asset: `assets/items/spirit-eggs/${element}.webp`,
    weakness, floor,
    description: `${label}属性の被ダメージが0.8倍\n${ELEMENT_LABELS[weakness]}属性の被ダメージが1.2倍`,
  };
}

export const SPIRIT_EGGS: Readonly<Record<SpiritElement, SpiritEgg>> = {
  fire: spiritEgg('fire', 'water', 3),
  ice: spiritEgg('ice', 'fire', 2),
  thunder: spiritEgg('thunder', 'wind', 4),
  wind: spiritEgg('wind', 'ice', null),
  water: spiritEgg('water', 'thunder', null),
  dark: spiritEgg('dark', 'light', 5),
  light: spiritEgg('light', 'dark', null),
};

export const SPIRIT_EGG_DROP_PERCENT = 0.1;

export function getSpiritEgg(element: unknown): SpiritEgg | undefined {
  return typeof element === 'string' && Object.prototype.hasOwnProperty.call(SPIRIT_EGGS, element) ? SPIRIT_EGGS[element as SpiritElement] : undefined;
}

export function spiritEggElement(itemKey: string): SpiritElement | undefined {
  return itemKey.startsWith('spirit-egg-') ? getSpiritEgg(itemKey.slice('spirit-egg-'.length))?.element : undefined;
}

export function carriedEggs(inventory?:Record<string,number>){
 return SPIRIT_ELEMENTS.map(key=>SPIRIT_EGGS[key]).filter(egg=>(inventory?.[egg.itemKey]??0)>0);
}
export function eggBuffText(egg:SpiritEgg,eggs:SpiritEgg[]){
 const resist=eggs.some(other=>other.weakness===egg.element)?'等倍（相殺）':'×0.8';
 const weak=eggs.some(other=>other.element===egg.weakness)?'等倍（相殺）':'×1.2';
 return `${egg.name} · 所持中の被ダメージ　${egg.label} ${resist} ／ ${ELEMENT_LABELS[egg.weakness]} ${weak}`;
}
