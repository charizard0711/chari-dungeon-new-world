import { online } from '../api';
import { boundedRequest, recordRequest } from '../requestTiming';
import type { OnlineCharacter, WorldState } from '../worldApi';

type Point = { x: number; y: number };
type SideEventNode = 'wall' | 'reward' | 'merchant' | 'mimic' | 'gate' | 'plateA' | 'plateB' | 'weight' | 'mole' | 'den';
export type SideEventAction = 'interact' | 'strike' | 'claim' | 'buy' | 'push' | 'catch' | 'gem';

export interface SideEvent {
  id: string;
  kind: 'A' | 'B' | 'C' | 'D' | 'E';
  layout: {
    nodes: Partial<Record<SideEventNode, Point>>;
    route?: Point[];
    blocked?: Point[];
  };
  state: {
    hits?: number;
    open?: boolean;
    hp?: number;
    phase?: 'idle' | 'active' | 'won' | 'escaped';
    warning?: Point[];
    resolveAt?: number;
    hitAt?: number;
    openedAt?: number;
    startedAt?: number;
    weighted?: boolean;
    plateA?: boolean;
    plateB?: boolean;
    mole?: Point;
    trail?: Point[];
  };
  claimed: boolean;
  bought: string[];
  picked: number[];
}

export interface SideEventResult {
  roomId: string;
  floor: number;
  characterId: string;
  serverTime: number;
  sideEvent: SideEvent;
  message?: string;
  active?: Partial<Pick<OnlineCharacter, 'hp' | 'gold' | 'inventory' | 'equipment' | 'instances'>>;
}

export const SIDE_EVENT_SHOP = [
  { key: 'potion', name: '回復ポーション', price: 80, image: 'items/healing-potion.png', description: 'HPを回復する。' },
  { key: 'warp', name: 'リコールベル', price: 130, image: 'items/warp-bell.png', description: '今いる階層の入口へ戻る。' },
  { key: 'map', name: '宝の地図', price: 90, image: 'terrain/objects/room-props/map-table.png', description: '旅商人が隠した宝箱を見つける。' },
] as const;

export function sameSideTile(point: Point | undefined, x: number, y: number) {
  return point?.x === x && point.y === y;
}

export function sideEventBlocked(event: SideEvent | null | undefined, x: number, y: number) {
  if (event?.kind === 'C') return event.state.phase !== 'won' && sameSideTile(event.layout.nodes.mimic, x, y);
  return !event?.state.open && !!event?.layout.blocked?.some(point => sameSideTile(point, x, y));
}

export function sideEventStrikeTarget(event: SideEvent | null | undefined) {
  if (event?.kind === 'A' && !event.state.open) return event.layout.nodes.wall;
  if (event?.kind === 'C' && event.state.phase === 'active') return event.layout.nodes.mimic;
}

export async function requestSideEvent(action: SideEventAction, payload: {id:string; roomId:string; floor:number; key?:string; index?:number}): Promise<SideEventResult> {
  if (!online) throw Error('オンラインに接続できません。');
  const client = online;
  const start = performance.now();
  try {
    for (;;) {
      const { data, error } = await boundedRequest(
        signal => client.rpc('online_side_events', { action, payload }).abortSignal(signal),
        3500,
      );
      if (error) throw Error(error.message);
      if (!data?.deferred) {
        if (!data?.sideEvent) throw Error('この場所に仕掛けはありません。');
        recordRequest('side_event', performance.now() - start, 'ok');
        return data as SideEventResult;
      }
      if (performance.now() - start >= 1200) throw Error('少し待ってからお試しください。');
      await new Promise(resolve => setTimeout(resolve, 110));
    }
  } catch (error) {
    recordRequest('side_event', performance.now() - start, (error as Error).name === 'RequestTimeout' ? 'timeout' : 'error');
    throw error;
  }
}

export function mergeSideEvent(packet: WorldState, result: SideEventResult): WorldState | undefined {
  const { adventure, active } = packet;
  if (!adventure?.inside || adventure.id !== result.roomId || adventure.floor !== result.floor ||
      active?.id !== result.characterId || result.serverTime < (packet.serverTime ?? 0)) return;
  return {
    ...packet,
    sideEvent: result.sideEvent,
    serverTime: result.serverTime,
    clockReceivedAt: performance.now(),
    active: { ...active, ...result.active },
  };
}
