import type Phaser from 'phaser';

type Point = readonly [number, number];

const BURST_MS = 270;
export const PARALYSIS_EFFECT_MS = 850;

const mainBolt: readonly Point[] = [[-8, 26], [-17, 16], [-11, 12], [-22, 4], [-13, -2], [-20, -11], [-12, -13], [-16, -25]];
const secondBolt: readonly Point[] = [[9, 25], [20, 13], [13, 9], [20, 0], [15, -7], [23, -15]];
const shoulderBranch: readonly Point[] = [[-20, -11], [-28, -17], [-27, -23]];
const sideBranch: readonly Point[] = [[20, 13], [27, 9], [30, 12]];
const ankleSpark: readonly Point[] = [[5, 25], [11, 20], [13, 23], [18, 18]];
const groundSpark: readonly Point[] = [[-4, 27], [-10, 25], [-14, 28], [-21, 25]];

function trace(g: Phaser.GameObjects.Graphics, points: readonly Point[], x: number, y: number, side: number){
 g.beginPath();
 g.moveTo(x+points[0][0]*side,y+points[0][1]);
 for(let i=1;i<points.length;i++)g.lineTo(x+points[i][0]*side,y+points[i][1]);
 g.strokePath();
}

function bolt(g: Phaser.GameObjects.Graphics, points: readonly Point[],
 x: number, y: number, side: number, alpha: number, width: number){
 g.lineStyle(width+4,0x572e20,alpha*.46);
 trace(g,points,x,y,side);
 g.lineStyle(width+2,0xff9b38,alpha*.62);
 trace(g,points,x,y,side);
 g.lineStyle(width,0xfff3c1,alpha);
 trace(g,points,x,y,side);
}

/** A brief ground-to-shoulder strike, followed by small sparks while the lost action is pending. */
export function paintParalysis(g: Phaser.GameObjects.Graphics, x: number, y: number,
 time: number, hitAge: number, held: boolean){
 if(hitAge<BURST_MS){
  const side=hitAge<125?1:-1;
  const alpha=Math.min(1,(BURST_MS-hitAge)/125);
  g.fillStyle(0xfbaa4e,alpha*.13).fillEllipse(x,y+26,45,12);
  bolt(g,mainBolt,x,y,side,alpha,1.7);
  bolt(g,secondBolt,x,y,side,alpha*.83,1.35);
  bolt(g,shoulderBranch,x,y,side,alpha*.80,.9);
  bolt(g,sideBranch,x,y,side,alpha*.62,.9);
 }
 if(held||hitAge<PARALYSIS_EFFECT_MS){
  const side=Math.floor(time/170)%2===0?1:-1;
  const alpha=held?1:Math.min(1,(PARALYSIS_EFFECT_MS-hitAge)/(PARALYSIS_EFFECT_MS-BURST_MS));
  g.fillStyle(0xffbc52,.12*alpha).fillEllipse(x,y+27,37,7);
  bolt(g,ankleSpark,x,y,side,.84*alpha,1.25);
  bolt(g,groundSpark,x,y,side,.53*alpha,.85);
 }
}
