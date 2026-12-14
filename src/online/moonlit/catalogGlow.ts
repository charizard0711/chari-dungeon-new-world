import type Phaser from 'phaser';
import {gear} from './gear.js';
import {relicGlow} from './relicGlow.js';

// Use the catalog icon itself (the held art can have a different orientation).
export function catalogGlow(scene:Phaser.Scene,icon:Phaser.GameObjects.Image,key:string,star:boolean){
 const item=gear.weapon.find(w=>w.key===key&&w.grade==='SSS');
 const parent=icon.parentContainer;
 if(!item)return;
 const image=document.createElement('canvas'),frame=icon.frame;
 // Limit the animated texture to the displayed icon size, including high-DPI cards.
 const ratio=Math.min(1,Math.max(128,icon.displayWidth*1.5)/Math.max(frame.cutWidth,frame.cutHeight));
 image.width=Math.round(frame.cutWidth*ratio);image.height=Math.round(frame.cutHeight*ratio);
 const g=image.getContext('2d')!;
 g.drawImage(frame.source.image as CanvasImageSource,frame.cutX,frame.cutY,frame.cutWidth,frame.cutHeight,0,0,image.width,image.height);
 const spec={image,colors:star?item.starColors:item.colors,grip:[0,0],angle:-Math.PI/4};
 const id='catalog-glow-'+crypto.randomUUID();
 const texture=scene.textures.createCanvas(id,image.width+Math.ceil(image.width*.4),image.height+Math.ceil(image.height*.4));
 if(!texture)return;
 const layer=scene.add.image(icon.x,icon.y,id).setScale(icon.displayWidth/image.width,icon.displayHeight/image.height).setFlipX(icon.flipX);
 if(parent)parent.addAt(layer,parent.getIndex(icon));
 else scene.children.moveBelow(layer,icon);
 const ctx=texture.context;
 const draw=()=>{
  layer.setVisible(icon.visible).setPosition(icon.x,icon.y).setScale(icon.displayWidth/image.width,icon.displayHeight/image.height).setAlpha(icon.alpha);
  if(!icon.visible||parent?.visible===false)return;
  ctx.clearRect(0,0,texture.width,texture.height);
  ctx.save();ctx.translate((texture.width-image.width)/2,(texture.height-image.height)/2);
  relicGlow(ctx,spec,scene.time.now);
  if(icon.displayWidth<110)relicGlow(ctx,spec,scene.time.now);
  ctx.restore();texture.refresh();
 };
 draw();
 const event=scene.time.addEvent({delay:icon.displayWidth<110?100:80,loop:true,callback:draw});
 const dispose=()=>{
  icon.off('destroy',dispose);
  event.remove();layer.destroy();scene.textures.remove(id);
 };
 icon.once('destroy',dispose);
 return dispose;
}
