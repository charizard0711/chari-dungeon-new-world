import type Phaser from 'phaser';
import {baseEquipmentKey, isEquipmentVariant} from '../equipmentVariants';

export type CelestialAuraColor = 'crimson' | 'jade' | 'aqua' | 'ember';

// Keep the finish of the equipped *instance*. The base texture is shared by
// normal and starred equipment and cannot tell us which fabric is visible.
export function celestialAuraColor(key?:string|null, starred=isEquipmentVariant(key)):CelestialAuraColor|undefined {
  switch(baseEquipmentKey(key).replace(/^armor_/,'')){
    case 'weave_heavy_sss':return starred?'ember':'aqua';
    case 'weave_light_sss':return starred?'aqua':'jade';
    case 'weave_wa_sss':return starred?'jade':'ember';
    case 'weave_special_sss':return starred?'ember':'crimson';
    case 'crimson': return starred ? 'jade' : 'crimson';
    case 'aqua': return starred ? 'ember' : 'aqua';
  }
}

const WIDTH=112, HEIGHT=208, COUNT=48;
const keyFor=(color:CelestialAuraColor)=>'moonlit-mist-v1-'+color;
type MistSheet={key:string;loaded:boolean;retryAt:number};
const byScene=new WeakMap<Phaser.Scene, Map<CelestialAuraColor,MistSheet>>();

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
  const image=new Image();
  image.src='online/moonlit/mist-v1/'+color+'.webp';
  image.decode().then(()=>{
    if(sheets.get(color)!==entry)return;
    const texture=scene.textures.addImage(key,image);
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
        back.setTexture(sheet.key,next).setScale(.91,.85);
        front.setTexture(sheet.key,next+COUNT).setScale(.91,.85);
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
