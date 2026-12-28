import type Phaser from 'phaser';

type Tile={x:number;y:number};
export function mountGuardianPortal(scene:Phaser.Scene,tile:number,seal=false){
 const root=scene.add.container(0,0).setDepth(-.5).setVisible(false);
 const halo=scene.add.graphics(),ring=scene.add.graphics(),star=scene.add.graphics(),dust=scene.add.graphics();
 root.add([halo,ring,star,dust]);
 const gold=seal?0x9975ff:0xffbd40,light=seal?0x9bfeff:0xfff0ab;
 const point=(a:number,r:number)=>({x:Math.cos(a)*r,y:Math.sin(a)*r});
 for(let i=0;i<9;i++){
  halo.fillStyle(seal?0x7d30ff:0xff9b13,.052).fillCircle(0,0,78-i*8);
  halo.lineStyle(2+i*2,seal?0x438fff:0xffa310,.065).strokeCircle(0,0,61);
 }
 for(const r of [69,66,55,51,29,23,20])ring.lineStyle(r===66?2:1,r%2?gold:light,.94).strokeCircle(0,0,r);
 for(let i=0;i<32;i++){
  const a=i*Math.PI/16;
  if(i%4===0){
   ring.fillStyle(light).fillPoints([point(a,73),point(a+.068,61),point(a,49),point(a-.068,61)],true);
   ring.fillStyle(0xe68013).fillCircle(Math.cos(a)*61,Math.sin(a)*61,2);
  }else{
   ring.lineStyle(1.35,light).strokePoints([point(a-.045,58),point(a-.035,64),point(a+.03,i%3?59:63),point(a+.04,57)],false);
  }
 }
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  star.lineStyle(1.25,light,.92).strokePoints([point(a-.65,22),point(a,51),point(a+.65,22)],false);
  star.lineStyle(1,gold).strokePoints([point(a,45),point(a+.39,29),point(a+.785,45)],false);
  star.fillStyle(light).fillCircle(Math.cos(a)*37,Math.sin(a)*37,1.6);
 }
 const gem=scene.add.graphics().setDepth(24).setVisible(false);
 for(let i=0;i<8;i++)gem.fillStyle(gold,.08).fillCircle(0,0,22-i*2);
 gem.fillStyle(0xffae12).fillTriangle(-9,0,0,-16,0,15);
 gem.fillStyle(0xffe378).fillTriangle(9,0,0,-16,0,15);
 gem.fillStyle(0xdc6611).fillTriangle(-9,0,0,15,9,0);
 gem.lineStyle(1.5,0xfffbd6).strokePoints([{x:0,y:-16},{x:9,y:0},{x:0,y:15},{x:-9,y:0}],true);
 gem.fillStyle(0xfffeda).fillTriangle(-7,0,0,-13,-2,0);
 let start=0;
 return {
  update(at:Tile|undefined,open:boolean){
   if(!at){root.setVisible(false);gem.setVisible(false);return;}
   const t=scene.time.now/1000;
   if(!root.visible)start=t;
   const x=(at.x+.5)*tile,y=(at.y+.5)*tile;
   root.setPosition(x,y).setVisible(true).setScale((tile/48)*(1-Math.pow(Math.max(0,1-(t-start)*3),3))).setAlpha(open?1:.32);
   ring.rotation=t*.29;star.rotation=-t*.18;
   gem.setVisible(open&&!seal).setPosition(x,y-39+4*Math.sin(3*t)).setScale(root.scaleX);
   dust.clear();
   if(!open)return;
   for(let i=0;i<24;i++){
    const p=(i*.618+t*(.46+i%4*.09))%1,a=i*2.4+t*.25;
    const dx=Math.cos(a)*(35+i%5*6),dy=Math.sin(a)*29-p*75;
    dust.fillStyle(light,Math.sin(p*Math.PI)).fillRect(dx,dy,1.6,2+i%4);
   }
  },
  destroy(){root.destroy();gem.destroy();}
 };
}
