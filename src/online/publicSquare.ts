import type Phaser from 'phaser';
import {mountTownFountainFlow} from './fountainFlow';
import {mountShopkeeperIdle} from './shopkeeperIdle';
import {benches,lamps,planters} from './townMode';
import {TOWN_SOUTH} from './villageShops';
import {drawSouthStreet} from './southStreet';

const T=48;
export function drawPublicSquare(scene:Phaser.Scene){
 const plaza=new Map<string,Phaser.GameObjects.Image>();
 const art=(key:string,x:number,bottom:number,w:number,h:number,frame?:number)=>
  scene.add.image(x*T,bottom*T,key,frame).setOrigin(.5,1).setDisplaySize(w*T,h*T).setDepth(bottom-.15);
 scene.cameras.main.setZoom(1).setBounds(-3*T,2*T,31*T,(TOWN_SOUTH+2)*T);
 const paving=scene.textures.get('coolPaving'),grass=scene.textures.get('tile2');
 for(const [tex,n,start] of [[paving,6,100],[grass,4,0]] as const){
  const {width,height}=tex.getSourceImage();
  if(!tex.has(String(start)))for(let i=0;i<9;i++)tex.add(start+i,0,(i%3)*width/n,Math.floor(i/3)*height/n,width/n,height/n);
 }
 const floor=scene.add.renderTexture(-3*T,2*T,31*T,27*T).setOrigin(0).setDepth(-1000);
 const stamp=scene.make.image({key:'tile2',add:false}).setOrigin(0);
 for(let y=2;y<29;y++)for(let x=-3;x<28;x++){
  const stone=x>=0&&x<=24&&y>=8&&y<=25;
  stamp.setTexture(stone?'coolPaving':'tile2',(stone?100:0)+(x+3)%3+y%3*3).setDisplaySize(T+.3,T+.3);
  floor.draw(stamp,(x+3)*T,(y-2)*T);
 }
 stamp.destroy();
 const trim=scene.add.graphics().setDepth(-950).lineStyle(1.5,0x56656b,.65);
 for(let y=8;y<=25;y++)for(let x=0;x<=24;x++)trim.strokeRect(x*T,y*T,T,T);
 trim.lineStyle(6,0xeee4c9).strokeRect(0,8*T,25*T,18*T);
 for(let x=-2;x<=27;x+=2){
  art('oak',x,6,3.4,3.8);
  art('oak',x,TOWN_SOUTH+3,3.5,3.8);
  art('flowers',x+.6,TOWN_SOUTH+1.4,1.45,1.24);
  if(x>=7&&x<=18)art('shrub',x,8,2,1.65);
 }
 drawSouthStreet(scene,'coolPaving',100);
 for(const x of [-1.6,26.6])for(let y=8;y<=TOWN_SOUTH;y+=2){
  art('oak',x,y,3.1,3.4);
  art('flowers',x+(x<0?.85:-.85),y+.5,1.35,1.12);
 }
 for(const [x,y] of lamps)art('lamp',x+.5,y+1,1,2.3);
 for(const [x,y] of planters)art('flowers',x+.5,y+1,1,1.2);
 for(const [x,y] of benches)art('bench',x+1,y+1,2,1.3);
 const ring=scene.add.graphics().setDepth(-900);
 ring.lineStyle(3,0xc49b43,.65).strokeCircle(12.5*T,13.5*T,2.02*T);
 ring.lineStyle(1,0xfff4bc,.9).strokeCircle(12.5*T,13.5*T,1.91*T);
 mountTownFountainFlow(scene,art('online_town_fountain',12.5,15,3,3));
 art('online_town_props',3,8,6,5,0);
 art('inn_open_door',3.643,7.62,1.06,1.5);
 const innDoor=scene.add.zone(3.6*T,8*T,64,76).setOrigin(.5,1).setDepth(7.9);
 plaza.set('冒険者マーケット',art('market',22.5,9,4.3,3.45));
 plaza.set('魔法のガチャ',art('online_gacha_machine',21,15,2,2.7));
 plaza.set('訓練用の樽',art('online_training_barrel',12.5,21,2,2));
 art('housing_booth',3.5,15,3,3);
 const counter=art('housing_booth',3.5,15,3,3);
 counter.setCrop(0,counter.height*.7,counter.width,counter.height*.3).setDepth(14.95);
 for(const [label,key,x] of [['闇の鍛冶屋','forge',2],['南門の床屋','barber',7],['星くじ売り場','lottery',17],['倉庫','online_warehouse_open',22]] as const)
  plaza.set(label,art(key,x+.5,22,x===22?5:3,3.5).setVisible(x===22));
 mountShopkeeperIdle(scene,plaza);
 return {plaza,innDoor,houseSprites:new Map<string,Phaser.GameObjects.Image>()};
}
