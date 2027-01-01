import type Phaser from 'phaser';
import {entryCourt} from './entryCourt';
import {stationTheme, waystationKey} from './waystationTheme';

type Tile={x:number;y:number};
type Sprite=Phaser.GameObjects.Image;
const T=48;

export function preloadWaystation(scene:Phaser.Scene,floor:number) {
 if(!entryCourt(floor))return;
 for(const name of Object.values(stationTheme(floor).art)){
  const key=waystationKey(name);
  if(!scene.textures.exists(key))scene.load.image(key,'assets/online/waystations/'+name+'.webp');
 }
}

function fit(image:Sprite,width:number,height:number){
 return image.setScale(Math.min(width/image.width,height/image.height));
}
export function skinWaystone(image:Sprite,floor:number) {
 const key=waystationKey(stationTheme(floor).art.crystal);
 if(image.scene.textures.exists(key))fit(image.setTexture(key).setName('landing-crystal'),78,82);
}

export function mountWaystation(scene:Phaser.Scene,floor:number,overhang:(i:Sprite)=>void){
 const c=entryCourt(floor);
 if(!c)return;
 const {art,light,velvet,style}=stationTheme(floor);
 const items:{image:Sprite;tile:Tile;tall:boolean}[]=[];
 const inlay=scene.add.graphics().setDepth(-3.45);
 const sparks=scene.add.graphics().setDepth(99).setBlendMode('ADD');
 const piece=(name:keyof typeof art,p:Tile,w:number,h:number,offsetX=0,offsetY=0,depth=p.y+.65,anchor=p)=>{
  const image=fit(scene.add.image((p.x+.5+offsetX)*T,(p.y+1+offsetY)*T,waystationKey(art[name]))
   .setName('landing-'+name).setOrigin(.5,1).setDepth(depth),w,h);
  items.push({image,tile:anchor,tall:depth>0&&image.displayHeight>55});
  return image;
 };
 // A darker inlaid runner frames the safe path. Leave the tile seams readable.
 // Even-width passages are centred between tiles. Keep the arch, seal and runner aligned.
 const archShift=floor===5?1.5:floor===4?0.5:0;
 const x=(c.exit.x+.5+archShift)*T,y=c.y*T,h=(c.h-.25)*T;
 const gold=style===7?0xc5e7ff:0xf1cc83;
 const rugWidth=floor===4?1.46*T:2.64*T;
 const endY=floor===3?(c.crystal.y+.3)*T:floor===6?c.crystal.y*T:y+h;
 inlay.fillStyle(velvet,.45).fillRect(x-rugWidth/2,y,rugWidth,endY-y);
 for(const side of [-1,1]){
  const edge=x+side*rugWidth/2;
  inlay.fillStyle(0x211729,.74).fillRect(edge-4,y,8,endY-y);
  for(const dx of [-3,3])inlay.lineStyle(1.3,gold,.8).lineBetween(edge+dx,y,edge+dx,endY);
  for(let n=y+24;n<endY;n+=T){
   inlay.fillStyle(gold,.92).fillTriangle(edge-4,n,edge,n-6,edge+4,n).fillTriangle(edge-4,n,edge,n+6,edge+4,n);
  }
 }
 for(let n=y+T;n<endY;n+=T)inlay.lineStyle(1,0x1d1920,.4).lineBetween(x-rugWidth/2+5,n,x+rugWidth/2-5,n);
 const sealY=c.y+(floor===3?4:floor===4?2:3);
 const seal=piece('seal',{x:c.exit.x,y:sealY},150,150,archShift,0,-3.4);
 seal.setOrigin(.5).setY((sealY+.5)*T).setAlpha(.81);
 const flip=floor%2===1&&floor!==3;
 const station=flip?c.right:c.left, monument=flip?c.left:c.right;
 function shadow(p:Tile,width:number,dx=0){
  inlay.fillStyle(0x110e1d,.29).fillEllipse((p.x+.5+dx)*T,(p.y+.85)*T,width,16);
 }
 for(const p of [station,monument])shadow(p,158);
 piece('station',station,188,station===c.left?145:168);
 piece('landmark',monument,184,monument===c.left?149:171);
 shadow(c.bench,92,.5);
 piece('bench',c.bench,98,64,.5,0,c.bench.y+.1);
 const flames:Sprite[]=[];
 if(floor!==3){
  shadow(c.brazier,52);
  flames.push(piece('brazier',c.brazier,69,88));
 }
 // Do not cover the crystal, speed tile, railway approach or either seat.
 for(const [i,p] of [c.lampL,c.lampR].entries()){
  shadow(p,46);
  const sentry=floor===20||floor%3!==0;
  piece(sentry?'statue':'lamp',p,sentry?(floor===4?59:86):48,sentry?101:85);
  const side=i?1:-1,edge=i?c.x+c.w-1:c.x;
  const verge={x:edge,y:c.y+c.h-2};
  piece('garden',verge,94,118,.42*side,0,verge.y+.45);
  piece('lamp',{x:edge,y:c.y+2},43,86,.14*side);
 }
 // Outer stonework sits on the lip of the terrace. The railway opening stays clear.
 const south=c.y+c.h;
 const lane=floor===3?21:floor===4?55:34;
 for(let i=c.x;i+2<c.x+c.w;i+=3){
  if(floor!==6&&i+2>=lane-2&&i<=lane+2)continue;
  piece('wall',{x:i+1,y:south},T*3+2,81,0,.12,south+.1,{x:i+1,y:south-1}).setDisplaySize(T*3+2,62);
 }
 const arch=piece('arch',c.exit,204,172,archShift,.05,c.exit.y+.2);
 const focal=[c.crystal,...flames.map(a=>({x:a.x/T-.5,y:a.y/T-1}))];
 let active=true;
 return {
  update(canSee:(x:number,y:number)=>boolean,player:Tile,time:number){
   const near=player.x>=c.x-14&&player.x<=c.x+c.w+14&&player.y>=c.y-10&&player.y<=south+9;
   if(!near&&!active)return;
   active=near;
   inlay.setVisible(near);
   sparks.clear();
   const px=(player.x+.5)*T,py=(player.y+.6)*T;
   for(const {image,tile,tall} of items){
    image.setVisible(near&&canSee(tile.x,tile.y));
    if(!image.visible||!tall)continue;
    const behind=py<image.y&&py>image.y-image.displayHeight-8&&Math.abs(px-image.x)<image.displayWidth*.5+9;
    image.setAlpha(behind?(image===arch?.52:.34):1);
    overhang(image);
   }
   if(!near)return;
   for(const [j,p] of focal.entries()){
    if(!canSee(p.x,p.y))continue;
    const fx=(p.x+.5)*T,fy=(p.y+1)*T-(j?flames[0].displayHeight*.76:54);
    const wave=Math.sin(time*.005+j*2.7);
    for(let n=1;n<=4;n++)sparks.fillStyle(light,.046+.01*wave).fillCircle(fx,fy,5+n*5+2*wave);
    for(let i=0;i<9;i++){
     const t=(time/(j?880:1730)+i*.618)%1;
     const dx=Math.sin(5*t+i*3.6)*(j?12:23);
     const by=fy+(j?4:20)-t*(j?37:60);
     const alpha=Math.sin(t*Math.PI);
     sparks.fillStyle(light,.85*alpha).fillEllipse(fx+dx,by,2.6*alpha,(j?6:3.6)*alpha);
    }
   }
  },
  destroy(){for(const {image} of items)image.destroy();inlay.destroy();sparks.destroy();}
 };
}
