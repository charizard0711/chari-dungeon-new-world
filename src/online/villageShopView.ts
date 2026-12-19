import type Phaser from 'phaser';
import {SHOP_LOTS,villageShopLayout} from './villageShops';
const T=48;
export function mountVillageShopView(scene:any){
 const images:Phaser.GameObjects.GameObject[]=[];
 const draw=()=>{
  for(const image of images.splice(0))image.destroy();
  const installed=villageShopLayout(scene.packet.village);
  for(const [slot,position] of SHOP_LOTS.entries()){
   const shop=installed.find(s=>s.slot===slot),left=(position.x-1)*T,top=27*T;
   const border=scene.add.graphics().setDepth(26.9).lineStyle(2,0xbca06b,.6).strokeRoundedRect(left+4,top+4,3*T-8,3*T-8,5);
   images.push(border);
   if(shop){
    const art=scene.add.image((shop.x+.5)*T,(shop.y+1)*T,shop.art).setOrigin(.5,1).setDisplaySize(3*T,3.5*T).setDepth(shop.y+.8).setInteractive();
    art.setName('village-shop-'+shop.key);
    art.on('pointerdown',(pointer:any,_x:any,_y:any,event:any)=>{
     if(!scene.acceptsTownArtClick(pointer))return;
     event?.stopPropagation();scene.tapNpc({...shop,id:shop.id==='resident'?'market':shop.id,shop:shop.key,cursor:'interact'});
    });
    images.push(art);
   }
   const label=scene.add.text((position.x+.5)*T,30*T+3,(shop?.label??'空き区画')+(shop?'':` ${slot+1}`),{fontFamily:'Meiryo',fontSize:'12px',color:'#ffe4ae',backgroundColor:'#10231bba',padding:{x:5,y:3}}).setOrigin(.5,0).setDepth(90);
   images.push(label);
  }
 };
 draw();scene.events.on('village-shops',draw);
 scene.events.once('shutdown',()=>{scene.events.off('village-shops',draw);});
}
