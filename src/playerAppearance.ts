import type { Armor, Dir, EquipmentGrade } from './types';
import { rollArmorTrait } from './equipmentTraits';
import { PLAYER_WALK_FRAMES } from './playerWalkFrames';
export { PLAYER_WALK_FRAMES } from './playerWalkFrames';

export const PLAYER_GENDERS = ['male', 'female'] as const;
export type PlayerGender = typeof PLAYER_GENDERS[number];

const LEGACY_ARMORS = ['leather', 'chain', 'plate', 'arcane', 'dragon', 'dawn', 'aqua', 'crimson', 'pumpkin'] as const;
export const WOVEN_ARMORS = [
  'weave_heavy_d',
  'weave_light_d',
  'weave_wa_d',
  'weave_special_d',
  'weave_heavy_c',
  'weave_light_c',
  'weave_wa_c',
  'weave_special_c',
  'weave_heavy_b',
  'weave_light_b',
  'weave_wa_b',
  'weave_special_b',
  'weave_heavy_a',
  'weave_light_a',
  'weave_wa_a',
  'weave_special_a',
  'weave_heavy_s',
  'weave_light_s',
  'weave_wa_s',
  'weave_special_s',
  'weave_heavy_ss',
  'weave_light_ss',
  'weave_wa_ss',
  'weave_special_ss',
  'weave_heavy_sss',
  'weave_light_sss',
  'weave_wa_sss',
  'weave_special_sss'
] as const;
export const PLAYER_ARMORS = [...LEGACY_ARMORS,...WOVEN_ARMORS] as const;
export type PlayerArmor = typeof PLAYER_ARMORS[number];

export const PLAYER_VISUAL_FRAMES = [
  'idle', 'idle2', ...PLAYER_WALK_FRAMES,
  'atkWindup', 'atkWindup2', 'atk', 'atk2', 'atkFollow', 'atkRecover', 'hurt', 'down'
] as const;
export type PlayerVisualFrame = typeof PLAYER_VISUAL_FRAMES[number];
export const PLAYER_FRAME_SIZE = 96;
export const PLAYER_WORLD_SCALE = 43.52 / PLAYER_FRAME_SIZE;

export const DEFAULT_PLAYER_GENDER: PlayerGender = 'male';
export const DEFAULT_PLAYER_ARMOR: PlayerArmor = 'leather';

export interface PlayerArmorDef {
  key: PlayerArmor;
  name: string;
  grade: EquipmentGrade;
  defBonus: number;
  minFloor: number;
  exclusiveLoot?: boolean;
  gender?: PlayerGender;
}

export const PLAYER_ARMOR_DEFS: Record<PlayerArmor, PlayerArmorDef> = {
  weave_heavy_d: {key:'weave_heavy_d',name:'鉄兵の鎧',grade:'D',defBonus:2,minFloor:1},
  weave_light_d: {key:'weave_light_d',name:'斥候の革装',grade:'D',defBonus:1,minFloor:1},
  weave_wa_d: {key:'weave_wa_d',name:'木綿の着物',grade:'D',defBonus:1,minFloor:1},
  weave_special_d: {key:'weave_special_d',name:'盗賊の服',grade:'D',defBonus:1,minFloor:1},
  weave_heavy_c: {key:'weave_heavy_c',name:'騎士の鎧',grade:'C',defBonus:4,minFloor:1},
  weave_light_c: {key:'weave_light_c',name:'狩人の革装',grade:'C',defBonus:3,minFloor:1},
  weave_wa_c: {key:'weave_wa_c',name:'浪人の装束',grade:'C',defBonus:3,minFloor:1},
  weave_special_c: {key:'weave_special_c',name:'傭兵の戦衣',grade:'C',defBonus:3,minFloor:1},
  weave_heavy_b: {key:'weave_heavy_b',name:'銀狼の鎧',grade:'B',defBonus:6,minFloor:1},
  weave_light_b: {key:'weave_light_b',name:'疾風の軽装',grade:'B',defBonus:5,minFloor:1},
  weave_wa_b: {key:'weave_wa_b',name:'忍び装束',grade:'B',defBonus:5,minFloor:1},
  weave_special_b: {key:'weave_special_b',name:'海賊の戦衣',grade:'B',defBonus:5,minFloor:1},
  weave_heavy_a: {key:'weave_heavy_a',name:'聖騎士の鎧',grade:'A',defBonus:9,minFloor:4},
  weave_light_a: {key:'weave_light_a',name:'飛竜の革装',grade:'A',defBonus:8,minFloor:4},
  weave_wa_a: {key:'weave_wa_a',name:'紅蓮の武者鎧',grade:'A',defBonus:8,minFloor:4},
  weave_special_a: {key:'weave_special_a',name:'暗殺者の装束',grade:'A',defBonus:8,minFloor:4},
  weave_heavy_s: {key:'weave_heavy_s',name:'黒竜の鎧',grade:'S',defBonus:13,minFloor:7},
  weave_light_s: {key:'weave_light_s',name:'雷獣の戦衣',grade:'S',defBonus:12,minFloor:7},
  weave_wa_s: {key:'weave_wa_s',name:'鬼神の甲冑',grade:'S',defBonus:12,minFloor:7},
  weave_special_s: {key:'weave_special_s',name:'吸血鬼の礼装',grade:'S',defBonus:12,minFloor:7},
  weave_heavy_ss: {key:'weave_heavy_ss',name:'天帝の神鎧',grade:'SS',defBonus:13,minFloor:11},
  weave_light_ss: {key:'weave_light_ss',name:'不死鳥の戦衣',grade:'SS',defBonus:12,minFloor:11},
  weave_wa_ss: {key:'weave_wa_ss',name:'九尾の霊衣',grade:'SS',defBonus:12,minFloor:11},
  weave_special_ss: {key:'weave_special_ss',name:'死神の装束',grade:'SS',defBonus:12,minFloor:11},
  weave_heavy_sss: {key:'weave_heavy_sss',name:'神王の鎧',grade:'SSS',defBonus:17,minFloor:16},
  weave_light_sss: {key:'weave_light_sss',name:'竜皇の覇装',grade:'SSS',defBonus:16,minFloor:16},
  weave_wa_sss: {key:'weave_wa_sss',name:'天照の神装',grade:'SSS',defBonus:16,minFloor:16},
  weave_special_sss: {key:'weave_special_sss',name:'魔王の聖骸衣',grade:'SSS',defBonus:16,minFloor:16},
  dawn: { key:'dawn', name:'暁白の聖装', grade:'SS', defBonus:12, minFloor:25, exclusiveLoot:true },
  crimson: { key:'crimson', name:'紅黒の天聖鎧', grade:'SSS', defBonus:16, minFloor:30, exclusiveLoot:true },
  aqua: { key:'aqua', name:'蒼白の天聖鎧', grade:'SSS', defBonus:16, minFloor:30, exclusiveLoot:true },
  leather: { key: 'leather', name: '旅人の革装', grade: 'D', defBonus: 1, minFloor: 1 },
  chain: { key: 'chain', name: '鎖帷子', grade: 'C', defBonus: 3, minFloor: 5 },
  plate: { key: 'plate', name: '騎士の板金鎧', grade: 'B', defBonus: 5, minFloor: 10 },
  arcane: { key: 'arcane', name: '秘術装甲', grade: 'A', defBonus: 8, minFloor: 17 },
  pumpkin: { key: 'pumpkin', name: 'かぼちゃの騎士服', grade: 'A', defBonus: 8, minFloor: 1, exclusiveLoot: true },
  dragon: { key: 'dragon', name: '竜鱗神鎧', grade: 'S', defBonus: 12, minFloor: 24 }
};

const GENDER_STORAGE_KEY = 'chari-dungeon:player-gender';
const DIR_ROW: Record<Dir, number> = { down: 0, left: 1, right: 2, up: 3 };

export const PLAYER_SHEETS = PLAYER_GENDERS.flatMap((gender) =>
  LEGACY_ARMORS.filter(armor=>!PLAYER_ARMOR_DEFS[armor].gender || PLAYER_ARMOR_DEFS[armor].gender===gender).map((armor) => ({
    gender,
    armor,
    key: playerSheetKey(gender, armor),
    path: playerSheetPath(gender,armor)
  }))
);

export function isPlayerGender(value: unknown): value is PlayerGender {
  return typeof value === 'string' && PLAYER_GENDERS.includes(value as PlayerGender);
}

export function isPlayerArmor(value: unknown): value is PlayerArmor {
  return typeof value === 'string' && PLAYER_ARMORS.includes(value as PlayerArmor);
}

export function armorForGrade(grade: EquipmentGrade): PlayerArmorDef {
  if (grade === 'SS') return PLAYER_ARMOR_DEFS.dawn;
  return Object.values(PLAYER_ARMOR_DEFS).find((armor) => armor.grade === grade && !armor.exclusiveLoot)
    ?? PLAYER_ARMOR_DEFS[DEFAULT_PLAYER_ARMOR];
}

export function canonicalArmorKey(key:string){
  return key==='pumpkin_male'||key==='pumpkin_female'?'pumpkin':key;
}

export function normalizeSavedArmor(armor:Armor){
  const key=canonicalArmorKey(armor.key);
  if(key!==armor.key){armor.key=key;armor.name=PLAYER_ARMOR_DEFS.pumpkin.name;}
}

export function armorTextureKey(armor: PlayerArmor | string): string {
  return `armor_${canonicalArmorKey(armor)}`;
}

export function makePlayerArmor(key: PlayerArmor): Armor {
  const def = PLAYER_ARMOR_DEFS[key];
  return {
    key: def.key,
    name: def.name,
    grade: def.grade,
    defBonus: def.defBonus,
    plus: 0,
    trait: rollArmorTrait()
  };
}

export function armorFullName(armor: Armor): string {
  const plus = armor.plus > 0 ? `+${armor.plus} ` : '';
  return `[${armor.grade}] ${plus}${armor.name}`;
}

export function getSelectedGender(): PlayerGender {
  try {
    const stored = localStorage.getItem(GENDER_STORAGE_KEY);
    return isPlayerGender(stored) ? stored : DEFAULT_PLAYER_GENDER;
  } catch {
    return DEFAULT_PLAYER_GENDER;
  }
}

export function setSelectedGender(gender: PlayerGender) {
  try {
    localStorage.setItem(GENDER_STORAGE_KEY, gender);
  } catch {
    // Storage can be unavailable in privacy modes; the current scene still keeps the choice.
  }
}

export function playerSheetKey(gender: PlayerGender, armor: PlayerArmor = DEFAULT_PLAYER_ARMOR): string {
  const selected=armor.startsWith('weave_')?'leather':canonicalArmorKey(armor);
  return `player_${gender}_${selected}`;
}

export function playerFrameIndex(dir: Dir, frame: PlayerVisualFrame): number {
  return DIR_ROW[dir] * PLAYER_VISUAL_FRAMES.length + PLAYER_VISUAL_FRAMES.indexOf(frame);
}

export function playerSheetPath(gender:PlayerGender,armor:PlayerArmor='leather'):string {
  const selected=armor.startsWith('weave_')?'leather':canonicalArmorKey(armor);
  if(selected==='pumpkin')return 'assets/characters/smooth-walk-v1/male-pumpkin_male.webp';
  const folder=selected==='crimson'||selected==='aqua'?`${selected}-vanguard-v1`:'smooth-walk-v1';
  return `assets/characters/${folder}/${gender}-${selected}.webp`;
}
export function versionedPlayerAssetPath(path:string):string {
  return path.replace(/^assets\/characters\/(?:player-painted-v1|halloween-v1|hooded-back-v2)\/((?:male|female)-[^/]+)\.png$/,'assets/characters/smooth-walk-v1/$1.webp');
}
