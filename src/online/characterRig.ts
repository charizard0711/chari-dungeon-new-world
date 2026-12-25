import type Phaser from 'phaser';
import assets from '../motionLab/wardrobe-assets.json';
import {wardrobeAtlas,type CostumeAsset,COSTUMES} from '../motionLab/wardrobe';
import {parseLimbParts,type LimbParts} from '../motionLab/originalWeaponRig';
import {DAWN_PROFILE_ARM_PATH,dawnProfileArmArt} from '../motionLab/dawnProfileArm';
import type {Atlas} from '../motionLab/motion';
import {playerAction} from '../playerAnimation';
import {isPlayerArmor,type PlayerVisualFrame,type PlayerGender} from '../playerAppearance';
import type {Dir,Weapon,Shield} from '../types';
import {baseEquipmentKey,isEquipmentVariant} from '../equipmentVariants';
import {recoloredGear} from '../motionLab/wornGear';
import {prepareOutfit,queueStrikePaint} from './moonlit/paint';
import {renderActor,frame as attackDrawing,type Motion,type Outfit} from './moonlit/renderer.js';
import type {MoonInput} from './moonlit/look';
import type {ActorFall} from './actorFall';

const images=new Map<string,Promise<HTMLImageElement>>(),looks=new Map<string,Promise<{body:Atlas;arms:LimbParts}>>();
const catalog=assets as Record<string,CostumeAsset>;
export function loadRigImage(path:string){let promise=images.get(path);if(!promise){promise=new Promise<HTMLImageElement>((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>{images.delete(path);reject(Error('Character asset failed: '+path));};i.src=path;});images.set(path,promise);}return promise;}
export function loadCharacterRig(gender:PlayerGender,armor:string,hair='brown'){
 const base=baseEquipmentKey(armor).replace(/^armor_/,'');
 const selected=isPlayerArmor(base)&&!base.startsWith('weave_')?base:'leather',id=selected+'_'+gender;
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
const SIZE=320,WIDE=384,FEET=204,HEIGHT=104;
// The overhead burst reaches farther above the actor than below it.
// Borrow the spare rows under the soles without enlarging the texture.
// One shared portrait-resolution pass. Keep the original texture dimensions,
// origins and weapon coordinates for Phaser and the combat simulation.
const SAMPLE=2.5;
let portraitPass:CanvasRenderingContext2D|undefined;
function portraitContext(){
 if(!portraitPass){
   const canvas=document.createElement('canvas');
   canvas.width=WIDE*SAMPLE;canvas.height=SIZE*SAMPLE;
   portraitPass=canvas.getContext('2d')!;
 }
 return portraitPass;
}
const NORTH_FEET=FEET+52;
let serial=0;
const itemKey=(item:Weapon|Shield|null)=>item?(item.starred?'star_':'')+item.key:null;

/** World coordinates always live on the same clickable body. Its painted
 * child is anchored at the soles and only uploaded when its pose changes. */
export class CharacterRig {
 charged=false;
 private lastCharge=-1;
 private readonly animateWings=!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 readonly image:Phaser.GameObjects.Image;
 private texture:Phaser.Textures.CanvasTexture;
 private bound?:Phaser.GameObjects.Image;
 private look?:MoonInput;
 private suit?:Outfit;
 private walkFrames=new Map<number,HTMLCanvasElement>();
 private revision=0;
 private lastMotion?:Motion;
 private lastDir?:Dir;
 private lastStep=-1;
 private disposed=false;
 private retryAt=0;
 crowded=false;
 private readonly offset=(serial*13)%40;
 private lastSlice=-1;
 get painted(){return !!this.suit;}
 get auraColor(){return this.suit?.auraColor;}
 constructor(private scene:Phaser.Scene,private onReady:(weaponComposed:boolean,shieldComposed:boolean)=>void=()=>{}){
   const key='character-rig-moon-'+(++serial);
   this.texture=scene.textures.createCanvas(key,SIZE,SIZE)!;
   this.image=scene.add.image(0,0,key).setOrigin(.5,FEET/SIZE).setVisible(false);
   scene.events.on('postupdate',this.syncAlpha,this);
   scene.events.once('shutdown',this.destroy,this);
 }
 private select(look:MoonInput,dir:Dir){
   this.look=look;
   const revision=++this.revision;
   prepareOutfit(look).then(suit=>{
    if(this.disposed||revision!==this.revision)return;
    this.walkFrames.clear();this.suit=suit;
    queueStrikePaint(suit,dir,()=>this.suit===suit&&revision===this.revision&&!!this.bound?.visible);
    this.lastMotion=undefined;
    this.retryAt=0;
   },()=>{
    if(this.disposed||revision!==this.revision)return;
    this.suit=undefined;
    this.retryAt=this.scene.time.now+8000;
   });
 }
 private localWalk=false;
 primeWalk(index:number){
   const suit=this.suit;
   if(this.disposed||!suit||this.charged||suit.weapon.grade==='SSS'||suit.mantleGrade)return;
   this.localWalk=true;
   const dir=(['down','up','left','right'] as const)[index];
   const feet=dir==='up'?NORTH_FEET:FEET;
   const width=this.texture.width,pass=portraitContext();
   pass.clearRect(0,0,width*SAMPLE,SIZE*SAMPLE);
   renderActor(pass,width*SAMPLE/2,feet*SAMPLE,HEIGHT*SAMPLE,suit,dir,'walk',0,this.scene.time.now,false,false);
   const cel=document.createElement('canvas');
   cel.width=width;cel.height=SIZE;
   const g=cel.getContext('2d')!;
   g.imageSmoothingQuality='high';
   g.drawImage(pass.canvas,0,0,width*SAMPLE,SIZE*SAMPLE,0,0,width,SIZE);
   this.walkFrames.set(index*6,cel);
 }
 private draw(dir:Dir,motion:Motion,t:number,x:number,y:number,depth:number,width:number){
   const suit=this.suit!;
   const combat=motion==='attack'||motion==='skill';
   const frameCount=combat?30:motion==='walk'?6:motion==='idle'?1:24;
   const step=Math.min(frameCount-1,Math.floor(t*frameCount));
   // Stagger only other players' continuous effects in crowded scenes.
   // Movement, facing, state changes and the local attack clock stay immediate.
   const slice=Math.floor((this.scene.time.now+this.offset)/40);
   const wings=this.animateWings&&suit.mantleGrade==='SSS'&&motion!=='fall';
   const charge=(this.charged||suit.weapon.grade==='SSS')&&motion!=='fall'&&motion!=='sit'?Math.floor(slice/2):-1;
   const wingRate=this.crowded?2:1;
   const flap=wings&&Math.floor(slice/wingRate)!==Math.floor(this.lastSlice/wingRate);
   if(flap||this.lastCharge!==charge||this.lastMotion!==motion||this.lastDir!==dir||
      this.lastStep!==step&&(!this.crowded||!combat||slice!==this.lastSlice)){
     this.lastSlice=slice;
     // Only the larger blade and lance trails need extra room. Resize once
     // on a loadout change, keeping the same foot position and pixel scale.
     if(this.lastMotion===undefined){
       const width=suit.weapon.type==='greatsword'||suit.weapon.type==='lance'||suit.weapon.type==='dual_sword'?WIDE:SIZE;
       if(this.texture.width!==width){
         this.texture.setSize(width,SIZE);
         this.image.setSizeToFrame().updateDisplayOrigin();
       }
     }
     const feet=dir==='up'?NORTH_FEET:FEET;
     if(this.image.displayOriginY!==feet)this.image.setOrigin(.5,feet/SIZE);
     const g=this.texture.context;
     g.clearRect(0,0,this.texture.width,SIZE);
     this.lastCharge=charge;
     if(!this.localWalk&&this.lastDir!==dir)this.walkFrames.clear();
     const key=['down','up','left','right'].indexOf(dir)*6+step;
     const cacheWalk=motion==='walk'&&!wings&&charge<0&&!suit.mantleGrade;
     const cached=cacheWalk&&this.walkFrames.get(key);
     if(cached)g.drawImage(cached,0,0);
     else{
       const pass=portraitContext(),width=this.texture.width;
       pass.clearRect(0,0,width*SAMPLE,SIZE*SAMPLE);
       renderActor(pass,width*SAMPLE/2,feet*SAMPLE,HEIGHT*SAMPLE,suit,dir,motion,t,this.scene.time.now,combat&&!(motion==='skill'&&this.bound?.getData('sixCast')),this.charged&&charge>=0);
       g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
       g.drawImage(pass.canvas,0,0,width*SAMPLE,SIZE*SAMPLE,0,0,width,SIZE);
       if(cacheWalk){
         const cel=document.createElement('canvas');
         cel.width=width;cel.height=SIZE;
         cel.getContext('2d')!.drawImage(g.canvas,0,0);
         this.walkFrames.set(key,cel);
       }
     }
     this.texture.refresh();
     this.lastMotion=motion;this.lastStep=step;this.lastDir=dir;
   }
   this.image.setPosition(x,y).setScale(width*.9/HEIGHT).setVisible(true);
   if(this.image.depth!==depth+.01)this.image.setDepth(depth+.01);
 }
 update(body:Phaser.GameObjects.Image,weapon:Weapon|null,shield:Shield|null,dir:Dir,frame:PlayerVisualFrame,gender:PlayerGender,elapsed:number,enabled:boolean,attackPhase?:number){
   if(this.disposed||!body.active)return false;
   if(this.bound!==body){
     this.bound?.off('destroy',this.destroy,this);this.bound=body;
     body.once('destroy',this.destroy,this);
   }
   const armor=body.getData('wornArmor')??body.getData('variantArmor')??body.texture.key.replace(/^player_(male|female)_/,'');
   const race=body.getData('race'),hair=body.getData('hairColor')??'brown';
   const necklace=body.getData('wornNecklace')??body.getData('variantNecklace');
   const gloves=body.getData('wornGloves'),boots=body.getData('wornBoots');
   const w=itemKey(weapon),s=itemKey(shield),last=this.look;
   if(!last||last.race!==race||last.gender!==gender||last.hair!==hair||last.armor!==armor||last.weapon!==w||last.shield!==s||
      last.gloves!==gloves||last.boots!==boots||last.necklace!==necklace||this.retryAt&&this.scene.time.now>=this.retryAt){
      this.retryAt=0;
      this.select({gender,race,hair,armor,weapon:w,shield:s,gloves,boots,necklace},dir);
   }
   if(!this.suit){
    this.image.setVisible(false);
    // During revival keep the legacy sprite hidden until the outfit resolves.
    if(body.getData('awaitRevivalPose')&&!this.retryAt){body.setCrop(0,0,0,0);return true;}
    body.setCrop();return false;
   }
   if(body.getData('awaitRevivalPose'))body.setData('awaitRevivalPose',false);
   body.setCrop(0,0,0,0);
   if(!this.image.visible)this.onReady(true,true);
   if(!enabled||!body.visible){this.image.setVisible(false);return true;}
   const chant=body.getData('sanctuaryChant');
   if(typeof chant==='number'){
    this.draw('up','chant',chant,body.x,body.y+body.displayHeight*.41,body.depth,body.displayWidth);
    this.image.setAlpha(body.alpha);
    return true;
   }
   const action=playerAction(frame);
   const fight=action==='attack'||action==='windup';
   const seat=body.getData('seated');
   const motion:Motion=seat?'sit':fight?(body.getData('weaponSkill')?'skill':'attack'):
     action==='walk'?'walk':action==='down'?'fall':'idle';
   const t=seat?Number(body.getData('sitPhase')??1):fight?attackPhase??elapsed/268:motion==='walk'?Number(body.getData('walkPhase')??0):motion==='fall'?1:0;
   this.draw(seat?'down':dir,motion,Math.max(0,Math.min(1,t)),body.x,body.y+body.displayHeight*.41,body.depth,body.displayWidth);
   this.image.setAlpha(body.alpha);
   return true;
 }
 fall(fall:ActorFall,age:number,dir:Dir,x:number,y:number,depth:number){
   if(this.disposed||!this.suit||!this.bound)return false;
   const hit=fall.kind==='knockback';
   // Recoil into the sitting pose, hold, then rise. Death plays to the floor.
   const t=hit?.56*Math.min(1,age/185,Math.max(0,(760-age)/260)):Math.min(1,age/695);
   const facing=hit?(fall.side===1?'left':'right'):dir;
   this.bound.setVisible(false);
   this.draw(facing,'fall',Math.max(0,t),x,y,depth,this.bound.displayWidth);
   return true;
 }
 projectilePoint(dir:Dir){
   if(!this.suit||!this.image.visible)return;
   const pose=attackDrawing(this.suit,dir==='left'?'right':dir,'attack',.51);
   const heldBow=this.suit.weapon.type==='bow'&&!this.suit.weapon.crossbow;
   const offset=heldBow?5:pose.length;
   const dx=pose.hand[0]+Math.cos(pose.angle)*offset;
   const dy=pose.hand[1]+Math.sin(pose.angle)*offset;
   const factor=this.image.scaleX*HEIGHT/300;
   return {x:this.image.x+(dir==='left'?-dx:dx)*factor,y:this.image.y+dy*factor};
 }
 private syncAlpha(){if(this.bound&&this.image.visible)this.image.setAlpha(this.bound.alpha);}
 destroy(){
   if(this.disposed)return;
   this.walkFrames.clear();this.disposed=true;this.suit=undefined;
   this.scene.events.off('postupdate',this.syncAlpha,this);
   this.scene.events.off('shutdown',this.destroy,this);
   this.bound?.off('destroy',this.destroy,this);
   this.image.destroy();this.scene.textures.remove(this.texture.key);
 }
}
