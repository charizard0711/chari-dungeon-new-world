import type Phaser from 'phaser';

export const armedStrike=(key:string)=>key==='m_moss'||key==='m_guard';
export const contactMs=(key:string)=>key==='m_guard'?260:195;
export const strikeDuration=(heavy:boolean)=>heavy?660:520;
type Fighter={body:Phaser.GameObjects.Image;size:number;swingAt:number;swingDir:string;hitUntil:number;strikeSprite?:Phaser.GameObjects.Image};
const ease=(t:number)=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};

// Full-body cels, timed independently of the render rate. Keep the raised pose
// long enough to read, then hold the contact drawing briefly before recovery.
export function drawArmedStrike(n:Fighter,key:string,time:number,fx:Phaser.GameObjects.Graphics){
 const heavy=key==='m_guard',age=time-n.swingAt,b=n.body;
 const duration=strikeDuration(heavy),hit=contactMs(key);
 if(age<0||age>=duration){
  if(n.strikeSprite?.visible){n.strikeSprite.setVisible(false);b.setAlpha(1)}
  return;
 }
 const dir=n.swingDir==='left'?1:n.swingDir==='right'?2:n.swingDir==='up'?3:0;
 const dx=dir===1?-1:dir===2?1:0,dy=dir===0?1:dir===3?-1:0;
 const texture=heavy?'guard-strike':'moss-strike';
 if(!n.strikeSprite){
  n.strikeSprite=b.scene.add.image(0,0,texture,0).setName('knight-swing').setOrigin(.5,.947);
  b.parentContainer.addAt(n.strikeSprite,2);
 }
 const sprite=n.strikeSprite;
 const impact=age-hit;
 const cel=age<hit*.16?0:age<hit*.54?1:impact< -19?2:impact<(heavy?67:42)?3:age<duration*.79?4:5;
 const wind=ease(age/(hit*.64)),drive=ease((impact+85)/92),recoil=ease((impact-44)/117);
 const recover=ease((age-duration*.64)/(duration*.36));
 const advance=(-4*wind+19*drive-6*recoil)*(1-recover);
 const drop=(2*wind-3*ease((impact+105)/65)+4*drive)*(1-recover);
 const lean=dx*(-4*wind+8*drive-2*recoil)*(1-recover);
 b.setAlpha(0);
 sprite.setVisible(true).setFrame(dir*6+cel).setDisplaySize(n.size*1.08,n.size*1.08)
  .setPosition(dx*advance,dy*advance+drop).setAngle(lean);
 if(time<n.hitUntil)sprite.setTint(0xffced5);else sprite.clearTint();

 // A short tapered edge follows the swing, not a full circle around the enemy.
 if(impact>=-57&&impact<114){
  const u=ease((impact+57)/135),fade=1-ease((impact-35)/79);
  const cx=b.parentContainer.x+dx*16,cy=b.parentContainer.y-24+dy*15;
  const angle=Math.atan2(dy,dx),sign=dy?-1:dx;
  const color=heavy?0x75e3ff:0xc4ff8c;
  const point=(v:number)=>{
   const theta=angle+sign*(v-.52)*2.05,r=24+9*Math.sin(v*Math.PI);
   return [cx+Math.cos(theta)*r,cy+Math.sin(theta)*r];
  };
  let [x,y]=point(Math.max(0,u-.46));
  for(let i=1;i<=10;i++){
   const v=i/10,[a,c]=point(Math.max(0,u-.46*(1-v)));
   fx.lineStyle(v*5,color,v*fade*.44).lineBetween(x,y,a,c);
   fx.lineStyle(v*1.6,0xffffed,v*fade*.96).lineBetween(x,y,a,c);
   x=a;y=c;
  }
 }
 return sprite;
}