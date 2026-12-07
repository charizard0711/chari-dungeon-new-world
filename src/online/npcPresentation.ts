export const NPC_DIRECTION_FRAME = { down: 0, left: 1, right: 2, up: 3 } as const;
export const NPC_IDLE_INTERVAL = 1000 / 16;

const slotMs = 2100;
export const NPC_GESTURE_CYCLE_MS = slotMs * 7;
const gestures = {
  housing_booth: { slot: 0, duration: 910 },
  merchant: { slot: 1, duration: 990 },
  lottery: { slot: 2, duration: 960 },
  guide: { slot: 3, duration: 930 },
  barber: { slot: 4, duration: 1080 },
  estate: { slot: 5, duration: 980 },
} as const;

export type NpcGesture = keyof typeof gestures;

/** Stagger the shopkeepers and townspeople on the same quiet idle cycle. */
export function npcGestureFrame(id: NpcGesture, time: number, frameCount: number): number | undefined {
  const { slot, duration } = gestures[id];
  const elapsed = time % NPC_GESTURE_CYCLE_MS - (slot * slotMs + 300);
  if (elapsed < 0 || elapsed >= duration) return;
  return Math.min(frameCount - 1, Math.floor(elapsed * frameCount / duration));
}
