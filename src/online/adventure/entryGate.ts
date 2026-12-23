import {townSoundLevel} from '../presentation';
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
 const x=56*T,y=77.5*T;
 const gate=scene.add.container(x,y).setDepth(74).setName('entry-gate');
 const crest=scene.add.graphics(),veil=scene.add.graphics();
 gate.add([veil,crest]);
 crest.lineStyle(1,0x91faff,.8).strokeCircle(0,0,16).lineStyle(.7,0x6aeada,.65).strokeCircle(0,0,19);
 crest.lineStyle(1.4,0xa5fff1,.9).beginPath().moveTo(0,-11).lineTo(9,-7).lineTo(7,4)
  .lineTo(0,11).lineTo(-7,4).lineTo(-9,-7).closePath().strokePath();
 crest.fillStyle(0xb6fff9,.94).fillTriangle(-4,-4,0,6,4,-4).fillTriangle(-2,-5,2,-5,0,-8);
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
  crest.fillTriangle(c*24,s*24,c*18-s*2,s*18+c*2,c*18+s*2,s*18-c*2);
 }
 const pillars=[-96,96].map((offset,i)=>scene.add.image(x,y+offset-2,'crystal-pillar')
  .setName('sanctuary-pillar').setDisplaySize(55,76).setDepth(i?79.4:75.9));
 const glints=scene.add.graphics().setPosition(x,y).setDepth(79.5).setBlendMode('ADD');
 let lastX=scene.player.x,burst=-Infinity,crossY=0;
 function animateGate(visible:boolean){
  const {x:px,y:py}=scene.player,now=scene.time.now;
  if(visible&&Math.abs(px-lastX)===1&&Math.min(px,lastX)===55&&py>=76&&py<=78){
   if(now-burst>=230 && !scene.game.config.audio.noAudio && scene.cache.audio.exists('veil_cross')){
    const volume=townSoundLevel(scene.registry.get('onlineAudio'),scene.sound.mute,new URLSearchParams(location.search).get('mute')==='1','equip');
    if(volume>0)scene.sound.play('veil_cross',{volume:volume*1.45});
   }
   burst=now;crossY=(py-77)*T;
  }
  lastX=px;
  if(gate.visible!==visible){
   gate.setVisible(visible);glints.setVisible(visible);
   for(const pillar of pillars)pillar.setVisible(visible);
  }
  if(!visible)return;
  const t=now*.001,light=.5+.5*Math.sin(t*2.15),u=(now-burst)/650;
  glints.clear();veil.clear();crest.setAlpha(.68+.27*light);
  for(const cy of [-96,96]){
   for(let r=17;r>=2;r-=3)glints.fillStyle(0x2afaff,.016+.045*light).fillCircle(0,cy,r);
   glints.fillStyle(0xe3ffff,.18+.4*light).fillTriangle(-4,cy,0,cy-9,4,cy).fillTriangle(-4,cy,0,cy+9,4,cy);
  }
  for(const side of [-1,1]){
   let prev=0;
   for(let i=1;i<=36;i++){
    const f=i/36,cy=-72+144*f;
    const wave=side*11*Math.sin(f*Math.PI)*Math.sin(f*7+t*.95);
    const alpha=(.45+.38*Math.cos(f*11-t*2.6*side))*(Math.abs(cy)<18?.24:1);
    veil.lineStyle(4,0x18e4ff,alpha*.18).lineBetween(prev,cy-4,wave,cy);
    veil.lineStyle(1,0x72fffa,alpha).lineBetween(prev,cy-4,wave,cy);
    prev=wave;
   }
  }
  for(let i=0;i<14;i++){
   const f=(i*.618+t*.24)%1;
   veil.fillStyle(0xabfff9,Math.sin(f*Math.PI)*.85).fillCircle(14*Math.sin(i*12+t),65-f*130,.75);
  }
  if(u<1)for(let i=0;i<22;i++){
   const a=i*2.4,r=(1-(1-u)**3)*(16+i%6*5);
   glints.fillStyle(0x92fff7,1-u).fillCircle(Math.cos(a)*r,crossY+Math.sin(a)*r-22*u,1.6-u);
  }
 }
 const sign=scene.add.text(x-25,y,'安全地帯',{fontFamily:'Meiryo',fontSize:'12px',color:'#a8ffed',backgroundColor:'#08212ada',padding:{x:5,y:3}}).setOrigin(1,.5).setDepth(80);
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
   animateGate(see(55,77)||see(56,77));sign.setVisible(gate.visible&&entrySafe(scene.player.x,scene.player.y));
   sign.setY((scene.player.x>=53&&scene.player.y===77?76.5:77.5)*T);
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
  destroy(){scene.tweens.killTweensOf(rock);rock.destroy();sign.destroy();gate.destroy();glints.destroy();for(const pillar of pillars)pillar.destroy();}
 };
}
