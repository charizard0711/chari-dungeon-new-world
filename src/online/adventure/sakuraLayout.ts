import {withExpedition} from './expeditions';
import {entryCourtBlocked} from './entryCourt';
import original from './floor6-sakura.json';
import {withVault} from './arcAnnex';
import {buildAbyssWallCorners} from './abyssWallCorners';
import {fixedChestBlocks} from './chests';

const plan=withExpedition(withVault(original,6),6);
export const SAKURA_FLOOR = plan;

type SakuraState = {sakuraGateOpen?: boolean; bossEncounter?: {phase: string}; stairs?: boolean};

export const sakuraTile = (x: number, y: number) => plan.rows[y]?.[x] ?? '#';
export const sakuraWallCorners = buildAbyssWallCorners(plan.width, plan.height, sakuraTile);
export const sakuraGround = (x: number, y: number) => sakuraTile(x, y) !== '#';
export const inSakuraArena = (x: number, y: number) => {
 const room = plan.arena;
 return x >= room.x && x < room.x + room.w && y >= room.y && y < room.y + room.h;
};

const propsByTile = new Map(plan.props.map(prop => [prop.y * plan.width + prop.x, prop]));

export function sakuraGateClosed(state?: SakuraState) {
 const phase = state?.bossEncounter?.phase;
 return !state?.sakuraGateOpen || phase === 'opening' || phase === 'battle';
}

export function sakuraBarrier(x: number, y: number, state?: SakuraState) {
 const tile = sakuraTile(x, y);
 return tile === '#' || tile === 'R' && sakuraGateClosed(state);
}

export function sakuraBlocked(x: number, y: number, state?: SakuraState, opened?: readonly string[]) {
 if(entryCourtBlocked(6,x,y))return true;
 const tile = sakuraTile(x, y);
 if (tile === '#' || tile === 'M' || tile === 'W' || tile === 'R' && sakuraGateClosed(state)) return true;
 const prop = propsByTile.get(y * plan.width + x);
 if (!prop) return false;
 if (prop.kind === 'chest') return fixedChestBlocks(prop.id, opened);
 if (prop.id === 'sakura_exit') return !!state?.stairs;
 return prop.kind === 'portal';
}
