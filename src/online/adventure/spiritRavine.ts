import Phaser from 'phaser';
import {PARTY_FOG_DEPTH} from './bossPresentation';

// Coordinates in the 1774 x 887 painting. Each current follows a channel
// between rocks, with separate runs above and below the river islands.
const currents = [
 [0,276,120,244,240,300,365,273,490,240,615,275,750,245,890,195,1010,130],
 [0,412,120,424,220,365,300,388,385,448,503,463,610,504,765,458,900,392,1035,313,1160,266,1310,225,1470,283,1640,315,1774,243],
 [0,637,109,567,279,559,414,529,543,606,677,575,798,536,911,548,1040,480,1155,410],
 [235,660,350,685,477,675,600,633,738,625,873,571],
 [1020,641,1161,611,1280,553,1410,536,1550,498,1663,420,1774,363],
 [1160,705,1292,640,1441,655,1550,620,1656,656,1774,607],
 [1160,49,1294,92,1417,182,1546,207,1670,277,1774,298],
];
const crystals=[[150,71],[559,34],[1445,83],[1662,56],[158,807],[741,755],[1140,819],[1551,761],[1703,550]];

export function mountSpiritRavine(scene:Phaser.Scene,fog:Phaser.GameObjects.Graphics){
 const camera=scene.cameras.main,mask=fog.createGeometryMask();
 const river=scene.add.image(0,0,'spirit_ravine').setDepth(PARTY_FOG_DEPTH+.1).setMask(mask);
 // The north station floor is at -100 and mounts before this backdrop.
 const edge=scene.add.image(0,0,'spirit_ravine').setDepth(-101);
 const fx=scene.add.graphics().setDepth(PARTY_FOG_DEPTH+.2).setMask(mask);
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const trails=currents.map(points=>{
  const path=new Phaser.Curves.Spline(points);
  const length=path.getLength();
  return {path,length,count:Math.round(length/43)};
 });
 const head=new Phaser.Math.Vector2(),tail=new Phaser.Math.Vector2();
 let last=-Infinity;
 function update(){
  const v=camera.worldView;
  const scale=Math.max((v.width||camera.width)/river.width,(v.height||camera.height)/river.height)*1.065;
  const x=v.centerX+Math.tanh((2400-v.centerX)/1700)*river.width*scale*.03;
  const y=v.centerY+Math.tanh((2400-v.centerY)/1800)*river.height*scale*.03;
  for(const layer of [river,edge])layer.setPosition(x,y).setScale(scale).setTint(0x899da5);
  fx.setPosition(x-river.width*scale/2,y-river.height*scale/2).setScale(scale);
  const now=scene.time.now;
  if(reduced.matches){fx.setVisible(false);return;}
  if(now-last<40)return;
  last=now;
  const t=now*.001;
  fx.setVisible(true).clear();
  for(const {path,length,count} of trails){
   for(let i=0;i<count;i++){
    const p=((i*.618034)+(t*(70+i%5*11))/length)%1;
    path.getPointAt(p,head);
    path.getPointAt(Math.max(0,p-(5+i%13)/length),tail);
    const dy=21*Math.sin(i*17.4+t*1.6);
    const alpha=.32*Math.pow(Math.sin(i*8.4+t*2.5),2);
    fx.lineStyle(1.2+i%3*.4,0xaffff7,alpha).lineBetween(tail.x,tail.y+dy,head.x,head.y+dy);
   }
  }
  crystals.forEach(([cx,cy],i)=>{
   const glow=.5+.5*Math.sin(t*1.7+i*4);
   for(let r=6;r>0;r--)fx.fillStyle(0x18ffea,.035*glow).fillCircle(cx,cy,10*r);
   fx.fillStyle(0xeaffff,.9*glow).fillCircle(cx+3,cy-10,2.7);
  });
 }
 update();
 return {update,destroy(){
  river.clearMask();fx.clearMask();mask.destroy();
  river.destroy();edge.destroy();fx.destroy();
 }};
}
