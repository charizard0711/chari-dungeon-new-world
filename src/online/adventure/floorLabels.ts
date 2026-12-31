// The database uses an ascending floor key for travel and party progress.
export const ORIGIN_FLOOR = 100;
export const ZERO_FLOOR = ORIGIN_FLOOR + 1;
export const floorName = (floor: number) => floor === ZERO_FLOOR ? '零層' : '第' + floor + '層';
export const floorBadge = (floor: number) => (floor === ZERO_FLOOR ? 0 : floor) + 'F';

export function elementalDestination(floor: number, nextFloor: unknown, town: string) {
  if (floor === ZERO_FLOOR || (floor === ORIGIN_FLOOR && nextFloor !== ZERO_FLOOR)) return town + 'へ';
  return floorName(floor + 1) + 'へ';
}
