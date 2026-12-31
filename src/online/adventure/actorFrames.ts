type Direction = 'down' | 'left' | 'right' | 'up';

// Rows of six full-body poses. Mirror only the west row for east.
export function actionFrame(dir: Direction, stride?: number, charge?: number, impact?: number) {
  const first = dir === 'down' ? 0 : dir === 'up' ? 12 : 6;
  const index = (t: number, count: number) => Math.min(count - 1, Math.max(0, Math.floor(t * count)));
  if (charge !== undefined) return first + 18 + index(charge, 3);
  if (impact !== undefined) return first + 21 + index(impact, 3);
  return first + index(stride ?? 0, 6);
}

// The boss atlas also contains the original three rows of four and a front-facing finale.
export function readyFrame(dir: Direction, pose: number) {
  return (dir === 'down' ? 36 : dir === 'up' ? 44 : 40) + pose;
}
export function ceremonyFrame(age: number, defeat: boolean) {
  if (defeat) return age < 250 ? 51 : age < 720 ? 52 : 53;
  return age < 770 ? 48 : age < 1240 ? 49 : age < 2110 ? 50 : 49;
}
