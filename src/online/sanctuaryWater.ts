// Native 1024 x 1536 artwork. Positions are measured from each lip to its plunge pool.
export function sanctuaryWater(gs:any,left:number){
 const g=gs.add.graphics().setDepth(-7);
 const falls=[[130,586,136,748,37],[891,586,901,753,39],[255,1021,256,1188,33],[768,1021,772,1189,35],[85,560,85,736,5],[938,561,942,750,5],[977,106,980,175,10]];
 const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
 return (time:number)=>{
  if(still)return;
  g.clear();
  const view=gs.cameras.main.worldView;
  for(const [x,y,end,base,w] of falls){
   if(base+30<view.top||y>view.bottom)continue;
   const phase=time/1000+x;
   for(let i=0;i<(w>20?34:6);i++){
    const u=(phase*(.82+(i%7)*.063)+i*.618)%1;
    const v=.18*u+.82*u*u;
    const px=left+x+(end-x)*v+(((i*37)%71)/71-.5)*w*(1+v*.15)+Math.sin(phase*5+i)*1.1;
    const py=y+(base-y)*v;
    const len=Math.min(base-py,(5+i%13)*(1+v));
    g.lineStyle(i%3===0?2:1,i%4===0?0x088ecc:0xf2ffff,(.22+.27*Math.sin(u*Math.PI)));
    g.lineBetween(px,py,px+(end-x)*len/(base-y),py+len);
   }
   if(w<20)continue;
   for(let j=0;j<4;j++){
    const k=(phase*.84+j*.25)%1;
    g.lineStyle(1.5,0xe4ffff,.7*(1-k)).strokeEllipse(left+end,base+k*6,w*(.6+1.6*k),4+14*k);
   }
   for(let j=0;j<19;j++){
    const s=(phase*1.7+j*.318)%1;
    g.fillStyle(0xf3ffff,.68*(1-s)).fillCircle(left+end+Math.sin(j*45)*(8+24*s),base-(9+j%10)*4*s*(1-s),1+j%3);
   }
  }
 };
}
