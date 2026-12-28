import { requestEquipmentArt } from './lazyEquipmentArt';
import type Phaser from 'phaser';
import {baseEquipmentKey,ensureEquipmentVariantTexture,isEquipmentVariant,variantSlot} from './equipmentVariants';
export const REFRESHED_MONSTER_KEYS = ["m_ghost", "m_gear", "m_vine", "m_mud", "m_moss", "m_bat", "m_imp", "m_snake", "m_wisp", "m_guard", "m_jelly", "m_watcher"] as const;
export const REFRESHED_WEAPON_KEYS = ["w_secret_ember", "w_secret_tide", "w_secret_storm", "w_secret_frost", "w_secret_solar", "w_hero_sword", "w_hw_candy", "w_hw_lantern", "w_hw_bat", "w_hw_coffin", "w_hw_harvest", "w_hw_emedral", "w_rune_saber"] as const;
export const PAINTED_MENU_KEYS = ["ui_modal_frame", "ui_close_button", "ui_shop_header", "ui_gacha_header", "ui_settings_header"] as const;
export const ART_REFRESH = Object.fromEntries([...REFRESHED_MONSTER_KEYS, ...PAINTED_MENU_KEYS, ...REFRESHED_WEAPON_KEYS.map(key => `icon_${key}`)].map(key => [key, `assets/art-refresh-v1/${key}.png`]));
export function equipmentIconTexture(key: string,scene?:Phaser.Scene,stream=true) {
 if(scene&&/_(dual_sword|twin_daggers)(_|$)/.test(key)){
  const pair='pair_'+key;
  if(scene.textures.exists(pair))return pair;
  const single=key.includes('dual_sword')?'hd_'+key:key.startsWith('star_')?requestEquipmentArt('icon_'+key):requestEquipmentArt(key);
  if(scene.textures.exists(single)){
   const source=scene.textures.get(single).getSourceImage() as HTMLImageElement;
   if(source.width>32&&!source.src?.startsWith('data:')){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=384;
    const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
    ctx.imageSmoothingQuality='high';
    for(const sign of [-1,1]){
     ctx.save();
     ctx.translate(192,192);
     ctx.scale(sign,1);
     ctx.rotate(-.24);
     ctx.drawImage(source,-118,-145,288,288);
     ctx.restore();
    }
    scene.textures.addCanvas(pair,canvas);
    return pair;
   }
  }
 }
 if(scene?.textures.exists('hd_'+key))return 'hd_'+key;
 if(key.startsWith('star_w_'))return `icon_${key}`;
 if(isEquipmentVariant(key)&&variantSlot(key)){
  const base=requestEquipmentArt(baseEquipmentKey(key));
  if(scene){ensureEquipmentVariantTexture(scene,key);return scene.textures.exists(key)?key:base;}
  return key;
 }
 return (REFRESHED_WEAPON_KEYS as readonly string[]).includes(key) ? `icon_${key}` : stream?requestEquipmentArt(key):key;
}


export const STAR_EQUIPMENT_BACKGROUND = 0x64182c;
export function equipmentIconFlipX(key: string) { return baseEquipmentKey(key)==='armor_dawn'; }
