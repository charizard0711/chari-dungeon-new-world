import {effectSurface} from '../arsenalField.js';
import type {AdventureSnapshot} from './types';
import {sky,strike} from './starRainArt.js';

type Cast=AdventureSnapshot['telegraphs'][number];
let serial=0;
function plane(scene:Phaser.Scene,w:number,h:number,depth:number){
 const key='vesper-rain-'+(++serial);
 const surface=effectSurface(scene,key,w,h);
 const image=scene.add.image(0,0,key).setOrigin(0).setDepth(depth).setVisible(false);
 return {surface,image,destroy(){image.destroy();scene.textures.remove(key);}};
}
export function starRain(scene:Phaser.Scene){
 let cast:Cast|undefined,back:ReturnType<typeof plane>|undefined,front:ReturnType<typeof plane>|undefined;
 let last=-Infinity,cells:{x:number;y:number}[]=[];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const keys=['skill-six-vfx','skill-six-special'];
 let sheets:HTMLImageElement[]|undefined;
 return {
  update(snapshot:AdventureSnapshot,now:number){
   const warn=snapshot.telegraphs.find(t=>t.kind==='starRain'&&t.source==='vesper');
   if(warn&&warn!==cast){
    cells=warn.tiles.map(b=>({x:(b.x-warn.targetX!)*48,y:(b.y-warn.targetY!)*48}));
    cast=warn;
   }
   if(!cast?.resolvesAt||cast.targetX==null||cast.targetY==null||
     snapshot.bossEncounter?.phase!=='battle'||now>cast.resolvesAt+1250||(!warn&&now<cast.resolvesAt-100)){
    cast=undefined;back?.image.setVisible(false);front?.image.setVisible(false);return;
   }
   const cam=scene.cameras.main,t=now-cast.resolvesAt;
   if(back?.image.visible&&now>=last&&now-last<24&&(last>=cast.resolvesAt)===(t>=0))return;
   last=now;
   if(!sheets&&keys.every(k=>scene.textures.exists(k)))sheets=keys.map(k=>scene.textures.get(k).getSourceImage() as HTMLImageElement);
   const simple=reduced.matches||!sheets;
   const x=(cast.targetX+.5)*48,y=(cast.targetY+.5)*48;
   const bx=Math.round(cam.scrollX)-48,by=Math.round(cam.scrollY)-48;
   const boss=snapshot.enemies.find(e=>e.id==='vesper');
   const w=cam.width+96,h=cam.height+96;
   if(!back||back.surface.width!==w||back.surface.height!==h){
    back?.destroy();back=plane(scene,w,h,.5);
   }
   back.image.setPosition(bx,by).setVisible(true);
   sky(back.surface.context,sheets,w,h,boss?(boss.x+.5)*48-bx:x-bx,boss?(boss.y+.5)*48-by-22:y-by,
     x-bx,y-by,cells,t,t+(cast.durationMs??1900),simple);
   back.surface.refresh();
   if(t<(simple?0:-313)){front?.image.setVisible(false);return;}
   if(!front){
    front=plane(scene,656,564,105);
    front.image.setBlendMode('ADD');
   }
   front.image.setPosition(x-328,y-368).setVisible(true);
   strike(front.surface.context,sheets,cells,t,simple);front.surface.refresh();
  },
  destroy(){front?.destroy();back?.destroy();}
 };
}
