import Phaser from 'phaser';

const T=48, tau=Math.PI*2;
type Pen=CanvasRenderingContext2D;
function glow(c:Pen,x:number,y:number,r:number,color:string){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}

function paintEdges(c:Pen){
 for(const x of [168,408])glow(c,x+6,69,70,'#ffaf28a0');
 let seed=31;
 const rand=()=> (seed=seed*16807%2147483647)/2147483647;
 for(const right of [false,true]){
  c.save();
  if(right){c.translate(576,0);c.scale(-1,1);}
  for(let i=0;i<1350;i++){
   const y=rand()*480,d=Math.min(y,480-y);
   if(right&&y>239&&y<455)continue;
   const x=rand()**2*(7+55*Math.exp(-d/16));
   c.fillStyle=['#071e1b','#112d1c','#24542c','#43812e','#86b83c'][Math.floor(rand()**1.6*5)];
   c.beginPath();c.ellipse(x,y,rand()*3+.4,1,rand()*tau,0,tau);c.fill();
  }
  for(const [x,y,s] of [[22,45,1],[13,right?225:280,.72],[24,467,.94]]){
   glow(c,x,y-10,24,'#00ffe455');
   for(const a of [-.76,.78,0]){
    c.save();c.translate(x,y);c.rotate(a);const k=a?s*.63:s;c.scale(k,k);
    c.fillStyle='#00566c';c.strokeStyle='#6bfffe';c.lineWidth=.85;
    c.beginPath();c.moveTo(0,0);c.lineTo(-5,-16);c.lineTo(0,-24);c.lineTo(5,-16);c.closePath();c.fill();c.stroke();
    c.fillStyle='#00d6d9';c.beginPath();c.moveTo(0,0);c.lineTo(0,-24);c.lineTo(5,-16);c.fill();
    c.fillStyle='#b8ffff';c.beginPath();c.moveTo(-5,-16);c.lineTo(0,-24);c.lineTo(0,-13);c.fill();c.restore();
   }
  }
  c.restore();
 }
}

function paintSeal(c:Pen){
 c.translate(96,96);glow(c,0,0,95,'#0cfef965');
 c.shadowColor='#00ffff';c.shadowBlur=7;c.strokeStyle='#70fff8';c.lineWidth=.85;
 for(const r of [66,76]){c.beginPath();c.arc(0,0,r,0,tau);c.stroke();}
 for(let i=0;i<64;i++){
  c.rotate(tau/64);
  if(i%16===0){
   c.beginPath();c.moveTo(0,88);c.lineTo(6,76);c.lineTo(0,64);c.lineTo(-6,76);c.closePath();c.stroke();
   c.fillStyle='#aeffff';c.fillRect(-1.5,73,3,6);
   for(const d of [1,-1]){c.beginPath();c.moveTo(0,50);c.bezierCurveTo(14*d,66,5*d,49,3*d,57);c.stroke();}
  }else{c.beginPath();c.moveTo(0,70);c.lineTo(0,i%4?71:74);c.stroke();}
 }
}

export function mountEntryCamp(scene:Phaser.Scene){
 const objects:Phaser.GameObjects.Image[]=[],keys:string[]=[];
 function image(key:string,x:number,y:number,w:number,h:number,z:number,frame=0){
  const obj=scene.add.image(x*T,y*T,key,frame).setDisplaySize(w,h).setDepth(z);
  objects.push(obj);return obj;
 }
 function surface(key:string,x:number,y:number,w:number,h:number,z:number,paint:(c:Pen)=>void,scale=2){
  const tex=scene.textures.createCanvas(key,w*scale,h*scale)!;keys.push(key);
  const c=tex.context;c.scale(scale,scale);paint(c);tex.refresh();
  return {obj:image(key,x,y,w,h,z),tex,c};
 }
 surface('camp-fringe',50,75,576,480,-1.8,paintEdges,1);
 const seal=surface('camp-sigil',49.5,74.12,192,192,-1.7,paintSeal).obj;
 image('entry-bench',46,73,96,62,72.8).setOrigin(.5,1);
 const light=surface('camp-light',53.5,73.6,160,160,-1.6,c=>glow(c,80,80,80,'#ff9610e0'),1).obj;
 image('entry-camp',54.62,73.42,57,57,73.7,1);
 image('entry-camp',53.53,73.68,60,60,73.8);
 // The ember bed is 74 logical pixels below the top of each baked frame.
 const halo=surface('camp-halo',53.5,73.42,100,100,73.81,c=>{
  glow(c,50,50,50,'#ff67008a');glow(c,50,56,25,'#ff5200ac');
 }).obj.setBlendMode(Phaser.BlendModes.ADD);
 const fire=image('entry-fire',53.5,73.68,72,96,73.82).setOrigin(.5,74/96);
 const spark=surface('camp-spark',0,0,6,8,73.83,c=>{
  glow(c,3,4,3,'#ff5c00');c.fillStyle='#ffdb7e';c.fillRect(2.5,3,1,2);
 }).obj;
 const sparks=Array.from({length:13},(_,i)=>
  (i?image('camp-spark',0,0,6,8,73.83):spark).setBlendMode(Phaser.BlendModes.ADD));
 let last=-100,disposed=false;
 function destroy(){
  if(disposed)return;disposed=true;scene.events.off('shutdown',destroy);
  for(const o of objects)o.destroy();
  for(const k of keys)scene.textures.remove(k);
 }
 scene.events.once('shutdown',destroy);
 return {destroy,update(){
  const now=scene.time.now,v=scene.cameras.main.worldView;
  if(disposed||now-last<15||v.bottom<70*T||v.top>80*T||v.left>56*T||v.right<44*T)return;
  last=now;const t=now/1000;
  seal.setRotation(t*.075).setAlpha(.78+.13*Math.sin(t*2));
  light.setAlpha(.79+.13*Math.sin(t*8)+.08*Math.cos(t*12));
  const frame=Math.floor(t*32)%100;
  if(fire.frame.name!==String(frame))fire.setFrame(frame);
  halo.setAlpha(.61+.09*Math.sin(t*8)+.08*Math.sin(t*17));
  for(let i=0;i<sparks.length;i++){
   const age=t*(.74+i*.042)+i*.618,u=age%1,seed=13*i+Math.floor(age)*7;
   const drift=9*Math.sin(seed)+u*(6*Math.sin(t*4+i)+7*Math.sin(seed*3));
   const rise=u*(47+23*Math.cos(seed*4));
   sparks[i].setPosition(fire.x+drift,fire.y-7-rise)
    .setRotation(.46*Math.sin(seed+t*5)).setAlpha(Math.sin(u*Math.PI)*(.72+.28*Math.sin(seed+t*21)));
  }
 }};
}
