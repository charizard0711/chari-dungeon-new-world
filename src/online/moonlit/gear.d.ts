import type {Element, EquipmentGrade, WeaponType} from '../../types';

export type MoonSlot = 'weapon' | 'shield' | 'armor' | 'gloves' | 'boots' | 'necklace';
type Colors = readonly [string, string, string];
interface Measurement {
  grip: [number, number];
  tip: [number, number];
  angle: number;
  length: number;
}
export interface MoonItem {
  slot: MoonSlot;
  key: string;
  name: string;
  grade: EquipmentGrade;
  element: Element | null;
  type: WeaponType | Exclude<MoonSlot, 'weapon'>;
  twoHanded: boolean;
  dual: boolean;
  crossbow: boolean;
  colors: Colors;
  starColors: Colors;
  icon: string;
  starIcon?: string;
  measure?: Measurement;
  starMeasure?: Measurement;
  cell?: number;
}
export const gear: Record<MoonSlot, readonly MoonItem[]>;
export function loadItem(item: MoonItem | null, star?: boolean): Promise<(Measurement & {
  image: HTMLImageElement | HTMLCanvasElement;
  colors: Colors;
}) | null>;
export function paintStar(imageData: ImageData, slot: MoonSlot, key: string): ImageData;
export function iconURL(item: MoonItem | null, star?: boolean): Promise<string>;
