import type {Atlas,Frame,Point} from './motion';
import {isEquipmentVariant,variantPainter} from '../equipmentVariants';
export type Gender='male'|'female';
export const COSTUMES=[
 {key:'leather',name:'旅人の革装',grade:'D',icon:'/assets/ui/generated/armor-leather.png'},
 {key:'chain',name:'鎖帷子',grade:'C',icon:'/assets/ui/generated/armor-chain.png'},
 {key:'plate',name:'騎士の板金鎧',grade:'B',icon:'/assets/ui/generated/armor-plate.png'},
 {key:'arcane',name:'秘術装甲',grade:'A',icon:'/assets/ui/generated/armor-arcane.png'},
 {key:'dragon',name:'竜鱗神鎧',grade:'S',icon:'/assets/ui/generated/armor-dragon.png'},
 {key:'dawn',name:'暁白の聖装',grade:'SS',icon:'/assets/armor-icons-v3/armor_dawn.webp'},
 {key:'aqua',name:'蒼白の天聖鎧',grade:'SSS',icon:'/assets/characters/celestial-armor-v9/armor_aqua.webp',hood:true},
 {key:'crimson',name:'紅黒の天聖鎧',grade:'SSS',icon:'/assets/characters/celestial-armor-v9/armor_crimson.webp',hood:true},
 {key:'pumpkin',name:'かぼちゃの騎士服',grade:'A',icon:'/assets/characters/pumpkin-outfit-v3/armor_pumpkin.webp',hood:true},
] as const;
export type Costume=typeof COSTUMES[number];
export const HAIR_COLORS=[
 {key:'brown',name:'ブラウン',rgb:[110,65,37]},
 {key:'black',name:'ブラック',rgb:[31,39,50]},
 {key:'silver',name:'シルバー',rgb:[191,207,220]},
 {key:'gold',name:'ブロンド',rgb:[218,171,73]},
 {key:'red',name:'ワインレッド',rgb:[152,42,57]},
 {key:'blue',name:'ミッドナイトブルー',rgb:[47,89,154]},
] as const;
export interface CostumeAsset {path:string;cols:number;rows:number;directions:number[];arms:string;rowBounds?:number[];attackDirections?:number[];}
// The celestial atlases keep the face registration fixed through all walk and attack frames.
// The three masks follow the visible fringe in each 96px cell. The rear view is fully covered.
const hoodFringes=[
 [[45,29,6],[45,30,6],[45,31,2],[50,31,1]],
 [[40,29,3],[39,30,4],[40,31,2],[41,32,1]],
 [[53,29,3],[53,30,5],[54,31,2],[55,32,1]],
] as const;
const hoodOpenings=[[48.5,32,4.3,3.9],[41.4,32,3.8,4.2],[54.8,32,3.8,4.2]] as const;

/** Anchor the sleeve under the painted shoulder, in the rig's 40-unit body space. */
function profileShoulder(frame:Frame,data:Uint8ClampedArray,width:number,scale:number,side:-1|1):Point{
 const y=Math.round(frame.root[1]-26/scale);
 if(y>=0&&y<frame.ch){
  const alpha=(x:number)=>data[((frame.sy+y)*width+frame.sx+x)*4+3];
  for(let front=side===1?frame.cw-1:0;front>=0&&front<frame.cw;front-=side){
   if(alpha(front)<128)continue;
   let back=front;
   while(back-side>=0&&back-side<frame.cw&&alpha(back-side)>=128)back-=side;
   const span=Math.abs(front-back);
   // A thin decoration or outline does not supply enough room for a sleeve joint.
   if(span*scale>=4){
    const inset=Math.min(Math.round(4.4/scale),Math.floor(span*.58));
    return [(front-side*inset-frame.root[0])*scale,(y-frame.root[1])*scale];
   }
   front=back;
  }
 }
 return [-side*1.5,-26];
}

/** Frame metadata is measured from alpha, while cells stay on their authored grid. */
export function wardrobeAtlas(image:HTMLImageElement,asset:CostumeAsset,hair:string,covered:boolean,armorKey?:string):Atlas{
 const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
 const g=canvas.getContext('2d',{willReadFrequently:true})!;g.drawImage(image,0,0);
 const pixels=g.getImageData(0,0,canvas.width,canvas.height),data=pixels.data,frames:Frame[]=[],heights:number[]=[],tops:number[]=[];
 const color=HAIR_COLORS.find(c=>c.key===hair)??HAIR_COLORS[0];
 const rows=[...asset.directions,...asset.attackDirections??[]];
 const paintArmor=armorKey&&isEquipmentVariant(armorKey)?variantPainter('armor',armorKey):undefined;
 const celestial=asset.path.includes('/celestial-armor-v9/');
 const faceLift=asset.path.endsWith('_female.png')?1:0;
 for(let row=0;row<rows.length;row++)for(let col=0;col<asset.cols;col++){
  const sourceRow=rows[row],sx=Math.round(col*image.width/asset.cols),sy=asset.rowBounds?.[sourceRow]??Math.round(sourceRow*image.height/asset.rows),cw=Math.round((col+1)*image.width/asset.cols)-sx,ch=(asset.rowBounds?.[sourceRow+1]??Math.round((sourceRow+1)*image.height/asset.rows))-sy;
  let top=ch,bottom=0,left=cw,right=0;
  for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const i=((sy+y)*canvas.width+sx+x)*4;if(data[i+3]<128){data[i+3]=0;continue;}top=Math.min(top,y);bottom=Math.max(bottom,y);left=Math.min(left,x);right=Math.max(right,x);}
  const height=bottom-top+1;heights.push(height);tops.push(top);
  if(!covered&&hair!=='brown')for(let y=top;y<top+height*.235;y++)for(let x=left;x<=right;x++){
   const i=((sy+y)*canvas.width+sx+x)*4,r=data[i],gr=data[i+1],b=data[i+2];
   const isHair=data[i+3]>28&&r>gr*1.12&&gr>b*1.08&&r<185&&!(r>135&&gr>92)&&Math.abs(x-(left+right)/2)<height*.26;
   if(!isHair)continue;const light=Math.max(.22,Math.min(1.7,(r*.3+gr*.59+b*.11)/65));
   for(let n=0;n<3;n++)data[i+n]=Math.min(255,color.rgb[n]*light);
  }
  const opening=celestial?hoodOpenings[row%4]:undefined;
  if(paintArmor)for(let y=covered?top:Math.floor(top+height*.29);y<=bottom;y++)for(let x=left;x<=right;x++){
   if(opening){
    const [cx,cy,rx,ry]=opening,dx=(x-cx)/rx,dy=(y+faceLift-cy)/ry;
    if(dx*dx+dy*dy<1)continue;
   }
   paintArmor(data,((sy+y)*canvas.width+sx+x)*4);
  }
  const fringe=celestial?hoodFringes[row%4]:undefined;
  if(fringe)for(const [x,y,length] of fringe)for(let n=0;n<length;n++){
   const i=((sy+y-faceLift)*canvas.width+sx+x+n)*4;
   if(!data[i+3])continue;
   const light=.35+(data[i]*.24+data[i+1]*.61+data[i+2]*.15)/330+(n===1?.22:0);
   for(let c=0;c<3;c++)data[i+c]=color.rgb[c]*light;
  }
  // Register the torso beneath the head rather than the atlas-cell center.
  // Painted frames have asymmetric capes and uneven empty margins.
  let headLeft=cw,headRight=0;
  for(let y=top;y<top+height*.23;y++)for(let x=0;x<cw;x++)if(data[((sy+y)*canvas.width+sx+x)*4+3]>=128){headLeft=Math.min(headLeft,x);headRight=Math.max(headRight,x);}
  const root:Point=[headRight>=headLeft?(headLeft+headRight)/2:cw/2,bottom];frames.push({sx,sy,cw,ch,root,hand:[cw*.4,ch*.58],off:[cw*.6,ch*.58]});
 }
 g.putImageData(pixels,0,0);const walkingHeights=heights.slice(0,4*asset.cols).sort((a,b)=>a-b);const height=walkingHeights[Math.floor(walkingHeights.length/2)],scale=40/height;
 // Register the head/torso vertically as well: lifted gait feet must not move the shoulders away from the arm rig.
 frames.forEach((frame,i)=>{
  frame.root[1]=tops[i]+height-1;
  const direction=Math.floor(i/asset.cols)%4;
  if(direction===1||direction===2)frame.profileShoulder=profileShoulder(frame,data,canvas.width,scale,direction===1?-1:1);
 });
 // Renderer has eight animation phases; source atlases may have seven painted gait frames.
 const normalized:Frame[]=[];for(let row=0;row<rows.length;row++)for(let f=0;f<8;f++)normalized.push(frames[row*asset.cols+Math.min(asset.cols-1,Math.floor(f*asset.cols/8))]);
 return {image:canvas,frames:normalized.slice(0,32),attackFrames:asset.attackDirections?normalized.slice(32):undefined,scale};
}
