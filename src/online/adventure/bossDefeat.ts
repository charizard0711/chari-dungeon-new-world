import {BOSS_ASCENT_MS,defeatedBoss} from './stage';

const ART='online_boss_kneel';
const KNEEL_MS=850;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const ease=(n:number)=>{const p=clamp(n);return p*p*(3-2*p);};

export function preloadBossDefeat(scene:any){
 if(!scene.textures.exists(ART))scene.load.spritesheet(ART,'assets/online/snow-floor-polish-v1/boss-kneel.png',{frameWidth:192,frameHeight:192});
 if(!scene.cache.audio.exists('boss_last_groan'))scene.load.audio('boss_last_groan','assets/online/action-audio-v1/boss-last-groan.wav');
}

export function mountBossDefeat(scene:any,bossId:string,winter:boolean,onDefeat:()=>void){
 const sprite=scene.add.image(0,0,ART,winter?1:0).setOrigin(.5,187/192).setDepth(105).setVisible(false).setName('boss-defeat-pose');
 const glow=scene.add.graphics().setDepth(104).setVisible(false);
 let clearAt:number|undefined,start:number|undefined,completed=false;
 let focusFrom:{x:number;y:number}|undefined;
 const stop=()=>{
  if(sprite.visible){sprite.setVisible(false);glow.setVisible(false).clear();}
  if(focusFrom){
   focusFrom=undefined;
   const actor=scene.actors.get(scene.packet.active?.id);
   if(actor)scene.cameraFollow?.follow(actor.anchor);
  }
 };
 return {
  update(inArena:boolean,serverNow:number){
   const snapshot=scene.packet.adventure?.snapshot,boss=defeatedBoss(snapshot,bossId);
   const stamp=snapshot?.bossEncounter?.at;
   if(!boss||stamp===undefined||!inArena){
    if(start!==undefined)completed=true;
    stop();return false;
   }
   if(stamp!==clearAt){clearAt=stamp;start=undefined;completed=false;}
   if(completed||start===undefined&&serverNow-stamp>=BOSS_ASCENT_MS){stop();return false;}
   const time:number=scene.time.now;
   // Combat RPCs arrive before the final swing/projectile reaches the boss.
   if(start===undefined&&time<(scene.combatImpactUntil??0))return true;
   if(start===undefined){
    start=time;
    onDefeat();
   }
   const age=time-start;
   if(age>=BOSS_ASCENT_MS){completed=true;stop();return false;}
   const rise=ease((age-KNEEL_MS)/1650),fade=ease((age-1360)/1570);
   const x=(boss.x+.5)*48,y=(boss.y+.94)*48;
   const settle=1-ease(age/190),bodySize=winter?142:153;
   sprite.setVisible(true).setPosition(x,y-rise*112)
    .setDisplaySize(bodySize*(1+settle*.07),bodySize*(1+settle*.15)).setAlpha(1-fade);
   if(age<KNEEL_MS)sprite.clearTint();
   else sprite.setTintFill(winter?0xc3f5ff:0xffedfa);
   const camera=scene.cameras.main;
   if(!focusFrom){
    focusFrom={x:camera.midPoint.x,y:camera.midPoint.y};
    scene.cameraFollow?.stop();
   }
   const focus=ease(age/500);
   camera.centerOn(focusFrom.x+(x-focusFrom.x)*focus,focusFrom.y+(y-58-50*rise-focusFrom.y)*focus);
   glow.setVisible(true).clear().fillStyle(0x040709,.37*(1-rise)).fillEllipse(x,y-2,116,23);
   const light=ease((age-KNEEL_MS+180)/430)*(1-fade);
   if(light>0){
    const color=winter?0xa1efff:0xd5a8ff;
    glow.fillStyle(color,.22*light).fillEllipse(x,y-45-93*rise,91,122+rise*59);
    glow.lineStyle(2,color,.8*light).strokeEllipse(x,y-3,94+rise*42,27+rise*8);
    for(let i=0;i<12;i++){
     const lift=(age*.0007+i/12)%1;
     glow.fillStyle(color,Math.sin(lift*Math.PI)*light).fillCircle(
      x+Math.cos(i*2.4+lift*2)*(14+i%5*6),y-7-lift*154,1.4+i%3*.45);
    }
   }
   return true;
  },
  destroy(){stop();sprite.destroy();glow.destroy();}
 };
}
