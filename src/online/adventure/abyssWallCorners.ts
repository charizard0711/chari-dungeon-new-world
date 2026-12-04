import type Phaser from 'phaser';

const CORNERS=[[-1,-1],[1,-1],[-1,1],[1,1]] as const;

/** A pair of wall faces that would otherwise touch only diagonally across a void tile. */
export function buildAbyssWallCorners(width:number,height:number,tileAt:(x:number,y:number)=>string){
 const masks=new Uint8Array(width*height);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  if(tileAt(x,y)!=='M')continue;
  for(const [i,[dx,dy]] of CORNERS.entries()){
   if(tileAt(x+dx,y)!=='#'||tileAt(x,y+dy)!=='#')continue;
   const inside=tileAt(x+dx,y+dy);
   if(inside!=='#'&&inside!=='M'&&inside!=='T')masks[y*width+x]|=1<<i;
  }
 }
 return (x:number,y:number)=>x>=0&&x<width&&y>=0&&y<height?masks[y*width+x]:0;
}

type CornerStone={stone:number;rim:number;face:number};

export function paintAbyssWallCorners(g:Phaser.GameObjects.Graphics,mask:number,x:number,y:number,
 tile:number,stone:CornerStone){
 for(const [i,[dx,dy]] of CORNERS.entries()){
  if(!(mask&(1<<i)))continue;
  const cx=x+(dx>0?tile:0),cy=y+(dy>0?tile:0),sx=-dx,sy=-dy;
  // Fill both contact edges. A shallow bevel keeps the join within the void footprint.
  const left=cx+sx*19,innerX=cx+sx*14,cornerX=cx+sx*6;
  const top=cy+sy*19,innerY=cy+sy*14,cornerY=cy+sy*6;
  g.fillStyle(stone.face,1).beginPath().moveTo(cx,cy).lineTo(left,cy).lineTo(innerX,cornerY)
   .lineTo(cornerX,innerY).lineTo(cx,top).closePath().fillPath();
  g.fillStyle(stone.stone,1).beginPath().moveTo(cx,cy).lineTo(cx+sx*16,cy)
   .lineTo(cx+sx*12,cy+sy*4).lineTo(cx+sx*4,cy+sy*12).lineTo(cx,cy+sy*16).closePath().fillPath();
  g.lineStyle(1.5,stone.rim,.84).beginPath().moveTo(cx+sx*15,cy+.5*sy)
   .lineTo(cx+sx*11,cy+sy*4).lineTo(cx+sx*4,cy+sy*11).lineTo(cx+.5*sx,cy+sy*15).strokePath();
 }
}
