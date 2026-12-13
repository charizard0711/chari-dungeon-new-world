/**
 * Painted sheet trails. The actor owns the reflection and the 300-unit scale.
 * All paths here use Nightfall's 100-unit figure. No random or wall-clock state,
 * so seeking and pausing reproduce the same brush marks and particle positions.
 */
const TAU = Math.PI * 2;
const {sin,cos,pow,PI} = Math;
const unit = t => Math.max(0, Math.min(t,1));
function fade(t,a,b) { const x=unit((t-a)/(b-a));return x*x*(3-2*x); }
const pulse = (t,a,b,c,d) => fade(t,a,b)*(1-fade(t,c,d));
function jitter(i) {
  let x=Math.imul(i^0x14e2ab,0x45d9f3b);
  x=Math.imul(x^(x>>>16),0x45d9f3b);
  return ((x^(x>>>16))>>>0)/4294967296;
}
function stroke(c,color,width,alpha,glow=true) {
  c.globalCompositeOperation=glow?'lighter':'source-over';
  c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=unit(alpha);c.stroke();
}
function fill(c,color,alpha,glow=true) {
  c.globalCompositeOperation=glow?'lighter':'source-over';
  c.fillStyle=color;c.globalAlpha=unit(alpha);c.fill();
}
// Keep the original six inked front views on their original trajectories.
function painter(element,[ink,energy,rim,trim,hot]){
  const dark=element==='dark';
  function halo(c,x,y,r,a,cold=false) {
    if(a<.01 || r<=0)return;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,dark?(cold?'#9fa9ff':'#ffb4fc'):hot);
    g.addColorStop(.18,dark?(cold?'#7248ffc0':'#c245ffae'):(cold?trim:rim)+'ba');
    g.addColorStop(.46,dark?(cold?'#501ffc53':'#771fff60'):energy+'61');
    g.addColorStop(1,dark?'#5612ef00':energy+'00');
    c.beginPath();c.arc(x,y,r,0,TAU);fill(c,g,a);
  }
  function diamond(c,x,y,a,len,half,color,alpha,glow=true,back=.25) {
    const dx=cos(a),dy=sin(a);
    c.beginPath();c.moveTo(x+dx*len,y+dy*len);
    c.lineTo(x-dy*half,y+dx*half);c.lineTo(x-back*dx*len,y-back*dy*len);
    c.lineTo(x+dy*half,y-dx*half);c.closePath();fill(c,color,alpha,glow);
  }
  function glint(c,x,y,a,r,p) {
    diamond(c,x,y,a,r,r*.061,hot,p,true,1);
    diamond(c,x,y,a+PI/2,r*.56,r*.06,rim,p,true,1);
  }
  function rune(c,x,y,r,angle,p,mode) {
    if(p<.01 || r<=0)return;
    c.save();c.translate(x,y);c.rotate(angle);c.scale(r/30,r/30);
    c.beginPath();c.arc(0,0,30,0,TAU);c.moveTo(23,0);c.arc(0,0,23,0,TAU);
    stroke(c,energy,1.7,p*.48);stroke(c,rim,.32,p);
    c.beginPath();
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      c.moveTo(20*cos(a),20*sin(a));c.lineTo(20*cos(a+PI/2),20*sin(a+PI/2));
      c.moveTo(32*cos(a+.065),32*sin(a+.065));c.arc(0,0,32,a+.065,a+.72);
    }
    stroke(c,energy,.47,p);
    for(let i=0;i<8;i++){
      c.rotate(PI/4);
      diamond(c,29,0,0,4,1.4,i%2?trim:rim,p,true,1);
      c.beginPath();
      for(let j=-1;j<=1;j++) {
        c.save();c.rotate(.39+j*.165);
        c.moveTo(24,0);c.lineTo(27,0);c.lineTo(28.7,jitter(i+4*mode+j)*3-1.5);
        c.moveTo(25.1,-.8);c.lineTo(26,1);c.restore();
      }
      stroke(c,rim,.45,p);
    }
    c.restore();
  }
  function aura(c,t,skill,mode) {
    const p=pulse(t,.03,.34,.46,.85);
    if(p<.01)return;
    if(skill){
      halo(c,0,-28,76,p*.72,true);
      c.save();c.translate(0,-1);c.scale(1,.38);
      rune(c,0,0,42+9*fade(t,.05,.54),t*1.25,p*.96,mode);
      c.restore();
    }
    const n=skill?24:9;
    for(let i=0;i<n;i++){
      const u=unit((t-jitter(i)*.24)/.63);
      const q=sin(u*PI)*p;
      if(q<.02)continue;
      const x=(i%2?-1:1)*(13+jitter(i+50)*(skill?45:24)+5*sin(i+u*6));
      const y=4-u*(42+63*jitter(i+60));
      const r=1+jitter(i+81)*4;
      diamond(c,x,y,-1.49+.26*sin(i+u*5),r*2,.6,energy,q*.8);
      diamond(c,x,y,-1.59,r*.52,.4,rim,q);
    }
  }
  // A tapered brush sweep, with independently moving head and tail.
  // Controls are quadratic Bezier handles and width is the half-width.
  function arc(c,x0,y0,cx,cy,x1,y1,s,e,w,d,color,p,glow=true,n=22) {
    if(e-s<.001 || p<.008)return;
    c.beginPath();
    for(let side=1;side>=-1;side-=2){
      for(let k=0;k<=n;k++){
        const f=side>0?k/n:1-k/n;
        const u=s+(e-s)*f,v=1-u;
        const x=x0*v*v+2*cx*u*v+x1*u*u,y=y0*v*v+2*cy*u*v+y1*u*u;
        const dx=(cx-x0)*v+(x1-cx)*u,dy=(cy-y0)*v+(y1-cy)*u;
        const offset=(d+side*w*(4*f*(1-f))*(.56+.93*f))/Math.sqrt(dx*dx+dy*dy+.0001);
        c.lineTo(x-dy*offset,y+dx*offset);
      }
    }
    c.closePath();fill(c,color,p,glow);
  }
  function sword(c,t,k,hood) {
    const p=pulse(t,.29,.42,.52,.74);
    if(!p)return;
    const head=fade(t,.292,.582),tail=fade(t,.447,.761)*.99;
    const a=[37,-108,42,-30,-69,hood?-12:1];
    const slash=(w,d,color,amount,glow=true)=>arc(c,...a,tail,head,w,d,color,p*amount,glow);
    if(k){
      arc(c,50,-100,36,-10,-70,hood?-5:9,tail*.91,head,1.2,0,trim,p*.66);
      arc(c,24,-112,35,-40,-68,hood?-22:-9,tail*.94,head,1.1,0,rim,p*.58);
    }
    slash(14,1,'#640bea',.18);
    slash(10,0,'#ac1bff',.35);
    slash(k?7.5:5.3,0,ink,.92,false);
    slash(3.3,-3.2,'#842bdf',.76);
    slash(1.9,-4.7,'#db75ff',.95);
    slash(.88,-5,hot,1);
    slash(.42,5.1,trim,.78);
    for(let i=0;i<(k?18:10);i++){
      const d=(jitter(101+i)-.44)*23;
      const h=head-(head-tail)*.76*jitter(i);
      arc(c,...a,Math.max(tail,h-.06-.2*jitter(33+i)),h,.13+.7*jitter(i+12),d,i%2?rim:energy,p*.72,true,9);
    }
    const s=1-head;
    const x=a[0]*s*s+2*a[2]*s*head+a[4]*head*head,y=a[1]*s*s+2*a[3]*s*head+a[5]*head*head;
    halo(c,x,y,19,p*.86);glint(c,x,y,-.45,6,p);
  }
  function forward(c,t,k) {
    const p=pulse(t,.24,.38,.55,.785);
    if(p<.004)return;
    c.save();c.translate(14,-62);c.rotate(2.418);
    const tip=11+102*fade(t,.306,.579);
    const tail=Math.max(-8,tip-102)+fade(t,.505,.797)*103;
    const span=tip-tail;
    if(span>.1){
      const beam=(width,d,color,amount,glow=true)=>arc(c,tail,0,tail+span*.48,0,tip,0,0,1,width,d,color,amount*p,glow,8);
      {
        const radius=(k?20:13)*(.42+fade(t,.36,.58));
        for(let i=0;i<2;i++){
          c.save();c.translate(18+i*29,0);c.scale(.3,1);
          c.beginPath();c.arc(0,0,radius,0,TAU);
          stroke(c,energy,3,p*.56);stroke(c,hot,.54,p*.8);c.restore();
        }
      }
      beam(10,0,'#9321ff',.27);beam(5.4,0,ink,.91,false);
      beam(2.3,-1,'#b644ff',.83);beam(.7,-1.4,hot,.96);beam(.5,4.7,trim,.86);
      for(const side of [-1,1]){
        const h=side*(k?16:10);
        arc(c,tail,0,tail+span*.25,h*1.7,tip,0,0,1,.9,0,energy,p*.93);
        arc(c,tail,0,tail+span*.64,-h,tip,0,0,1,.44,0,rim,p*.9);
        for(let i=0;i<5;i++){
          const offset=side*(5+13*jitter(i+4));
          const u=tip-span*jitter(i)*.82;
          diamond(c,u,offset,.01,span*.15,.26,i%2?rim:energy,p*.8);
        }
      }
      diamond(c,tip-5,0,0,18,6,energy,p);
      diamond(c,tip-4,-.6,0,16,2.9,hot,p);
      halo(c,tip,0,k?24:16,p*.9,true);
    }
    c.restore();
  }
  function impact(c,t,k,angle) {
    if(t<.468)return;
    const u=unit((t-.468)/.532),p=pulse(u,0,.055,.088,.68);
    const q=1-pow(1-u,4);
    const v=1-pow(1-u,2);
    const r=k?55:34;
    if(p>.006){
      const radius=3+q*r*.76;
      c.beginPath();c.arc(0,0,radius,0,TAU);
      stroke(c,energy,2.3,p*.58);stroke(c,rim,.38,p);
      if(k)rune(c,0,0,radius*1.09,u*1.45,p*.77,0);
      halo(c,0,0,r,p*.78);
      for(let i=0;i<(k?14:8);i++){
        const phi=angle+i*2.4;
        const len=(.33+.8*jitter(i+17))*r;
        diamond(c,0,0,phi,len*q,1.5*p,ink,p*.94,false);
        diamond(c,0,0,phi-.07,len*q,.65*p,i%2?trim:rim,p);
      }
      glint(c,0,0,angle,r*q*1.21,p);halo(c,0,0,r*.44,p);
    }
    for(let i=0;i<(k?35:19);i++){
      const age=unit((u-jitter(i+119)*.09)/(1-jitter(i+32)*.39));
      const a=sin(PI*pow(age,.64));
      if(a<.01)continue;
      const phi=angle+(i%3?jitter(i+19)*TAU:jitter(i)*.69-.34);
      const d=(.3+jitter(i+63))*r*v;
      const x=d*cos(phi),y=d*sin(phi)-age*9+age*age*13;
      if(i%5===0)glint(c,x,y,phi,2.8*a,a);
      else diamond(c,x,y,phi,(1-age)*(2+6*jitter(i+97)),.27+jitter(i)*.55,i%3?rim:energy,a,true,.66);
    }
  }
  function bowshot(c,t,k,hood){
    // The two outfits release from opposite sides of the body.
    c.save();
    if(hood)c.scale(-1,1);
    c.translate(hood?34:35,hood?-74:-70);
    c.rotate(hood?-.04:.075);
    const charge=pulse(t,.283,.43,.485,.58);
    halo(c,0,0,k?22:13,charge*.93);
    glint(c,0,0,.23,12*charge,charge);
    if(k)rune(c,0,0,21*charge,t*6,charge*.9,1);
    // The world already sends an arrow from the bow to its actual target.
    c.restore();
  }
  function original(c,t,skill,blade,bow,armor) {
    if(bow){
      bowshot(c,t,skill,armor);
    }else{
      const f=pulse(t,.07,.27,.33,.46),sx=blade?24:-30,sy=blade?-95:-24;
      if(f>.01){
        halo(c,sx,sy,skill?28:18,f*.76);
        glint(c,sx,sy,-.24,8*f,f);
        if(skill)rune(c,sx,sy,10+4*f,-t*2.8,f*.79,0);
      }
      if(blade)sword(c,t,skill,armor);else forward(c,t,skill);
      c.translate(blade?-46:-49,blade?(armor?-18:-9):-6);
      impact(c,t,skill,blade?-.42:-.69);
    }
  }
  // Elemental accents ride the burst and disperse at a different rate from
  // the faceted shards. Flames and splashes fall in world space in all views.
  function finish(c,x,y,angle,age,k,size) {
    if(age<0||age>=1)return;
    c.save();c.translate(x,y);c.scale(size,size);
    impact(c,.468+.532*age,k,angle);
    const p=pulse(age,.02,.11,.37,.86);
    if(p>.01&&element!=='neutral'){
      const d=(k?30:19)*(1-(1-age)**3);
      if(element==='fire'){
        for(let i=-3;i<=3;i++){
          const h=d*(1.8-Math.abs(i)*.31)*(1+jitter(i)*.6),x=i*d*.27;
          const a=sin(age*8+i*1.6)*h*.28;
          c.beginPath();c.moveTo(x-.24*d,0);
          c.bezierCurveTo(x-.42*d,-h*.4,x+a,-h*.67,x-a*.5,-h);
          c.bezierCurveTo(x+.55*a,-h*.59,x+.67*d,-h*.5,x+.14*d,0);
          c.closePath();fill(c,energy,p*.63);
          arc(c,x,0,x-.16*d,-h*.13,x+a*.4,-h*.61,0,1,d*.107,0,rim,p,true,9);
        }
      }else if(element==='water'){
        for(const s of [-1,1]){
          for(let i=0;i<5;i++){
            const r=(.74+.61*jitter(i+9))*d;
            const f=unit(age*1.57-i*.045),y=-(i+1)*r*.57;
            arc(c,0,0,r*s,y,r*s*1.65,d*.35,Math.max(0,f-.56),f,1.75,0,energy,p*.77);
            arc(c,0,0,r*s,y,r*s*1.65,d*.35,Math.max(0,f-.38),f,.66,1,rim,p);
            const x=r*s*f*(2-.35*f),dy=y*2*f*(1-f)+d*.35*f*f;
            c.beginPath();c.arc(x,dy,1.16+jitter(i),0,TAU);fill(c,trim,p);stroke(c,hot,.4,p);
          }
        }
      }else if(element==='wind'||dark){
        c.rotate(angle-.62+age*.8);
        const n=dark?2:3;
        for(let i=0;i<n;i++){
          c.rotate(TAU/n);
          arc(c,-d*.27,-d*.3,d*2.35,-d*.26,d*.7,d*1.35,0,1,3,0,ink,p*.87,false);
          arc(c,-d*.27,-d*.3,d*2.35,-d*.26,d*.7,d*1.35,.18,1,.82,-2.32,rim,p);
          arc(c,-d*.27,-d*.3,d*2.35,-d*.26,d*.7,d*1.35,0,.77,.59,-4,trim,p);
        }
      }else{
        const n=element==='light'?12:element==='ice'?8:5;
        c.rotate(angle);
        for(let i=0;i<n;i++){
          c.rotate(TAU/n);
          const reach=d*(.96+jitter(i+154)*.74);
          if(element==='thunder'){
            c.beginPath();c.moveTo(0,0);
            c.lineTo(reach*.5,-.15*d);c.lineTo(reach*.39,.16*d);
            c.lineTo(reach*.82,-d*.04);c.lineTo(reach*.73,d*.11);c.lineTo(reach*1.26,0);
            stroke(c,energy,5,p*.69);stroke(c,trim,1.82,p);stroke(c,hot,.59,p);
          }else if(element==='ice'){
            diamond(c,reach,0,0,d*.74,3,ink,p*.91,false,.5);
            diamond(c,reach,.86,0,d*.74,1.86,rim,p,true,.5);
            diamond(c,reach,-1.35,0,d*.71,.79,trim,p,true,.5);
          }else {
            diamond(c,reach*.73,0,0,reach*(i%3?.43:1.16),.86,rim,p);
            glint(c,reach*.86,0,0,3.6,p);
          }
        }
      }
    }
    c.restore();
  }
  // Control the stroke by its contact point, tangent, and bow. Both mirrored
  // slashes intersect their own sampled blade tip at the precise contact key.
  function cut(c,x,y,elapsed,k,type,dir,second) {
    const heavy=type==='greatsword',double=type==='dual_sword'||type==='twin_daggers';
    const size=heavy?1:double?.69:type==='dagger'?.57:type==='katana'?.88:.82;
    const speed=double?1.58:type==='dagger'?1.36:heavy?1:1.21;
    const u=elapsed*speed, power=pulse(u,-.132,-.047,.058,.236);
    if(power>.006){
      const east=dir==='right', back=dir==='up', q=second?-1:1;
      const tangent=east?q*(heavy?1.28:.96):q<0?.47:back?2.82:2.51;
      const bend=east?-.09:back?-1.59:1.02;
      const span=(heavy?76:65)*size*(k?1.09:1);
      const dx=span*cos(tangent),dy=span*sin(tangent);
      const r=span*(type==='katana'?.38:east?.57:.53),bx=r*cos(bend),by=r*sin(bend);
      const path=[x-dx-bx,y-dy-by,x+bx,y+by,x+dx-bx,y+dy-by];
      const head=fade(u,-.132,.132),tail=fade(u,-.006,.244);
      const width=size*(type==='katana'?.7:1);
      const line=(w,d,color,a,glow=true)=>arc(c,...path,tail,head,w*width,d*width,color,a*power,glow);
      line(13.4,0,energy,.23);line(9.2,0,trim,.26);
      line(k?7:5,0,ink,.94,false);
      line(3.47,-2.35,energy,.74);line(1.53,-4.19,rim,.92);line(.72,-5,hot,.98);
      line(.51,k?6.28:4.15,trim,.84);
      if(k){line(.93,-10,rim,.67);line(.84,11,energy,.91);}
      for(let i=0;i<(k?15:8);i++){
        const f=head-(head-tail)*jitter(i+16)*.83;
        arc(c,...path,Math.max(tail,f-jitter(i)*.19-.08),f,.21+.48*jitter(i+21),
          (jitter(i+19)-.47)*25*size,i%2?rim:energy,power*.74,true,8);
      }
      const z=head*2-1,gx=x+z*dx-z*z*bx,gy=y+z*dy-z*z*by;
      halo(c,gx,gy,size*22,power*.85);
      glint(c,gx,gy,tangent,7*size,power);
    }
    finish(c,x,y,dir==='right'?-.27:-.63,elapsed/(double?.302:.42),k,size*.83);
  }
  function beam(c,tail,tip,offset,width,p){
    const mid=(tail+tip)*.5;
    if(tip<=tail)return;
    const trail=(w,d,col,alpha,glow=true)=>arc(c,tail,offset,mid,offset,tip,offset,
      0,1,w*width,d*width,col,alpha*p,glow,12);
    trail(6,0,energy,.52);trail(3,0,ink,.93,false);trail(1.54,-.7,trim,.95);trail(.67,-1,hot,1);
    trail(.43,2.5,rim,.86);
    diamond(c,tip-2,offset,0,8*width,2*width,rim,p);
    halo(c,tip,offset,13*width,p*.86);
  }
  function thrust(c,x,y,a,t,k,len) {
    const p=pulse(t,.34,.467,.551,.775);
    if(p>.01){
      c.save();c.translate(x,y);c.rotate(a);
      const travel=len*(1-fade(t,.34,.51))*.74;
      const tip=3-travel,tail=tip-len*(1-fade(t,.536,.76));
      const r=(k?9:6)*p;
      beam(c,tail,tip,0,k?1.68:1.34,p);
      for(const side of [-1,1]){
        arc(c,tail,0,(tail+tip)*.52,side*r*2.5,tip,0,0,1,.79,0,trim,p);
        arc(c,tail,0,(tail+tip)*.76,-side*r*1.48,tip,0,0,1,.48,0,rim,p);
      }
      for(let i=0;i<2;i++){
        c.save();c.translate(tip-(.32+i*.36)*(tip-tail),0);c.scale(.27,1);
        c.beginPath();c.arc(0,0,r*(2+i*.5),0,TAU);
        stroke(c,energy,2.52,p*.57);stroke(c,hot,.61,p*.84);c.restore();
      }
      c.restore();
    }
    finish(c,x,y,a,t<.51?-1:(t-.51)/.438,k,.85);
  }
  function shot(c,x,y,a,t,k,bow) {
    const speed=bow?.207:.129;
    const flight=unit((t-.51)/speed);
    const p=pulse(t,.508,.525,.51+speed,.565+speed);
    const len=cos(a)>.72?58:42;
    if(p>.01){
      c.save();c.translate(x,y);c.rotate(a);
      const blast=pulse(t,.508,.526,.55,.62);
      halo(c,0,0,bow?16:21,blast);
      if(bow){
        arc(c,-5,-24,13,0,-5,24,0,1,.84,0,rim,blast);
        arc(c,-5,-25,18,0,-5,25,0,1,1.4,0,energy,blast*.73);
      }else {
        for(let i=0;i<9;i++){
          const b=(jitter(i)-.5)*2.4;
          diamond(c,0,0,b,blast*(9+jitter(i+95)*18),1.47,i%2?rim:trim,blast);
        }
        diamond(c,0,0,0,blast*30,3,hot,blast);
      }
      c.restore();
    }
  }

  // Hand values and blade lengths arrive in 300-unit actor coordinates. Fixed
  // contact samples keep hits in world space even when the actor recoils.
  function attack(c,p,k,bow){
    const {type,t,dir}=p;
    const ranged=bow||type==='handgun';
    const dual=p.item?.dual||type==='dual_sword'||type==='twin_daggers';
    const heading=dir==='up'?-PI/2:dir==='down'?PI/2:0;
    const len=bow&&!p.item?.crossbow?5/3:Math.max(0,(p.length??144)/3);
    for(let j=0;j<=(dual?1:0);j++){
      const when=j?.668:.51;
      const hand=(j?p.offHand:p.hand)||[j?43:-43,-140];
      const angle=(j?p.offAngle:p.angle)??heading;
      const charge=pulse(t,when-.31,when-.14,when-.074,when-.006);
      if(charge>.01){
        const d=len*(ranged?1:.25+.67*fade(t,when-.31,when-.14));
        const x=hand[0]/3+d*cos(angle),y=hand[1]/3+d*sin(angle);
        halo(c,x,y,k?18:10,charge*.87);
        glint(c,x,y,angle+.24,(k?10:6)*charge,charge);
        if(k&&charge>.1)rune(c,x,y,charge*(ranged?13:8),t*3,charge*.78,j);
      }
      const contact=(j?p.offHitHand:p.hitHand)||hand;
      const a=(j?p.offHitAngle:p.hitAngle)??heading;
      const x=contact[0]/3+len*cos(a),y=contact[1]/3+len*sin(a);
      if(ranged)shot(c,x,y,a,t,k,bow);
      else if(type==='lance')thrust(c,x,y,a,t,k,len);
      else cut(c,x,y,t-when,k,type,dir,j);
    }
  }
  return function layerFX(c,p,layer){
    const k=p.action==='skill',bow=p.type==='bow';
    const blade=p.type!=='lance'&&!bow;
    const painted=p.original&&p.dir==='down'&&dark;
    c.save();c.scale(3,3);c.lineCap='round';c.lineJoin='round';
    if(layer==='back')aura(c,p.t,k,blade?0:bow?1:2);
    if(painted){
      if(layer==='front')original(c,p.t,k,blade,bow,p.def===1);
    }else if(layer===(p.dir==='up'?'back':'front')){
      attack(c,p,k,bow);
    }
    c.restore();
  };
}

// Core shadow, emitted colour, bright edge, secondary chroma and filament.
const palettes={
  dark:    ['#120426','#9242ff','#dfbaff','#ff77f8','#fff3ff'],
  light:   ['#613209','#ffa712','#ffee97','#ffb760','#fffef4'],
  fire:    ['#500b11','#fb2910','#ffbd47','#ff7217','#fff5ae'],
  ice:     ['#132f72','#3182ff','#a6f8ff','#5de8ff','#f7ffff'],
  thunder: ['#241141','#7339df','#e6d7ff','#ffcf24','#fffbc9'],
  wind:    ['#083136','#00bc85','#a9ffca','#43ebf0','#eefff5'],
  water:   ['#0c245d','#116beb','#67e3ff','#35c4ff','#edffff'],
  neutral: ['#182139','#739ddb','#d5edff','#b8caff','#fffefa']
};
const brushes=Object.fromEntries(Object.entries(palettes).map(([name,palette])=>[name,painter(name,palette)]));
export function legendFX(ctx,info,layer){
  if(!ctx.globalAlpha||!(info.t>0&&info.t<1))return;
  if(info.action!=='attack'&&info.action!=='skill')return;
  (brushes[info.item?.element]||brushes.neutral)(ctx,info,layer);
}
