import {withExpedition} from './expeditions';
import {entryCourtBlocked} from './entryCourt';
import original from './floor4-storm.json';
import {withVault} from './arcAnnex';
import {fixedChestBlocks} from './chests';
import {WALL_SURFACE_NEIGHBORS} from './visibility';
import {buildAbyssWallCorners} from './abyssWallCorners';

const plan=withExpedition(withVault(original,4),4);
export const STORM_FLOOR = plan;
export const STORM_SHOCK_PERIOD = 4400;
export const STORM_SHOCK_DURATION = 1500;

export interface StormSnapshot {
 stormGateOpen?: boolean;
 stormMidbossDown?: boolean;
 stormRelays?: Record<string, number>;
 stormRelaysSynchronized?: boolean;
 stormHearthUsed?: string[];
 bossEncounter?: {phase: string};
 stairs?: boolean;
}

type StormProp = (typeof plan.props)[number];
const props = new Map(plan.props.map(prop => [prop.y * plan.width + prop.x, prop]));
const shockTiles = new Set(plan.hazards.map(({x, y}) => y * plan.width + x));

function onMap(x: number, y: number) {
 return x >= 0 && x < plan.width && y >= 0 && y < plan.height;
}

export const stormTile = (x: number, y: number) => plan.rows[y]?.[x] ?? '#';
export const stormWallCorners=buildAbyssWallCorners(plan.width,plan.height,stormTile);
export const stormGround = (x: number, y: number) => stormTile(x, y) !== '#';
export const stormShockTile = (x: number, y: number) => onMap(x, y) && shockTiles.has(y * plan.width + x);
export const stormPropAt = (x: number, y: number): StormProp | undefined =>
 onMap(x, y) ? props.get(y * plan.width + x) : undefined;

export function inStormArena(x: number, y: number) {
 const {x: left, y: top, w, h} = plan.arena;
 return x >= left && x < left + w && y >= top && y < top + h;
}

export function stormWallSurface(x: number, y: number) {
 return stormTile(x, y) === '#' && WALL_SURFACE_NEIGHBORS.some(([dx, dy]) => {
  const adjacent = stormTile(x + dx, y + dy);
  return adjacent !== '#' && adjacent !== 'M';
 });
}

export function stormGateClosed(state?: StormSnapshot) {
 const phase = state?.bossEncounter?.phase;
 return !state?.stormGateOpen || phase === 'opening' || phase === 'battle';
}

/** Open sky blocks movement but allows sight across the gaps between terraces. */
export function stormBarrier(x: number, y: number, state?: StormSnapshot) {
 const tile = stormTile(x, y);
 // Personal railway thresholds are checked by deepRailGateBlocked in layout.ts.
 // They share the boss gate's 'R' texture, but never inherit its lock.
 return tile === '#' || tile === 'R' && stormGateClosed(state) &&
  !plan.railway.stations.some(s=>y===s.gateY&&(x===s.gateX||x===s.gateX+1));
}

export function stormBlocked(x: number, y: number, state?: StormSnapshot, opened?:readonly string[]) {
 if(entryCourtBlocked(4,x,y))return true;
 if (stormTile(x, y) === 'T' || stormTile(x, y) === 'M' || stormBarrier(x, y, state)) return true;
 const prop = stormPropAt(x, y);
 if (!prop) return false;
 if (prop.kind === 'chest') return fixedChestBlocks(prop.id,opened);
 if (prop.id === 'storm_exit') return !!state?.stairs;
 return prop.kind === 'portal' || prop.kind === 'hearth' || prop.kind === 'relay';
}
