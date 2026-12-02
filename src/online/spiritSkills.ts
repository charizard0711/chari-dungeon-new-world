import type { SpiritElement } from './spiritEggs';
import type { WorldPlayer } from './worldApi';

interface Tile { x: number; y: number }
interface SpiritSkill {
  name: string;
  range: string;
  description: string;
  color: number;
  contains: (forward: number, side: number) => boolean;
}

export const SPIRIT_SKILL_STEPS = 200;
export const SPIRIT_SKILL_POWER = 4;
const spiritSkill = (name: string, range: string, description: string, color: number, contains: SpiritSkill['contains']): SpiritSkill =>
  ({ name, range, description, color, contains });

export const SPIRIT_SKILLS: Readonly<Record<SpiritElement, SpiritSkill>> = {
  fire: spiritSkill('紅蓮の息吹', '前方4マスの扇形', '炎を吐き出し、奥へ行くほど広い範囲を焼き払う。', 0xff7350,
    (f, s) => f >= 1 && f <= 4 && Math.abs(s) <= Math.floor(f / 2)),
  ice: spiritSkill('氷晶の祭壇', '周囲2マスのひし形', '足元を起点に氷柱を連続して突き上げる。', 0x91e1ff,
    (f, s) => Math.abs(f) + Math.abs(s) <= 2),
  thunder: spiritSkill('天雷の槍', '正面6マス、5マス目で左右に分岐', '正面を貫く雷が着弾前に左右へ分かれる。', 0xffd06b,
    (f, s) => f >= 1 && f <= 6 && (s === 0 || f === 5 && Math.abs(s) === 1)),
  wind: spiritSkill('翡翠の風刃', '斜め4方向に各3マス', '斜めに放った四枚の風刃が距離を伸ばす。', 0x83f3bc,
    (f, s) => Math.abs(f) === Math.abs(s) && Math.abs(f) <= 3),
  water: spiritSkill('蒼海の奔流', '前方3マス、横幅5マス', '横に広がる大波で前方をのみ込む。', 0x59baff,
    (f, s) => f >= 1 && f <= 3 && Math.abs(s) <= 2),
  dark: spiritSkill('常闇の渦', '正面3マス目を中心に3×3', '少し先に闇の渦を作り、周囲を巻き込む。', 0xbe8cff,
    (f, s) => f >= 2 && f <= 4 && Math.abs(s) <= 1),
  light: spiritSkill('星光の十字', '上下左右に各3マスの十字', '四方向に光の柱を立て、十字に焼き払う。', 0xffe99e,
    (f, s) => (f === 0 || s === 0) && Math.abs(f) + Math.abs(s) <= 3),
};

const direction: Record<WorldPlayer['dir'], readonly [number, number]> = {
  up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0],
};

/** Relative footprint for previews. Live casts use the server's wall-clipped tiles. */
export function spiritSkillTiles(element: SpiritElement, origin: Tile, dir: WorldPlayer['dir']): Tile[] {
  const [dx, dy] = direction[dir];
  const allowed = SPIRIT_SKILLS[element].contains;
  const tiles: Tile[] = [];
  for (let f = -3; f <= 6; f++) {
    for (let s = -3; s <= 3; s++) {
      if ((f !== 0 || s !== 0) && allowed(f, s)) tiles.push({ x: origin.x + dx * f - dy * s, y: origin.y + dy * f + dx * s });
    }
  }
  return tiles;
}
