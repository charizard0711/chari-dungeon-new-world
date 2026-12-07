import type { Point } from './motion';

type Key = { at: number; hand: Point; angle: number; shift: Point; lean: number; frame: number };

const clamp = (time: number) => Math.max(0, Math.min(1, time));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
const WOUND_UP = .42;
const CONTACT = .53;

function pose(at: number, hand: Point, angle: number, shift: Point, lean: number, frame: number): Key {
  return { at, hand, angle, shift, lean, frame };
}

// South draws from the raised right shoulder across the foreground into the planted left side.
const south = [pose(0, [2.9, -20.8], .48, [0, 0], 0, 0),
  pose(.12, [4.3, -21.7], .27, [1, -.65], .03, 1),
  pose(.23, [5.9, -26.6], -.39, [2.2, -1.2], .075, 2),
  pose(.34, [6.3, -31.3], -1.02, [2.9, -1.9], .12, 3),
  pose(.42, [6.2, -32.2], -1.09, [3.1, -2.1], .13, 3),
  pose(.475, [5.1, -27.9], -.61, [1.8, -.73], .06, 3),
  pose(.505, [2.3, -23], .49, [.35, 2.2], -.026, 4),
  pose(.53, [-3.2, -15.7], 1.83, [-1.8, 5.3], -.12, 4),
  pose(.575, [-8.6, -13.25], 2.37, [-3.1, 5.8], -.16, 5),
  pose(.65, [-9.1, -13.35], 2.43, [-3.4, 4.95], -.15, 5),
  pose(.78, [-4.4, -15.6], 1.72, [-1.9, 2.75], -.077, 6),
  pose(.915, [1.5, -20], .71, [-.45, .5], -.015, 7),
];

// North keeps the loading blade above the right shoulder, hits in front of the back view,
// then lets the point fall to the left of the character as the weight transfers.
const north = [pose(0, [6.25, -24], -.5, [0, 0], 0, 0),
  pose(.12, [7.55, -24.4], -.44, [1.0, .65], .04, 1),
  pose(.23, [8.7, -27], -.67, [2.2, 1.15], .068, 2),
  pose(.34, [9.1, -30.6], -.97, [3.0, 1.5], .1, 3),
  pose(.42, [9, -31.7], -1.04, [3.3, 1.7], .12, 3),
  pose(.475, [7.6, -31], -1.23, [2.2, .55], .067, 3),
  pose(.505, [4.1, -28.9], -1.64, [.6, -1.65], -.014, 4),
  pose(.53, [-1.7, -25.7], -2.2, [-1.55, -3.8], -.092, 4),
  pose(.571, [-7.3, -19.6], -3.14, [-2.8, -4.2], -.136, 5),
  pose(.625, [-9.3, -15.9], -3.78, [-3.1, -3.3], -.15, 5),
  pose(.69, [-9.2, -16.4], -3.85, [-3, -2.65], -.138, 5),
  pose(.79, [-4.6, -18.7], -2.71, [-1.5, -1.4], -.07, 6),
  pose(.93, [5, -23.1], -.72, [-.2, -.31], -.012, 7),
];

type VerticalFacing = 'up' | 'down';

/** Map the visual poses onto the hit time already used for combat feedback. */
export function greatswordMotionPhase(elapsed: number, windup: number, impact: number, duration: number) {
  if (windup > 0 && elapsed < windup) return WOUND_UP * clamp(elapsed / windup);
  if (elapsed < impact) {
    return mix(windup > 0 ? WOUND_UP : 0, CONTACT, clamp((elapsed - windup) / Math.max(1, impact - windup)));
  }
  return mix(CONTACT, 1, clamp((elapsed - impact) / Math.max(1, duration - impact)));
}

export function verticalGreatswordPose(facing: VerticalFacing, t: number) {
  const keys = facing === 'up' ? north : south;
  let a = keys[0], b = keys[0];
  if (t > 0 && t < 1) {
    const next = keys.findIndex(key => key.at > t);
    a = keys[next < 0 ? keys.length - 1 : next - 1];
    b = next < 0 ? { ...keys[0], at: 1 } : keys[next];
  }
  const local = a === b ? 0 : clamp((t - a.at) / (b.at - a.at));
  const u = a.at <= CONTACT && b.at >= CONTACT ? mix(local, ease(local), .24) : ease(local);
  const hand: Point = [mix(a.hand[0], b.hand[0], u), mix(a.hand[1], b.hand[1], u)];
  const angle = mix(a.angle, b.angle, u);

  const forward = facing === 'down' ? 1 : -1;
  const planted = ease(clamp((t - .455) / .078)) * (1 - ease(clamp((t - .74) / .22)));
  const leftFoot: Point = [mix(-5, -8.25, planted), mix(1.3, 4.85, planted) * forward];
  const rightFoot: Point = [5.75, -2.45 * forward];
  return {
    hand, angle, leftFoot, rightFoot,
    off: [hand[0] - Math.cos(angle) * 6.2, hand[1] - Math.sin(angle) * 6.2] as Point,
    shift: [mix(a.shift[0], b.shift[0], u), mix(a.shift[1], b.shift[1], u)] as Point,
    lean: mix(a.lean, b.lean, u),
    frame: local < .5 ? a.frame : b.frame,
  };
}
