import type Phaser from 'phaser';
import type {Spell} from './masteryFx';

export const commonArts='assets/online/mastery/common-arts.png';
export const commonDuration:Record<string,number>={heal:1500,great_heal:1800,burst:1450,line:730,nova:5000,pierce:1120,surge:1000};
const tau=Math.PI*2;
const cap=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>1-(1-cap(x))**3;
export const chainProgress=(ms:number)=>ease((ms-330)/350);
export const blinkProgress=(ms:number)=>ease((ms-105)/175);
type Context=CanvasRenderingContext2D;
export function paintCommon(c:Context,art:HTMLImageElement,fx:Spell,dir:string,ms:number,reduced=false){
 const k=fx.code,duration=commonDuration[k];
 if(!duration||ms>=duration||ms<0)return;
 const dx=dir==='right'?1:dir==='left'?-1:0,dy=dir==='down'?1:dir==='up'?-1:0;
 const time=ms/1000,phase=ms/duration,alpha=cap(ms/85)*cap((duration-ms)/210);
 const sprite=(cell:number,x:number,y:number,w:number,h:number,a=1,angle=0)=>{
  if(a<=0||w<=0||h<=0)return;
  c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=cap(a);
  const col=cell%3,row=Math.floor(cell/3),xx=[0,420,825,1254],yy=[0,400,802,1254];
  c.drawImage(art,xx[col]+3,yy[row]+3,xx[col+1]-xx[col]-6,yy[row+1]-yy[row]-6,-w/2,-h/2,w,h);c.restore();
 };
 const ring=(x:number,y:number,r:number,ratio:number,color:string,a:number,width=1)=>{
  c.save();c.strokeStyle=color;c.globalAlpha*=cap(a);c.lineWidth=width;c.beginPath();c.ellipse(x,y,r,r*ratio,0,0,tau);c.stroke();c.restore();
 };
 const glitter=(x:number,y:number,r:number,color:string,count=22)=>{
  if(reduced)return;
  c.fillStyle=color;
  for(let i=0;i<count;i++){
   const j=i*2.4,t=(i*.37+time*.85)%1,s=Math.sin(t*Math.PI)*(1+i%4);
   const u=x+Math.cos(j)*r*(.4+(i%5)*.15),v=y+Math.sin(j)*r*.45-68*t;
   c.fillRect(u-.65,v-s,.95,s*2);c.fillRect(u-s*.63,v-.55,1.26*s,1.1);
  }
 };
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha=alpha;
 if(k==='heal'||k==='great_heal'){
  const group=k==='great_heal',color=group?'#ffe985':'#76ffce',bloom=ease(ms/390);
  const allies=fx.heals??[{id:'',x:fx.x,y:fx.y,amount:fx.amount??0}];
  if(group){
   const radius=305*ease(ms/1150);
   ring(0,14,radius,1,color,1-phase,3);ring(0,14,radius*.91,1,'#96ffbd',1-phase);
   sprite(6,0,-54,138*bloom,95*bloom,1-phase*.46);
  }
  for(const a of allies){
   const x=48*(a.x-fx.x),y=48*(a.y-fx.y),glow=Math.sin(phase*Math.PI);
   if(group&&(x||y)){
    const t=ease(ms/550);
    c.save();c.strokeStyle='#ffeb95';c.lineWidth=1.8;c.globalAlpha*=cap(1.5-time*1.6);
    c.beginPath();c.moveTo(0,-39);c.quadraticCurveTo(x*t*.5,y*t*.5-65,x*t,y*t-14);c.stroke();c.restore();
   }
   c.save();c.translate(x,y+17);c.scale(1,.55);
   sprite(7,0,0,bloom*106,bloom*106,.60,time*1.4);ring(0,0,52*bloom,1,color,.65);c.restore();
   const gradient=c.createLinearGradient(x,y+16,x,y-68);
   gradient.addColorStop(0,group?'#ffd36041':'#21ff9944');gradient.addColorStop(1,'#23ed9500');
   c.fillStyle=gradient;c.fillRect(x-26,y-68,52,85);
   if(!group||x||y)sprite(0,x,y-46-8*glow,59*bloom,59*bloom,.94);
   glitter(x,y+9,45,color);
   if(ms>240&&a.amount>0){
    c.save();c.globalCompositeOperation='source-over';c.font='bold 18px Arial';c.textAlign='center';
    c.lineWidth=4;c.strokeStyle='#002b22';c.fillStyle='#abffce';
    const label='+'+a.amount,base=y-77-12*ease((ms-240)/620);
    c.strokeText(label,x,base);c.fillText(label,x,base);c.restore();
   }
  }
 }else if(k==='burst'){
  const reveal=ease(ms/380);
  c.save();c.translate(-24,-24);c.strokeStyle='#ff6938';c.lineWidth=2;c.globalAlpha*=.52;
  c.strokeRect(-240,-240,480,480);c.beginPath();c.rect(-240,-240,480,480);c.clip();
  for(let i=0;i<3;i++){
   const p=cap((ms-i*125)/865);ring(0,0,344*p,1,'#ff492e',1-p,7-5*p);
   ring(0,0,344*p+6,1,'#ffc965',1-p);
  }
  c.restore();
  sprite(1,0,-55,104*reveal,104*reveal,1-phase*.4);
  for(const a of fx.marked??[]){
   const x=(a.x-fx.x)*48,y=(a.y-fx.y)*48;
   if(ms<Math.hypot(x,y)*2)continue;
   ring(x,y+15,23,.46,'#ff3e21',.93,2);
   sprite(1,x,y-40+3*Math.sin(time*9),36,36);
   c.save();c.globalAlpha*=.6*(1-phase);c.strokeStyle='#ff5c33';c.lineWidth=1.7;c.beginPath();
   c.moveTo(x,y);c.quadraticCurveTo(x*.64,y*.65-46,0,-20);c.stroke();c.restore();
  }
 }else if(k==='nova'){
  const f=ease(ms/320),pulse=reduced?0:Math.sin(time*4);
  c.fillStyle='#366dff20';c.fillRect(-72,-72,144,144);
  c.save();c.globalAlpha*=.68;c.strokeStyle='#78dfff';c.strokeRect(-72,-72,144,144);c.restore();
  ring(0,9,85*f,.69,'#83d9ff',.76,1.6);
  sprite(3,0,-18,207*f,199*f,.83+.09*pulse);glitter(0,6,83,'#bcefff',16);
  c.save();c.globalCompositeOperation='source-over';c.fillStyle='#04192a';c.beginPath();c.arc(0,-91,11,0,tau);c.fill();c.lineWidth=2.4;c.strokeStyle='#cdfbff';c.beginPath();
  c.arc(0,-91,10,-Math.PI/2,-Math.PI/2+tau*(1-phase));c.stroke();
  c.fillStyle='#fff';c.font='bold 13px Arial';c.textAlign='center';c.fillText(String(Math.ceil((duration-ms)/1000)),0,-86);c.restore();
 }else if(k==='line'){
  const l=(fx.distance??4)*48,p=blinkProgress(ms);
  c.save();c.rotate(Math.atan2(dy,dx));
  for(let i=0;i<12;i++){
   const y=16*Math.sin(i*17);c.fillStyle=i%3?'#ffe579':'#fff';
   const a=cap(phase*2-i*.04)*l;c.fillRect(a,y,Math.max(0,l*p-a),i%3?.63:2);
  }
  sprite(2,l*p*.5,0,64+l*p,125,1-phase);
  c.restore();
  for(const u of [0,1]){
   const x=l*dx*u,y=l*dy*u;
   ring(x,y,26,.98,'#ffe797',u?p:1-phase,2);
   glitter(x,y+20,30,'#ffed90',10);
  }
 }else if(k==='pierce'){
  const dist=48*(fx.distance??5),p=chainProgress(ms);
  const r=(dist-(dist-(fx.miss?0:48))*p)*ease(ms/315);
  c.save();c.rotate(Math.atan2(dy,dx));
  sprite(4,12,0,60,60,.58,time*2);
  c.lineWidth=6;c.strokeStyle='#8300f8';c.beginPath();c.moveTo(0,0);c.lineTo(r,0);c.stroke();
  for(let i=0;i<r;i+=10){
   c.lineWidth=2.2;c.strokeStyle=i%20?'#f4caff':'#b490ff';
   c.beginPath();c.ellipse(i,0,7,i%20?2:4,0,0,tau);c.stroke();
  }
  sprite(4,r,0,90,90,fx.miss?1-p:1,-time*3);c.restore();
  if(!fx.miss)glitter(dx*r,dy*r,39,'#d27bff',12);
 }else if(k==='surge'){
  const f=ease(ms/230);
  sprite(8,0,8,268*f,257*f,.95,time*1.7);
  for(let i=0;i<16;i++){
   const a=i*tau/16,flame=59+22*Math.sin(19*i+time*15);
   const x=Math.cos(a)*103*f,y=Math.sin(a)*98*f;
   sprite(5,x,y-flame*.34,45,flame,.78,Math.cos(a)*.24);
   if(i%2===0)glitter(x,y,19,'#ffb340',7);
  }
 }
 c.restore();
}

const effects=new WeakMap<Phaser.Scene,{fx:Spell;at:number;dir:string}[]>();
let serial=0;
export function playCommon(scene:Phaser.Scene,fx:Spell,dir:string,stamp:number){
 if(!scene.textures.exists('common-arts')||!commonDuration[fx.code])return false;
 let casts=effects.get(scene);
 if(!casts){
  const live:{fx:Spell;at:number;dir:string}[]=[];
  casts=live;effects.set(scene,live);
  const key='common-fx-'+(++serial),cam=scene.cameras.main;
  const tex=scene.textures.createCanvas(key,cam.width,cam.height)!;
  const view=scene.add.image(0,0,key).setOrigin(0).setDepth(379).setBlendMode('ADD').setVisible(false);
  const art=scene.textures.get('common-arts').getSourceImage() as HTMLImageElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const draw=(now:number)=>{
   if(!live.length){if(view.visible)view.setVisible(false);return}
   const x=Math.round(cam.scrollX),y=Math.round(cam.scrollY),c=tex.context;
   view.setPosition(x,y).setVisible(true);c.clearRect(0,0,tex.width,tex.height);
   for(let i=live.length-1;i>=0;i--){
    const a=live[i],ms=now-a.at;
    if(ms>=commonDuration[a.fx.code]){live.splice(i,1);continue}
    c.save();c.translate((a.fx.x+.5)*48-x,(a.fx.y+.45)*48-y);
    paintCommon(c,art,a.fx,a.dir,ms,reduced);c.restore();
   }
   tex.refresh();
  };
  scene.events.on('postupdate',draw);
  scene.events.once('shutdown',()=>{scene.events.off('postupdate',draw);effects.delete(scene);scene.textures.remove(key)});
 }
 if(casts.length>=16)casts.shift();
 const age=fx.until?Math.max(0,stamp-fx.until+5000):0;
 casts.push({fx,dir,at:scene.time.now-age});return true;
}
