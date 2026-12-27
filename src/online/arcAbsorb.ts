type Point = { x:number; y:number };
export const returnMs = 490;
export const absorbMs = returnMs + 360;

// Coordinates are relative to the caster's current position. The enemy endpoints
// stay on the tiles that took damage even if the enemy moves or dies.
export function paintAbsorb(c:CanvasRenderingContext2D, age:number, hits:Point[]) {
 if (!hits.length || age<0 || age>=absorbMs) return;
 c.save();
 c.globalCompositeOperation='screen';
 c.lineCap='round';
 const tau=Math.PI*2;
 function glow(x:number,y:number,r:number,color:string) {
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,'#ffffff');
  light.addColorStop(.24,color);
  light.addColorStop(1,color+'00');
  c.fillStyle=light;
  c.fillRect(x-r,y-r,r*2,r*2);
 }
 for (const [i,hit] of hits.entries()) {
  const start=55+i*28;
  const t=(age-start)/(returnMs-start);
  if(t<0 || t>1) continue;
  // Fan the trails apart, including when the sword points up or down.
  const bend=Math.abs(hit.x)<16 ? 31 : Math.sign(hit.x)*12;
  const lift=Math.abs(hit.y)<16 ? 42 : hit.y<0 ? 27 : 10;
  function point(u:number) {
   const f=u*u*(2-u),arc=Math.sin(u*Math.PI);
   return {x:hit.x*(1-f)+bend*arc,y:hit.y*(1-f)-8-lift*arc};
  }
  const head=point(t);
  const color=t<.63?'#ff285a':t<.8?'#ffb469':'#39ffac';
  const strength=Math.min(1,t*7);
  let prev=head;
  for(let j=1;j<=14;j++){
   const tail=point(Math.max(0,t-j*.029));
   const fade=1-j/15;
   c.globalAlpha=fade*strength;
   c.beginPath();c.moveTo(prev.x,prev.y);c.lineTo(tail.x,tail.y);
   c.strokeStyle=color;c.lineWidth=5*fade;c.stroke();
   c.strokeStyle='#fff0ce';c.lineWidth=1.6*fade;c.stroke();
   if(j%4===0)glow(tail.x+Math.sin(j+i)*5,tail.y+5,2.4,color);
   prev=tail;
  }
  c.globalAlpha=strength;
  glow(head.x,head.y,11,color);
  c.fillStyle='#fffbea';
  c.beginPath();c.ellipse(head.x,head.y,2.2,3.6,t*tau,0,tau);c.fill();
 }
 const p=(age-returnMs+30)/(absorbMs-returnMs+30);
 if(p>0){
  c.globalAlpha=Math.min(1,p*8)*(1-p);
  glow(0,-8,25+10*p,'#24ff97');
  c.strokeStyle='#77ffca';c.lineWidth=2*(1-p);
  c.beginPath();c.ellipse(0,14,12+23*p,4+8*p,0,0,tau);c.stroke();
  c.fillStyle='#96ffbc';
  for(let i=0;i<5;i++){
   const a=i*tau/5+p*.65,x=Math.cos(a)*(18+p*8),y=Math.sin(a)*12-36*p;
   const r=i%2?3:4.5;
   c.fillRect(x-1,y-r,2,2*r);c.fillRect(x-r,y-1,2*r,2);
  }
 }
 c.restore();
}
