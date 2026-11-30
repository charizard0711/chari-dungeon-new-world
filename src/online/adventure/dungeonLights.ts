import type Phaser from 'phaser';

type LightAnchor={tileX:number;tileY:number;x:number;y:number;size:number;kind:'flame'|'lamp'|'crystal'};
const TILE=48;

export function propLight(
 p:{x:number;y:number;w?:number;h?:number},
 u:number,v:number,size:number,kind:LightAnchor['kind'],
):LightAnchor{
 return {
  tileX:p.x,tileY:p.y,x:(p.x+.5+(u-.5)*(p.w??1))*TILE,
  y:(p.y+1+(v-1)*(p.h??1))*TILE,size,kind,
 };
}

export function mountDungeonLights(scene:Phaser.Scene,anchors:readonly LightAnchor[]){
 const g=scene.add.graphics().setDepth(91).setName('dungeon-object-lights');
 let last=-Infinity;
 function tongue(x:number,y:number,w:number,h:number,sway:number,color:number,alpha:number){
  g.fillStyle(color,alpha).beginPath().moveTo(x-w*.9,y)
   .lineTo(x-w,y-h*.28).lineTo(x-w*.48+sway*.3,y-h*.57)
   .lineTo(x+sway,y-h).lineTo(x+w*.44+sway*.5,y-h*.58)
   .lineTo(x+w,y-h*.31).lineTo(x+w*.7,y).closePath().fillPath();
 }
 return {
  update(canSee:(x:number,y:number)=>boolean){
   const now=scene.time.now;
   if(now-last<33)return;
   last=now;g.clear();
   for(const {tileX,tileY,x,y,size,kind} of anchors){
    if(!canSee(tileX,tileY))continue;
    const t=now*.004+tileX*.92+tileY*.63;
    const alive=.78+Math.sin(t*2.83)*.11+Math.sin(t*5.07)*.05;
    const sway=Math.sin(t*1.82)*size*.24;
    g.fillStyle(0xff873d,.16*alive).fillEllipse(x,y-size*.36,size*2.85,size*2.36);
    g.fillStyle(0xffbc6c,.18*alive).fillEllipse(x,y-size*.32,size*1.7,size*1.46);
    const width=size*(kind==='flame'?.43:.25),height=size*(kind==='flame'?1.1:kind==='lamp'?.64:.41)*alive;
    tongue(x,y,width,height,sway,0xff952e,.57);
    tongue(x,y,width*.55,height*.69,sway*.64,0xffe8a6,.72);
    if(kind!=='lamp')for(let i=0;i<3;i++){
     const age=(now*.00115+i/3+tileX*.13)%1;
     g.fillStyle(i%2?0xffb85a:0xffe3a3,(1-age)*.77).fillCircle(
      x+Math.sin(t*.62+i*1.8)*age*size*.75,y-size*.3-age*size*1.9,Math.max(.35,size*.095*(1-age*.6)));
    }
   }
  },
  destroy(){g.destroy();},
 };
}
