import type Phaser from 'phaser';

const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const ease=(v:number)=>clamp(v)**2*(3-2*clamp(v));

// Two drifting layers of noise with a clear centre. Generate once, only
// on the first ambush. The HUD is rendered by a separate scene.
function smokeTexture(scene:Phaser.Scene){
 const key='ambush-smoke';
 if(scene.textures.exists(key))return key;
 const n=256,tex=scene.textures.createCanvas(key,n,n)!;
 const ctx=tex.getContext(),pixels=ctx.createImageData(n,n);
 let seed=137;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const grid=Float32Array.from({length:n*n},random);
 function noise(x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),a=ease(x-i),b=ease(y-j),k=i+n*j;
  return (grid[k]*(1-a)+grid[k+1]*a)*(1-b)+(grid[k+n]*(1-a)+grid[k+n+1]*a)*b;
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(x+n*y)*4,u=x/128-1,v=y/128-1;
  const cloud=noise(x/33,y/33)*.48+noise(x/15,y/15)*.29+noise(x/6,y/6)*.16+noise(x/3,y/3)*.07;
  const edge=ease((Math.hypot(u,v)-.23+cloud*.37)/.83);
  pixels.data.set([4,2,14,255*(.14+edge*(.21+cloud*.64))],i);
 }
 ctx.putImageData(pixels,0,0);tex.refresh();return key;
}
export function mountAmbush(scene:Phaser.Scene){
 const layers:Phaser.GameObjects.Image[]=[];
 const sparks=scene.add.graphics().setDepth(1091).setBlendMode('ADD');
 const bird=scene.add.image(0,0,'scarlet-phoenix').setName('phoenix-arrow')
  .setOrigin(.05,.52).setDepth(1092).setBlendMode('ADD').setVisible(false);
 function hide(){
  bird.setVisible(false);sparks.clear();
  for(const l of layers)l.setVisible(false);
 }
 function fog(t:number){
  const opacity=ease((t-18.47)/1.32)*(1-ease((t-36.18)/2.3));
  if(!opacity)return;
  const camera=scene.cameras.main;
  if(!layers.length)for(let i=0;i<2;i++){
   layers.push(scene.add.image(0,0,smokeTexture(scene)).setName('ambush-mist').setDepth(1040+i));
  }
  layers.forEach((l,i)=>{
   const tick=t*(i?-.52:.39),w=camera.width/camera.zoom,h=camera.height/camera.zoom;
   l.setPosition(camera.midPoint.x+w*.085*Math.sin(tick),camera.midPoint.y+h*.07*Math.cos(tick*1.47))
    .setDisplaySize(w*1.32,h*1.38).setFlipX(i===1).setVisible(true)
    .setAlpha(opacity*(i ? .68 : .86)*(.91+.09*Math.cos(tick*4)));
  });
 }
 function fire(start:number,y:number,end:number,age:number,duration:number){
  if(age<-.32||age>duration+.38)return;
  const p=clamp(age/duration),size=Math.min(158,Math.abs(start-end)*.59+59);
  const charge=ease((age+.32)/.32)*(1-ease(age/.13));
  const x=start+(end-start)*p;
  const fade=1-ease((age-duration)/.13);
  if(charge){
   for(let i=0;i<12;i++){
    const a=i*2.4+age*6,r=4+(1-charge)*(23+i);
    sparks.fillStyle(i%2?0xff7620:0xffdf77,charge).fillCircle(start+r*Math.cos(a),y+r*Math.sin(a),1+i%3);
   }
   sparks.lineStyle(1,0xff9535,charge).strokeCircle(start,y,5+14*charge);
  }
  if(age<0)return;
  const spread=ease(p*4.8),flame=spread*fade;
  bird.setVisible(fade>0).setPosition(x,y).setAlpha(flame)
   .setDisplaySize(size*(.58+.42*spread),size*.665*(.45+.55*spread)*(.94+.06*Math.sin(p*12)));
  for(let i=0;i<36;i++){
   const u=(i*.618+p*1.7)%1;
   const tail=x+u*Math.min(size*1.24,Math.abs(start-x));
   const v=y+Math.sin(i*17+u*4)*u*23;
   sparks.lineStyle(1+i%2,i%3?0xff751b:0xffe579,(1-u)*flame).lineBetween(tail,v,tail+3+u*9,v-u*3);
  }
  if(age<duration)return;
  const q=clamp((age-duration)/.38);
  sparks.lineStyle(2,0xffad46,(1-q)**3).strokeCircle(end,y,6+38*ease(q));
  for(let i=0;i<24;i++){
   const a=i*2.4,r=(1-(1-q)**3)*(19+i%7*5);
   const X=end+r*Math.cos(a),Y=y+r*Math.sin(a)-q*13;
   sparks.lineStyle(2,i%2?0xff7928:0xffed95,(1-q)**2).lineBetween(X,Y,X+6*Math.cos(a),Y+6*Math.sin(a));
  }
 }
 return {hide,fog,fire,destroy(){layers.forEach(l=>l.destroy());bird.destroy();sparks.destroy()}};
}