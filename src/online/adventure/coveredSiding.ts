import type Phaser from 'phaser';

const T=48;
const DEPOT_ASSETS={rail_depot:'depot.webp',rail_depot_snow:'depot-snow.webp'};

export function preloadCoveredSiding(scene:Phaser.Scene,winter:boolean){
 const key=winter?'rail_depot_snow':'rail_depot';
 if(!scene.textures.exists(key))scene.load.image(key,'assets/online/railway-v5/'+DEPOT_ASSETS[key]);
}

export function mountCoveredSiding(scene:Phaser.Scene,stop:{x:number;y:number},winter:boolean,deepRail?:string){
 const x=(stop.x+(winter?.36:.5))*T,y=(stop.y+.5)*T,depth=stop.y+3.7;
 const width=(winter?4.15:4.54)*T;
 const shed=scene.add.image(x,y+1.15*T,winter?'rail_depot_snow':deepRail??'rail_depot',deepRail?'depot':undefined)
  .setOrigin(.5,1).setDepth(depth).setName('covered-rail-siding');
 shed.setDisplaySize(width,width*shed.height/shed.width);
 const shadow=scene.add.ellipse(x,y+T,width*.94,18,0x02080f,.65).setDepth(depth-.1);
 if(winter)return [shadow,shed];
 // The covered depot sits beyond the passenger platform on a stone service apron.
 const apron=scene.add.renderTexture((stop.x-2)*T,(stop.y-1)*T,5*T,3*T)
  .setOrigin(0).setDepth(stop.y<0?-99:-1.75);
 const tile=scene.make.image({key:'station_modules_v4',frame:'floor-1',add:false})
  .setOrigin(0).setDisplaySize(T,T).setTint(0xa6a29a);
 apron.beginDraw();
 for(let row=0;row<3;row++)for(let column=0;column<5;column++)apron.batchDraw(tile,column*T,row*T);
 apron.endDraw();
 tile.destroy();
 return [apron,shadow,shed];
}
