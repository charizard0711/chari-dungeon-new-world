import type Phaser from 'phaser';
type Body={body:Phaser.GameObjects.Image;root:{x:number;y:number};size:number;swingAt:number;swingDir:string;moving:boolean;hitUntil:number;mob?:{row:number}};
// A short wind-up, a fast strike towards the target, then a slower recovery.
export function drawFirstStrike(n:Body,key:string,time:number,arc:Phaser.GameObjects.Graphics,effectsOnly=false){
 const goo=key==='m_jelly'||key==='m_mush',wing=key==='m_bat',magic=key==='m_ghost'||key==='m_wisp';
 const heavy=key==='m_golem'||key==='m_guard';
 const duration=heavy?480:wing?300:360;
 const t=(time-n.swingAt)/duration;
 const b=n.body;
 if(t<0||t>=1){
  if(!effectsOnly&&b.getData('striking')){
   b.setData('striking',false).setDisplaySize(n.size,n.size);
   if(time>=n.hitUntil)b.setX(0).setAngle(0);
  }
  return;
 }
 const dx=n.swingDir==='right'?1:n.swingDir==='left'?-1:0;
 const dy=n.swingDir==='down'?1:n.swingDir==='up'?-1:0;
 if(!effectsOnly){
  b.setData('striking',true);
  const facing=dx===1?2:dx===-1?1:dy===-1?3:0;
  const wind=t<.28?Math.sin(t/.28*Math.PI/2):Math.max(0,1-(t-.28)/.16);
  const strike=t<.28?0:t<.48?Math.sin((t-.28)/.2*Math.PI/2):Math.cos((t-.48)/.52*Math.PI/2)**2;
  const travel=strike*(magic?5:wing?20:heavy?13:16)-wind*6;
  const bend=(goo ? .31 : .1)*wind-(goo ? .19 : .055)*strike;
  const lift=(goo?10:wing?14:magic?7:3)*Math.sin(Math.PI*t);
  if(n.mob)b.setFrame(n.mob.row*4+facing+(t<.32?4:t<.69?8:0));
  else b.setFrame(facing);
  b.setDisplaySize(n.size*(1+bend),n.size*(1-bend)).setY(dy*travel-lift);
  if(time>=n.hitUntil)b.setX(dx*travel).setAngle((dx||1)*(strike*(wing?24:13)-wind*11));
 }
 if(t<.32||t>.88)return;
 const u=(t-.32)/.56,alpha=Math.sin(Math.PI*u);
 const x=n.root.x+dx*18,y=n.root.y-20+dy*18,angle=Math.atan2(dy,dx);
 const color=magic?0xcd93ff:goo?0x58f3ed:heavy?0xffba66:0xe7fbff;
 if(magic||goo){
  arc.lineStyle(2,color,alpha).strokeCircle(x+dx*15,y+dy*15,4+15*u);
  for(let i=-1;i<=1;i++)arc.fillStyle(color,alpha).fillCircle(x+dx*24*u+dy*i*11,y+dy*24*u-dx*i*11,3-u);
 }else{
  for(const [width,tint,opacity] of [[8,color,.34],[2,0xffffff,.96]]){
   arc.lineStyle(width,tint,alpha*opacity).beginPath();
   arc.arc(x,y,13+u*15,angle-1.5+u,angle+.5+u,false).strokePath();
  }
 }
}
