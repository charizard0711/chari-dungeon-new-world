import type Phaser from 'phaser';
import type {AdventureSnapshot} from './types';
import {elementalFloor} from './elementalLayout';
import {accent,hasShrine} from './deepThemes';

type Sprite=Phaser.GameObjects.Image;
export function mountDeepShrine(scene:Phaser.Scene,id:number,reveal:(image:Sprite)=>void){
 if(!hasShrine(id))return;
 const {crests}=elementalFloor(id);
 // The two inset plates face a single monument on the north side of the hall.
 const [left,right]=crests, col=(left.x+right.x)/2, row=left.y-2;
 const x=(col+.5)*48,y=(row+1.5)*48, wind=id===15;
 const layers:Sprite[]=[];
 const sprite=(name:string,w:number,h:number,ox=.5,oy=.5,depth=0)=>{
  const part=scene.add.image(x,y,'elemental'+id+'_'+name).setDisplaySize(w,h)
    .setOrigin(ox,oy).setDepth(row+.15+depth*.01).setVisible(false).setName('shrine-'+name);
  layers.push(part);
  return part;
 };
 const quiet=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const wires=scene.add.graphics().setDepth(-1.45);
 const flash=scene.add.graphics().setDepth(row+.2);
 const shade=scene.add.ellipse(x,y-6,150,23,0x080617,.52).setDepth(-1.51).setVisible(false);
 const k=170/1000;
 if(wind)sprite('base',169,169,443/887,878/887);
 else sprite('base',512*.96*k,929*.94*k,259/512,919/929);
 const rotor=wind?sprite('rotor',75.88,75.88,444/887,438/887,1).setY(y-96.2):undefined;
 const beam=wind?undefined:sprite('beam',990*.89*k,304*.89*k,492/990,153/304,1).setY(y-820*k);
 const pans=wind?[]:[sprite('sun',469*.85*k,653*.88*k,230/469,54/653,2),
                    sprite('moon',485*.85*k,653*.88*k,239/485,54/653,2)];
 const light=scene.add.image(x,y-96,'elemental'+id+'_glow').setDisplaySize(126,126)
  .setTint(0x67ffda).setBlendMode('ADD').setDepth(row+.19).setVisible(false);
 let tilt=0,speed=0,phase=0,last=-1,visible=false;
 return {
  update(state:AdventureSnapshot,see:(x:number,y:number)=>boolean,t:number){
   const show=see(col,row),dt=last<0?0:Math.min(.06,(t-last)*.001);
   if(show!==visible){
    visible=show;shade.setVisible(show);wires.setVisible(show);flash.setVisible(show);
    for(const part of layers)part.setVisible(show);
    light.setVisible(show&&wind);
   }
   if(!visible){last=-1;return;}
   const active=state.elementCrests??[],a=active.includes(left.id),b=active.includes(right.id);
   if(last<0||dt>=.027){
    last=t;
    flash.clear();wires.clear();
    for(let i=0;i<2;i++){
     const p=crests[i],sx=(p.x+.5)*48,sy=(p.y+.5)*48,c=accent(id,i===1),lit=i?b:a;
     const lead=x+(i?1:-1)*40;
     if(!see(p.x,p.y))continue;
     for(const [w,color] of [[7,0x211624],[5,0xcb9f5f],[3,lit?c:0x42332b]]){
      wires.lineStyle(w,color,.97).beginPath().moveTo(sx,sy).lineTo(sx,sy-34).lineTo(lead,y-11).strokePath();
     }
     wires.fillStyle(c,1).fillCircle(sx,sy-34,3);
     if(lit&&!quiet){
      const u=(t%1300)/650;
      wires.fillStyle(0xffffff,.9).fillCircle(sx+(lead-sx)*Math.max(0,u-1),sy-34*Math.min(1,u)+(y-11-sy+34)*Math.max(0,u-1),2.3);
     }
    }
    if(rotor){
     if(!quiet)phase=(phase+dt*(.24+(a?.96:0)+(b?1.03:0)))%(Math.PI*2);
     rotor.setRotation(phase);
     light.setAlpha(a?.46+(quiet?0:.12*Math.sin(t*.003)):.14);
     if(a&&b){
      const pulse=quiet?.77:.65+.3*Math.cos(t*.005);
      for(const [width,color] of [[5,0xcb7c24],[1.6,0xfff3b4]]){
       flash.lineStyle(width,color,pulse).beginPath().moveTo(x+62,y-111);
       for(let j=1;j<12;j++)flash.lineTo(x+62-j*5.2,y-111+j*1.3+Math.sin(17*j+(quiet?0:Math.floor(t/85)))*3.8);
       flash.lineTo(x,y-96).strokePath();
      }
     }
    }else if(beam){
     const target=(Number(b)-Number(a))*.15;
     if(quiet||!dt){tilt=target;speed=0;}
     else{speed+=((target-tilt)*85-speed*13)*dt;tilt+=speed*dt;}
     const angle=tilt+(quiet?0:.008*Math.sin(t*.0016));
     beam.setRotation(angle);
     const sin=Math.sin(angle),cos=Math.cos(angle);
     for(let i=0;i<2;i++){
      const dx=(i?1:-1)*444*.89*k,dy=94*.89*k;
      pans[i].setPosition(x+dx*cos-dy*sin,beam.y+dx*sin+dy*cos)
        .setRotation(-speed*.052+(quiet?0:.009*Math.sin(t*.0018+i)));
     }
    }
   }
   for(const part of layers)reveal(part);
  },
  destroy(){wires.destroy();shade.destroy();flash.destroy();light.destroy();for(const part of layers)part.destroy();}
 };
}
