import type { OnlineCharacter } from './worldApi';

export const CARRIED_EQUIPMENT_LIMIT = 150;
export const WAREHOUSE_EQUIPMENT_LIMIT = 300;

type Equipment = NonNullable<OnlineCharacter['equipment']> | NonNullable<OnlineCharacter['warehouse']>['equipment'];

export function equipmentTotal(equipment: Equipment | undefined) {
  return Object.values(equipment ?? {}).reduce((count, entries) => count + entries.length, 0);
}

export function itemStackLimit(key: string, warehouse = false) {
  if (warehouse) return 999;
  if (key.startsWith('spirit-egg-')) return 9_999;
  if (key === 'potion') return 300;
  if (key === 'dynamite' || key === 'mystery_bread') return 30;
  return 99;
}

export function carriedCapacityMessage(character: Pick<OnlineCharacter, 'equipment' | 'inventory'> | null, consumableKey?: string) {
  if (!character) return;
  if (consumableKey !== undefined) {
    const limit = itemStackLimit(consumableKey);
    if ((character.inventory[consumableKey] ?? 0) >= limit) {
      return `この消耗品は${limit.toLocaleString()}個まで持てます。`;
    }
  } else if (equipmentTotal(character.equipment) >= CARRIED_EQUIPMENT_LIMIT) {
    return '装備がいっぱいです。売却するか、倉庫に預けてください。';
  }
}
