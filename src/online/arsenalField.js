import {sigil,lightning,shards,fracture} from './sixSigils.js';
const sources={
 flame:'magma-floor-v3/flame-plume.webp', meteor:'magma-techniques-v1/meteor.webp', impact:'magma-techniques-v1/meteor-impact.webp',
 phoenix:'sanctuary-v1/phoenix.webp', tower:'storm-objects-v2/relay.webp',bell:'snow-structures-v2/bell.webp',
 ice:'snow-encounter-v2/ice-rock.png',floor:'snow-floor-polish-v1/frost-stone.png'
};
export const sprites={};
let ready;
export function preloadArsenal(){return ready??=Promise.allSettled(Object.entries(sources).map(async([name,path])=>{
 const img=new Image();img.src='/assets/online/'+path;await img.decode();sprites[name]=img;
}));}
export const tau=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x)),out=x=>1-(1-clamp(x))**3;
export const fade=(t,a,b,r)=>clamp((t-a)/r)*clamp((b-t)/r);
export const noise=n=>{const v=Math.sin(n*135.193+7.88)*47851.352;return v-Math.floor(v)};
export const palettes={
 ice:['#06367a','#068dee','#73eaff','#edffff'],fire:['#710b00','#fa4100','#ffb22d','#fffada'],
 holy:['#71420f','#e9aa31','#ffda85','#fffbe6'],void:['#29114e','#9241ef','#dba6ff','#fff0ff'],
 blood:['#6b0921','#fc2451','#ff97a6','#fff6e1'],lightning:['#25357e','#4d88ff','#95edff','#fefeff'],
 poison:['#234914','#7cb616','#c1ff46','#ecffc8'],water:['#0b4952','#00b6b7','#66ffe6','#e6fff9']
};
export function palette(key){
 const [dark,mid,light,hot]=palettes[key]||palettes.holy;return {dark,mid,light,hot};
}
export function glow(c,x,y,r,col,alpha=1,s=1){
 if(r<=0||alpha<=0)return;
 c.save();c.translate(x,y);c.scale(1,s);c.globalAlpha*=alpha;
 const l=c.createRadialGradient(0,0,0,0,0,r);l.addColorStop(0,col);l.addColorStop(1,col+'00');
 c.fillStyle=l;c.fillRect(-r,-r,r*2,r*2);c.restore();
}
export function sheet(c,key,frame,x,y,w,h){
 const img=sprites[key],size=key==='flame'?112:128;if(!img)return;const cols=img.width/size;
 const n=Math.floor(frame)%(key==='flame'?40:16);
 c.drawImage(img,n%cols*size,Math.floor(n/cols)*size,size,size,x-w/2,y-h*.87,w,h);
}
export function text(c,s,x,y,col,size=11){
 c.save();c.globalCompositeOperation='source-over';c.lineJoin='round';c.font='900 '+size+'px Meiryo,sans-serif';c.textAlign='center';
 c.strokeStyle='#060b17';c.lineWidth=3.3;c.strokeText(s,x,y);
 c.fillStyle=col;c.fillText(s,x,y);c.restore();
}
function freeze(c,x,y,age){
 const level=out(age/280)*(1-clamp((age-1520)/200));
 if(level<=0)return;
 c.save();c.translate(x,y+22);c.scale(1,level);c.globalAlpha*=.87;
 for(let i=-2;i<=2;i++){
  const X=i*8,h=68-Math.abs(i)*10;
  c.save();c.translate(X,0);c.rotate(i*.105);
  const g=c.createLinearGradient(0,-h,0,0);g.addColorStop(0,'#edffff');g.addColorStop(.32,'#69e2ff88');g.addColorStop(.76,'#237bd28c');g.addColorStop(1,'#baffff');
  c.fillStyle=g;c.strokeStyle='#abfdff';c.lineWidth=.85;
  c.beginPath();c.moveTo(0,-h);c.lineTo(8,-h*.71);c.lineTo(6,-3);c.lineTo(-5,0);c.lineTo(-9,-h*.62);c.closePath();c.fill();c.stroke();
  c.fillStyle='#98f8ff72';c.beginPath();c.moveTo(0,-h);c.lineTo(-9,-h*.62);c.lineTo(2,0);c.fill();
  c.restore();
 }
 c.restore();
}
function circle(c,x,y,r,col,a=1,s=1){
 c.save();c.globalAlpha*=a;c.strokeStyle=col;c.lineWidth=1.4;c.beginPath();c.ellipse(x,y,r,r*s,0,0,tau);c.stroke();c.restore();
}
function floor(c,x,y,kind,age,i){
 const f=out((age-30*i)/190);if(f===0)return;
 c.save();c.translate(x,y);c.globalAlpha*=f;
 if(kind==='ice'&&sprites.floor) c.drawImage(sprites.floor,(i%4)*96,0,96,96,-24,-24,48,48);
 else {
  const p=palette(kind);
  c.fillStyle=p.dark+'97';c.fillRect(-23,-23,46,46);
  c.strokeStyle=p.light+'aa';c.lineWidth=1;c.strokeRect(-22,-22,44,44);
  glow(c,0,0,32,p.mid,.84);
  if(kind==='fire')sheet(c,'flame',age*.03+9*i,0,19,50,46+8*Math.sin(age*.004+i));
  if(kind==='holy'){
   c.fillStyle=p.light;c.fillRect(-7,-1,14,2);c.fillRect(-1,-7,2,14);
   circle(c,0,0,14,p.light,.75);
  }
 }
 c.restore();
}
function tether(c,x,y,age){
 for(const side of [-1,1]){
  c.save();c.translate(x,y+3);c.rotate(side*.8);
  c.shadowBlur=5;c.shadowColor='#a447ff';c.strokeStyle='#dfb6ff';c.lineWidth=1.5;
  for(let i=-5;i<=5;i++){
   c.beginPath();c.ellipse(i*5,0,3.7,i%2?1.2:2.6,.06*Math.sin(age*.016+i),0,tau);c.stroke();
  }
  c.restore();
 }
}
const layers=new WeakMap();
let serial=0;
const elements={wall:'ice',freeze:'ice',stun:'holy',relay:'lightning',shock:'lightning',stone:'holy',rift:'fire',slow:'water',
 burn:'fire',eruption:'fire',cross:'fire',gravity:'void',pull:'void',mirror:'water',time:'holy',bleed:'blood',poison:'poison',
 bloom:'blood',bind:'void',curse:'void',clone:'void',break:'fire',weak:'ice'};
function terrain(c,a,now,visible){
 const {kind,tiles}=a,age=now-a.born,p=palette(elements[kind]),phase=clamp(age/(a.until-a.born));
 c.save();
 c.globalAlpha=clamp((a.until-now)/320);
 for(let i=0;i<tiles.length;i++){
  const {x,y}=tiles[i];if(!visible(x,y))continue;
  const u=(x+.5)*48,v=(y+.5)*48;
  c.save();
  if(kind==='wall'||kind==='stone'){
   const f=out(age/240);
   if(kind==='stone')c.filter='grayscale(.92) sepia(.4) brightness(.84)';
   if(sprites.ice)c.drawImage(sprites.ice,u-24,v+22-55*f,48,55*f);
   else freeze(c,u,v,550);
   if(age>1650&&kind==='stone')shards(c,u,v,40,clamp((age-1650)/440),p,13);
  }else if(kind==='rift'){
   fracture(c,u,v,34,.02+.95*phase,p,i);
  }else if(kind==='sanctuary'||elements[kind]==='fire'){
   c.globalAlpha*=.78;floor(c,u,v,kind==='sanctuary'?'holy':'fire',age,i%6);
  }else if(kind==='relay'){
   glow(c,u,v,28,p.mid,.58,.65);
   if(visible(a.x,a.y)&&Math.abs(x-a.x)+Math.abs(y-a.y)<=3)
    lightning(c,(a.x+.5)*48,(a.y+.5)*48-26,u,v,clamp((age%1000-545)/450),p,i);
  }else if(kind==='slow'){
   for(let j=0;j<3;j++)circle(c,u,v-7+j*7,6+(age*.024+j*6)%16,p.light,.55,.23);
  }
  c.restore();
 }
 if(visible(a.x,a.y)){
  const u=(a.x+.5)*48,v=(a.y+.5)*48;
  if(kind==='bell'||kind==='relay'){
   const img=kind==='bell'?sprites.bell:sprites.tower;
   const r=(age%1000)/1000;
   circle(c,u,v+14,20+r*80,p.light,1-r,.65);
   glow(c,u,v,62,p.mid,.5);
   if(img)c.drawImage(img,u-25,v-47+3*Math.sin(age*.008),50,65);
  }else if(kind==='gravity'||kind==='pull'||kind==='mirror'){
   const radius=kind==='mirror'?34:84;
   glow(c,u,v,radius,p.dark,.95);
   sigil(c,u,v,radius,.1+phase*.82,p,47);
   for(let i=0;i<12;i++){
    const theta=phase*13+i*2.4,r=radius*(1-(phase*4+i/12)%1);
    glow(c,u+r*Math.cos(theta),v+r*Math.sin(theta),5,p.light);
   }
  }
 }
 c.restore();
}
// Reuse the outlined glyph instead of stroking three separate text paths per enemy.
let stunStar;
function star(c,x,y,color){
 if(!stunStar){
  stunStar=document.createElement('canvas');
  stunStar.width=stunStar.height=48;
  const g=stunStar.getContext('2d',{willReadFrequently:true});
  g.scale(2,2);text(g,'✦',12,17,color,13);
 }
 c.drawImage(stunStar,x-12,y-17,24,24);
}
function status(c,e,time){
 const k=e.affliction,p=palette(elements[k]),u=(e.x+.5)*48,v=(e.y+.32)*48;
 const t=time%10000,turn=t*.005;
 c.save();c.globalAlpha=clamp((e.afflictionUntil-time)/160);
 if(k==='freeze'||k==='wall')freeze(c,u,v,Math.min(1400,Math.max(150,1600-e.afflictionUntil+time)));
 else if(k==='bind')tether(c,u,v,t);
 else if(k==='shock'||k==='relay'){
  glow(c,u,v,36,p.mid,.6);
  for(let i=-1;i<=1;i+=2)lightning(c,u-18*i,v-21,u+18*i,v+18,.4+.2*Math.sin(turn),p,Math.floor(t/110)+i);
 }else if(k==='stun'){
  circle(c,u,v-20,18,p.light,.76,.35);
  for(let i=0;i<3;i++)star(c,u+Math.cos(turn+i*tau/3)*17,v-16+Math.sin(turn+i*tau/3)*6,p.light);
 }else if(k==='time'){
  circle(c,u,v,26,p.light);text(c,'◷',u,v+8,p.hot,26);
 }else if(['burn','eruption','cross','bleed','poison'].includes(k)){
  if(elements[k]==='fire')sheet(c,'flame',t*.031,u,v+16,34,49);
  for(let i=0;i<8;i++){
   const r=(t/770+i*.13)%1,dx=18*Math.sin(i*3.45+turn*.5),dy=(r-.5)*(k==='bleed'?45:-45);
   glow(c,u+dx,v+dy,6,p.mid);circle(c,u+dx,v+dy,2,p.light,1-r);
  }
 }else{
  const glyph=({mark:'✧',curse:'☾',bloom:'✿',clone:'✧',weak:'⚔↓',break:'◇↓',rift:'◇↓',slow:'↓'})[k];
  if(glyph){glow(c,u,v-18,20,p.mid,.7);text(c,glyph,u,v-11,p.light,16);}
 }
 c.restore();
}
// Effect canvases are write-only. Phaser CanvasTexture also creates a full
// CPU pixel buffer and requests readback, which stalls GPU compositing.
export function effectSurface(scene,key,width,height){
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const context=canvas.getContext('2d');
 const texture=scene.textures.create(key,canvas);
 texture.add('__BASE',0,0,0,width,height);
 return {width,height,context,refresh(){texture.source[0].update()}};
}
// A single bounded surface, allocated on the first visible spell. Times come
// from the encounter clock. Stale packets never restart a field or status.
export function renderArsenal(scene,state,now,visible){
 const cam=scene.cameras.main;
 let layer=layers.get(scene);
 const active=state.arsenal?.some(a=>a.until>now&&a.tiles.some(t=>visible(t.x,t.y)))||
  state.enemies.some(e=>!e.hidden&&e.hp>0&&e.afflictionUntil>now&&visible(e.x,e.y));
 if(!active){layer?.image.setVisible(false);return;}
 if(!layer){
  void preloadArsenal();
  const key='arsenal-'+(++serial),texture=effectSurface(scene,key,cam.width+96,cam.height+96);
  const image=scene.add.image(0,0,key).setDepth(175).setOrigin(0);
  layer={texture,image,at:-Infinity,reduce:matchMedia('(prefers-reduced-motion: reduce)')};
  layers.set(scene,layer);
  scene.events.once('shutdown',()=>{layers.delete(scene);scene.textures.remove(key)});
 }
 const {texture,image}=layer;
 const x=Math.round(cam.scrollX)-48,y=Math.round(cam.scrollY)-48;
 if(image.visible&&now>=layer.at&&now-layer.at<33&&Math.abs(image.x-x)<40&&Math.abs(image.y-y)<40)return;
 layer.at=now;image.setVisible(true).setPosition(x,y);
 const c=texture.context;c.clearRect(0,0,texture.width,texture.height);
 c.save();c.translate(-x,-y);
 for(const field of state.arsenal??[])if(field.until>now)terrain(c,field,layer.reduce.matches?field.born+600:now,visible);
 for(const e of state.enemies)if(!e.hidden&&e.hp>0&&e.afflictionUntil>now&&visible(e.x,e.y))status(c,e,layer.reduce.matches?e.afflictionUntil-500:now);
 c.restore();texture.refresh();
}
