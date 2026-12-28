// Frames are painted in local weapon space, grip at (94,114), pointing right.
// Keep pose and projectile measurements on the original item, including bows.
const sheets=new WeakMap();
export function requestWeaponAura(held,key,star){
 const cached=sheets.get(held);
 if(cached)return cached;
 const entry={sheet:null};
 sheets.set(held,entry);
 const image=new Image();
 image.src='online/moonlit/aura-v2/'+(star?'star_':'')+key+'.webp';
 image.decode().then(()=>{
   if(image.width===1728&&image.height===912)entry.sheet=image;
   else sheets.delete(held);
 }).catch(()=>sheets.delete(held));
 return entry;
}

export function drawWeaponAura(c,sheet,ms,size){
 const i=Math.floor(ms*12/1000)%24;
 const scale=size/144;
 c.drawImage(sheet,i%6*288,Math.floor(i/6)*228,288,228,-94*scale,-114*scale,288*scale,228*scale);
}

// Extend the coloured edge along the last 13% of the swing. Use each hand's
// real poses and unwrap rotations across ±π so turns never draw a full circle.
export function weaponTrail(c,pose,phase,off,color){
 const from=off?.58:.39,until=off?.83:.73;
 if(phase<from||phase>=until)return;
 const samples=[pose(phase-.127),pose(phase-.0635),pose(phase)];
 const hands=samples.map(p=>off?p.offHand:p.hand);
 const angles=samples.map(p=>off?p.offAngle:p.angle);
 for(let i=1;i<3;i++){
   const delta=angles[i]-angles[i-1];
   angles[i]=angles[i-1]+Math.atan2(Math.sin(delta),Math.cos(delta));
 }
 const path=[];
 for(let j=0;j<=20;j++){
   const u=j/20;
   const curve=(a,b,d)=>a*(1-u)*(1-2*u)+4*b*u*(1-u)+d*u*(2*u-1);
   const theta=curve(...angles),len=curve(samples[0].length,samples[1].length,samples[2].length);
   const x=curve(hands[0][0],hands[1][0],hands[2][0]),y=curve(hands[0][1],hands[1][1],hands[2][1]);
   path.push({x,y,dx:len*Math.cos(theta),dy:len*Math.sin(theta),width:Math.sin(Math.PI*u)});
 }
 c.save();
 c.globalCompositeOperation='screen';
 const opacity=c.globalAlpha*Math.min(1,(until-phase)*8);
 for(const [width,alpha,col] of [[.48,.25,color],[.26,.5,color],[.04,.8,'#fff']]){
   c.beginPath();
   for(const p of path)c.lineTo(p.x+p.dx,p.y+p.dy);
   for(let j=path.length-1;j>=0;j--){
     const p=path[j],r=1-width*p.width;
     c.lineTo(p.x+p.dx*r,p.y+p.dy*r);
   }
   c.globalAlpha=opacity*alpha;c.fillStyle=col;c.fill();
 }
 c.restore();
}
