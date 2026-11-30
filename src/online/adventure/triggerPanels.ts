import type Phaser from 'phaser';
import frames from './snowFrames.json';
import {drawPanelGloss} from './panelGloss';

const TILE=48;
const ATLAS='snow_props';

export function preloadFloorMechanisms(scene:Phaser.Scene){
 if(!scene.textures.exists(ATLAS))scene.load.image(ATLAS,'assets/online/snow-floor-v1/props.webp');
}

export function prepareFloorMechanisms(scene:Phaser.Scene){
 const atlas=scene.textures.get(ATLAS);
 for(const index of [8,9]){
  const [x,y,w,h]=frames.props[index];
  if(!atlas.has(String(index)))atlas.add(String(index),0,x,y,w,h);
 }
}

export function mountTriggerPanel(scene:Phaser.Scene,x:number,y:number,kind:'boss'|'bridge'){
 prepareFloorMechanisms(scene);
 const px=(x+.5)*TILE,py=(y+.5)*TILE,boss=kind==='boss';
 const base=scene.add.image(px,py,ATLAS,'9').setDisplaySize(45,39).setDepth(-.94);
 const glow=scene.add.graphics().setDepth(-.88);
 const badge=scene.add.text(px,py-26,boss?'ボス開始':'橋を上げる',{
  fontFamily:'Meiryo',fontSize:'12px',fontStyle:'bold',
  color:boss?'#f1e8ff':'#e3fcff',backgroundColor:'#091221e8',padding:{x:5,y:3}
 }).setOrigin(.5,1).setDepth(y+.4);
 if(boss)base.setTint(0xcab5ff);
 return {
  update(show:boolean,pressed=false){
   const visible=show&&scene.cameras.main.worldView.contains(px,py);
   base.setVisible(visible);
   glow.setVisible(visible);
   badge.setVisible(visible);
   if(!visible)return;
   const t=scene.time.now;
   base.setPosition(px,py+(pressed?3:0)).setAlpha(pressed?.72:1);
   badge.setText(boss?'ボス開始':pressed?'橋を保持中':'橋を上げる');
   glow.clear().lineStyle(2,boss?0xdcb6ff:0x86f2ff,pressed?.52:.72+.16*Math.sin(t*.004))
    .strokeRoundedRect(px-20,py-13+(pressed?3:0),40,27,5);
   if(!pressed)drawPanelGloss(glow,px-18,py-18,t,boss?.35:.7,36);
  },
  destroy(){base.destroy();glow.destroy();badge.destroy();}
 };
}

export function mountRisingBridge(scene:Phaser.Scene,bridge:{x:number;y:number;w:number;h:number},winter:boolean){
 prepareFloorMechanisms(scene);
 const images=Array.from({length:bridge.w*bridge.h},(_,i)=>{
  const x=bridge.x+i%bridge.w,y=bridge.y+Math.floor(i/bridge.w);
  const image=scene.add.image((x+.5)*TILE,(y+.5)*TILE,ATLAS,'8').setDepth(-1.1).setVisible(false);
  if(!winter)image.setTint(0xc8b693);
  return {x,y,image};
 });
 let phase:string|undefined,changedAt=0,from=0,height=0;
 return {
  update(state:string,canSee:(x:number,y:number)=>boolean){
   const t=scene.time.now,up=state==='up'||state==='rising';
   if(phase!==state){from=phase===undefined?Number(up):height;phase=state;changedAt=t;}
   const progress=Math.min(1,(t-changedAt)/(winter?550:1200));
   height=from+(Number(up)-from)*(1-Math.pow(1-progress,3));
   for(const {x,y,image} of images)image.setVisible(height>.02&&canSee(x,y)).setAlpha(height)
    .setY((y+.5)*TILE+18*(1-height)).setDisplaySize(TILE+1,TILE*(.4+.6*height));
  },
  destroy(){for(const {image} of images)image.destroy();}
 };
}
