type Cell=(x:number,y:number)=>boolean;

// Engrave the cap, not the face. Cache each junction so scrolling only
// copies a small stamp, including across streamed terrain boundaries.
export function createRuneInlay(wall:Cell){
 const stamps=new Map<number,HTMLCanvasElement>();
 const arms=[[1,0],[0,1],[-1,0],[0,-1]];
 function stamp(mask:number,ornate:boolean){
  const key=mask+(ornate?16:0);
  const hit=stamps.get(key);
  if(hit)return hit;
  const tile=document.createElement('canvas');
  tile.width=tile.height=48;
  const c=tile.getContext('2d')!;
  c.translate(24,24);
  c.lineJoin='round';
  const straight=mask===5||mask===10;
  const gem=!straight||ornate;
  const path=new Path2D();
  for(let i=0;i<4;i++){
   if(!(mask&(1<<i)))continue;
   c.save();
   c.rotate(i*Math.PI/2);
   // The stone joints line up on the same 48px grid as the floor.
   c.fillStyle='#040d16ad';c.fillRect(23,-12,1,24);
   c.fillStyle='#a1eaff42';c.fillRect(22,-11,1,22);
   c.restore();
   const transform=new DOMMatrix().rotate(i*90);
   const arm=new Path2D(gem?'M6 0H10L13 -3H17L20 0H24 M13 3H16':'M0 0H5Q8 -5 11 0T17 0H24 M4 3L7 3 M17 -3H20');
   path.addPath(arm,transform);
  }
  if(gem)path.addPath(new Path2D('M-6 0L0 -6L6 0L0 6Z'));
  for(const [w,color] of [[4,'#071722'],[3,'#086276'],[1.35,'#69f6ff']] as const){
   c.strokeStyle=color;c.lineWidth=w;c.stroke(path);
  }
  if(gem){
   const glow=c.createRadialGradient(0,0,0,0,0,13);
   glow.addColorStop(0,'#55ffff99');glow.addColorStop(1,'#00fafa00');
   c.fillStyle=glow;c.fillRect(-13,-13,26,26);
   c.fillStyle='#dcffff';c.fill(new Path2D('M-2 0L0 -3L2 0L0 3Z'));
  }
  if(!straight&&mask){
   // Small clusters grow at turns only, keeping the path readable.
   for(const [x,y,w,h] of [[-6,6,3,12],[6,6,3,14],[0,7,4.5,21]]){
    c.save();c.translate(x,y);c.rotate(x*.062);
    const outline=new Path2D();
    outline.moveTo(0,0);outline.lineTo(-w,-h*.68);outline.lineTo(0,-h);
    outline.lineTo(w,-h*.68);outline.closePath();
    c.strokeStyle='#032533';c.lineWidth=2.4;c.stroke(outline);
    const facet=c.createLinearGradient(-w,0,w,0);
    facet.addColorStop(0,'#027b90');facet.addColorStop(.45,'#8ffff5');
    facet.addColorStop(.52,'#04dcd8');facet.addColorStop(1,'#006884');
    c.fillStyle=facet;c.fill(outline);
    c.strokeStyle='#93fff9';c.lineWidth=.9;c.stroke(outline);
    c.beginPath();c.moveTo(-w,-h*.68);c.lineTo(0,-h*.54);c.lineTo(w,-h*.68);
    c.lineTo(0,-h);c.closePath();c.fillStyle='#a0fff8af';c.fill();
    c.restore();
   }
  }
  stamps.set(key,tile);
  return tile;
 }
 return (ctx:CanvasRenderingContext2D,x:number,y:number)=>{
  let mask=0;
  for(let i=0;i<4;i++)if(wall(x+arms[i][0],y+arms[i][1]))mask|=1<<i;
  if(!mask)return;
  ctx.drawImage(stamp(mask,(x+y)%3===0),x*48,y*48);
 };
}
