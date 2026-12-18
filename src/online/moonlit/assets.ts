import {arcadiaArt} from '../../astralWeapons';
/** Local atlas names stay independent of the versioned public asset folders.
 * Gear uses the exact same files as the inventory and the existing player art. */
const base = (import.meta as ImportMeta & {env?: {BASE_URL?: string}}).env?.BASE_URL ?? './';

const special: Record<string, string> = {
  'armor_aqua.webp': 'characters/aqua-vanguard-v1/armor_aqua.webp',
  'armor_crimson.webp': 'characters/crimson-vanguard-v1/armor_crimson.webp',
  'armor_dawn.webp': 'armor-icons-v3/armor_dawn.webp',
  'armor_pumpkin.webp': 'characters/pumpkin-outfit-v3/armor_pumpkin.webp',
  'boots.png': 'online/boots-v1/boots.png',
  'gloves.png': 'online/gloves-v1/gloves.png',
  'dual-star.png': 'characters/weapon-directions-v7/dual-star.png',
  'w_dark_handgun_s.png': 'online/dark-gun-v4/normal.png',
  'star_w_dark_handgun_s.png': 'online/dark-gun-v4/star.png',
};

function gearPath(file: string): string {
  if(file.startsWith('regalia-'))return 'online/regalia-v1/'+file.slice(8);
  const arcadia=arcadiaArt(file.replace(/\.webp$/, ''));
  if(arcadia)return arcadia.slice('assets/'.length);
  if(/^(armor|boots|gloves)_weave_/.test(file))return 'online/wardrobe-v1/'+file;
  if (file.startsWith('n_')) return 'online/mantles-v1/' + file;
  if (special[file]) return special[file];
  if (file.startsWith('armor_')) return 'ui/generated/' + file.replace('_', '-');
  if (file.endsWith('-held.png')) {
    const held = file.replace('-held.png', '.png');
    return /^w_dual_sword_/.test(file) ? 'equipment/directional/' + held : 'online/equipment-v2/held_' + held;
  }
  if (/^(star_)?[sw]_wind_/.test(file)) return 'online/wind-equipment-v1/' + file;
  if (file.startsWith('star_w_')) return 'online/item-icons-v3/' + file;
  if (/^(n_|[sw]_(dark|light)_)/.test(file)) return 'online/equipment-v2/' + file;
  const name = file.slice(2);
  if (file.startsWith('s_')) {
    if (file.startsWith('s_hw_')) return 'halloween-v1/' + file;
    if (name.endsWith('_aegis.png')) return 'shields/elemental/' + name;
    if (/^(chrono_guard|iron_round|mirror_silver|seraph_guard|thorn_guard)\.png$/.test(name)) return 'shields/neutral/' + name;
    return 'shields/expansion-v1/' + file;
  }
  if (name.startsWith('katana_')) return 'katana-v1/' + file;
  if (/^(hw_|secret_|hero_sword\.|rune_saber\.)/.test(name)) return 'art-refresh-v1/icon_' + file;
  if (/_(fire|ice|thunder|water)\.png$/.test(name)) return 'weapons/affinities/' + name;
  return 'weapons/neutral/' + name;
}

export function moonAsset(path: string): string {
  const match = /^(?:\.\/)?(art|gear)\/([\w-]+\.(?:png|webp))$/.exec(path);
  if (!match) throw new Error('Unknown Moonlit asset: ' + path);
  const [, kind, file] = match;
  if (kind === 'art') return base + 'online/moonlit/v1/' + file.replace(/\.png$/, '.webp');
  return base + 'assets/' + gearPath(file);
}

// Decode the full WebP off the animation path. A decoded HTMLImageElement
// can still defer CPU rasterization until the very first drawImage.
export async function decodeSheet(path:string):Promise<ImageBitmap|HTMLImageElement>{
  const url=moonAsset(path);
  if(typeof createImageBitmap==='function'){
    const response=await fetch(url);
    if(!response.ok)throw new Error('Missing animation: '+path);
    const blob=await response.blob();
    try{return await createImageBitmap(blob);}catch{ /* Older WebP implementations */ }
  }
  const image=new Image();
  image.src=url;
  await image.decode();
  return image;
}
