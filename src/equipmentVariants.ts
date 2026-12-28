import type Phaser from 'phaser';

export const baseEquipmentKey=(key?:string|null)=>key?.replace(/^star_/,'').replace(/^((?:armor_)?pumpkin)_(?:male|female)$/,'$1')??'';
export const isEquipmentVariant=(key?:string|null)=>!!key?.startsWith('star_');
const newSlots=['armor','shield','gloves','boots','necklace'] as const;
type VariantSlot=typeof newSlots[number];
type RGB=readonly [number,number,number];
// Each finish defines the dyed material, metal and trim separately.
type Finish={dye:RGB;metal:RGB;trim:RGB};
const finishes={
 teal:{dye:[31,168,154],metal:[129,163,188],trim:[239,154,75]},
 ivory:{dye:[203,72,86],metal:[219,227,222],trim:[232,175,74]},
 violet:{dye:[137,107,236],metal:[139,183,206],trim:[105,236,186]},
 sapphire:{dye:[57,124,224],metal:[147,178,215],trim:[238,183,83]},
 jade:{dye:[39,194,106],metal:[167,194,185],trim:[248,205,104]},
 ember:{dye:[217,79,70],metal:[130,146,184],trim:[117,219,241]},
 royal:{dye:[174,61,121],metal:[116,155,210],trim:[229,187,110]},
 orchid:{dye:[144,75,204],metal:[201,121,84],trim:[188,225,92]},
 amber:{dye:[222,144,40],metal:[135,156,184],trim:[93,218,231]},
 verdigris:{dye:[58,153,93],metal:[97,108,131],trim:[225,169,83]},
 moonstone:{dye:[159,57,129],metal:[102,144,168],trim:[102,231,211]},
} satisfies Record<string,Finish>;
type FinishKey=keyof typeof finishes;
const outfitFinishes:Record<string,FinishKey>={
 weave_heavy_d:'jade',
 weave_light_d:'royal',
 weave_wa_d:'ember',
 weave_special_d:'sapphire',
 weave_heavy_c:'ember',
 weave_light_c:'violet',
 weave_wa_c:'jade',
 weave_special_c:'teal',
 weave_heavy_b:'ember',
 weave_light_b:'royal',
 weave_wa_b:'jade',
 weave_special_b:'sapphire',
 weave_heavy_a:'violet',
 weave_light_a:'ember',
 weave_wa_a:'sapphire',
 weave_special_a:'jade',
 weave_heavy_s:'jade',
 weave_light_s:'ember',
 weave_wa_s:'teal',
 weave_special_s:'violet',
 weave_heavy_ss:'royal',
 weave_light_ss:'teal',
 weave_wa_ss:'sapphire',
 weave_special_ss:'ivory',
 weave_heavy_sss:'ember',
 weave_light_sss:'sapphire',
 weave_wa_sss:'jade',
 weave_special_sss:'ember',
 leather:'teal',chain:'ivory',plate:'violet',arcane:'moonstone',dragon:'verdigris',
 dawn:'royal',aqua:'ember',crimson:'jade',pumpkin:'orchid',pumpkin_knight:'jade',pumpkin_witch:'amber',
};
const gloveFinishes:Record<string,FinishKey>={
 leather:'sapphire',chain:'teal',plate:'amber',arcane:'jade',dragon:'royal',
 dawn:'violet',aqua:'ember',crimson:'jade',pumpkin_knight:'ivory',pumpkin_witch:'amber',
};
const accessoryFinishes:Record<string,FinishKey>={
 n_ash:'royal',n_wine:'violet',n_stag:'teal',n_wolf:'ivory',n_moon:'ember',n_emperor:'jade',n_fallen:'sapphire',
 n_amber:'sapphire',n_jade:'royal',n_sapphire:'amber',n_amethyst:'jade',
 n_ruby:'teal',n_opal:'violet',n_celestial:'ember',
 s_iron_round:'ember',s_mirror_silver:'sapphire',s_thorn_guard:'orchid',s_chrono_guard:'jade',s_seraph_guard:'royal',
 s_flame_aegis:'violet',s_tidal_aegis:'ivory',s_storm_aegis:'teal',s_frost_aegis:'amber',
 s_oak_guard:'teal',s_scout_guard:'sapphire',s_steel_bastion:'amber',s_pilgrim_guard:'royal',
 s_duelist_guard:'jade',s_watchman_guard:'ember',s_sun_guard:'sapphire',s_moon_guard:'amber',
 s_requiem_guard:'ivory',s_prism_guard:'violet',s_ember_guard:'teal',s_pearl_guard:'royal',
 s_thunder_crown:'sapphire',s_glacier_guard:'amber',s_arcadia_guard:'jade',
};
export function variantSlot(key:string):VariantSlot|undefined{
 const base=baseEquipmentKey(key);
 return base.startsWith('s_')?'shield':base.startsWith('n_')?'necklace':newSlots.find(slot=>base.startsWith(slot+'_'));
}
export function variantFinish(slot:VariantSlot,key:string):Finish{
 const base=baseEquipmentKey(key);
 const outfit=base.replace(/^(armor|boots|gloves)_/,'');
 const selected=slot==='gloves'?(outfit.startsWith('weave_')?outfitFinishes:gloveFinishes)[outfit]:
  slot==='armor'||slot==='boots'?outfitFinishes[outfit]:accessoryFinishes[base];
 if(selected)return finishes[selected];
 if(base.startsWith('s_light_'))return finishes.royal;
 if(base.startsWith('s_dark_'))return finishes.amber;
 return finishes.teal;
}
export function equipmentCatalogKey(slot:string,key:string){
 return (slot==='armor'?'armor_':'')+baseEquipmentKey(key);
}
export function equippedExtraHp(gear:Record<string,unknown>){
 return 50*newSlots.filter(slot=>gear[slot]===true&&isEquipmentVariant(String(gear[slot+'_key']??''))).length;
}
/** Keeps the authored highlights, engraved detail and alpha for each material. */
export function variantPainter(slot:VariantSlot,key:string){
 const {dye,metal,trim}=variantFinish(slot,key);
 const clothInWarmShadows=/^(leather|chain|plate|arcane|dawn)$/.test(baseEquipmentKey(key).replace(/^(armor|boots|gloves)_/,''));
 const clamp=(value:number)=>Math.min(1,Math.max(0,value));
 return (d:Uint8ClampedArray,i:number)=>{
  if(!d[i+3])return;
  const r=d[i],g=d[i+1],b=d[i+2],max=Math.max(r,g,b),chroma=max-Math.min(r,g,b);
  const trimWeight=clamp(Math.min(r-g*1.05,g-b*1.09,g-(clothInWarmShadows?104:62),g*1.93-r)/22);
  const dyeWeight=Math.max(clamp((chroma-max*.14)/20),clamp((93-max)/27));
  const light=(max*.57+(r*.24+g*.64+b*.12)*.43)/255;
  const shade=.16+light*.94;
  const gleam=clamp((light-.52)/.48)*(.42-.14*dyeWeight);
  for(let c=0;c<3;c++){
   const ground=metal[c]+(dye[c]-metal[c])*dyeWeight;
   const material=ground+(trim[c]-ground)*trimWeight;
   d[i+c]=material*shade+(255-material)*gleam;
  }
 };
}
export function paintVariant(pixels:ImageData,slot:VariantSlot,key:string){
 const paint=variantPainter(slot,key);
 for(let i=0;i<pixels.data.length;i+=4)paint(pixels.data,i);
}

export function ensureEquipmentVariantTexture(scene:Phaser.Scene,key:string){
 const slot=isEquipmentVariant(key)?variantSlot(key):undefined;
 if(!slot||scene.textures.exists(key))return;
 const base=baseEquipmentKey(key);
 const frame=scene.textures.getFrame(scene.textures.exists('hd_'+base)?'hd_'+base:base);
 if(!frame||frame.cutWidth<8||frame.cutHeight<8)return;
 const source=frame.source.image as CanvasImageSource;
 if(source instanceof HTMLImageElement&&source.src.startsWith('data:'))return;
 const canvas=document.createElement('canvas');
 const side=Math.max(frame.cutWidth,frame.cutHeight);
 canvas.width=canvas.height=side;
 const g=canvas.getContext('2d',{willReadFrequently:true})!;
 g.drawImage(source,frame.cutX,frame.cutY,frame.cutWidth,frame.cutHeight,
   Math.floor((side-frame.cutWidth)/2),Math.floor((side-frame.cutHeight)/2),frame.cutWidth,frame.cutHeight);
 const pixels=g.getImageData(0,0,side,side);paintVariant(pixels,slot,key);g.putImageData(pixels,0,0);
 scene.textures.addCanvas(key,canvas);
}

export function ensureWindShieldVariant(scene:Phaser.Scene,key:string){
 const variant='held_star_'+key;
 if(scene.textures.exists(variant))return;
 const source=scene.textures.getFrame('held_'+key,'0')?.source.image;
 if(!(source instanceof HTMLImageElement)||source.width!==256||source.height!==64)return;
 const canvas=document.createElement('canvas');
 canvas.width=source.width;canvas.height=source.height;
 const context=canvas.getContext('2d',{willReadFrequently:true})!;
 context.drawImage(source,0,0);
 const pixels=context.getImageData(0,0,canvas.width,canvas.height);
 paintVariant(pixels,'shield',key);context.putImageData(pixels,0,0);
 const texture=scene.textures.addCanvas(variant,canvas);
 for(let i=0;i<4;i++)texture?.add(i,0,i*64,0,64,64);
}
