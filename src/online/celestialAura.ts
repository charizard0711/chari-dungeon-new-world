import type Phaser from 'phaser';
import {baseEquipmentKey, isEquipmentVariant} from '../equipmentVariants';
import {gear} from './moonlit/gear.js';

export type CelestialAuraColor = 'crimson' | 'jade' | 'aqua' | 'ember' | 'violet';

// Use the garment's actual cloth dye, independently of trim and weapon color.
const robes=new Map(gear.armor.filter(a=>a.grade==='SSS').map(a=>[a.key,a]));
export function celestialAuraColor(key?:string|null, starred=isEquipmentVariant(key)):CelestialAuraColor|undefined {
  const item=robes.get('armor_'+baseEquipmentKey(key).replace(/^armor_/,''));
  if(!item)return;
  const dye=(starred?item.starColors:item.colors)[0];
  const rgb=parseInt(dye.slice(1),16),r=rgb>>16,g=(rgb>>8)&255,b=rgb&255;
  if(g>r&&g>b)return 'jade';
  if(b>r&&b>g)return r>g?'violet':'aqua';
  return b>g?'crimson':'ember';
}

// Reuse all 48 frames, including the additive light at the feet. Build once
// per scene on demand, preserving white highlights and the alpha channel.
function violetSheet(image:HTMLImageElement|ImageBitmap){
  const canvas=document.createElement('canvas');
  canvas.width=image.width;canvas.height=image.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
  ctx.drawImage(image,0,0);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),d=pixels.data;
  for(let i=0;i<d.length;i+=4){
    const peak=d[i],low=d[i+1];
    d[i]=low+.61*(peak-low);
    d[i+2]=peak;
  }
  ctx.putImageData(pixels,0,0);
  return canvas;
}

const WIDTH=112, HEIGHT=208, COUNT=48;
const keyFor=(color:CelestialAuraColor)=>'moonlit-mist-v1-'+color;
type MistSheet={key:string;loaded:boolean;retryAt:number};
const byScene=new WeakMap<Phaser.Scene, Map<CelestialAuraColor,MistSheet>>();

async function loadMist(color:CelestialAuraColor){
  const url='online/moonlit/mist-v1/'+(color==='violet'?'crimson':color)+'.webp';
  // Decode the full sheet before tinting it. Drawing a WebP straight into
  // getImageData can force synchronous decoding during the first frame.
  if(color==='violet'&&typeof createImageBitmap==='function'){
    const bitmap=await fetch(url).then(r=>r.blob()).then(blob=>createImageBitmap(blob)).catch(()=>null);
    if(bitmap){
      try{return violetSheet(bitmap)}finally{bitmap.close()}
    }
  }
  const image=new Image();
  image.src=url;
  await image.decode();
  return color==='violet'?violetSheet(image):image;
}

export async function portraitMist(color:CelestialAuraColor){
  const sheet=await loadMist(color);
  return (g:CanvasRenderingContext2D,ms:number,front:boolean)=>{
    const frame=Math.floor(ms*24/1000)%COUNT;
    const w=WIDTH*(front?.45:.48),h=front?64:144;
    g.save();
    if(front){g.globalCompositeOperation='lighter';g.globalAlpha=.74;}
    g.drawImage(sheet,frame%8*WIDTH,Math.floor(frame/8)*HEIGHT+(front?144:0),WIDTH,h,
      -w/2,-(front?50:126)*.85,w,h*.85);
    g.restore();
  };
}

function requestSheet(scene:Phaser.Scene,color:CelestialAuraColor){
  let sheets=byScene.get(scene);
  if(!sheets){
    sheets=new Map();
    byScene.set(scene,sheets);
    const owned=sheets;
    scene.events.once('shutdown',()=>{
      byScene.delete(scene);
      for(const {key,loaded} of owned.values()){
        if(loaded&&scene.textures.exists(key))scene.textures.remove(key);
      }
      owned.clear();
    });
  }
  const prior=sheets.get(color);
  if(prior&&(!prior.retryAt||scene.time.now<prior.retryAt))return prior;
  const key=keyFor(color);
  const entry:MistSheet={key,loaded:false,retryAt:0};
  sheets.set(color,entry);
  loadMist(color).then(image=>{
    if(sheets.get(color)!==entry)return;
    // This sheet is static. CanvasTexture would duplicate all 48 frames in
    // a second pixel buffer just to support editing operations we never use.
    const texture=image instanceof HTMLCanvasElement?scene.textures.create(key,image):scene.textures.addImage(key,image);
    if(image instanceof HTMLCanvasElement)texture?.add('__BASE',0,0,0,image.width,image.height);
    if(!texture)throw Error('Failed to register '+key);
    // The cloud is behind the cloak. Only the low wisps and reflected light
    // cross the actor's boots. Keep both in the same texture for batching.
    for(let i=0;i<COUNT;i++){
      const x=i%8*WIDTH,y=Math.floor(i/8)*HEIGHT;
      texture.add(i,0,x,y,WIDTH,144);
      texture.add(i+COUNT,0,x,y+144,WIDTH,64);
    }
    entry.loaded=true;
  }).catch(()=>{if(sheets.get(color)===entry)entry.retryAt=scene.time.now+10000;});
  return entry;
}

let sequence=0;
export function createCelestialAura(scene:Phaser.Scene){
  const back=scene.add.image(0,0,'__DEFAULT').setOrigin(.5,126/144).setVisible(false);
  const front=scene.add.image(0,0,'__DEFAULT').setOrigin(.5,50/64).setBlendMode('ADD').setVisible(false);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const offset=(sequence++*17)%COUNT;
  let sheet:MistSheet|undefined, current:CelestialAuraColor|undefined, last=-1;
  function hide(){back.setVisible(false);front.setVisible(false);}
  return {
    update(color:CelestialAuraColor,x:number,y:number,depth:number,time:number,visible=true,impact=0){
      const camera=scene.cameras.main.worldView;
      if(!visible||x<camera.left-56||x>camera.right+56||y<camera.top-20||y>camera.bottom+116){
        hide();return;
      }
      if(current!==color||!sheet||sheet.retryAt&&time>=sheet.retryAt){
        sheet=requestSheet(scene,color);
        current=color;
        last=-1;
      }
      if(!sheet.loaded){hide();return;}
      const next=reduced?0:(Math.floor(time*24/1000)+offset)%COUNT;
      if(last===-1){
        back.setTexture(sheet.key,next).setScale(.48,.85);
        front.setTexture(sheet.key,next+COUNT).setScale(.45,.85);
      }else if(last!==next){
        back.setFrame(next);front.setFrame(next+COUNT);
      }
      last=next;
      back.setVisible(true).setPosition(x,y);
      front.setVisible(true).setPosition(x,y);
      front.setAlpha(reduced ? .65 : .74+.26*impact);
      if(back.depth!==depth-.025)back.setDepth(depth-.025);
      if(front.depth!==depth+.045)front.setDepth(depth+.045);
    },
    hide,
    destroy(){back.destroy();front.destroy();}
  };
}
