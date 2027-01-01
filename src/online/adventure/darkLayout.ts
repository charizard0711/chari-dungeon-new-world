import {withExpedition} from './expeditions';
import {entryCourtBlocked} from './entryCourt';
import original from './floor5-dark.json';
import {withVault} from './arcAnnex';
import {fixedChestBlocks} from './chests';
import {WALL_SURFACE_NEIGHBORS} from './visibility';
import {buildAbyssWallCorners} from './abyssWallCorners';

const plan=withExpedition(withVault(original,5),5);
export const DARK_FLOOR = plan;
export const DARK_SHOCK_PERIOD = 5200;
export const DARK_SHOCK_DURATION = 1500;
export const DARK_BRAZIER_RADIUS = 2;
export const DARK_THRONE = plan.decor.find(prop => prop.art === 'throne')!;

export interface DarkSnapshot {
 darkGateOpen?: boolean;
 darkMidbossDown?: boolean;
 darkSeals?: Record<string, number>;
 darkSealsSynchronized?: boolean;
 darkBraziers?: Record<string, number>;
 darkHearthUsed?: string[];
 darkShocks?: Record<string, number>;
 bossEncounter?: {phase: string};
 stairs?: boolean;
}

type DarkProp = (typeof plan.props)[number];
const props = new Map(plan.props.map(p => [p.y * plan.width + p.x, p]));
const hazards = new Set(plan.hazards.map(p => p.y * plan.width + p.x));

function onMap(x: number, y: number) {
 return x >= 0 && x < plan.width && y >= 0 && y < plan.height;
}

export const darkTile = (x: number, y: number) => plan.rows[y]?.[x] ?? '#';
export const darkWallCorners=buildAbyssWallCorners(plan.width,plan.height,darkTile);
export const darkGround = (x: number, y: number) => darkTile(x, y) !== '#';
export const darkHazardAt = (x: number, y: number) => onMap(x, y) && hazards.has(y * plan.width + x);
export const darkPropAt = (x: number, y: number): DarkProp | undefined =>
 onMap(x, y) ? props.get(y * plan.width + x) : undefined;

export function inDarkArena(x: number, y: number) {
 const {x: left, y: top, w, h} = plan.arena;
 return x >= left && x < left + w && y >= top && y < top + h;
}

export function darkWallSurface(x: number, y: number) {
 return darkTile(x, y) === '#' && WALL_SURFACE_NEIGHBORS.some(([dx, dy]) => {
  const tile = darkTile(x + dx, y + dy);
  return tile !== '#' && tile !== 'M';
 });
}

export function darkGateClosed(state?: DarkSnapshot) {
 const phase = state?.bossEncounter?.phase;
 return !state?.darkGateOpen || phase === 'opening' || phase === 'battle';
}

/** Abyss tiles are visible through open sight lines and cannot be crossed. */
export function darkBarrier(x: number, y: number, state?: DarkSnapshot) {
 const tile = darkTile(x, y);
 // Personal railway thresholds are checked by deepRailGateBlocked in layout.ts.
 // They share the boss gate's 'R' texture, but never inherit its lock.
 return tile === '#' || tile === 'R' && darkGateClosed(state) &&
  !plan.railway.stations.some(s=>y===s.gateY&&(x===s.gateX||x===s.gateX+1));
}

export function darkBlocked(x: number, y: number, state?: DarkSnapshot, opened?:readonly string[]) {
 if(entryCourtBlocked(5,x,y))return true;
 if (darkTile(x, y) === 'T' || darkTile(x, y) === 'M' || darkBarrier(x, y, state)) return true;
 if (x === DARK_THRONE.x && y === DARK_THRONE.y && !state?.stairs) return true;
 const prop = darkPropAt(x, y);
 if (!prop) return false;
 if (prop.kind === 'chest') return fixedChestBlocks(prop.id,opened);
 if (prop.id === 'dark_exit') return !!state?.stairs;
 return prop.kind === 'portal' || prop.kind === 'hearth' || prop.kind === 'seal' || prop.kind === 'brazier';
}
