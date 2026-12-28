// Precompute a soft edge from the actual (including ★) weapon artwork.
// The render loop never reads pixels or blurs another canvas.
const glows=new WeakMap();
function prepare({image,colors,grip,angle}){
 const ratio=200/Math.max(image.width,image.height),pad=36;
 const mask=document.createElement('canvas');
 mask.width=Math.ceil(image.width*ratio)+pad*2;mask.height=Math.ceil(image.height*ratio)+pad*2;
 const g=mask.getContext('2d',{willReadFrequently:true});
 g.drawImage(image,pad,pad,image.width*ratio,image.height*ratio);
 const pixels=g.getImageData(0,0,mask.width,mask.height).data;
 const edge=[],cs=Math.cos(angle),sn=Math.sin(angle);
 for(let y=pad;y<mask.height-pad;y++)for(let x=pad;x<mask.width-pad;x++){
  const i=4*(x+y*mask.width)+3;
  if(pixels[i]<140||pixels[i-4]>100&&pixels[i+4]>100&&pixels[i-mask.width*4]>100&&pixels[i+mask.width*4]>100)continue;
  const u=x-pad-grip[0]*ratio,v=y-pad-grip[1]*ratio;
  edge.push({x,y,t:u*cs+v*sn,side:v*cs-u*sn});
 }
 edge.sort((a,b)=>a.t-b.t);
 const rgb=colors[0].match(/[a-f0-9]{2}/gi).map(x=>parseInt(x,16));
 const lo=Math.min(...rgb),span=Math.max(1,Math.max(...rgb)-lo);
 const tint='rgb('+rgb.map(x=>Math.round(42+(x-lo)*213/span)).join(',')+')';
 g.globalCompositeOperation='source-in';g.fillStyle=tint;g.fillRect(0,0,mask.width,mask.height);
 const halo=document.createElement('canvas');halo.width=mask.width;halo.height=mask.height;
 const h=halo.getContext('2d',{willReadFrequently:true});
 for(const blur of [13,6,2]){
  h.filter='blur('+blur+'px)';h.drawImage(mask,0,0);
 }
 const tracks=[-1,1].map(sign=>{
  const points=[];
  for(let i=0;i<edge.length;){
   let best=edge[i],end=best.t+4;
   while(i<edge.length&&edge[i].t<end){
    const point=edge[i++];
    if(sign*point.side>sign*best.side)best=point;
   }
   points.push(best);
  }
  return points;
 });
 const result={halo,edge,tracks,tint,ratio,pad};
 glows.set(image,result);return result;
}
export function relicGlow(c,item,ms){
 const {halo,edge,tracks,tint,ratio,pad}=glows.get(item.image)??prepare(item);
 c.save();c.translate(-item.grip[0],-item.grip[1]);c.scale(1/ratio,1/ratio);c.translate(-pad,-pad);
 const t=ms/1550;
 c.globalAlpha*=.84+.14*Math.sin(5*t);
 c.drawImage(halo,0,0);
 if(edge.length){
  // Sweep two tapered streams from hilt to tip, following the outer pixels.
  for(const sign of [-1,1]){
   const phase=(t*.88+(sign+1)*.25)%1;
   c.save();c.globalAlpha*=Math.sin(phase*Math.PI);
   for(let j=0;j<18;j++){
    const u=phase-j*.012;
    if(u<0)break;
    const track=tracks[(sign+1)/2],a=track[Math.floor(u*(track.length-1))];
    const offset=sign*(7+4*Math.sin(u*19+t*5));
    const x=a.x-Math.sin(item.angle)*offset,y=a.y+Math.cos(item.angle)*offset;
    if(!j){c.beginPath();c.moveTo(x,y);}
    else c.lineTo(x,y);
   }
   c.lineJoin='round';c.strokeStyle=tint;c.lineWidth=3;c.stroke();
   c.strokeStyle='#fff';c.lineWidth=.85;c.stroke();c.restore();
  }
  for(let i=0;i<12;i++){
   const p=(t*.78+i*.618)%1;
   const anchor=edge[Math.floor(((i*.382+t*.13)%1)*edge.length)];
   const x=anchor.x+Math.sin(i*45+6*p)*9,y=anchor.y-18*p;
   c.save();c.translate(x,y);c.globalAlpha*=Math.sin(Math.PI*p);
   const r=1.5+3*(i%3===0?1:0);
   c.fillStyle=tint;c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.fill();
   c.fillStyle='#fffde8';c.beginPath();c.moveTo(0,-2*r);c.lineTo(r*.35,-r*.3);c.lineTo(1.4*r,0);c.lineTo(r*.3,r*.35);c.lineTo(0,2*r);c.lineTo(-r*.3,r*.3);c.lineTo(-1.4*r,0);c.lineTo(-r*.3,-r*.3);c.fill();c.restore();
  }
 }
 c.restore();
}
