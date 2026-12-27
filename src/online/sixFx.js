import {sigil,lightning,fracture,shards} from './sixSigils.js';
import {families,hue} from './weaponSix';
const pi=Math.PI, tau=pi*2;
const clamp=x=>Math.min(1,Math.max(x,0)), ease=t=>1-(1-clamp(t))**3;
const wave=t=>t<=0||t>=1?0:Math.sin(pi*t);
const fade=(t,a=.15,b=.65)=>clamp(t/a)*clamp((1-t)/(1-b));
function hex(h,s,l){
 const f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0')};
 return '#'+f(0)+f(8)+f(4);
}
function colors(row){
 const h=hue(row);
 return {dark:hex(h,.93,.26),mid:hex(h,.98,.52),light:hex(h,.99,.75),hot:hex(h,1,.94)};
}
// Atlas cell coordinates. Clamp to black gutters to prevent fragments leaking from neighbours.
const tint=[28,212,3,105,42,214,21,276,196,10,46,128,214,21,273,44,9,31,14,282,200,36,38,211,36];
const cache=new Map();
export function sprite(images,id,h){
 const key=id+'-'+h;
 if(cache.has(key))return cache.get(key);
 const sheet=images[id>=16?1:0],i=id>=16?id-16:id,cols=id>=16?3:4;
 const bounds=id>=16?[0,.335,.64,1]:[0,.25,.476,.70,1];
 const x=i%cols/cols,y=bounds[Math.floor(i/cols)],w=1/cols,height=bounds[Math.floor(i/cols)+1]-y;
 const el=document.createElement('canvas');el.width=el.height=300;
 const c=el.getContext('2d');
 c.filter='hue-rotate('+(h-tint[id])+'deg) saturate(1.22)';
 c.drawImage(sheet,x*sheet.width+2,y*sheet.height+2,w*sheet.width-4,height*sheet.height-4,0,0,300,300);
 c.filter='none';
 c.globalCompositeOperation='destination-in';
 for(let n=0;n<2;n++){
  const edge=c.createLinearGradient(0,0,n?300:0,n?0:300);
  for(const [u,a] of [[0,0],[.07,1],[.93,1],[1,0]])edge.addColorStop(u,'rgba(0,0,0,'+a+')');
  c.fillStyle=edge;c.fillRect(0,0,300,300);
 }
 if(cache.size>95)cache.delete(cache.keys().next().value);
 cache.set(key,el);return el;
}
const aim={right:0,down:pi/2,left:pi,up:-pi/2};
const directions=['right','down','left','up'];

const smooth = n=>n*n*(3-2*n);
const ramp = (ms,a,b)=>smooth(clamp((ms-a)/(b-a)));
const mix = (a,b,t)=>a+(b-a)*t;

// Impact occurs at .51 on the Moonlit full-body sheets. Rapid follow-ups use
// the recoil and reload frames between hits instead of restarting from idle.
export function perform(row,dir,ms){
  const {type,fx,index,key}=row;
  const heavy=type==='greatsword'||type==='hammer';
  const ranged=type==='bow'||type==='handgun';
  const dual=type==='dual_sword'||type==='twin_daggers';
  const rush=fx==='shadow'||key==='thunder_draw';
  const plunge=heavy&&(fx==='meteor'||fx==='quake');
  const rotate=fx==='spin'||key==='gale_dance';
  const count=key==='thunder_trio'?3:type==='handgun'&&index===0?5:
    key==='gale_dance'?4:key==='ibis_return'||dual&&fx!=='rain'&&fx!=='volley'?2:1;
  const gap=190,hit=430,last=hit+gap*(count-1);
  const recover=heavy?580:rush?395:490;
  const strike=Math.min(count-1,Math.max(0,Math.floor((ms-hit)/gap)));
  const age=ms-(hit+strike*gap);
  const drawEnd=rush?360:ranged?300:heavy?315:270;
  const ready=ranged?.388:rush?.399:heavy?.354:.34;
  let p;
  if(ms<hit){
    const pull=ramp(ms,0,drawEnd);
    p=ready*pull+(.51-ready)*clamp((ms-drawEnd)/(hit-drawEnd))**1.8;
  }else if(strike<count-1){
    const u=age/gap;
    if(dual&&strike%2===0)p=mix(.51,.668,u);
    else if(dual)p=mix(.668,.51,u);
    else if(ranged)p=u<.37?mix(.51,.61,smooth(u/.37)):mix(.61,.4,ramp(u,.37,.8))+.11*ramp(u,.8,1);
    else p=u<.35?mix(.51,.63,u/.35):mix(.63,.51,ramp(u,.35,1));
  }else{
    const contact=dual&&strike%2===1?.668:.51;
    const swing=heavy?.72:ranged?.625:.70;
    p=mix(contact,swing,ramp(age,15,recover*.35))+(1-swing)*ramp(age,recover*.35,recover);
  }
  const reach=ranged?2:rush?27:rotate?5:fx==='thrust'?21:heavy?14:index===5?16:11;
  const load=(ranged?2:heavy?8:5)*ramp(ms,35,drawEnd);
  const push=ramp(ms,drawEnd-8,hit+16);
  const settle=1-ramp(ms,last+recover*.28,last+recover);
  const recoil=ranged?(type==='handgun'?5:3):dual?2:0;
  const lunge=(mix(-load,reach,push)-recoil*ramp(age,0,44)*(1-ramp(age,44,170)))*settle;
  let facing=dir;
  if(rotate){
    // Quarter-turns on actual cardinal sheets, pivoting about the planted foot.
    const turn=key==='gale_dance'?8:4;
    const step=Math.round(ramp(ms,hit-65,Math.max(last+125,hit+395))*turn);
    facing=directions[(directions.indexOf(dir)+step)%4];
  }
  const leap=plunge?(index>=4?21:10):key==='lance_shower'||key==='black_feathers'?12:0;
  const air=clamp((ms-125)/(hit-125));
  const height=leap*4*air*(1-air);
  return {phase:p,facing,lunge,height};
}


export function contact({fx,type}){
 return fx==='phoenix'?950:fx==='meteor'?800:fx==='rain'?730:fx==='volley'||(type==='bow'||type==='handgun')&&fx!=='beam'?695:fx==='beam'?530:510;
}
// World-space geometry, relative to the server-confirmed cast origin.
export function paintSix(c,images,row,dir,ms,r,tiles,handX,handY){
  const {key,type,index,fx,element,variant}=row,seed=families.indexOf(type)*6+index;
  const p=colors(row),h=hue(row),angle=aim[dir],dx=Math.cos(angle),dy=Math.sin(angle);
  const targetX=r*dx,targetY=r*dy,ult=index===5;
  const A=(start,len)=>(ms-start)/len;
  const jitter=n=>{const v=Math.sin((seed+33)*546+n*376.44)*978.51;return v-Math.floor(v)};
  c.globalCompositeOperation='screen';c.lineCap='round';
  function art(id,x,y,w,hgt=w,rotation=0,alpha=1,color=h){
   if(alpha<.005||w<=0||hgt<=0)return;
   c.save();c.globalAlpha=clamp(alpha);c.translate(x,y);c.rotate(rotation);
   c.drawImage(sprite(images,id,color),-w/2,-hgt/2,w,hgt);c.restore();
  }
  function line(x,y,X,Y,weight,alpha){
   if(alpha<.001)return;
   c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);
   for(const [rad,k,col] of [[6,.14,p.mid],[2.4,.37,p.mid],[1,.96,p.hot]]){
    c.globalAlpha=clamp(alpha*k);c.lineWidth=rad*weight;c.strokeStyle=col;c.stroke();
   }
   c.globalAlpha=1;
  }
  function ring(x,y,R,t,v=.52){
   if(t<=0||t>=1)return;
   const rad=R*ease(t);
   c.save();c.translate(x,y);c.scale(1,v);
   c.beginPath();c.arc(0,0,rad,0,tau);
   for(const [w,a,col] of [[13,.18,p.mid],[5,.5,p.mid],[1.4,1,p.hot]]){
    c.globalAlpha=a*(1-t);c.strokeStyle=col;c.lineWidth=w;c.stroke();
   }
   c.restore();
  }
  function sparks(x,y,R,t,n){
   if(t<=0||t>=1)return;
   for(let j=0;j<n;j++){
    const a=j*2.399+seed,d=R*(.2+.8*jitter(j))*ease(t),X=Math.cos(a),Y=Math.sin(a);
    const u=x+d*X,v=y+d*Y*.78+R*(.6*t*t-.35*t);
    const tail=R*(.12+.13*jitter(30+j))*(1-t)**2;
    line(u,v,u-X*tail,v-Y*tail,.5+jitter(j+88),fade(t,.04,.25));
    if(j%5===0)art(15,u,v,17,17,t,fade(t));
   }
  }
  function impact(x,y,start,R,id=15){
   const t=A(start,520);
   if(t>0&&t<1){
    const size=R*(.32+ease(t*2.6)*.95);
    art(id,x,y,size,size,.25*t,fade(t,.06,.22)*(id===15?.86:.91));
    if(R>=55)art(15,x,y,size*1.25,size*.27,0,.75*fade(t*1.75,.12,.27));
    if(R>=55)ring(x,y+18,R*.61,t);
   }
   sparks(x,y,R*.86,A(start,690),R<56?5:ult?26:13);
  }
  function bolt(x,y,X,Y,start,duration,id=4,size=100,width=1){
   const t=A(start,duration);
   if(t<=0||t>=1)return;
   const a=Math.atan2(Y-y,X-x),u=x+(X-x)*t,v=y+(Y-y)*t;
   line(x,y,u,v,width,fade(t,.1,.6)*.78);
   const len=Math.min(Math.hypot(u-x,v-y)+18,size);
   art(id,u-Math.cos(a)*len*.32,v-Math.sin(a)*len*.32,len,len*.74,a,fade(t,.11,.95));
  }
  const center=['spin','quake','vortex'].includes(fx)&&!['mountain_split','thunder_maul'].includes(key)&&type!=='katana'||['crimson_oath','bell_chime','thunder_cross'].includes(key)||type==='hammer'&&index===1;
  const x=center?0:targetX,y=center?0:targetY;
  const trip=key==='thunder_trio'?3:type==='handgun'&&index===0?5:1;
  const at=contact(row);
  const hits=Array.from({length:trip},(_,i)=>at+i*190);
  if(key==='ibis_return'||fx==='shadow'||key==='tidal_return')hits.push(at+195);
  if(key==='gale_dance')hits.push(700,890,1080);
  if(fx==='rain')hits.push(855,980);
  // Wind-up glow follows the fist of the equipped actor.
  const charge=A(0,480);
  if(charge<1){
   art(15,handX,handY,24+54*charge,24+54*charge,charge,wave(charge)*.82);
   for(let j=0;j<12;j++){
    const a=j*2.4+charge*2,R=(52+j%4*9)*(1-charge);
    art(15,handX+R*Math.cos(a),handY+R*Math.sin(a),11,11,a,wave(charge));
   }
  }
  // Mark secondary contacts using the actual impact cells, including off-axis targets.
  for(const point of tiles.slice(0,12)){
   if(Math.hypot(point.x-x,point.y-y)>29&&key!=='ricochet')impact(point.x,point.y,at,38);
  }
  if(ult||variant||index>2)sigil(c,0,23,ult?57:42,A(0,1050),p,seed);
  if(variant){
   shards(c,0,10,56,A(0,950),p,seed);
   for(let i=0;i<5;i++){const a=ms*.002+i*tau/5;art(15,x+63*Math.cos(a),y+48*Math.sin(a),26,31,a,wave(A(at-90+i*28,845)),48)}
  }
  if(fx==='phoenix'){
   // A flaming arrow opens into a phoenix; a fan of embers falls behind it.
   bolt(10*dx,10*dy,x,y,345,470,4,116,2);
   const t=A(367,887);
   if(t>0&&t<1){
    const u=(r+76)*t,ox=u*dx,oy=u*dy-24*wave(t);
    for(let j=-2;j<=2;j++){
     const w=12*j*Math.sin(t*pi);
     line(ox-dx*77-dy*w,oy-dy*77+dx*w,ox,oy,1.1,wave(t)*.57);
    }
    art(0,ox,oy,188,155,angle,fade(t,.24,.69));
   }
   for(let j=0;j<9;j++){
    const ax=x+(j%3-1)*48,ay=y+(Math.floor(j/3)-1)*35,s=738+58*j;
    bolt(ax-33,ay-180,ax,ay,s,235,4,97,.65);
    impact(ax,ay,s+235,42,13);
   }
   impact(x,y,950,140,13);
  }else if(fx==='volley'){
   const n=key==='ice_knives'||type==='bow'&&index===1?3:trip;
   for(let j=0;j<n;j++){
    const s=430+(trip===1?j*49:190*j),offset=key==='ice_knives'?(j-1)*48:trip===1?(j-1)*11:0;
    const ax=x-offset*dy,ay=y+offset*dx;
    if(key==='ice_knives'){
     const t=A(s,265);
     art(20,ax*t,ay*t,60,64,Math.atan2(ay,ax)-pi/2,fade(t));
    }else{
     bolt(16*dx,16*dy,ax,ay,s,265,key==='thunder_trio'?7:type==='bow'?4:6,trip===5?66:104);
    }
    if(element==='lightning')lightning(c,0,0,ax,ay,A(s+148,337),p,j+seed);
    impact(ax,ay,s+265,trip===5?56:86);
   }
   if(key==='ricochet'){
    let u=x,v=y;
    for(const [j,point] of tiles.slice(1,3).entries()){
     const ax=point.x,ay=point.y,s=695+j*153;
     bolt(u,v,ax,ay,s,153,6,52);impact(ax,ay,s+153,71);u=ax;v=ay;
    }
   }
  }else if(fx==='thrust'){
   const count=type==='lance'&&index===0?4:1;
   for(let j=0;j<count;j++){
    const a=angle+j*pi/2,u=r*Math.cos(a),v=r*Math.sin(a);
    const start=360,end=at;
    bolt(0,0,u,v,start,end-start,type==='bow'?4:type==='handgun'?6:key==='shadow_pin'?7:5,165,2);
    const t=A(410,440);
    if(type==='dagger'&&index===1)art(3,u*.8,v*.8,104,90,a,fade(t));
    else if(type==='lance'||key==='flash_point')art(5,u*.65,v*.65,r*1.55,83,a,fade(t));
    if(element==='lightning')lightning(c,0,0,u,v,A(418,500),p,seed);
    if(key==='shadow_pin')sigil(c,u,v+22,49,A(340,1150),p,seed);
    if(key==='glacier_pike')art(23,u,v,96,96,t,fade(A(510,820)));
    impact(u,v,end,92,element==='ice'?12:15);
   }
  }else if(fx==='beam'){
   const t=A(403,570),len=(r+88)*ease(t*3);
   if(t>0&&t<1){
    const w=(key==='thunder_draw'?3:ult?13:8)*fade(t,.2,.32);
    line(9*dx,9*dy,dx*len,dy*len,w,.9);
    for(let j=0;j<5;j++){
     const a=ms*.009+j*1.26,d=Math.sin(a)*16;
     line(22*dx,22*dy,len*dx-dy*d,len*dy+dx*d,.9,wave(t));
    }
    if(element==='lightning')lightning(c,0,0,len*dx,len*dy,t,p,seed);
    art(key==='dawn_blade'?16:5,len*.53*dx,len*.53*dy,key==='dawn_blade'?90:len,key==='dawn_blade'?len:91,angle-(key==='dawn_blade'?pi/2:0),wave(t));
   }
   if(ult)art(24,0,-20,178,130,0,fade(A(25,1070)));
   impact(x,y,at,136);
  }else if(fx==='meteor'||fx==='rain'){
   const n=fx==='rain'?(key==='lance_shower'?15:12):type==='handgun'?7:1;
   sigil(c,x,y+20,n===1?72:102,A(155,1180),p,seed);
   for(let j=0;j<n;j++){
    const sign=j%3-1,s=at+Math.floor(j/3)*125+(n>1?sign*41:0);
    const dist=48*(1+Math.floor(j/3));
    const ax=fx==='rain'?dx*dist-dy*sign*48:x+(n===1?0:sign*48);
    const ay=fx==='rain'?dy*dist+dx*sign*48:y+(n===1?0:(Math.floor(j/3)-1)*34);
    const t=A(s-415,415);
    const id=fx==='rain'?key==='black_feathers'?19:4:type==='greatsword'?16:type==='hammer'?18:6;
    const size=n===1?163:83;
    if(t>0&&t<1){
     const drift=id===16||id===18?0:48;
     art(id,ax-drift*(1-t*t),ay-(1-t*t)*236-size*.27,size*.92,size,id<16?1.37:-drift*.004,fade(t,.18,.98));
    }
    impact(ax,ay,s,n===1?167:73,fx==='rain'?15:element==='void'?14:13);
   }
   if(n===1){fracture(c,x,y+17,121,A(at,1010),p,seed);shards(c,x,y,95,A(at,806),p,seed)}
  }else if(fx==='vortex'||fx==='spin'){
   const t=A(250,ult?1250:930),R=ult?145:index===0?76:100;
   if(t>0&&t<1){
    const u=type==='katana'?ease(t*1.55):1;
    const X=x*u,Y=y*u+10;
    const rad=R*(.55+.45*ease(t*3));
    if(fx==='vortex'){
     if(type==='dagger'&&index===0)art(22,X,Y,rad*2,rad*2,t*.55,fade(t));
     else art(element==='void'?14:11,X,Y,rad*2.1,rad*2.1,-t*3.6,fade(t)*.94);
     if(type==='katana')art(1,X,Y-18,142,113,angle,fade(t,.31,.53));
     if(ult)line(-128,98,128,-98,5.5,wave(t*1.4));
    }
    if(type==='longsword'&&ult)art(24,0,-23,181,128,0,fade(t));
    for(let j=0;j<(key==='gale_dance'?4:2);j++){
     const a=j*(key==='gale_dance'?pi/2:pi)+t*(ult?8:6.2);
     const ax=X+Math.cos(a)*rad*.51,ay=Y+Math.sin(a)*rad*.51;
     art(element==='blood'?9:8,ax,ay,rad,rad*1.64,a,fade(t)*.91);
     if(ult||key==='tidal_return')art(15,ax*1.65,ay*1.65,67,67,a,fade(t));
    }
    ring(X,Y,R,t,.8);
   }
   hits.forEach(s=>impact(targetX,targetY,s,73));
  }else if(fx==='quake'||fx==='burst'){
   if(type==='bow'||type==='handgun')bolt(0,0,x,y,426,269,type==='bow'?5:6);
   const R=ult?139:center?95:80,t=A(at,960);
   if(key==='bell_chime'){
    art(21,0,-42,118,115,0,fade(A(170,915)));
    for(let i=0;i<3;i++)ring(0,12,101,A(379+i*125,660));
   }else if(key==='thunder_cross'){
    for(let i=0;i<4;i++){
     const X=144*Math.cos(i*pi/2),Y=144*Math.sin(i*pi/2);
     line(0,0,X,Y,1.7,wave(t));
     lightning(c,X-18,Y-206,X,Y,A(at-90,590),p,i);impact(X,Y,at,103);
    }
   }else if(fx==='quake'||element==='earth'){
    if(ult||key==='thunder_maul')art(17,x,y-54,142,150,0,fade(A(225,625)));
    if(element==='lightning')lightning(c,x-35,y-206,x,y,A(325,565),p,seed);
    fracture(c,x,y+17,R*1.25,t,p,seed);
    if(key==='mountain_split')for(let i=0;i<4;i++)impact(dx*48*(i+1),dy*48*(i+1),350+80*i,80,13);
    ring(x,y+18,R*1.1,A(at,597));
   }else if(element==='ice'){
    if(type==='bow')art(23,x,y,154,154,t*.66,fade(A(at-80,1060)));
    else for(let j=-1;j<=1;j++)art(12,x-dy*j*48,y+dx*j*48-6,115,170,j*.22,fade(A(450+60*j,725)));
   }else if(element==='blood'){
    sigil(c,0,20,97,A(170,1040),p,seed);
    for(let i=0;i<9;i++){
     const a=i*tau/9,d=91*(1-clamp(t));
     art(7,d*Math.cos(a),d*Math.sin(a),46,25,a+pi,wave(t));
    }
   }else if(key==='incendiary')for(const s of [1020,1320])impact(x,y,s,72,13);
   shards(c,x,y,R,t,p,seed);
   impact(x,y,at,key==='frost_bloom'?68:R*1.42,['earth','fire'].includes(element)?13:element==='ice'?12:15);
  }else if(fx==='slash'||fx==='shadow'){
   const count=key==='ibis_return'||fx==='shadow'&&!ult?2:ult||index===0&&type.includes('_')?3:1;
   if(ult&&type==='katana'){
    art(15,0,-55,130,130,0,fade(A(127,970)),218);
    for(let j=0;j<24;j++){
     const t=A(200+jitter(j)*475,1120);
     art(19,(jitter(j+67)-.5)*326+33*Math.cos(t*4),-132+t*252,11,16,j+t*5,fade(t),336);
    }
   }
   if(index===0&&type.includes('_'))for(let j=0;j<3;j++)bolt(0,0,x,y,335+j*166,180,10,112,1.3);
   if(key==='flame_cross')for(let j=0;j<4;j++){
    const a=j*pi/2;bolt(0,0,144*Math.cos(a),144*Math.sin(a),340,325,9,101);
   }
   for(let j=0;j<count;j++){
    const s=377+j*166,t=A(s,520);
    if(t>0&&t<1){
     const a=angle+(j%2?-1:1)*(t-.44)*2.1;
     const X=x*(.52+.48*ease(t*3)),Y=y*(.52+.48*ease(t*3));
     const cross=type.includes('_')&&fx==='slash';
     const id=cross?10:element==='blood'||element==='fire'?9:8;
     if(fx==='shadow'){
      const b=a+pi/4;
      line(0,0,x,y,2.2,wave(t));
      line(x-93*Math.cos(b),y-93*Math.sin(b),x+93*Math.cos(b),y+93*Math.sin(b),2,wave(t));
      art(19,x+Math.cos(a)*61,y+Math.sin(a)*61,64,78,b,fade(t));
     }
     art(id,X,Y,cross?131:108,ult?203:136,cross?j*.45:a,fade(t,.17,.41));
    }
    impact(x,y,s+125,74);
   }
  }
 }
