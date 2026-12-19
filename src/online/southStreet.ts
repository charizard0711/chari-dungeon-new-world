import type Phaser from 'phaser';
import {TOWN_SOUTH} from './villageShops';
const T=48;
/** Four construction plots with a full street on both sides. */
export function drawSouthStreet(scene:Phaser.Scene,groundKey:string,frame:string|number){
 const floor=scene.add.renderTexture(0,26*T,25*T,(TOWN_SOUTH-25)*T).setOrigin(0).setDepth(-96);
 const stamp=scene.make.image({key:groundKey,frame,add:false}).setOrigin(0).setDisplaySize(T+.3,T+.3);
 for(let y=26;y<=TOWN_SOUTH;y++)for(let x=0;x<25;x++)floor.draw(stamp,x*T,(y-26)*T);
 stamp.destroy();
 const lines=scene.add.graphics().setDepth(-95).lineStyle(1.5,0x56656b,.55);
 for(let y=26;y<=TOWN_SOUTH;y++)for(let x=0;x<25;x++)lines.strokeRect(x*T,y*T,T,T);
 lines.lineStyle(5,0xeee4c9).strokeRect(0,26*T,25*T,(TOWN_SOUTH-25)*T);
 for(const x of [9,15])for(const y of [28,32])scene.add.image((x+.5)*T,(y+1)*T,'lamp').setOrigin(.5,1).setDisplaySize(T,2.3*T).setDepth(y+.8);
 for(let x=0;x<=24;x+=2)scene.add.image((x+.5)*T,(TOWN_SOUTH+1.5)*T,'shrub').setOrigin(.5,1).setDisplaySize(2*T,1.8*T).setDepth(TOWN_SOUTH+.8);
}
