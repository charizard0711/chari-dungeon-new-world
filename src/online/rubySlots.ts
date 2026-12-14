import type Phaser from 'phaser';

// Bake the rays once for each aspect ratio. Both the HTML and Phaser HUDs use this art.
const plates=new Map<string,HTMLCanvasElement>();
function plate(width:number,height:number){
 const key=width+'x'+height;
 const hit=plates.get(key);if(hit)return hit;
 const canvas=document.createElement('canvas');
 canvas.width=width*2;canvas.height=height*2;
 const ctx=canvas.getContext('2d')!;
 ctx.scale(2,2);
 const x=width*.31,y=height*.53;
 ctx.save();ctx.translate(x,y);ctx.scale(width,height);
 const fill=ctx.createRadialGradient(0,0,0,0,0,.72);
 fill.addColorStop(0,'#b73850');fill.addColorStop(1,'#340f21');
 ctx.fillStyle=fill;ctx.fillRect(-1,-1,2,2);
 ctx.fillStyle='#ffc79319';
 for(let i=0;i<14;i++){
  const start=i*Math.PI/7+.12;
  ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,2,start,start+.16);ctx.fill();
 }
 ctx.restore();
 ctx.fillStyle='#ffefba';
 for(const [u,v] of [[.78,.21],[.24,.79],[.53,.14]]){
  ctx.beginPath();ctx.arc(width*u,height*v,.72,0,Math.PI*2);ctx.fill();
 }
 return canvas;
}
export function installRubySlots(){
 const style=document.documentElement.style;
 if(style.getPropertyValue('--ruby-square'))return;
 for(const [name,w,h] of [['square',64,60],['wide',100,42]] as const){
  style.setProperty('--ruby-'+name,'url("'+plate(w,h).toDataURL()+'")');
 }
}
export function rubyTexture(scene:Phaser.Scene,width:number,height:number){
 const w=Math.round(width),h=Math.round(height);
 const key='zero-ruby-'+w+'x'+h;
 if(!scene.textures.exists(key)){
  const c=document.createElement('canvas');c.width=w*2;c.height=h*2;
  const ctx=c.getContext('2d')!;
  ctx.beginPath();ctx.roundRect(0,0,c.width,c.height,14);ctx.clip();
  ctx.drawImage(plate(w,h),0,0);
  ctx.fillStyle='#ffdf87';ctx.font='bold 22px Arial';ctx.fillText('★',6,24);
  scene.textures.addCanvas(key,c);
 }
 return key;
}
