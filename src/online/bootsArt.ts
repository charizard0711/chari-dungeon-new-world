import {wovenSets} from '../armorSets';
import {ORIGINAL_BOOTS as BOOTS_DEFS,ORIGINAL_GLOVES as GLOVES_DEFS} from '../townEquipment';
export function preloadBoots(scene:any){
 for(const set of wovenSets){
  const key=set.boots;
  if(!scene.textures.exists(key))scene.load.image(key,'assets/online/regalia-v1/'+key+'.webp');
 }
 if(!scene.textures.exists(BOOTS_DEFS[0].key))scene.load.image('boots_source','assets/online/boots-v1/boots.png');}
export function prepareBoots(scene:any){if(scene.textures.exists(BOOTS_DEFS[0].key))return;const image=scene.textures.get('boots_source').getSourceImage(),w=image.width/5,h=image.height/2;BOOTS_DEFS.forEach((b,i)=>{const c=document.createElement('canvas');c.width=c.height=320;c.getContext('2d',{willReadFrequently:true})!.drawImage(image,i%5*w,Math.floor(i/5)*h,w,h,0,0,320,320);scene.textures.addCanvas(b.key,c);});scene.textures.remove('boots_source');}

export function preloadGloves(scene:any){
 for(const set of wovenSets){
  const key=set.gloves;
  if(!scene.textures.exists(key))scene.load.image(key,'assets/online/regalia-v1/'+key+'.webp');
 }
 for(const glove of GLOVES_DEFS)if(!scene.textures.exists(glove.key))scene.load.image(glove.key,'assets/online/regalia-v1/'+glove.key+'.webp');
}
