// Each direction has six stride drawings and six attack drawings. Right mirrors left.
export const IGNION_CELL = 360;
export const IGNION_ORIGIN = 347 / IGNION_CELL;
export const IGNION_ROOT = 'assets/online/ignion-v2/';
export const IGNION_LAND = .40;
export const IGNION_DEFEAT_MS = 920;

export function ignionCeremony(defeat: boolean, t: number) {
  if (defeat) return {frame: Math.min(11, 6 + Math.floor(t * 6)), lift: 0};
  const flight = Math.min(1, t / IGNION_LAND);
  const frame = t < .14 ? 0 : t < .29 ? 1 : t < IGNION_LAND ? 2 :
    t < .49 ? 3 : t < .60 ? 4 : t < .72 ? 5 : t < .85 ? 6 : 7;
  return {frame, lift: 94 * (1 - flight * flight)};
}

export function ignionPose(dir: string, stride: number | undefined, charge: number | undefined,
  release: number | undefined, pattern: number | undefined, alternate = false) {
  const horizontal = dir === 'right' || dir === 'left';
  const offset = horizontal ? 6 : dir === 'up' ? 12 : 0;
  let flip = dir === 'right';
  const skill = charge !== undefined || release !== undefined;
  let index = 0, forward = 0, lift = 0;
  if (charge !== undefined) {
    // Breath opens the jaw, the shockwave compresses the legs, meteors rear up early.
    index = pattern === 1 ? (charge < .30 ? 1 : charge < .81 ? 0 : 2)
      : pattern === 2 ? (charge < .22 ? 0 : charge < .43 ? 1 : 2)
      : charge < .17 ? 1 : charge < .48 ? 0 : charge < .75 ? 1 : 2;
    forward = -4 * charge;
  } else if (release !== undefined) {
    const t = release;
    if (pattern === 0) index = t < .77 ? 4 : t < .89 ? 3 : 5;
    else if (pattern === 1) index = t < .48 ? 3 : t < .76 ? 0 : 5;
    else if (pattern === 2) index = t < .56 ? 4 : t < .74 ? 2 : 5;
    else index = t < .18 ? 0 : t < .43 ? 3 : t < .70 ? 4 : 5;
    if (pattern !== 2) forward = (pattern === 0 ? 4 : 9) * Math.sin(Math.PI * Math.sqrt(t));
  } else if (stride !== undefined) {
    index = Math.min(5, Math.floor(stride * 6));
    lift = Math.sin(Math.PI * stride) * 2;
    if (offset === 0) flip = alternate;
  }
  return {
    sheet: skill ? 'signature' as const : 'action' as const, frame: offset + index, flip,
    x: horizontal ? (dir === 'left' ? -forward : forward) : 0,
    y: (horizontal ? 0 : dir === 'up' ? -forward : forward) - lift,
  };
}
