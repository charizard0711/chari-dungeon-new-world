// Cross sections in local pose coordinates. Each knot is height, centre,
// radius. The reference stance is 300 units tall, feet on line 318.
// Joining at the painted cuffs keeps footwear and weapon hands interchangeable.
const stance={
 lady:[
  [[84,-26,7],[93,-29,9],[111,-36,7],[128,-44,6.4],[139,-49,7],[157,-55,5.4],[171,-59,4.6],[180,-61,7]],
  [[82,21,5],[94,24,7.2],[111,29,6],[127,34,6],[140,39,6.6],[157,46,5.3],[170,50,4.8],[179,52,7]],
  [[185,-19,17],[198,-19,14.8],[215,-21,11],[227,-22,9.2],[236,-24,8.6],[251,-27,10],[265,-29,8.5],[278,-30,6.6],[291,-31,7.6]],
  [[188,15,16],[202,17,13.8],[218,17,10.4],[229,17,9.1],[238,18,8.8],[251,19,10.1],[266,21,8.4],[279,22,6.7],[290,25,8]]
 ],
 fnorth:[
  [[81,-34,8],[95,-36,9],[112,-42,7.5],[127,-49,6.4],[141,-56,7.4],[158,-63,5.5],[171,-67,5],[180,-68,7]],
  [[94,32,8],[110,36,7],[125,41,6.3],[140,46,7],[158,50,5.5],[173,54,5],[181,55,7]],
  [[197,-28,16],[210,-29,13],[229,-33,9],[242,-37,9.5],[252,-39,10],[268,-41,8.4],[282,-43,6.7],[295,-44,8]],
  [[197,19,16],[210,22,13.5],[228,26,9],[242,31,9.5],[253,34,10],[269,37,8.4],[282,40,6.7],[295,42,8]]
 ],
 feast:[
  [[90,-30,9],[103,-29,11.5],[120,-35,7.4],[136,-41,6.8],[148,-42,7.3],[165,-41,6],[179,-40,5.8],[187,-39,8]],
  null,
  [[200,-15,15],[213,-15,13],[228,-18,9.8],[237,-22,9],[250,-29,10.5],[266,-33,8.3],[281,-35,7],[293,-36,8]],
  [[200,13,12],[214,12,11],[230,11,9],[241,9,9],[254,8,10.4],[269,10,8.5],[283,13,7],[293,15,8]]
 ]
};
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
function curve(path,j,k,t){
 const a=path[j][k],b=path[j+1][k];
 const m=(b-path[Math.max(0,j-1)][k])*.5,n=(path[Math.min(path.length-1,j+2)][k]-a)*.5;
 return a+(b-a)*smooth(t)+t*(1-t)*(m*(1-t)-n*t);
}
export function paintStance(pixels,sheet,rect,m,arms,legs){
 const paths=stance[sheet];
 if(!paths)return;
 const [sx,sy,w,h]=rect,ox=m[8]-sx,oy=m[9]-sy-318;
 for(let limb=0;limb<4;limb++){
  const path=paths[limb],arm=limb<2;
  if(!path||!(arm?arms:legs))continue;
  const first=path[0][0],end=path[path.length-1][0];
  for(let j=0;j<path.length-1;j++){
   for(let y=path[j][0];y<path[j+1][0];y++){
    const t=(y-path[j][0])/(path[j+1][0]-path[j][0]);
    const mid=ox+curve(path,j,1,t),r=curve(path,j,2,t);
    const blend=smooth((y-first)/13)*smooth((end-y)/(arm?8:12));
    const shade=(!arm&&sheet==='feast'&&limb===3?25:0)+(!arm?12*smooth((216-y)/20):0);
    for(let x=Math.max(0,Math.floor(mid-r-6));x<Math.min(w,mid+r+7);x++){
     const i=((oy+y)*w+x)*4;
     const u=(x-mid)/r,edge=Math.abs(u);
     // Never paint across hair, hems or the opposite leg.
     if(pixels[i+3]&&pixels[i]<pixels[i+2])continue;
     if(!arm){
      const split=ox-(sheet==='feast'&&y>230?9:1);
      if(limb===2?x>=split:x<split)continue;
     }
     if(arm&&sheet==='feast'&&x>mid+r-1&&y<120&&pixels[i+3])continue;
     const knee=arm?0:Math.exp(-(((y-230)/6)**2));
     const joint=arm?Math.exp(-(((y-128)/5)**2)):Math.exp(-(((y-236)/4)**2));
     const light=knee*(sheet==='fnorth'?-8:9)-joint*9+12*Math.exp(-6*(u+.28)**2)-39*u*u-12*u-29*smooth((edge-.83)/.17)-shade;
     const alpha=255*smooth((1-edge)*r+.5);
     const a=pixels[i+3]*(1-blend)+alpha*blend;
     if(a>0){
      const f=alpha*blend/a;
      pixels[i]+=(238+light-pixels[i])*f;
      pixels[i+1]+=(179+light-pixels[i+1])*f;
      pixels[i+2]+=(146+light*.88-pixels[i+2])*f;
     }
     pixels[i+3]=a;
    }
   }
  }
 }
}

// The open palm is a separate pose. A fist stays painted whenever either
// hand has a grip to hold, even if the character has no torso armor.
export function paintRelaxedHands(g,rect,m,sheet){
 for(const i of [0,2]){
  g.save();
  const front=sheet==='lady';
  const x=front?(i===0?-54:45):(i===0?-62:50);
  const y=front?154:156;
  g.translate(m[8]-rect[0]+x,m[9]-rect[1]+y-318);
  if(i===2)g.scale(-1,1);
  g.clearRect(-24,0,39,52);
  g.transform(1,0,-.23,1.17,-2.4,18);
  // Join at the width of the forearm, then taper towards the palm.
  const wrist=g.createLinearGradient(-6,0,6,0);
  wrist.addColorStop(0,'#c78d74');wrist.addColorStop(.36,'#fbc39f');wrist.addColorStop(1,'#b87a61');
  g.fillStyle=wrist;
  g.fill(new Path2D('M-6 -16 L6 -16 L5 -6 L-4 -6 Z'));
  const tone=g.createLinearGradient(-7,0,6,0);
  tone.addColorStop(0,'#ae6955');
  tone.addColorStop(.33,'#ffd3b2');
  tone.addColorStop(.7,'#edb393');
  tone.addColorStop(1,'#aa634c');
  g.fillStyle=tone;g.strokeStyle='#834739';g.lineWidth=.7;
  const hand=new Path2D('M-4 -10 Q-5 -6 -6 -3 L-7 6 L-4 12 Q-3 13 -2 12 Q0 15 1 13 Q3 15 3 11 L2 6 L3 2 L5 7 Q7 8 7 6 L5 -3 L5 -10Z');
  g.fill(hand);
  g.stroke(new Path2D('M-4 -9 Q-5 -6 -6 -3 L-7 6 L-4 12 Q-3 13 -2 12 Q0 15 1 13 Q3 15 3 11 L2 6 L3 2 L5 7 Q7 8 7 6 L5 -3 L5 -9'));
  g.strokeStyle='#b26f5a';g.lineWidth=.8;
  g.stroke(new Path2D('M-2 12 L-4 6 M1 13 L-1 6 M3 3 L2 0'));
  g.restore();
 }
}
