import type Phaser from 'phaser';
import type {Dir} from '../../types';
import {prepareOutfit} from '../moonlit/paint';
import {renderActor,type Motion,type Outfit} from '../moonlit/renderer.js';
import {createCelestialAura} from '../celestialAura';
import {townWalkPose} from '../walkPose';
import type {MoonInput} from '../moonlit/look';

const loadouts = {
  ramil:{gender:'female',race:'prism',hair:'blue',armor:'weave_light_b',gloves:'gloves_weave_light_b',
    boots:'boots_weave_light_b',necklace:'n_sapphire',weapon:'w_light_longsword_b'},
  onyx:{gender:'male',race:'human',hair:'black',armor:'weave_special_sss',gloves:'gloves_weave_special_sss',
    boots:'boots_weave_special_sss',necklace:'n_wolf',weapon:'star_w_executioner_blade'},
  scarlet:{gender:'male',race:'human',hair:'black',armor:'weave_wa_sss',gloves:'gloves_weave_wa_sss',
    boots:'boots_weave_wa_sss',necklace:'n_ruby',weapon:'w_light_bow_sss'},
} satisfies Record<string,MoonInput>;
type Role=keyof typeof loadouts;
type Context=CanvasRenderingContext2D;
type Point=[number,number];

const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const TAU=Math.PI*2;

// Hood pieces register to the same face landmark as the race and helmet layers.
function hood(g:Context,role:Role,dir:Dir,head:Point){
  if(role==='ramil')return;
  const red=role==='scarlet',side=dir==='left'||dir==='right',back=dir==='up';
  const [dark,mid,light,edge]=red?['#430811','#a1121c','#ff4637','#ffbd54']:['#080912','#1c192d','#514768','#af93d3'];
  g.save();
  g.translate(...head);
  g.scale(.76,.76);
  if(dir==='left')g.scale(-1,1);
  const cloth=g.createLinearGradient(-39,-20,40,8);
  for(const [p,c] of [[0,dark],[.26,mid],[.52,light],[.74,mid],[1,dark]] as const)cloth.addColorStop(p,c);
  function path(d:string,color:string|CanvasGradient,stroke?:string,width=2){
    const p=new Path2D(d);
    g.fillStyle=color;g.fill(p);
    if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(p)}
  }
  path(side?'M-45 29 Q-40 18 -35 -19 Q-28 -51 15 -46 Q38 -39 40 -12 L41 24 L22 37 L-3 26 L-35 39 Z':
    'M0 -51 Q35 -44 35 -16 Q36 12 46 29 L26 26 L0 42 L-26 26 L-46 29 Q-36 9 -35 -16 Q-34 -43 0 -51Z',cloth,'#090617',3);
  if(back){
    path('M-35 -11 Q-20 8 0 16 Q22 6 35 -11 Q21 17 0 31 Q-22 16 -35 -11',dark);
    path('M-38 12 L0 34 L38 12 L0 40Z',edge);
    path('M0 -45 L3 -19 L0 7 L-3 -19Z',light);
  }else{
    path(side?'M11 -21 Q22 -37 38 -21 L41 12 L26 27 L14 15 L6 -1Z':
      'M-26 -9 Q-14 -26 0 -31 Q16 -25 26 -9 L20 12 L0 27 L-20 12Z','#090611',edge,3);
    path(side?'M-39 29 Q-8 10 9 -22 Q6 11 23 30 L-11 19Z':
      'M-36 22 L-28 -16 L-18 12 L0 30 L19 12 L28 -16 L37 22 L0 39Z',mid,dark);
    path(side?'M-28 -9 L-6 -33 L27 -42 L4 -42Z':'M-27 -22 Q-11 -38 0 -39 Q11 -38 27 -22 L0 -32Z',light);
    for(const s of side?[1]:[-1,1]){
      g.save();g.translate(side?26:0,0);g.scale(s,1);
      path('M4 2 L16 -3 L13 3 L6 5Z',red?'#ffbe64':'#b2eaff');g.restore();
    }
  }
  path(side?'M-22 22 L-12 13 L-7 24 L-16 33Z':'M-8 31 L0 23 L8 31 L0 42Z',red?'#ff5353':'#ac6fff','#e8bb68');
  g.restore();
}
const BODY=300,PIXELS=57.6,UNIT=PIXELS/BODY;
function paint(g:Context,role:Role,outfit:Outfit,dir:Dir,motion:Motion,phase:number,ms:number){
  const q=renderActor(g,0,0,BODY,outfit,dir,motion,phase,ms,motion==='attack');
  const head:Point=[(dir==='left'?-1:1)*q.head[0],q.head[1]];
  hood(g,role,dir,head);
  return head;
}

// Preserve the same equipped fall frame all the way from the floor to
// the shoulder. The hip rests on the shoulder, with bent knees and
// a lowered head. Each pivot is registered to the female side fall cel.
function carry(g:Context,carrier:Outfit,patient:HTMLCanvasElement,head:Point,lift:number,dir:Dir,phase:number){
  const [hx,hy]=head;
  const high=clamp((lift-.22)/.78);
  const gait=dir==='up'?Math.sin(phase*TAU):0;
  const x=-146*(1-lift)+(hx-14)*lift;
  const y=(hy+82)*lift+gait*3;
  const hipY=-64;
  // Full fall is painted with ankle, knee and hip in the same coordinate
  // system, even when the standing carrier changes facing.
  function limb(l:number,r:number){
    g.drawImage(patient,l+170,0,r-l,145,l,-122,r-l,145);
  }
  g.save();
  g.translate(x,y+hipY);
  g.rotate(-(.56+.035*gait)*high);
  g.translate(0,-hipY);
  limb(-170,5);
  g.restore();
  g.save();
  g.translate(x,y+hipY);
  g.rotate(.23*high);
  g.translate(0,-hipY);
  limb(-6,71);
  g.translate(61,-61);g.rotate((.82+.065*gait)*high);g.translate(-61,61);
  limb(56,164);
  g.restore();
  if(high>0){
    if(dir==='down')hood(g,'onyx',dir,head);
    const hand=carrier.gauntlet;
    if(hand)for(const s of [-1,1]){
      g.save();
      g.globalAlpha=clamp(high*4);
      const from:Point=[hx+s*41,hy+108],to:Point=[x+s*63,y-21];
      const len=Math.hypot(to[0]-from[0],to[1]-from[1]);
      g.translate(...from);
      g.rotate(Math.atan2(to[0]-from[0],from[1]-to[1]));
      g.scale(s,1);
      const sleeve=g.createLinearGradient(-16,0,16,0);
      sleeve.addColorStop(0,'#231533');sleeve.addColorStop(.45,'#765293');sleeve.addColorStop(1,'#170f21');
      g.fillStyle=sleeve;g.beginPath();g.roundRect(-15,-len,30,len+10,11);g.fill();
      g.drawImage(hand,-15,-len-20,30,54);g.restore();
    }
  }
}
let serial=0;
export async function createRamilCast(scene:Phaser.Scene){
  const [ramil,onyx,scarlet]=await Promise.all([prepareOutfit(loadouts.ramil),prepareOutfit(loadouts.onyx),prepareOutfit(loadouts.scarlet)]);
  if(!scene.sys.isActive())throw Error('The rehearsal scene closed');
  const cast={ramil,onyx,scarlet};
  const patient=document.createElement('canvas');
  patient.width=340;patient.height=145;
  renderActor(patient.getContext('2d')!,170,122,300,ramil,'right','fall',1,0,false);
  const buffer=document.createElement('canvas');
  buffer.width=480;buffer.height=504;
  const pass=buffer.getContext('2d')!;
  // Keep the passenger and supporting arms together behind the cloak on the stairs.
  const farSide=document.createElement('canvas');
  farSide.width=buffer.width;farSide.height=buffer.height;
  const far=farSide.getContext('2d')!;
  const freeHands={...onyx,held:null};
  function actor(role:Role){
    const suit=cast[role];
    const key='ramil-cast-'+(++serial);
    const texture=scene.textures.createCanvas(key,160,168)!;
    const image=scene.add.image(0,0,key).setName('story-'+role).setOrigin(.5,408/504).setScale(3*UNIT).setVisible(false);
    const shadow=scene.add.ellipse(0,0,25,7,0x000000,.24).setVisible(false);
    const aura=suit.auraColor?createCelestialAura(scene):null;
    let removed=false;
    function destroy(){
      if(removed)return;
      removed=true;
      scene.events.off('shutdown',destroy);
      aura?.destroy();image.destroy();shadow.destroy();scene.textures.remove(key);
    }
    scene.events.once('shutdown',destroy);
    let last='';
    function hide(){image.setVisible(false);shadow.setVisible(false);aura?.hide()}
    function pose(x:number,y:number,dir:Dir,motion:Motion,phase:number,time:number,alpha=1,sink=0,lift?:number){
      const walk=motion==='walk',ms=time*1000;
      const progress=walk?townWalkPose(phase,1,dir).phase:clamp(phase);
      const frame=[dir,motion,Math.floor(progress*(walk?6:30)),lift===undefined?'':Math.round(lift*45),suit.weapon.grade==='SSS'||suit.mantleGrade?Math.floor(ms/80):0].join('|');
      if(last!==frame){
        last=frame;
        const g=pass;
        g.clearRect(0,0,480,504);g.save();g.translate(240,408);
        const head=paint(g,role,role==='onyx'&&(lift!==undefined||motion==='sit')?freeHands:suit,dir,motion,progress,ms);
        if(lift!==undefined&&dir==='up'){
          far.clearRect(0,0,farSide.width,farSide.height);
          far.save();far.translate(240,408);
          carry(far,freeHands,patient,head,lift,dir,progress);
          far.restore();
          g.globalCompositeOperation='destination-over';
          g.drawImage(farSide,-240,-408);
        }else if(lift!==undefined)carry(g,freeHands,patient,head,lift,dir,progress);
        g.restore();
        const out=texture.context;
        out.clearRect(0,0,160,168);
        out.imageSmoothingEnabled=true;out.imageSmoothingQuality='high';
        out.drawImage(buffer,0,0,160,168);texture.refresh();
      }
      const depth=Math.max(7.6,y/48-.33); // Keep the actors above the stair tile until the descent crop.
      shadow.setVisible(true).setPosition(x,y+1).setDepth(depth-.05).setAlpha(.24*alpha);
      image.setVisible(true).setPosition(x,y).setDepth(depth).setAlpha(alpha).setScale(3*UNIT*(1-.26*sink));
      if(sink>0)image.setCrop(0,0,160,Math.round(136-105*sink));else image.setCrop();
      if(suit.auraColor)aura?.update(suit.auraColor,x,y,depth,ms,alpha>.52&&lift===undefined&&motion!=='sit');
      return image;
    }
    return {pose,hide,destroy};
  }
  function portrait(role:Role,canvas:HTMLCanvasElement){
    const g=canvas.getContext('2d')!;
    g.clearRect(0,0,canvas.width,canvas.height);g.save();
    g.translate(canvas.width/2,329);
    paint(g,role,cast[role],'down','idle',0,0);
    g.restore();
  }
  return {ramil:actor('ramil'),onyx:actor('onyx'),scarlet:actor('scarlet'),portrait};
}
