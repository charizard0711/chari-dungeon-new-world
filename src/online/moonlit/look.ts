import {baseEquipmentKey, isEquipmentVariant} from '../../equipmentVariants';
import {gear, type MoonItem} from './gear.js';

export interface MoonInput {
  race?:import('../races').Race;
  gender: string;
  hair: string;
  weapon?: string | null;
  shield?: string | null;
  armor?: string | null;
  necklace?: string | null;
  gloves?: string | null;
  boots?: string | null;
}

export function equippedLook(hero:import('../worldApi').OnlineCharacter):MoonInput {
  const {gear}=hero;
  return {
    gender:hero.gender,race:hero.race??'human',hair:hero.hair_color??'brown',
    armor:gear.armor?gear.armor_key:'',weapon:gear.weapon?gear.weapon_key:null,
    shield:gear.shield?gear.shield_key:null,necklace:gear.necklace?gear.necklace_key:null,
    gloves:gear.gloves?gear.gloves_key:null,boots:gear.boots?gear.boots_key:null,
  };
}

const items = new Map<string, MoonItem>();
for (const group of Object.values(gear)) {
  for (const item of group) items.set(item.key, item);
}

const signatureWeapons = new Set(['w_dark_greatsword_a', 'w_dark_lance_s', 'w_dark_bow_s']);
const hairColors = new Set(['brown', 'black', 'silver', 'gold', 'red', 'blue']);

// These two paintings are presentation-only outfits, not extra drops. Keep the
// actual equipped keys on the character for stats, persistence and tooltips.
const leather = items.get('armor_leather')!;
const eclipse = {...items.get('armor_arcane')!, key: 'armor_eclipse'};
const shade = {...leather, key: 'armor_shade'};

/** Shared by character cards, the barber and world actors. Resolve on a change
 * of equipment, not per animation frame. Armor can arrive as 'plate' in a
 * world packet or 'armor_plate' in the equipment catalog. */
export function moonLook(input: MoonInput) {
  const get = (slot: keyof typeof gear) => {
    const key = baseEquipmentKey(input[slot]);
    const item = items.get(slot === 'armor' && !key.startsWith('armor_') ? 'armor_' + key : key);
    return item?.slot === slot ? item : null;
  };
  const held = get('weapon');
  const shield = held?.twoHanded ? null : get('shield');
  const worn = get('armor');
  const gloves = get('gloves');
  const boots = get('boots');
  const necklace = get('necklace');
  const star = {
    armor: !!worn && isEquipmentVariant(input.armor),
    weapon: !!held && isEquipmentVariant(input.weapon),
    shield: !!shield && isEquipmentVariant(input.shield),
    gloves: !!gloves && isEquipmentVariant(input.gloves),
    boots: !!boots && isEquipmentVariant(input.boots),
    necklace: !!necklace && isEquipmentVariant(input.necklace),
  };

  let armor = worn ?? leather;
  if (worn && held && !shield && !star.armor && signatureWeapons.has(held.key)) {
    if (armor.key === 'armor_arcane') armor = eclipse;
    else if (armor.key === 'armor_leather') armor = shade;
  }
  return {
    race: input.race,
    gender: input.gender === 'female' ? 'female' : 'male',
    hair: hairColors.has(input.hair) ? input.hair : 'brown',
    bare: !input.armor, armor, shield, gloves, boots, necklace, star,
    // An empty hand uses the quick strike timeline but never shows a dagger.
    unarmed: !held,
    weapon: held ?? items.get('w_iron_dagger')!,
  };
}

export type MoonLook = ReturnType<typeof moonLook>;
