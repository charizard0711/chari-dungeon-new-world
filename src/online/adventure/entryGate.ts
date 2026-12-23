import {startTapAction} from '../tapActions';
import {entrySafe,bridgeRock} from './layout';
import type Phaser from 'phaser';
const T=48;

// Use the ice boulder's silhouette and facet shading with warm stone values.
function prepareRock(scene:Phaser.Scene){
 const key='store-pressure-rock';
 if(scene.textures.exists(key))return key;
 const image=scene.textures.get('store-rock-shape').getSourceImage() as HTMLImageElement;
 const tex=scene.textures.createCanvas(key,image.width,image.height)!;
 const ctx=tex.getContext();ctx.drawImage(image,0,0);
 const pixels=ctx.getImageData(0,0,image.width,image.height),d=pixels.data;
 for(let i=0;i<d.length;i+=4){
  const v=d[i]*.24+d[i+1]*.31+d[i+2]*.16;
  d[i]=v+22;d[i+1]=v*.88+18;d[i+2]=v*.77+17;
 }
 ctx.putImageData(pixels,0,0);tex.refresh();
 return key;
}
export function mountEntry(scene:any,motor:(x:number,y:number)=>void){
 const rock=scene.add.image(0,0,prepareRock(scene)).setDisplaySize(51,53).setName('store-rock')
  .setInteractive({useHandCursor:true}).setVisible(false);
 const gate=scene.add.graphics().setName('entry-gate').setDepth(79.2);
 const x=56*T,y=76*T;
 // The passage runs east/west. Two stone piers sit outside the three walkable rows.
 gate.fillStyle(0x4ce8ff,.16).fillRect(x-8,y,16,T*3);
 gate.lineStyle(2,0x8dfbff,.94).lineBetween(x,y,x,y+T*3);
 for(let i=1;i<12;i+=2){
  const cy=y+i*T/4;
  gate.fillStyle(0xdcffff,1).fillTriangle(x-4,cy,x,cy-6,x+4,cy).fillTriangle(x-4,cy,x,cy+6,x+4,cy);
 }
 for(const cy of [y-19,y+T*3+21]){
  gate.fillStyle(0x071621,.98).fillRoundedRect(x-23,cy-30,46,55,5);
  for(const dy of [-14,0,14]){
   gate.fillStyle(0x355369).fillRect(x-17,cy+dy-9,34,12);
   gate.fillStyle(0x678398).fillRect(x-17,cy+dy-9,34,2);
  }
  for(const dy of [-30,12]){
   gate.fillStyle(0x976738).fillRect(x-21,cy+dy,42,8);
   gate.fillStyle(0xffdc82).fillRect(x-21,cy+dy,42,2);
  }
  gate.fillStyle(0x52efff).fillTriangle(x-7,cy-8,x,cy-19,x+7,cy-8).fillTriangle(x-7,cy-8,x,cy+4,x+7,cy-8);
 }
 const sign=scene.add.text(x-14,y+T*1.5,'安全地帯',{fontFamily:'Meiryo',fontSize:'12px',color:'#a8ffed',backgroundColor:'#08212ada',padding:{x:5,y:3}}).setOrigin(1,.5).setDepth(80);
 let prev='',busy=false;
 const current=()=>bridgeRock(scene.packet.adventure?.snapshot);
 rock.on('pointerdown',(_:unknown,_x:number,_y:number,event:any)=>{
  event?.stopPropagation();
  if(busy||scene.busy||scene.hud?.overlayMode!=='none')return;
  const {x,y}=current();
  if(x===82&&y===67)return;
  startTapAction(scene,{x,y,reach:1,aligned:true,valid:()=>current().x===x&&current().y===y,run:()=>{
   const p=scene.player;
   void scene.performAttack(x===p.x?(y>p.y?'down':'up'):(x>p.x?'right':'left'),false);
  }});
 });
 return {
  update(see:(x:number,y:number)=>boolean){
   const p=current(),key=p.x+','+p.y;
   gate.setVisible(see(55,77)||see(56,77));sign.setVisible(gate.visible&&entrySafe(scene.player.x,scene.player.y));
   const x=(p.x+.5)*T,y=(p.y+.5)*T;
   if(key!==prev){
    scene.tweens.killTweensOf(rock);
    if(prev&&rock.visible){
     busy=true;motor(p.x,p.y);
     scene.tweens.add({targets:rock,x,y,duration:180,ease:'Cubic.Out',onComplete:()=>{busy=false;}});
    }else{rock.setPosition(x,y);busy=false;}
    prev=key;
   }
   rock.setVisible(see(p.x,p.y)).setDepth(p.y+.75);
  },
  destroy(){scene.tweens.killTweensOf(rock);rock.destroy();sign.destroy();gate.destroy();}
 };
}
