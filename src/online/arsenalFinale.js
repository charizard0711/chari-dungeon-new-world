import {tau,fade,noise,clamp,out,glow,sprites,sheet,palette} from './arsenalField.js';
import {sigil,lightning,fracture,shards} from './sixSigils.js';
const themes={
 longsword:'holy',greatsword:'void',katana:'ice',dagger:'void',lance:'holy',
 bow:'fire',handgun:'fire',dual_sword:'lightning',twin_daggers:'blood',hammer:'fire'
};
function streak(c,x,y,X,Y,color,width=2,opacity=1){
 c.save();c.globalAlpha*=opacity;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);
 for(const [w,a,col] of [[9,.1,color],[3,.36,color],[1,.89,'#fff8ee']]){
  c.save();c.lineWidth=width*w;c.strokeStyle=col;c.globalAlpha*=a;c.stroke();c.restore();
 }
 c.restore();
}
// Craters are fixed relative to the moon. Rasterize that detail once per palette.
const moons=new Map();
function moon(c,x,y,r,p,dark){
 glow(c,x,y,r*2.3,p.mid,.72);
 const key=p.mid+dark;
 let disc=moons.get(key);
 if(!disc){
  disc=document.createElement('canvas');
  disc.width=disc.height=384;
  paintMoon(disc.getContext('2d',{willReadFrequently:true}),192,192,192,p,dark);
  moons.set(key,disc);
 }
 c.drawImage(disc,x-r,y-r,2*r,2*r);
 c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=p.hot;c.lineWidth=1.3;c.stroke();
}
function paintMoon(c,x,y,r,p,dark){
 c.save();c.beginPath();c.arc(x,y,r,0,tau);c.clip();
 const l=c.createRadialGradient(x,y,r*.1,x,y,r);
 l.addColorStop(0,dark?'#050018':p.hot);l.addColorStop(.87,dark?'#12062d':p.light);l.addColorStop(1,dark?p.mid:p.hot);
 c.fillStyle=l;c.fillRect(x-r,y-r,2*r,2*r);
 if(!dark)for(let i=0;i<80;i++)glow(c,x+(noise(i)-.5)*r*2,y+(noise(i+95)-.5)*r*2,r*(.04+.3*noise(i+16)),p.dark,.12);
 c.restore();
}
// The title and its blurred outline only fade. Keep the last localized
// strip, so repeated frames don't have to rasterize large shadowed glyphs.
let lastCaption;
function caption(c,name,W,H,p,opacity){
 if(opacity<=0)return;
 if(!lastCaption||lastCaption.name!==name||lastCaption.width!==W||lastCaption.color!==p.mid){
  const el=document.createElement('canvas');
  el.width=W;el.height=100;
  const g=el.getContext('2d',{willReadFrequently:true});
  g.textAlign='center';g.shadowColor=p.mid;g.shadowBlur=9;g.fillStyle='#fff9d9';g.font='bold '+Math.min(26,W/13)+'px "Yu Mincho",serif';
  g.strokeStyle='#120b18';g.lineWidth=3;g.strokeText(name,W/2,61);
  g.fillText(name,W/2,61);
  g.fillStyle=p.light;g.font='bold 10px Georgia';g.fillText('◆   U L T I M A T E   ◆',W/2,33);
  lastCaption={name,width:W,color:p.mid,el};
 }
 c.save();c.globalAlpha=opacity;c.drawImage(lastCaption.el,0,H-108);c.restore();
}
export function finale(c,row,dir,t,W,H,stamp){
 if(!row.finisher||t<0||t>2870)return;
 const {type,variant}=row,p=palette(variant?'water':themes[type]);
 const on=(...keys)=>keys.includes(type),x=W/2,y=H*.47,R=Math.min(H*.51,W*.28),short=W<520;
 const u=fade(t,0,2600,520),s=clamp((t-160)/2100),flip=dir==='left'||dir==='up'?-1:1;
 c.save();c.globalAlpha=u;
 c.fillStyle='#02030da6';c.fillRect(0,0,W,H);
 glow(c,x,y,W*.67,p.dark,.95,.56);glow(c,x,y,R*1.7,p.mid,.4);
 c.globalCompositeOperation='screen';
 for(let i=0;i<100;i++){
  const a=noise(i)*tau,d=(noise(i+103)+s*.42)%1;
  const ax=x+Math.cos(a)*W*.72*d,ay=y+Math.sin(a)*H*.76*d;
  const len=(1+24*s**3)*d;
  streak(c,ax,ay,ax+len*Math.cos(a),ay+len*Math.sin(a),p.light,.5+noise(i+32),.28+.4*d);
 }
 const seal=clamp((t-15)/2420);
 if(!on('katana','bow','handgun','hammer'))sigil(c,x,y,R*1.32,seal,p,3+Object.keys(themes).indexOf(type));
 const art=(id,X,Y,w,h,a,v,hue)=>{
  if(v<=0)return;
  c.save();c.translate(X,Y);c.rotate(a);c.globalAlpha*=v;
  c.drawImage(stamp(id,variant?175:hue),-w/2,-h/2,w,h);c.restore();
 };
 if(on('bow')){
  const travel=clamp((t-200)/1940),head=x+flip*(travel-.29)*W*1.52;
  const Y=y+H*(.11*Math.sin(travel*7)-.04);
  for(let i=0;i<32;i++){
   const mix=noise(i)*1.28,xx=head-flip*mix*W,yy=Y+Math.sin(i+travel*8)*H*.25*mix;
   streak(c,xx,yy,xx-flip*W*.32,yy+Math.sin(i)*H*.13,p.mid,1.6+noise(i+3)*4,.65);
  }
  c.save();c.translate(head,Y);c.scale(-flip,1);c.rotate(.1*Math.cos(s*7));
  const width=Math.min(W*1.02,H*1.93)*(1-.17*Math.cos(s*5));
  if(variant)c.filter='hue-rotate(165deg)';
  if(sprites.phoenix)c.drawImage(sprites.phoenix,-width*.04,-width*.33,width,width*.665);
  c.restore();
  for(let i=0;i<29;i++){
   const fall=clamp((t-1100-720*noise(i))/930),X=W*noise(i+91);
   if(fall>0&&fall<1)art(19,X+flip*(fall-.5)*90,fall*H*1.3-30,22+34*noise(i),64,fall*3,Math.sin(fall*Math.PI),23);
  }
 }else if(on('katana','twin_daggers','dagger')){
  c.globalCompositeOperation='source-over';
  moon(c,x,y-H*.07,R*(.37+.18*out(s*3)),p,on('dagger'));
  c.globalCompositeOperation='screen';
  if(on('katana')){
   for(let i=0;i<72;i++){
    const v=(noise(i)+s*.78)%1,X=(noise(i+55)+.32*s)%1*W;
    c.save();c.translate(X+Math.sin(v*9+i)*17,v*H);c.rotate(i+v*7);
    c.scale(1,Math.sin(i+v*12)*.7);c.beginPath();c.moveTo(-9,0);c.bezierCurveTo(-2,-9,7,-7,8,0);c.bezierCurveTo(6,7,-4,6,-9,0);
    c.fillStyle=i%3?'#ff9abb':'#fff2ed';c.fill();c.restore();
   }
  }else{
   for(let i=0;i<8;i++){
    const a=i*tau/8+s*1.6,d=R*(1.7-1.6*out((t-1060-56*i)/680));
    art(20,x+Math.cos(a)*d,y+Math.sin(a)*d*.7,88,138,a-Math.PI/2,fade(t,100+i*85,2100+i*35,280),on('dagger')?270:352);
   }
  }
  for(let i=0;i<(on('katana')?3:7);i++){
   const a=on('katana')?-.28+i*.24:i*2.4,f=(t-1190-i*100)/650;
   if(f<0||f>1)continue;
   const dx=W*.63*Math.cos(a),dy=W*.63*Math.sin(a);
   streak(c,x-dx,y-dy,x-dx+2*dx*out(f*3),y-dy+2*dy*out(f*3),p.light,1+6*(1-f),1-f);
  }
 }else if(on('greatsword')){
  art(14,x,y,R*3,R*3,s*4,.92,273);
  art(16,x,y-(1-out((t-790)/870))*H*.68,R*1.33,R*2.6,.72,.96,270);
  const q=out((t-1220)/570);
  streak(c,0,H*.97,W*q,H*(.97-.94*q),p.light,8,fade(t,1220,2310,180));
  fracture(c,x,y,W*.64,clamp((t-1360)/1280),p,26);
 }else if(on('longsword','lance')){
  art(24,x,y-15,R*2.92,R*1.84,0,.9,45);
  for(let i=-5;i<=5;i++){
   const X=x+i*W*.099,d=clamp((t-460-Math.abs(i)*110)/940),Y=H*(1.38*d*d-.24);
   if(d>0&&d<1){
    streak(c,X,0,X,Y,p.light,3,Math.sin(d*3.14));
    art(on('lance')?5:16,X,Y,R*.92,R*1.68,on('lance')?Math.PI/2:Math.PI,.92,46);
   }
  }
  glow(c,x,y,32+R*2*clamp((t-1280)/900),p.light,fade(t,1280,2350,380));
 }else if(on('dual_sword')){
  for(let i=0;i<2;i++){
   const a=i*Math.PI+s*6.8,d=W*.36*(1-out((t-700)/1100)),ax=x+Math.cos(a)*d,ay=y+Math.sin(a)*d*.4;
   art(11,ax,ay,R*1.65,R*1.65,s*6,1,i?35:204);
   glow(c,ax,ay,R*.7,i?'#ffb335':'#64ddff');
   for(let j=0;j<4;j++)lightning(c,ax,ay,i*W,j*H/3,(s*3+j*.25)%1,i?palette('holy'):p,j+i*21);
  }
 }else if(on('handgun','hammer')){
  if(on('hammer')){
   art(17,x,y-(1-out((t-400)/880))*H,R*1.95,R*1.95,.7,.92,28);
   fracture(c,x,y+H*.2,W*.62,clamp((t-960)/1500),p,46);
  }
  for(let i=0;i<13;i++){
   const X=W*(.06+.88*noise(87+i)),Y=H*(.49+.48*noise(i)),d=clamp((t-220-i*91)/760);
   if(on('handgun')&&d>0&&d<1){
    const xx=X+W*.24*(1-d),yy=Y-H*(1-d*d);
    streak(c,xx,yy,xx+W*.2,yy-H*.8,p.mid,2,.8);
    sheet(c,'meteor',d*13,xx,yy+40,96,138);
   }
   const v=(t-980-i*91)/700;
   if(v>0&&v<1)sheet(c,on('hammer')?'flame':'impact',v*15.9,X,Y,R*.94,R*(on('hammer')?1.67:1.04)*fade(v,0,1,.19));
  }
 }
 c.restore();
 // Thin letterbox and title are confined to the wind-up.
 c.save();c.globalAlpha=fade(t,50,1880,285);c.fillStyle='#060711';c.fillRect(0,0,W,9);
 const base=H-54;
 const shade=c.createLinearGradient(0,base-65,0,H);shade.addColorStop(0,'#03061100');shade.addColorStop(.36,'#030611da');shade.addColorStop(.75,'#030611f2');c.fillStyle=shade;c.fillRect(0,base-65,W,126);
 caption(c,row.name,W,H,p,c.globalAlpha);
 const span=short?W*.34:159;
 for(const side of [-1,1])streak(c,x+side*span,base,x+side*(span+W*.125),base,p.light,.6,.8);
 c.restore();
}
