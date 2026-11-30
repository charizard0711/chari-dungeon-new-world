import type Phaser from 'phaser';

export function drawPanelGloss(g:Phaser.GameObjects.Graphics,x:number,y:number,now:number,phase:number,size=48){
 const width=size-8;
 const u=(now/2700+phase)%1;
 const wave=-17+u*(width+33);
 const clamp=(n:number)=>Math.min(width,Math.max(0,n));
 const top=clamp(wave+8),bottom=clamp(wave-10);
 const topEnd=clamp(wave+14),bottomEnd=clamp(wave-4);
 if(top===topEnd&&bottom===bottomEnd)return;
 const left=x+4,high=y+4,low=y+size-4;
 const alpha=.21+.07*Math.sin(u*Math.PI);
 g.fillStyle(0xe8fbff,alpha).fillPoints([
  {x:left+top,y:high},{x:left+topEnd,y:high},{x:left+bottomEnd,y:low},{x:left+bottom,y:low},
 ],true);
 const sparkX=left+clamp(wave+10);
 if(u>.28&&u<.8)g.fillStyle(0xffffff,.2+.4*Math.sin((u-.28)/.52*Math.PI)).fillCircle(sparkX,high+1,1.2);
}
