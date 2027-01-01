import type Phaser from 'phaser';
import {planRouteArt,type RoutePlan} from './routeLayout';
import {routeFinish} from './routeMaterials';

export const ROUTE_STONES='route-stones';
const path='assets/online/route-art-v1/';
const plinths='route-plinths';
const fixture=(i:number)=>'route-fixtures-'+i;
const landmark=(id:number)=>'route-monument-'+id;
const frames={lamp:0,garden:1,finial:2,mosaic:3};
const sky=(id:number)=>'route-vista-'+id;
const tile=48;
type Image=Phaser.GameObjects.Image;

export function preloadRouteScenery(scene:Phaser.Scene,id:number){
 const [,,stone,garden]=routeFinish(id);
 if(id!==4&&id!==5&&!scene.textures.exists(sky(id))){
  const url=id<=30?'assets/online/journeys-v1/floor-'+id+'.webp':id<=50?
   path+'vista'+id+'.webp':'assets/online/arc50/journey'+id+'.webp';
  scene.load.image(sky(id),url);
 }
 if(!scene.textures.exists(plinths))scene.load.spritesheet(
  plinths,path+'plinths.webp',{frameWidth:192,frameHeight:96});
 if(!scene.textures.exists(ROUTE_STONES))scene.load.spritesheet(
  ROUTE_STONES,path+'stones.webp',{frameWidth:48,frameHeight:48});
 if(!scene.textures.exists(landmark(id)))scene.load.image(landmark(id),path+'landmark'+id+'.webp');
 for(const k of new Set([stone,garden])){
  if(!scene.textures.exists(fixture(k)))scene.load.spritesheet(
   fixture(k),path+'fixtures'+k+'.webp',{frameWidth:176,frameHeight:176});
 }
}

// Use exactly the same panorama both below the floors and over opaque
// fog. Hidden enemies and terrain are never sampled into this layer.
function mountBackdrop(scene:Phaser.Scene,id:number,plan:RoutePlan,fog:Phaser.GameObjects.Graphics){
 const backdrop=scene.add.image(0,0,sky(id)).setDepth(-8).setName('elemental-sky');
 const covered=scene.add.image(0,0,sky(id)).setDepth(fog.depth+.3)
  .setMask(fog.createGeometryMask()).setName('elemental-sky-fog');
 const ratio=backdrop.width/backdrop.height;
 const tint=id===3?0x856f75:id===6?0x79697a:0x8592a7;
 backdrop.setTint(tint);
 covered.setTint(tint);
 function update(){
  const view=scene.cameras.main.worldView;
  const width=Math.max(view.width+80,(view.height+80)*ratio),height=width/ratio;
  const offsetX=(view.centerX/(plan.rows[0].length*tile)-.5)*56;
  const x=view.centerX+offsetX,y=view.centerY+(view.centerY/(plan.rows.length*tile)-.5)*58;
  backdrop.setDisplaySize(width,height).setPosition(x,y);
  covered.setDisplaySize(width,height).setPosition(x,y);
 }
 update();
 return {update,destroy(){covered.clearMask(true);covered.destroy();backdrop.destroy();}};
}

export function mountRouteScenery(scene:Phaser.Scene,id:number,plan:RoutePlan,
 reveal?:(image:Image)=>void,fog?:Phaser.GameObjects.Graphics){
 const backdrop=fog&&mountBackdrop(scene,id,plan,fog);
 const [,,stone,garden]=routeFinish(id);
 const decor=planRouteArt(id,plan).map(({kind,anchor,x,y,size})=>{
  const inlay=kind==='mosaic';
  const texture=kind==='landmark'?landmark(id):fixture(kind==='garden'?garden:stone);
  // Place large monuments toward the outside of side walls; the inward
  // edge stops at the seam before the walkable cell.
  const side=kind==='landmark'&&x!==anchor.x;
  const inset=side?(x-anchor.x)*.87:0;
  // A cantilever below the outer edge makes balconies read as part of
  // the wall. A lintel already rests on the cap of a wall.
  const base=side?scene.add.image((x+.5+inset)*tile,(y+.78)*tile,plinths,stone)
   .setName('route-balcony').setOrigin(.5,0).setDisplaySize(size+7,48)
   .setDepth(-2.3).setVisible(false):undefined;
  const image=scene.add.image((x+.5+inset)*tile,(y+(inlay ? .5 : .96))*tile,texture,kind==='landmark'?undefined:frames[kind])
   .setOrigin(.5,inlay ? .5 : .98).setDepth(inlay?-3.4:-2.2+y*.001)
   .setName('route-'+kind).setVisible(false);
  image.setScale(size/Math.max(image.width,image.height));
  if(inlay)image.setAlpha(.47);
  return {image,anchor,inlay,base,lamp:kind==='lamp'};
 });
 const glints=scene.add.graphics().setName('route-glints').setDepth(-2.06).setBlendMode('ADD');
 const lanternColor=[0xff852c,0x65caff,0xba64ff,0xffae43,0x62ffc5,0xffc65b,0x70ffff,0x8bd6ff,
  0xff9d51,0xffcb5a,0xffdf9d,0xff5757,0x71baff,0xafff72,0xffd068,0xd295ff][stone];
 let last=-Infinity;
 return {
  update(see:(x:number,y:number)=>boolean){
   backdrop?.update();
   const t=scene.time.now;
   const paint=t-last>50;
   if(paint){last=t;glints.clear();}
   for(const {image,anchor,inlay,base,lamp} of decor){
    const visible=see(anchor.x,anchor.y);
    if(visible!==image.visible)image.setVisible(visible);
    if(base){
     if(base.visible!==visible)base.setVisible(visible);
     if(visible)reveal?.(base);
    }
    if(visible&&!inlay)reveal?.(image);
    if(!visible||!lamp||!paint)continue;
    const x=image.x,y=image.y-39,tide=t*.004+x;
    const intensity=.55+.16*Math.sin(tide)+.08*Math.sin(tide*3);
    for(let i=0;i<4;i++)glints.fillStyle(lanternColor,.1*intensity).fillCircle(x,y,8+i*5);
    for(let i=0;i<3;i++){
     const u=(t*.0009+i/3+x*.19)%1;
     glints.fillStyle(lanternColor,.82*Math.sin(Math.PI*u)).fillCircle(x+Math.sin(tide+i*6.9)*u*11,y-31*u,1.2);
    }
   }
  },
  destroy(){
   backdrop?.destroy();glints.destroy();
   for(const {image,base} of decor){image.destroy();base?.destroy();}
  },
 };
}
