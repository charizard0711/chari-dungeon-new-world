import {sprite} from '../sixFx.js';
import {sigil, lightning, fracture, shards} from '../sixSigils.js';
import {palette, glow, noise, clamp, out, tau} from '../arsenalField.js';

const violet=palette('void'), cyan=palette('lightning');
let star;
function gleam(c,x,y,size){
 star??=new Path2D('M0 -1 Q.03 -.07 .72 0 Q.03 .07 0 1 Q-.03 .07 -.72 0 Q-.03 -.07 0 -1');
 c.save();c.translate(x,y);c.scale(size,size);c.fillStyle='#fff6eb';c.fill(star);c.restore();
}
// Player art has a black matte for additive rendering. Remove it once on
// the translucent sky plane so a rotated sword never darkens the floor.
const keyed=new WeakMap();
function clearMatte(source){
 let copy=keyed.get(source);
 if(copy)return copy;
 copy=document.createElement('canvas');copy.width=source.width;copy.height=source.height;
 const ctx=copy.getContext('2d');ctx.drawImage(source,0,0);
 const pixels=ctx.getImageData(0,0,copy.width,copy.height),p=pixels.data;
 for(let i=0;i<p.length;i+=4){
  const light=Math.max(p[i],p[i+1],p[i+2]);
  if(light<=8){p[i+3]=0;continue;}
  p[i+3]*=light/255;
  for(let j=i;j<i+3;j++)p[j]*=255/light;
 }
 ctx.putImageData(pixels,0,0);keyed.set(source,copy);
 return copy;
}
function stamp(c,sheets,id,hue,x,y,w,h,angle,opacity){
 if(!sheets||opacity<=0)return;
 c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=opacity;
 const source=sprite(sheets,id,hue);
 c.drawImage(id===16&&c.globalCompositeOperation==='screen'?clearMatte(source):source,-w/2,-h/2,w,h);c.restore();
}
function ray(c,x,y,X,Y,color,width){
 c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);
 c.strokeStyle=color+'3d';c.lineWidth=width*5;c.stroke();
 c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function heavens(c,w,h,x,y,t,alpha){
 c.save();c.globalAlpha=alpha;
 const shade=c.createRadialGradient(x,y,20,x,y,Math.max(w,h)*.62);
 shade.addColorStop(0,'#180b3aaa');shade.addColorStop(.59,'#080427c6');shade.addColorStop(1,'#030216ef');
 c.fillStyle=shade;c.fillRect(0,0,w,h);
 c.globalCompositeOperation='lighter';
 const burst=out(t/530),wind=clamp(1+t/1900);
 for(let i=0;i<156;i++){
  const a=i*2.4,r=60+(noise(i+11)+1-wind*.3)%1*w*.64;
  const dx=Math.cos(a),dy=Math.sin(a)*.76,X=x+dx*(r+burst*250),Y=y+dy*(r+burst*250);
  const n=noise(i+231),length=(1+n*42)*(wind**5+burst*1.6)*r/410;
  c.globalAlpha=alpha*(.35+.5*Math.sin(t*.002+i)**2);
  if(i%4===0||length<3)gleam(c,X,Y,1+n*4);
  else{
   c.strokeStyle=i%2?'#b696ff':'#68b9ff';c.lineWidth=.5+n;
   c.beginPath();c.moveTo(X,Y);c.lineTo(X+dx*length,Y+dy*length);c.stroke();
  }
 }
 c.restore();
}
function coronation(c,sheets,x,y,t,age){
 const open=out((age-80)/880),fold=clamp((t+250)/530);
 if(!open||fold===1)return;
 c.save();c.translate(x,y);c.globalAlpha=open*(1-fold);
 c.globalCompositeOperation='screen';
 const span=(.55+.45*open)*(1-.47*fold**2);
 glow(c,0,0,285*span,'#5b21ee',.7,.68);
 stamp(c,sheets,14,262,0,0,382*span,352*span,age*.001,.61);
 c.save();c.globalAlpha*=.65;sigil(c,0,-8,158*span,.1+age*.00034,violet,7);c.restore();
 const beat=Math.sin(age*.004);
 stamp(c,sheets,24,200,0,-17,596*span,(235+beat*32)*span,0,.53);
 stamp(c,sheets,24,273,0,3,518*span,(250+beat*45)*span,0,.89);
 for(const side of [-1,1]){
  const X=side*span*233;
  lightning(c,side*24,0,X,-31+beat*12,clamp((age-230)/1800),cyan,side+4);
  for(let i=0;i<7;i++){
   const f=(age*.00068+i*.39)%1;
   stamp(c,sheets,19,i%2?270:197,X*(.25+f),f*134-39+30*Math.sin(i*3+f*4),
    15+17*f,32+29*f,side*(i+f*4),.76*Math.sin(Math.PI*f));
  }
 }
 c.restore();
}
// The server's clipped tile list is also the sword landing pattern.
function warning(c,cells,t,simple){
 c.save();
 // Amber fault lines enclose the entire 3x3 collapse, independently of the X damage.
 c.fillStyle='#d875103b';c.fillRect(-72,-72,144,144);
 c.strokeStyle='#ffb751';c.lineWidth=1.5;
 for(const turn of [0,1,2,3]){
  c.rotate(Math.PI/2);
  c.beginPath();c.moveTo(0,24);c.lineTo(-5,35);c.lineTo(3,43);c.lineTo(-6,58);c.lineTo(0,72);c.stroke();
  c.beginPath();c.moveTo(2,43);c.lineTo(14,40);c.lineTo(24,31);c.stroke();
 }
 for(const {x,y} of cells){
  c.save();c.translate(x,y);
  const urgent=t>-430,charge=simple ? .6 : clamp(1+t/1900);
  c.fillStyle=urgent?'#f4235a9e':'#b6177e8f';c.fillRect(-23,-23,46,46);
  c.strokeStyle=urgent?'#fff3b4':'#ff9fcb';c.lineWidth=1.7;c.strokeRect(-22,-22,44,44);
  c.rotate(Math.PI/4);
  const r=14-7*charge;
  c.lineWidth=1.3;c.strokeStyle='#ffdcca';c.strokeRect(-r,-r,2*r,2*r);
  c.fillStyle='#fff4be';
  for(let i=0;i<4;i++){
   c.rotate(Math.PI/2);c.beginPath();c.moveTo(0,-29);c.lineTo(4,-23);c.lineTo(-4,-23);c.fill();
  }
  c.restore();
 }
 c.lineWidth=3;c.strokeStyle=t>-430?'#fff3a4':'#ffc15b';c.strokeRect(-71,-71,142,142);
 c.restore();
}
function host(c,sheets,cells,t,age){
 c.save();c.globalCompositeOperation='screen';
 const dive=clamp(1+t/370),sweep=dive*dive,arc=Math.sin(dive*Math.PI);
 for(const {x,y} of cells){
  if(!x&&!y)continue;
  const side=Math.sign(x),rank=Math.round(Math.abs(x)/48)-1+(y>0?3:0);
  const f=out((age-170-96*rank)/415);
  if(!f)continue;
  const a=(rank-2.5)*.388;
  const sx=side*(85+233*Math.cos(a))*f,sy=-61+183*Math.sin(a)+Math.sin(age*.005+rank)*5;
  const X=sx+(x-sx)*sweep,Y=sy+(y-40-sy)*sweep-72*arc;
  const rotation=side*(.25+.105*rank)*(1-sweep);
  if(dive>0)ray(c,X,Y,X+(sx-x)*sweep*.68,Y-(166+y-sy)*sweep*.7,'#a276ff',2.1);
  const hue=x*y>0?274:206;
  glow(c,X,Y,54,x*y>0?'#8d1bff':'#176aff',.32);
  stamp(c,sheets,16,hue,X,Y,(74-18*sweep)*f,(118-22*sweep)*f,rotation,1);
  gleam(c,X+Math.sin(rotation)*31,Y-Math.cos(rotation)*31,6+6*Math.sin(age*.005+rank)**2);
 }
 c.restore();
}
export function sky(c,sheets,w,h,bx,by,x,y,cells,t,age,simple){
 c.clearRect(0,0,w,h);
 if(!simple){
  heavens(c,w,h,x,y,t,out(age/360)*clamp(1-t/990));
  coronation(c,sheets,bx,by,t,age);
 }
 c.save();c.translate(x,y);
 if(!simple){
  const phase=clamp(age/2650);
  c.save();c.globalAlpha=.47;sigil(c,0,0,172,phase,violet,8);c.restore();
  if(t>=0){
   fracture(c,0,0,224,t/1240,violet,5);
   c.save();c.globalAlpha=.48;
   for(const b of cells)if(b.x)fracture(c,b.x,b.y,36,t/860,cyan,7);
   c.restore();
  }
 }
 if(t<0){
  warning(c,cells,t,simple);
  if(!simple)host(c,sheets,cells,t,age);
 }
 c.restore();
}
// Additive foreground, bounded to the strike. Zero is the authoritative damage frame.
export function strike(c,sheets,cells,t,simple){
 c.clearRect(0,0,c.canvas.width,c.canvas.height);
 c.save();c.translate(c.canvas.width/2,368);
 if(simple){
  c.globalAlpha=clamp(1-t/390);
  for(const {x,y} of cells)gleam(c,x,y,24);
  c.restore();return;
 }
 const fall=clamp(1+t/313),blast=out(t/670),after=clamp(1-t/1250);
 if(t>=0){
  c.globalAlpha=after**2;
  for(const {x,y} of cells){
   if(!x&&!y)continue;
   const f=clamp(1-t/575);
   stamp(c,sheets,16,x*y>0?274:206,x,y-40,56,96,0,f);
   stamp(c,sheets,12,212,x,y,70,50,t*.001,f*.64);
   gleam(c,x,y,32*f);
  }
  for(const side of [-1,1]){
   lightning(c,side*266,-332,0,0,clamp((t+50)/650),violet,side+5);
   lightning(c,side*148,-370,0,0,clamp((t+25)/380),cyan,side+8);
  }
  for(let i=0;i<3;i++){
   const u=out((t-i*70)/720);
   if(!u)continue;
   c.lineWidth=1+6*(1-u);c.strokeStyle=i===1?'#9f72ff':'#99eaff';
   c.beginPath();c.ellipse(0,0,14+u*291,10+u*167,0,0,tau);c.stroke();
  }
  stamp(c,sheets,12,268,0,0,131+375*blast,106+272*blast,.18,after*.82);
  stamp(c,sheets,15,204,0,0,170+310*blast,85+121*blast,0,after*.81);
  c.globalAlpha=1;
  shards(c,0,0,295,t/1210,violet,6);shards(c,0,0,209,t/950,cyan,3);
 }
 const tip=-340*(1-fall**3),power=fall*clamp(1-(t-120)/540);
 if(power>0){
  c.globalAlpha=power;
  glow(c,0,tip-182,101,'#6433ff',.78,3);
  ray(c,0,-370,0,tip,'#a77eff',3.4);
  stamp(c,sheets,16,263,0,tip-145,252,333,0,1);
  stamp(c,sheets,15,202,0,tip,249,54,0,fall**4);
 }
 if(t>=0){
  c.globalAlpha=after;
  for(let i=0;i<90;i++){
   const a=i*2.4,r=blast*(60+noise(i)*249),z=1-after;
   const x=Math.cos(a)*r,y=.52*Math.sin(a)*r-(78+noise(i+32)*161)*Math.sin(Math.PI*z);
   gleam(c,x,y,after*(2+noise(i+45)*8));
  }
 }
 c.restore();
}
