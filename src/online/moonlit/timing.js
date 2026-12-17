// Keyed full-body drawings. Profile and front views share cel timing.
// [start, cel, profile angle, front angle, optional second blade angle]
const great=[
 [0,0,-47,126],[.066,7,-51,157],[.14,8,-150,-159],[.265,9,-189,-21],
 [.407,9,-163,-15],[.455,7,-54,29],[.494,10,11,119],[.56,11,24,144],
 [.715,10,23,141],[.84,7,-21,140],[.949,0,-48,127]];
const one=[
 [0,0,-50,124],[.09,7,-58,182],[.194,8,-145,-168],
 [.38,8,-103,-128],[.442,7,-51,-8],[.488,12,0,96],
 [.578,10,20,143],[.68,11,34,150],[.754,10,24,137],[.86,7,-25,136],[.958,0,-52,126]];
const quick=[
 [0,0,-40,124],[.12,7,-36,169],[.23,8,-156,-143],[.419,7,-21,31],
 [.468,12,1,99],[.6,13,-2,123],[.74,7,-31,142],[.91,0,-40,124]];
const dual=[
 [0,0,-26,122],[.1,7,-47,160],[.2,8,-156,-131],[.401,7,-35,48],
 [.483,12,3,99,154],[.575,10,36,153,108],[.627,13,26,167,36],
 [.653,15,68,171,7],[.747,14,-24,122,-34],[.809,7,-31,137],[.928,0,-26,122]];
const spear=[
 [0,0,-57,-100],[.089,7,-48,-137],[.186,8,-24,-152],[.311,7,-10,-179],
 [.408,10,3,149],[.47,11,0,115],[.591,10,4,121],[.705,7,-20,168],[.79,7,-40,228],[.917,0,-57,-100]];
const arrow=[
 [0,0,-60,83],[.1,7,-28,68],[.17,13,-5,56],[.29,14,0,77],
 [.492,14,0,77],[.512,15,0,77],[.653,14,2,76],[.727,13,8,72],[.81,7,26,78],[.931,0,-60,83]];
const shot=[
 [0,0,24,116],[.13,7,18,91],[.271,13,2,81],[.361,12,0,88],[.507,12,0,88],
 [.529,12,-18,68],[.614,13,-10,79],[.729,12,-3,93],[.79,7,15,106],[.919,0,24,116]];
const table={greatsword:great,lance:spear,katana:one,longsword:one,dagger:quick,handgun:shot,bow:arrow,dual_sword:dual};

// Rear view uses the visible left fist throughout. Cel 14 brings it up by
// the shoulder, 9 brings both hands overhead, and 10/11 follow through.
// Angles are in screen space. Contact is at .51, then .668 for the off hand.
const northCut=[
 [0,0,-110],[.09,7,-117],[.21,12,-129],[.32,13,-93],[.417,14,-35],
 [.469,9,-61],[.51,9,-85],[.558,14,-121],[.595,10,-143],[.694,11,-156],[.816,7,-136],[.946,0,-110]];
const northShot=[
 [0,0,-115],[.12,7,-106],[.225,13,-99],[.293,14,-94],[.365,9,-90],[.51,9,-90],
 [.565,9,-107],[.662,9,-90],[.693,14,-93],[.76,13,-95],[.827,7,-105],[.929,0,-115]];
const north={
 katana:northCut,longsword:northCut,handgun:northShot,
 greatsword:[
  [0,0,-115],[.066,7,-133],[.14,13,-114],[.222,14,-79],[.319,9,-13],
  [.41,9,-22],[.51,9,-88],[.55,14,-116],[.585,10,-134],[.663,11,-156],[.756,10,-146],[.845,7,-128],[.949,0,-115]],
 dagger:[
  [0,0,-110],[.1,7,-136],[.237,12,-117],[.345,13,-94],[.439,14,-61],
  [.478,9,-73],[.51,9,-85],[.559,14,-109],[.601,10,-126],[.693,11,-144],[.776,7,-137],[.91,0,-110]],
 lance:[
  [0,0,-119],[.089,7,-136],[.205,12,-115],[.338,13,-95],[.407,14,-84],[.469,9,-88],
  [.592,9,-88],[.647,14,-85],[.708,13,-93],[.799,7,-112],[.917,0,-119]],
 dual_sword:[
  [0,0,-110,-70],[.1,7,-134,-51],[.23,12,-119,-46],[.35,13,-86,-34],
  [.43,14,-44,-29],[.51,14,-74,-43],[.575,15,-138,-56],[.621,12,-137,-71],[.668,8,-133,-103],
  [.754,13,-123,-127],[.831,7,-115,-81],[.928,0,-110,-70]],
 bow:[
  [0,0,-92],[.095,7,-95],[.175,13,-94],[.237,14,-92],[.28,9,-90],
  [.51,9,-90],[.649,9,-90],[.726,14,-90],[.807,13,-90],[.86,7,-92],[.931,0,-92]],
};
const r=Math.PI/180;
const mod=(a,b,k)=>a+((((b-a)+540)%360)-180)*k;
export function keyframe(type,act,t,dir,cross=false,guard=false){
 if(type==='twin_daggers')type='dual_sword';
 const back=dir==='up',side=dir==='right',f=back||side?2:3;
 const rows=back?(cross?northShot:north[type]):(cross?shot:table[type]);
 let cel=0,angle=rows[0][f],off=side?27:back?-70:59,rest=false;
 if(act==='chant'){
    // Lift the hands together and hold above the head until teleport.
    cel=t<.1?0:t<.22?7:t<.34?14:9;
 }else if(act==='walk'){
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
    const k=next?(t-here[0])/(next[0]-here[0]):0;
    const ease=k*k*(3-2*k);
    if(next)angle=mod(angle,next[f],ease*(back||cel===next[1]?1:.24));
    if(back){
      // With a shield the right hand must stay out of the two-hand poses.
      // Use the shoulder-high strike and its one-handed recovery instead.
      if(guard){
        if(cel===9)cel=14;
        else if(cel===10)cel=15;
        else if(cel===11)cel=13;
      }else if(cel===13 && type!=='dual_sword'){
        // Keep the empty balancing arm close to the torso.
        cel=12;
      }
      if(here[3]!=null)off=mod(here[3],next?.[3]??here[3],ease);
    }else if(here[4]!=null)off=side?here[4]:180-here[4];
 }
 return {cel,angle:r*angle,offAngle:r*off,rest};
}
