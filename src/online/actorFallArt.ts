import type Phaser from 'phaser';
import {baseEquipmentKey, isEquipmentVariant, variantPainter} from '../equipmentVariants';
import {HAIR_COLORS} from '../motionLab/wardrobe';
import {PLAYER_FRAME_SIZE, playerFrameIndex, type PlayerGender} from '../playerAppearance';
import type {Dir} from '../types';
import {type ActorFall, actorFallPose} from './actorFall';
import {loadRigImage} from './characterRig';

const FRAME=PLAYER_FRAME_SIZE;
const BODY_DISPLAY=64;
const ATLAS_ROOT='assets/characters/actor-fall-v1/';
const AUTHORED_ATLASES=new Set(['male-leather','female-leather','male-aqua','male-crimson']);
const LEATHER_HAIR_MASKS:Record<PlayerGender,readonly (readonly [number,number,number,number])[]>={
 male:[[40,5,67,27],[44,15,72,37],[32,23,66,46],[29,27,62,52],
  [25,25,55,51],[20,32,52,58],[17,39,44,62],[14,49,39,71]],
 female:[[35,6,67,31],[24,11,62,41],[32,17,64,44],[24,19,58,48],
  [25,21,56,50],[18,25,46,55],[13,33,45,61],[12,44,40,72]],
};
const queued=new WeakMap<Phaser.Textures.TextureManager,Set<string>>();
let serial=0;

export interface ActorFallLook {
 gender:PlayerGender;
 armor:string;
 hair:string;
}

function outfit(armor:string) {
 return baseEquipmentKey(armor).replace(/^armor_/,'')||'leather';
}

function authoredKey(look:ActorFallLook) {
 const armor=outfit(look.armor);
 const gender=armor==='aqua'||armor==='crimson'?'male':look.gender;
 const id=`${gender}-${armor}`;
 return AUTHORED_ATLASES.has(id)?id:undefined;
}

export function prepareActorFallArt(scene:Phaser.Scene,look:ActorFallLook) {
 const id=authoredKey(look);
 if(!id)return;
 const manager=scene.textures,key='actor-fall-'+id;
 if(manager.exists(key))return;
 let loading=queued.get(manager);
 if(!loading){loading=new Set();queued.set(manager,loading);}
 if(loading.has(key))return;
 loading.add(key);
 void loadRigImage(ATLAS_ROOT+id+'.webp').then(image=>{
  if(image.width===FRAME*4&&image.height===FRAME*2&&!manager.exists(key)){
   manager.addSpriteSheet(key,image,{frameWidth:FRAME,frameHeight:FRAME});
  }
 }).catch(()=>{loading.delete(key);});
}

type Bounds={top:number;bottom:number;left:number;right:number};
const frameBounds=new WeakMap<Phaser.Textures.Frame,Bounds>();
let scratch:CanvasRenderingContext2D|undefined;

function copyFrame(context:CanvasRenderingContext2D,frame:Phaser.Textures.Frame) {
 context.clearRect(0,0,FRAME,FRAME);
 const image=frame.source.image;
 if(ArrayBuffer.isView(image))return;
 context.drawImage(image,frame.cutX,frame.cutY,frame.cutWidth,frame.cutHeight,0,0,FRAME,FRAME);
}

function boundsOf(frame:Phaser.Textures.Frame) {
 const existing=frameBounds.get(frame);
 if(existing)return existing;
 if(!scratch){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=FRAME;
  scratch=canvas.getContext('2d',{willReadFrequently:true})!;
 }
 copyFrame(scratch,frame);
 const {data}=scratch.getImageData(0,0,FRAME,FRAME);
 let top=FRAME,bottom=0,left=FRAME,right=0;
 for(let y=0;y<FRAME;y++)for(let x=0;x<FRAME;x++){
  if(data[(y*FRAME+x)*4+3]<128)continue;
  top=Math.min(top,y);bottom=Math.max(bottom,y+1);
  left=Math.min(left,x);right=Math.max(right,x+1);
 }
 const result=bottom>top?{top,bottom,left,right}:{top:12,bottom:86,left:24,right:72};
 frameBounds.set(frame,result);
 return result;
}

function colorFrame(context:CanvasRenderingContext2D,frame:Phaser.Textures.Frame,bounds:Bounds,look:ActorFallLook,authored:boolean) {
 copyFrame(context,frame);
 const pixels=context.getImageData(0,0,FRAME,FRAME),data=pixels.data;
 const armor=outfit(look.armor),hooded=['aqua','crimson','pumpkin'].includes(armor);
 const armorTint=isEquipmentVariant(look.armor)?variantPainter('armor',look.armor):undefined;
 const hair=hooded?undefined:HAIR_COLORS.find(color=>color.key===look.hair&&color.key!=='brown');
 const height=bounds.bottom-bounds.top;
 const headBottom=bounds.top+height*.31;
 const mask=authored&&armor==='leather'?LEATHER_HAIR_MASKS[look.gender][Number(frame.name)]:undefined;
 for(let y=bounds.top;y<bounds.bottom;y++)for(let x=bounds.left;x<bounds.right;x++){
  const index=(y*FRAME+x)*4;
  if(data[index+3]<32)continue;
  const r=data[index],g=data[index+1],b=data[index+2];
  const skin=r>140&&g>95&&r>g*1.14&&g>b*1.10;
  const inHair=mask?x>=mask[0]&&y>=mask[1]&&x<mask[2]&&y<mask[3]:y<headBottom;
  const inHead=mask?x>=mask[0]&&y>=mask[1]&&x<mask[2]&&y<mask[3]+8:inHair;
  if(armorTint&&!skin&&(hooded||!inHead))armorTint(data,index);
  if(hair&&inHair&&!skin&&r<188&&r>g*1.12&&g>b*1.07){
   const light=Math.max(.22,Math.min(1.7,(r*.3+g*.59+b*.11)/65));
   for(let c=0;c<3;c++)data[index+c]=Math.min(255,hair.rgb[c]*light);
  }
 }
 context.putImageData(pixels,0,0);
}

/** Render the pose in its own layer so an incoming movement packet cannot replace its frame. */
export function mountActorFallArt(scene:Phaser.Scene) {
 const manager=scene.textures;
 const art=scene.add.image(0,0,'__DEFAULT').setName('online-actor-fall-art').setVisible(false);
 const paintedName='actor-fall-appearance-'+(++serial);
 let painting:Phaser.Textures.CanvasTexture|undefined;
 let paintedFrame:Phaser.Textures.Frame|undefined;
 let paintedLook='';
 let activeFall:ActorFall|undefined;
 let loaded:string|undefined;
 art.once('destroy',()=>{if(painting&&manager.exists(paintedName))manager.remove(paintedName);});

 return {
  update(body:Phaser.GameObjects.Image,pose:ReturnType<typeof actorFallPose>,look:ActorFallLook,dir:Dir,fall:ActorFall,
   x:number,ground:number,depth:number) {
   if(activeFall!==fall){
    activeFall=fall;
    const id=authoredKey(look),key=id&&'actor-fall-'+id;
    loaded=key&&manager.exists(key)?key:undefined;
   }
   const source=loaded??body.texture.key;
   const fallbackFrame=playerFrameIndex(dir,pose.fallback);
   const frame=manager.getFrame(source,loaded?pose.frame:fallbackFrame)??body.frame;
   const bounds=boundsOf(frame);
   const variant=isEquipmentVariant(look.armor)||look.hair!=='brown';
   if(variant){
    painting??=manager.createCanvas(paintedName,FRAME,FRAME)!;
    const appearance=look.armor+'|'+look.hair;
    if(paintedFrame!==frame||paintedLook!==appearance){
     colorFrame(painting.context,frame,bounds,look,!!loaded);
     painting.refresh();paintedFrame=frame;paintedLook=appearance;
    }
    if(art.texture.key!==paintedName)art.setTexture(paintedName);
   }else if(art.texture.key!==frame.texture.key||art.frame!==frame){
    art.setTexture(frame.texture.key,frame.name);
   }
   art.setFlipX(!!loaded&&fall.side>0).setOrigin(.5,bounds.bottom/FRAME)
    .setDisplaySize(BODY_DISPLAY,BODY_DISPLAY).setPosition(x+pose.x,ground)
    .setDepth(depth).setAlpha(body.alpha).setVisible(true);
   body.setVisible(false);
  },
  hide(){art.setVisible(false);},
  destroy(){art.destroy();},
 };
}
