import type Phaser from 'phaser';

const tau=Math.PI*2;
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const {sin,cos}=Math;
type Ink=Phaser.GameObjects.Graphics;
// A short shockwave on contact, followed by a persistent orbital seal.
// Age is measured from the server hit cue so reconnects resume the correct phase.
export function drawSeal(floor:Ink,front:Ink,x:number,y:number,age:number,index:number){
 const down=clamp(age/.48),flash=1-clamp(age/.42);
 const cx=x-13*down,cy=y-36-23*(1-down)+sin(age*3+index)*1.4;
 const turn=age*3.55+index*.87;
 if(flash){
  const size=103*Math.sqrt(1-flash);
  front.lineStyle(7*flash,0xff9e23,.38*flash).strokeCircle(x,y-30,size*.58);
  front.lineStyle(2,0xffffca,flash).strokeCircle(x,y-30,size*.58);
  floor.lineStyle(4*flash,0xffde71,flash).strokeEllipse(x,y,size,size*.46);
 }
 // Counter-rotating, segmented ground ring, kept behind the fallen body.
 const pulse=.5+.5*sin(age*5);
 floor.fillStyle(0x281232,.35).fillEllipse(cx,y-3,68,23);
 for(let j=0;j<12;j++){
  const a=j*tau/12-age*.72,b=a+.34;
  floor.lineStyle(j%3?1.2:2,j%3?0xf09438:0xffe586,.48+.2*pulse)
   .lineBetween(cx+33*cos(a),y-3+11*sin(a),cx+33*cos(b),y-3+11*sin(b));
 }
 // Streaks follow the actual tilted orbit rather than a static ellipse.
 const orbit=(a:number)=>[cx+26*cos(a),cy+7*sin(a)+3.2*cos(a)*sin(turn*.47)];
 for(let j=0;j<3;j++){
  const theta=turn+j*tau/3;
  const [X,Y]=orbit(theta);
  for(let k=0;k<11;k++){
   const [u,v]=orbit(theta-k*.16),[U,V]=orbit(theta-(k+1)*.16),q=1-k/11;
   front.lineStyle(5*q,0xff8916,.31*q).lineBetween(u,v,U,V);
   front.lineStyle(1.7*q,0xffed97,q).lineBetween(u,v,U,V);
  }
  const r=7.6+sin(theta)*1.85+flash*4;
  front.fillStyle(0xffb02b,.17).fillCircle(X,Y,r*1.45);
  const points=Array.from({length:10},(_,k)=>{
   const a=k*tau/10+turn*.64,d=r*(k%2?.47:1);
   return {x:X+d*cos(a),y:Y+d*sin(a)};
  });
  front.lineStyle(2.5,0x64210b,.96).strokePoints(points,true);
  front.fillStyle(0xffbd21,1).fillPoints(points,true);
  front.lineStyle(1,0xffed83,1).strokePoints(points,true);
  front.fillStyle(0xffffd4,1).fillCircle(X-.6,Y-.8,r*.34);
 }
 for(const side of [-1,1]){
  const beat=age*2.3+index+side*.21;
  const charge=Math.max(0,1-(beat-Math.floor(beat))*1.7);
  const u=cx+side*30,v=cy+9;
  const zig=[{x:u,y:v},{x:u+side*5,y:v+6},{x:u-side*3,y:v+8},{x:u+side*5,y:v+17}];
  front.lineStyle(5,0xff782c,.42*charge).strokePoints(zig,false);
  front.lineStyle(1.6,0xffffbd,charge).strokePoints(zig,false);
 }
 return {x:cx,y:cy-24,scale:1+.4*flash};
}
