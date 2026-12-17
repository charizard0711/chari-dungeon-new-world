import {paintPortrait} from './moonlit/paint';
import type Phaser from 'phaser';
import {loadCharacterRig, loadRigImage} from './characterRig';
import {loadWeaponVisual,weaponDefinition} from '../motionLab/weaponVisuals';
import {baseEquipmentKey, isEquipmentVariant} from '../equipmentVariants';
import {isTwoHanded} from '../equipmentRules';
import {recoloredGear} from '../motionLab/wornGear';
import {drawOriginalRig} from '../motionLab/originalWeaponRig';
import {portraitGround} from '../motionLab/portraitStand';
import {isPlayerArmor, playerSheetKey, playerSheetPath} from '../playerAppearance';
import {windEquipmentArt, windEquipmentKey} from '../windEquipment';
import type {WeaponType} from '../types';
import type {OnlineCharacter} from './worldApi';

const SIZE = 384;
const CENTER = SIZE / 2;
const SOURCE_FEET = 300;
const FEET = Math.round(SIZE * .925);
const MAGNIFY = 3.5;
const SAFE_MARGIN = 8;
export function equippedCharacterAppearance(character:OnlineCharacter) {
 const armorKey = baseEquipmentKey(character.gear.armor_key).replace(/^armor_/,'');
 const armor = character.gear.armor && isPlayerArmor(armorKey) ? armorKey : 'leather';
 const weapon = character.gear.weapon ? character.gear.weapon_key ?? 'w_iron_dagger' : null;
 const shield = character.gear.shield ? character.gear.shield_key ?? null : null;
 return {armor,weapon,shield,sheet:playerSheetKey(character.gender,armor),path:playerSheetPath(character.gender,armor)};
}

function framePortrait(source:HTMLCanvasElement, sole:number) {
 const out = document.createElement('canvas');
 out.width = out.height = SIZE;
 const pixels = source.getContext('2d')!.getImageData(0,0,SIZE,SIZE).data;
 let left = SIZE, right = 0, top = SIZE, bottom = 0;
 for (let y=0;y<SIZE;y++) for(let x=0;x<SIZE;x++) {
  if (pixels[(y*SIZE+x)*4+3] <= 32) continue;
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 // Frame around the torso and floor. The silhouette only limits unusually long gear.
 const scale = Math.min(
  SIZE*.73/(40*MAGNIFY),
  (CENTER-SAFE_MARGIN)/Math.max(CENTER-left,right-CENTER,1),
  (FEET-SAFE_MARGIN)/Math.max(sole-top,1),
  (SIZE-FEET-SAFE_MARGIN)/Math.max(bottom-sole,1)
 );
 out.getContext('2d')!.drawImage(source,CENTER-CENTER*scale,FEET-sole*scale,SIZE*scale,SIZE*scale);
 return out;
}

async function loadShield(scene:Phaser.Scene, key:string) {
 const base = baseEquipmentKey(key);
 const manifest = scene.registry.get('assetManifest') as {key:string;path:string}[] | undefined;
 const path = windEquipmentKey(base) ? windEquipmentArt(base) : manifest?.find(entry=>entry.key===base)?.path;
 if (!path) return;
 const image = await loadRigImage(path);
 return isEquipmentVariant(key) ? recoloredGear(image,'shield',key,image.width,image.height) : image;
}

/** The lobby, creation and barber share an isolated static portrait. */
export function mountCharacterPreview(scene:Phaser.Scene,character:OnlineCharacter) {
 const root = document.createElement('div');
 root.className='online-character-preview';
 root.setAttribute('role','img');
 root.setAttribute('aria-label',`${character.name}の装備中の見た目`);
 root.dataset.previewState='loading';
 const status = document.createElement('span');
 status.textContent='装備を読み込み中…';
 root.append(status);
 void (async()=>{
  const {gear} = character;
  const look = equippedCharacterAppearance(character);
  const armor = gear.armor && isEquipmentVariant(gear.armor_key) ? gear.armor_key! : look.armor;
  const def = weaponDefinition(baseEquipmentKey(look.weapon));
  const shieldKey = isTwoHanded(def && {weaponType:def.weaponType as WeaponType,dual:def.dual}) ? null : look.shield;
  const portrait = await paintPortrait({
    gender:character.gender,race:character.race??'human',hair:character.hair_color??'brown',armor:gear.armor?armor:'',weapon:look.weapon,shield:shieldKey,
    gloves:gear.gloves?gear.gloves_key:null,boots:gear.boots?gear.boots_key:null,
    necklace:gear.necklace?gear.necklace_key:null,
  }).catch(()=>undefined);
  if(!root.isConnected)return;
  if(portrait){
    root.replaceChildren(portrait);
  }else{
    // Keep the legacy portrait as an offline fallback if new art is unavailable.
    const [rig,visual,shield] = await Promise.all([
     loadCharacterRig(character.gender,armor,character.hair_color??'brown'),
     def ? loadWeaponVisual(def,isEquipmentVariant(look.weapon),loadRigImage).catch(()=>undefined) : undefined,
     shieldKey ? loadShield(scene,shieldKey).catch(()=>undefined) : undefined,
    ]);
    if (!root.isConnected) return;
    const source=document.createElement('canvas');
    source.width=source.height=SIZE;
    const g=source.getContext('2d',{willReadFrequently:true})!;
    g.translate(CENTER,SOURCE_FEET);
    const art=visual?.image??document.createElement('canvas') as unknown as HTMLImageElement;
    drawOriginalRig(g,rig.body,rig.arms,art,def?.weaponType??'dagger',visual?.directional??false,
     'down',0,false,false,MAGNIFY,false,{
      ...visual?.options,portrait:true,externalWeapon:!visual,shield,
      gloves:gear.gloves?gear.gloves_key:undefined,boots:gear.boots?gear.boots_key:undefined,
      variantNecklace:gear.necklace?gear.necklace_key:undefined,
     });
    root.replaceChildren(framePortrait(source,SOURCE_FEET+portraitGround(rig.body)*MAGNIFY));
  }
  root.dataset.previewState='ready';
  root.dataset.armor=look.armor;
  root.dataset.weapon=look.weapon??'';
  root.dataset.shield=look.shield??'';
 })().catch(()=>{
  if (!root.isConnected) return;
  status.textContent='見た目を読み込めませんでした';
  root.dataset.previewState='error';
 });
 return root;
}
