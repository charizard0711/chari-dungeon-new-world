import {windEquipmentKey} from '../windEquipment';
import type Phaser from 'phaser';
import assets from '../motionLab/wardrobe-assets.json';
import {loadWeaponVisual,weaponDefinition,type WeaponVisual} from '../motionLab/weaponVisuals';
import {wardrobeAtlas,type CostumeAsset,COSTUMES} from '../motionLab/wardrobe';
import {drawOriginalRig,parseLimbParts,type LimbParts} from '../motionLab/originalWeaponRig';
import {DAWN_PROFILE_ARM_PATH,dawnProfileArmArt} from '../motionLab/dawnProfileArm';
import {registerVerticalRanged} from '../motionLab/verticalRanged';
import type {Atlas} from '../motionLab/motion';
import {playerAction} from '../playerAnimation';
import {isPlayerArmor,PLAYER_WALK_FRAMES,type PlayerVisualFrame,type PlayerGender} from '../playerAppearance';
import type {Dir,Weapon,Shield} from '../types';
import {baseEquipmentKey,ensureEquipmentVariantTexture,isEquipmentVariant} from '../equipmentVariants';
import {recoloredGear} from '../motionLab/wornGear';
import {isTwoHanded} from '../equipmentRules';

const images=new Map<string,Promise<HTMLImageElement>>(),looks=new Map<string,Promise<{body:Atlas;arms:LimbParts}>>();
const catalog=assets as Record<string,CostumeAsset>;
let blankWeapon:HTMLCanvasElement|undefined;
export function loadRigImage(path:string){let promise=images.get(path);if(!promise){promise=new Promise<HTMLImageElement>((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>{images.delete(path);reject(Error('Character asset failed: '+path));};i.src=path;});images.set(path,promise);}return promise;}
export function loadCharacterRig(gender:PlayerGender,armor:string,hair='brown'){
 const base=baseEquipmentKey(armor).replace(/^armor_/,'');
 const selected=isPlayerArmor(base)?base:'leather',id=selected+'_'+gender;
 const variant=isEquipmentVariant(armor)?'star_armor_'+selected:undefined;
 const key=[id,hair,variant].join(':');
 let promise=looks.get(key);
 if(!promise){
  const asset=catalog[id]??catalog['leather_'+gender];
  const covered=COSTUMES.some(c=>c.key===selected&&'hood'in c&&c.hood);
  const profile=selected==='dawn'?loadRigImage(DAWN_PROFILE_ARM_PATH).catch(()=>undefined):undefined;
  promise=Promise.all([loadRigImage(asset.path),loadRigImage(asset.arms),profile]).then(([body,arms,profileImage])=>{
   const parts=parseLimbParts(arms);
   if(profileImage){
    const art=dawnProfileArmArt(profileImage);
    if(variant){
     const dye=(image:HTMLCanvasElement)=>recoloredGear(image,'armor',variant,image.width,image.height);
     const recolor=(L:typeof art.left)=>({upper:dye(L.upper),forearm:dye(L.forearm),fist:dye(L.fist)});
     parts.profileArm={left:recolor(art.left),right:recolor(art.right)};
    }else parts.profileArm=art;
   }
   // The last four textures are bare hands.
   if(variant)for(let i=0;i<8;i++)parts[i]=recoloredGear(parts[i],'armor',variant,parts[i].width,parts[i].height);
   return {body:wardrobeAtlas(body,asset,hair,covered,variant),arms:parts};
  });
  looks.set(key,promise);
  promise.catch(()=>{if(looks.get(key)===promise)looks.delete(key);});
  if(looks.size>32)looks.delete(looks.keys().next().value!);
 }
 return promise;
}
let serial=0,angles:Promise<void>|undefined;
export async function prepareCharacterAppearance(gender:PlayerGender,armor:string,hair:string,weaponKey?:string|null){const starred=isEquipmentVariant(weaponKey),sheet=weaponDefinition(baseEquipmentKey(weaponKey));await Promise.all([loadCharacterRig(gender,armor,hair),sheet?loadWeaponVisual(sheet,starred,loadRigImage):Promise.resolve()]);}
type Args=[Phaser.GameObjects.Image,Weapon|null,Shield|null,Dir,PlayerVisualFrame,PlayerGender,number,boolean,number?];
/** A small isolated texture per actor, uploaded only when its pose changes.
 * The original image remains the interaction/position anchor, with an empty crop.
 * No updates to physics, combat timing, player state, or saved equipment. */
export class CharacterRig {
 readonly image:Phaser.GameObjects.Image;
 private texture:Phaser.Textures.CanvasTexture;
 private args?:Args;private bound?:Phaser.GameObjects.Image;
 private look?:{body:Atlas;arms:LimbParts};private visual?:WeaponVisual;private art?:HTMLImageElement;private lookKey='';private artKey='';private signature='';private nextDraw=0;private disposed=false;
 constructor(private scene:Phaser.Scene,private onReady:(weaponComposed:boolean,shieldComposed:boolean)=>void=()=>{}){
  const key='character-rig-v6-'+(++serial);this.texture=scene.textures.createCanvas(key,256,256)!;this.image=scene.add.image(0,0,key).setVisible(false);
  scene.events.on('postupdate',this.syncAlpha,this);scene.events.once('shutdown',this.destroy,this);
  angles??=Promise.all([['handgun','gun'],['bow','bow']].map(async([type,file])=>registerVerticalRanged(type,await loadRigImage('/assets/characters/wardrobe-v5/'+file+'-vertical.png')))).then(()=>{}).catch(()=>{angles=undefined;});
 }
 update(...args:Args){this.args=args;if(this.bound!==args[0]){this.bound=args[0];this.bound.once('destroy',this.destroy,this);}return this.refresh();}
 private refresh(){
  if(this.disposed||!this.args)return false;
  const [body,weapon,shield,dir,frame,gender,rawElapsed,enabled,attackPhase]=this.args;let elapsed=rawElapsed;
  if(!body.active){this.destroy();return false;}
  const variantArmor=body.getData('variantArmor') as string|undefined;
  const variantNecklace=body.getData('variantNecklace') as string|undefined;
  const armor=variantArmor??body.texture.key.replace(/^player_(male|female)_/,'');
  const hasHoodFringe=armor==='aqua'||armor==='crimson';
  const hair=String(body.getData('hairColor')??'brown'),lookKey=gender+':'+armor+':'+hair;
  if(lookKey!==this.lookKey){this.lookKey=lookKey;this.look=undefined;loadCharacterRig(gender,armor,hair).then(look=>{if(!this.disposed&&this.lookKey===lookKey){this.look=look;this.signature='';}}).catch(()=>{});}
  const sheet=weapon?weaponDefinition(weapon.key):undefined,artKey=weapon?(weapon.starred?sheet?.star:sheet?.held)??'':'';
  if(artKey!==this.artKey){this.artKey=artKey;this.art=undefined;this.visual=undefined;if(artKey&&sheet)loadWeaponVisual(sheet,!!weapon?.starred,loadRigImage).then(visual=>{if(!this.disposed&&this.artKey===artKey){this.visual=visual;this.art=visual.image;this.signature='';}}).catch(()=>{});}
  const gloves=body.getData('wornGloves'),boots=body.getData('wornBoots'),seated=!!body.getData('seated');
  const externalWeapon=!!weapon&&!this.art;
  let shieldArt:HTMLImageElement|HTMLCanvasElement|undefined;
  let shieldKey=shield?.key;
  if(shield?.starred){
   const variant='star_'+shield.key;ensureEquipmentVariantTexture(this.scene,variant);
   if(this.scene.textures.exists(variant))shieldKey=variant;
  }
  if(shieldKey&&!isTwoHanded(weapon)&&this.scene.textures.exists(shieldKey)){
   const source=this.scene.textures.get(shieldKey).getSourceImage();
   if(source instanceof HTMLCanvasElement||source instanceof HTMLImageElement&&!source.src.startsWith('data:'))shieldArt=source;
  }
  // Compose the north-facing shield even while the weapon uses its older layer.
  const integratedShield=(shield&&windEquipmentKey(shield.key))||(externalWeapon&&dir!=='up')?undefined:shieldArt;
  if(!this.look||externalWeapon&&!gloves&&!boots&&!integratedShield&&!variantArmor&&!variantNecklace&&!hasHoodFringe){body.setCrop();this.image.setVisible(false);return false;}
  const action=playerAction(frame),attack=action==='attack'||action==='windup',walk=action==='walk',heavy=weapon?.weaponType==='greatsword',windup=heavy?200:58,duration=heavy?460:268;
  const attackRate=Number(body.getData('attackRate')??1);elapsed/=attackRate;
  const legacyAttackPhase=Math.min(1,(elapsed+(action==='attack'?windup:0))/duration);
  const t=attack?(!externalWeapon?attackPhase??legacyAttackPhase:legacyAttackPhase):walk?Number(body.getData('walkPhase')??Math.max(0,PLAYER_WALK_FRAMES.indexOf(frame as typeof PLAYER_WALK_FRAMES[number]))/PLAYER_WALK_FRAMES.length):0;
  const phase=attack?Math.round(t*24):walk?Math.floor(t*8):0;
  const signature=[gloves,boots,seated,variantArmor,variantNecklace,externalWeapon,lookKey,artKey,integratedShield&&shieldKey,dir,action,phase].join('|');
  if(signature!==this.signature&&(this.scene.time.now>=this.nextDraw||!this.signature)){
   this.nextDraw=this.scene.time.now+1000/30;this.signature=signature;
   const g=this.texture.context;g.clearRect(0,0,256,256);g.save();g.translate(128,176);
   const type=weapon?.weaponType??'dagger';
   if(!blankWeapon){blankWeapon=document.createElement('canvas');blankWeapon.width=blankWeapon.height=1;}
   drawOriginalRig(g,this.look.body,this.look.arms,this.art??blankWeapon as unknown as HTMLImageElement,type,this.visual?.directional??false,dir,t,attack,walk,2,false,{...this.visual?.options,shield:integratedShield,seated,gloves,boots,variantNecklace,externalWeapon});
   g.restore();this.texture.refresh();
  }
  body.setCrop(0,0,0,0);this.onReady(!externalWeapon,!!integratedShield);
  const scale=body.displayWidth/43.52/2;
  const offset=body.displayHeight*.41;
  this.image.setPosition(body.x-Math.sin(body.rotation)*offset,body.y+Math.cos(body.rotation)*offset).setOrigin(.5,176/256).setScale(scale).setRotation(body.rotation).setAlpha(body.alpha).setVisible(enabled&&body.visible&&frame!=='down');
  if(this.image.depth!==body.depth+.01)this.image.setDepth(body.depth+.01);
  return !externalWeapon;
 }
 private syncAlpha(){if(this.bound&&this.image.visible)this.image.setAlpha(this.bound.alpha);}
 destroy(){if(this.disposed)return;this.disposed=true;this.scene.events.off('postupdate',this.syncAlpha,this);this.scene.events.off('shutdown',this.destroy,this);this.bound?.off('destroy',this.destroy,this);this.image.destroy();this.scene.textures.remove(this.texture.key);}
}
