import {arcadiaArt} from './astralWeapons';
import type Phaser from 'phaser';
import {expansionEquipmentKey} from './townEquipment';
let game:Phaser.Game|undefined;
const pending=new Set<string>();
const failedUntil=new Map<string,number>();
// A loader may finish after its scene has shut down. Those images have no
// consumer and otherwise remain in TextureManager until the tab closes.
let serial=0;
const inFlight=new Set<string>();
function discardOrphan(key:string){
 if(!key.startsWith('lazy_')||inFlight.has(key))return;
 const owner=game;
 queueMicrotask(()=>{
  if(owner&&owner===game&&!inFlight.has(key)&&owner.textures.exists(key))owner.textures.remove(key);
 });
}
export function configureLazyEquipmentArt(value:Phaser.Game){
 game?.textures.off('addtexture',discardOrphan);
 game=value;pending.clear();inFlight.clear();failedUntil.clear();
 game.textures.on('addtexture',discardOrphan);
}
/** Swap a fully loaded texture atomically, preserving atlas frames and sprite sizes. */
export function requestEquipmentArt(key:string):string {
 if(!game||pending.has(key)||(failedUntil.get(key)??0)>Date.now())return key;
 if(game.textures.exists(key)){
  const source=game.textures.get(key).getSourceImage() as HTMLImageElement;
  if(source?.tagName==='IMG'&&!source.src.startsWith('data:'))return key;
 }
 const scene=game.scene.getScenes(true).find(s=>s.sys.settings.key==='OnlineTownScene')??game.scene.getScenes(true)[0];
 if(!scene)return key;
 const manifest=game.registry.get('assetManifest') as {key:string;kind:string;path:string;config?:any}[]|undefined;
 const entry=manifest?.find(e=>e.key===key);
 const starred=key.startsWith('star_w_')||key.startsWith('sheath_star_');
 if(!entry&&!starred)return key;
 const folder=expansionEquipmentKey(key.replace(/^sheath_/, '').replace(/^star_/,''))?'online/equipment-v2':key.startsWith('sheath_')?'katana-sheaths-v1':'star-weapons-v1';
 const path=key.startsWith('star_w_dark_handgun_')?'assets/online/dark-gun-v4/star.png':arcadiaArt(key)??entry?.path??`assets/${folder}/${key}.webp`,kind=entry?.kind==='spritesheet'?'spritesheet':'image',temporary=`lazy_${++serial}_${key}`;
 pending.add(key);inFlight.add(temporary);
 const stopped=()=>{
  inFlight.delete(temporary);
  if(game?.textures.exists(temporary))game.textures.remove(temporary);
  pending.delete(key);scene.load.off('loaderror',failed);scene.load.off(`filecomplete-${kind}-${temporary}`,complete);};
 const failed=(file:any)=>{if(file.key!==temporary)return;scene.events.off('shutdown',stopped);inFlight.delete(temporary);pending.delete(key);failedUntil.set(key,Date.now()+10000);scene.load.off('loaderror',failed);scene.load.off(`filecomplete-${kind}-${temporary}`,complete);};
 const complete=()=>{
  inFlight.delete(temporary);failedUntil.delete(key);
  scene.events.off('shutdown',stopped);scene.load.off('loaderror',failed);
  if(!game?.textures.exists(temporary)){pending.delete(key);return;}
  const images:Phaser.GameObjects.Image[]=[];
  const visit=(objects:Phaser.GameObjects.GameObject[])=>{for(const object of objects){const image=object as Phaser.GameObjects.Image;if(image.texture?.key===key)images.push(image);const children=(object as Phaser.GameObjects.Container).list;if(Array.isArray(children))visit(children);}};
  for(const active of game.scene.getScenes(true))visit(active.children.list);
  const replacements=images.map(image=>({image,width:image.displayWidth,height:image.displayHeight,frame:image.frame.name}));
  if(game.textures.exists(key))game.textures.remove(key);
  game.textures.renameTexture(temporary,key);
  const texture=game.textures.get(key);
  for(const {image,width,height,frame} of replacements)if(image.active)image.setTexture(key,texture.has(frame)?frame:undefined).setDisplaySize(width,height);
  pending.delete(key);game.textures.emit('addtexture',key,texture);scene.events.emit('refresh');
 };
 scene.events.once('shutdown',stopped);scene.load.once(`filecomplete-${kind}-${temporary}`,complete);scene.load.on('loaderror',failed);
 if(kind==='spritesheet')scene.load.spritesheet(temporary,path,entry!.config);else scene.load.image(temporary,path);
 scene.load.start();return key;
}
