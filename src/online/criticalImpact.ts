import type Phaser from 'phaser';
import {actionSoundVolume} from './actionAudio';
import {combatPointVisible} from './combatFeedback';

const ART='online-critical-flare';
const CUE='online-critical-hit';
const FRAMES=20;
const MAX_BURSTS=8;
const DURATION=950;
const clamp=(value:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,value));

export function preloadCriticalImpact(scene:Phaser.Scene){
  if(!scene.textures.exists(ART))scene.load.image(ART,'assets/online/critical-v1/flare.webp');
  if(!scene.game.config.audio.noAudio&&!scene.cache.audio.exists(CUE)){
    scene.load.audio(CUE,'assets/online/se-v1/critical/crystal-break.wav');
  }
}

/** See scripts/build-critical-impact.mjs. The lettering is baked too, so no hit uploads a new canvas. */
function registerFrames(scene:Phaser.Scene){
  const atlas=scene.textures.get(ART);
  if(atlas.has('critical'))return;
  for(let i=0;i<FRAMES;i++)atlas.add(i,0,i%5*160,Math.floor(i/5)*160,160,160);
  for(let i=0;i<10;i++)atlas.add('digit'+i,0,i*64,640,64,84);
  atlas.add('critical',0,640,640,160,46);
}

function createBurst(scene:Phaser.Scene){
  const flare=scene.add.image(0,0,ART,0).setDepth(121).setName('critical-flare');
  const title=scene.add.image(0,-23,ART,'critical').setScale(.53);
  const label=scene.add.container(0,0,[title]).setDepth(128).setName('critical-number').setAngle(-4);
  return {flare,label,digits:[] as Phaser.GameObjects.Image[],at:0,x:0,y:0,width:0,drift:0,active:false};
}

type Burst=ReturnType<typeof createBurst>;

export function mountCriticalImpact(scene:Phaser.Scene){
  const pool:Burst[]=[];
  const quiet=typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastCue=-Infinity,serial=0,listening=false,disposed=false;
  if(scene.textures.exists(ART))registerFrames(scene);

  function position(b:Burst,elapsed:number){
    const progress=clamp(elapsed/DURATION,0,1);
    if(progress>=1 || !combatPointVisible(scene,b.x,b.y,72)){
      b.active=false;
      b.flare.setVisible(false);
      b.label.setVisible(false);
      return;
    }
    const frame=Math.floor(progress*DURATION/23);
    const shine=frame<FRAMES;
    b.flare.setVisible(shine);
    if(shine)b.flare.setFrame(quiet ? 6 : frame).setAlpha(quiet ? .52*(1-frame/FRAMES) : 1);
    const rise=1-(1-progress)**3;
    const scale=quiet ? 1 : progress<.095
      ? .62+.56*(1-(1-progress/.095)**2)
      : 1+.18*Math.exp(-22*(progress-.095));
    const v=scene.cameras.main.worldView;
    const pad=b.width*scale;
    let x=b.x+b.drift*rise, y=b.y-(quiet?53:31+42*rise);
    if(v.width>pad*2)x=clamp(x,v.left+pad,v.right-pad);
    if(v.height>95)y=clamp(y,v.top+42*scale,v.bottom-28*scale);
    b.label.setPosition(x,y).setScale(scale).setAlpha(Math.min(1,(1-progress)*3.4));
  }

  function update(now:number){
    let pending=false;
    for(const b of pool)if(b.active){
      position(b,now-b.at);
      pending ||= b.active;
    }
    if(!pending){
      scene.events.off('update',update);
      listening=false;
    }
  }

  function hit(amount:number,x:number,y:number,audible=true){
    if(disposed||amount<=0||!Number.isSafeInteger(amount)||!combatPointVisible(scene,x,y,16))return false;
    const now=scene.time.now;
    if(audible&&now-lastCue>=90){
      const volume=actionSoundVolume(scene);
      if(volume>0&&scene.cache.audio.exists(CUE)){
        scene.sound.play(CUE,{volume:volume*.86});
        lastCue=now;
      }
    }
    if(!scene.textures.exists(ART))return false;
    let b=pool.find(item=>!item.active);
    if(!b&&pool.length<MAX_BURSTS){
      b=createBurst(scene);
      pool.push(b);
    }
    b??=pool.reduce((first,item)=>item.at<first.at?item:first);
    const crowd=pool.some(other=>other.active&&Math.abs(other.x-x)<58&&Math.abs(other.y-y)<46);
    b.active=true;
    b.at=now;b.x=x;b.y=y;
    b.drift=quiet?0:((serial++%2)?1:-1)*(crowd?37:9);
    const digits=String(Math.round(amount));
    b.width=Math.max(48,digits.length*11+9);
    while(b.digits.length<digits.length){
      const digit=scene.add.image(0,0,ART,'digit0').setScale(.5);
      b.digits.push(digit);
      b.label.add(digit);
    }
    b.digits.forEach((digit,i)=>{
      digit.setVisible(i<digits.length);
      if(i<digits.length)digit.setFrame('digit'+digits[i]).setX((i-(digits.length-1)/2)*22);
    });
    b.flare.setPosition(x,y).setAngle(quiet?0:((serial%3)-1)*9);
    b.label.setVisible(true);
    position(b,0);
    if(!listening){
      scene.events.on('update',update);
      listening=true;
    }
    return true;
  }

  function destroy(){
    if(disposed)return;
    disposed=true;
    scene.events.off('update',update);
    for(const b of pool){b.flare.destroy();b.label.destroy();}
    pool.length=0;
  }
  return {hit,destroy};
}
