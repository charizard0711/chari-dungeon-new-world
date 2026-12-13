// Keyed, full-body drawings. Timing, reach and exposure length differ by class.
// Each row is [start time, cel, bearing in profile, bearing facing us, bearing away,
// reach multiplier, optional secondary blade heading for the dual sequence].
const great=[
 [0,0,-47,126,-115],[.066,7,-51,157,-151],[.14,8,-150,-159,-152],[.265,9,-189,-21,-15],
 [.407,9,-163,-15,-17],[.455,7,-54,29,-60],[.494,10,11,119,-103],[.56,11,24,144,-157],
 [.715,10,23,141,-139],[.84,7,-21,140,-125],[.949,0,-48,127,-115]];
const one=[
 [0,0,-50,124,-110],[.09,7,-58,182,-110],[.194,8,-145,-168,-153],
 [.38,8,-103,-128,-115],[.442,7,-51,-8,-80],[.488,12,0,96,-97],
 [.578,10,20,143,-151],[.68,11,34,150,-166],[.754,10,24,137,-150],[.86,7,-25,136,-138],[.958,0,-52,126,-111]];
const quick=[
 [0,0,-40,124,-110],[.12,7,-36,169,-162],[.23,8,-156,-143,-146],[.419,7,-21,31,-47],
 [.468,12,1,99,-92],[.6,13,-2,123,-124],[.74,7,-31,142,-136],[.91,0,-40,124,-110]];
const dual=[
 [0,0,-26,122,-110],[.1,7,-47,160,-132],[.2,8,-156,-131,-151],[.401,7,-35,48,-62],
 [.483,12,3,99,-90,1,154],[.575,10,36,153,-136,1,108],[.627,13,26,167,-150,1,36],
 [.653,15,68,171,-162,1,7],[.747,14,-24,122,-120,1,-34],[.809,7,-31,137,-143],[.928,0,-26,122,-110]];
const spear=[
 [0,0,-57,-100,-119],[.089,7,-48,-137,-144],[.186,8,-24,-152,-139],[.311,7,-10,-179,-150],
 [.408,10,3,149,-118],[.47,11,0,115,-104],[.591,10,4,121,-117],[.705,7,-20,168,-129],[.79,7,-40,228,-138],[.917,0,-57,-100,-119]];
const arrow=[
 [0,0,-60,83,-92],[.1,7,-28,68,-90],[.17,13,-5,56,-84],[.29,14,0,77,-90],
 [.492,14,0,77,-90],[.512,15,0,77,-90],[.653,14,2,76,-90],[.727,13,8,72,-90],[.81,7,26,78,-90],[.931,0,-60,83,-92]];
const shot=[
 [0,0,24,116,-115],[.13,7,18,91,-102],[.271,13,2,81,-85],[.361,12,0,88,-90],[.507,12,0,88,-90],
 [.529,12,-18,68,-110],[.614,13,-10,79,-106],[.729,12,-3,93,-92],[.79,7,15,106,-106],[.919,0,24,116,-115]];
const table={greatsword:great,lance:spear,katana:one,longsword:one,dagger:quick,handgun:shot,bow:arrow,dual_sword:dual};
const r=Math.PI/180;
const mod=(a,b,k)=>a+((((b-a)+540)%360)-180)*k;
export function keyframe(type,act,t,dir,cross=false){
 const front=dir==='down',back=dir==='up',side=dir==='right',f=side?2:front?3:4;
 const rows=cross?shot:table[type];
 let cel=0,angle=rows[0][f],off=side?27:front?59:-70,rest=false;
 if(act==='walk'){
    // Exactly two heel strikes in a cycle. The standing cel spreads both
    // feet and would read as a sudden stop when inserted between steps.
    const beat=Math.floor(t*6)%6;
    cel=side?[2,3,4,5,6,1][beat]:beat+1;
    angle+=Math.sin(t*6.283)*5;
 }else if(act==='sit'){
    cel=t<.12?0:t<.32?1:t<.63?2:3;
    rest=true;
 }else if(act==='fall'||act==='rise'){
    const u=act==='rise'?1-t:t;
    cel=side?(u<.1?0:u<.29?12:u<.48?13:u<.66?14:15):
     u<.076?0:u<.18?4:u<.284?5:u<.39?6:u<.47?7:u<.575?8:u<.668?9:u<.742?10:11;
    rest=!!cel;
 }else if(act==='attack'||act==='skill'){
    let i=rows.length-1;while(i>0&&rows[i][0]>t)i--;
    const here=rows[i],next=rows[i+1];
    cel=here[1];angle=here[f];
    if(next){
      const k=(t-here[0])/(next[0]-here[0]);
      const ease=k*k*(3-2*k);
      angle=mod(angle,next[f],ease*(here[1]===next[1]?1:.24));
    }
    if(type==='dual_sword'&&here[6]!=null)off=side?here[6]:front?180-here[6]:here[6]-180;
 }
 return {cel,angle:r*angle,offAngle:r*off,rest};
}
