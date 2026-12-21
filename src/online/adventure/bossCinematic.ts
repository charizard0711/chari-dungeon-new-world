import {VESPER_LAND_MS,openingPose,preloadVesperPoses,showVesperPose,VESPER_POSES} from './vesperPoses';
import type Phaser from 'phaser';
import {bossStage} from './stage';
import {terrainFrame} from './scenery';
import {actionSoundVolume,BOSS_STAB_PATH,playBossStab}from '../actionAudio';
export const BOSS_INTRO_MS=14000,SMASH_MS=3800,SMASH_IMPACT_MS=1800;
import {inSnowArena} from './snowLayout';
import {inMagmaArena} from './magmaLayout';
import {inStormArena} from './stormLayout';
import {inDarkArena} from './darkLayout';
import {isElementalFloor,inElementalArena} from './elementalLayout';
import {inSakuraArena} from './sakuraLayout';
import {BOSS_PRESENTATION_DEPTH} from './bossPresentation';
export function bossCinematicLocked(a:any,_now:number){const b=a?.snapshot?.bossEncounter;
 if(b?.phase==='cleared')return bossStage(a)&&_now<b.untilMs&&!!b.captives?.some((p:any)=>p.x===a.x&&p.y===a.y);
 return (bossStage(a)||a?.floor===2&&inSnowArena(a.x,a.y)||a?.floor===3&&inMagmaArena(a.x,a.y)||a?.floor===4&&inStormArena(a.x,a.y)||a?.floor===5&&inDarkArena(a.x,a.y)||a?.floor===6&&inSakuraArena(a.x,a.y)||isElementalFloor(a?.floor)&&inElementalArena(a.floor,a.x,a.y))&&b?.phase==='opening';}
export function preloadBossStairsArt(scene:Phaser.Scene){
 if(!scene.textures.exists('boss_stage_stairs'))scene.load.image('boss_stage_stairs','assets/terrain/boss-entrances/boss-descent.png');
}
export function preloadFracturedFloor(scene:Phaser.Scene){
 if(!scene.textures.exists('crystal_pit'))scene.load.image('crystal_pit_source','assets/online/combat-fx-v2/crystal-pit.png');
}
export function preloadBossCinematic(scene:Phaser.Scene){
 scene.load.audio('boss_sword_stab',BOSS_STAB_PATH);
 if(!scene.game.config.audio.noAudio)for(const key of ['plunge','landing']){
  if(!scene.cache.audio.exists('vesper_'+key))scene.load.audio('vesper_'+key,'assets/online/ramil-v2/'+key+'.wav');
 }
 preloadVesperPoses(scene);

}
const clamp=(n:number)=>Math.max(0,Math.min(1,n)),ease=(n:number)=>{n=clamp(n);return n*n*(3-2*n);};
function swordFX(g:Phaser.GameObjects.Graphics,t:number,x:number,y:number){
 if(t<9670||t>=12500)return;
 const hit=t-9670,glow=Math.max(0,1-hit/500)
 g.fillStyle(0x160f28,.78).fillEllipse(x,y+1,29,7)
 g.lineStyle(1.6,0xe490ff,.72+glow*.27).strokeEllipse(x,y,23,4)
 if(hit>700)return
 for(let j=0;j<10;j++){
  g.fillStyle(0xbc58ff,.09*glow).fillEllipse(x,y,100-j*9,47-j*4)
 }
 const q=hit/700
 for(let j=0;j<18;j++){
  const a=j*2.39996, r=(22+j%6*10)*(1-(1-q)**3)
  const u=x+Math.sin(a)*r,v=y+Math.cos(a)*r*.25-Math.sin(q*Math.PI)*(10+j%5*7)
  g.lineStyle(1.7,j%3?0xfce2ff:0xd27bff,1-q).lineBetween(u,v,u-10*Math.sin(a)*(1-q),v+9*(1-q))
 }
}
/** Fracture the existing map texture at its original size; no decorative slab is added. */
export function fracturedFloorTexture(scene:any,frame:number,stage=3){
 if(stage===3){if(!scene.textures.exists('crystal_pit')){const source=scene.textures.get('crystal_pit_source').getSourceImage(),canvas=document.createElement('canvas');canvas.width=canvas.height=128;canvas.getContext('2d')!.drawImage(source,0,0,128,128);scene.textures.addCanvas('crystal_pit',canvas);scene.textures.remove('crystal_pit_source');}return 'crystal_pit';}
 const key=`boss_floor_${frame}_${stage}`;if(scene.textures.exists(key))return key;
 const texture=scene.textures.get('maze_floor'),f=texture.get(frame),img=texture.getSourceImage(),c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d')!;
 g.fillStyle='#170e18';g.fillRect(0,0,128,128);const edge=[[0,0],[64,0],[128,0],[128,64],[128,128],[64,128],[0,128],[0,64],[0,0]];
 for(let i=0;i<8;i++){const a=edge[i],b=edge[i+1],angle=(i+.5)*Math.PI/4-Math.PI*.75,d=stage===1?.6:stage===2?2.4:1.5,dx=Math.cos(angle)*d,dy=Math.sin(angle)*d;g.save();g.beginPath();g.moveTo(64+dx,64+dy);g.lineTo(a[0]+dx,a[1]+dy);g.lineTo(b[0]+dx,b[1]+dy);g.closePath();g.clip();g.drawImage(img,f.cutX,f.cutY,f.cutWidth,f.cutHeight,dx,dy,128,128);g.restore();}
 for(let i=0;i<8;i++){const e=edge[i],dx=e[0]-64,dy=e[1]-64;g.beginPath();g.moveTo(64,64);g.lineTo(64+dx*.35+3,64+dy*.35-2);g.lineTo(64+dx*.7-2,64+dy*.7+2);g.lineTo(64+dx*.93,64+dy*.93);g.strokeStyle='#09060e';g.lineWidth=stage===1?2:5;g.stroke();g.strokeStyle=stage===2?'#be6ee4':'#643778';g.lineWidth=1;g.stroke();}
 g.fillStyle='#030208';g.beginPath();g.ellipse(64,64,4,13,0,0,Math.PI*2);g.fill();scene.textures.addCanvas(key,c);return key;
}
export function applyVesperGroundStab(body:Phaser.GameObjects.Image,passed:number){
 const t=passed<SMASH_IMPACT_MS?8370+passed*1300/SMASH_IMPACT_MS:9670+passed-SMASH_IMPACT_MS;
 if(body.scene.textures.exists(VESPER_POSES))showVesperPose(body,openingPose(t));
 else body.setTexture('vesper_greatsword',0).setOrigin(.5,.91).setDisplaySize(138,151);
}
export function mountBossCinematic(scene:any){
 const T=48,costume=scene.textures.exists(VESPER_POSES)?VESPER_POSES:'vesper_greatsword';
 const body=scene.add.image(0,0,costume,0).setDepth(BOSS_PRESENTATION_DEPTH).setVisible(false).setName('vesper-intro-pose'),shadow=scene.add.ellipse(0,0,92,24,0x000000,.5).setDepth(1).setVisible(false),fx=scene.add.graphics().setDepth(BOSS_PRESENTATION_DEPTH+.05);
 const rubble=new Map<string,any>();let lastStamp='';
 let plungeAt=-1,landAt=-1;
 function sound(key:string,gain:number,seek=0){
  const volume=actionSoundVolume(scene)*gain;
  if(volume&&scene.cache.audio.exists(key))scene.sound.play(key,{volume,seek});
 }
 const now=()=>(scene.packet.serverTime??Date.now())+performance.now()-(scene.packet.clockReceivedAt??performance.now());
 return {introPose:body,falling:(start:number)=>now()-start<VESPER_LAND_MS,update(canSeeBody:(x:number,y:number)=>boolean){const a=scene.packet.adventure,b=a?.snapshot.bossEncounter,stamp=now(),active=b?.phase==='opening'&&bossCinematicLocked(a,stamp);body.setVisible(active);shadow.setVisible(active);fx.clear();
  const tiles=b?.phase==='battle'||b?.phase==='opening'?a?.snapshot.brokenFloors??[]:[];const needed=new Set<string>();
  for(const p of tiles){const id=p.x+','+p.y;needed.add(id);if(!rubble.has(id))rubble.set(id,scene.add.image((p.x+.5)*T,(p.y+.5)*T,fracturedFloorTexture(scene,terrainFrame(undefined,p.x,p.y))).setDisplaySize(T,T).setDepth(-3.8));}
  if(bossStage(a)&&b?.phase==='opening'&&stamp-b.at>=9670){
   const id='50,11';needed.add(id);
   if(!rubble.has(id))rubble.set(id,scene.add.image(50.5*T,11.5*T,fracturedFloorTexture(scene,terrainFrame(undefined,50,11))).setDisplaySize(T,T).setDepth(-3.8));
  }
  for(const [id,o]of rubble)if(!needed.has(id)){o.destroy();rubble.delete(id);}
  if(!active)return;
  const t=stamp-b.at,bx=50,by=10,end=(by+1.08)*T;
  const land=VESPER_LAND_MS,age=t-land,x0=(bx+.5)*T;
  const fall=clamp((t-1830)/920),bounce=age>=0?Math.sin(Math.PI*clamp(age/360)):0;
  let x=x0,y=end-(1-fall*fall)*Math.max(520,scene.cameras.main.height*.92)+bounce*7;
  const scale=1+.12*(1-fall),opacity=clamp((fall-.12)*5);
  if(t>=0&&t<land&&plungeAt!==b.at){
   plungeAt=b.at;
   if(t<land-100)sound('vesper_plunge',.64,t/1000);
  }
  if(age>=0&&landAt!==b.at){
   landAt=b.at;
   if(age<350){scene.cameras.main.shake(380,.009);sound('vesper_landing',.96)}
  }
  if(age<0){
   const focus=ease(t/land);
   fx.lineStyle(2,0xcab3ff,.22+focus*.53).strokeEllipse(x,end,210-123*focus,76-47*focus);
   for(let i=0;i<18;i++){
    const u=i*2.4,r=42+(i%5)*17,h=(t*.24+i*37)%145;
    const xx=x+Math.sin(u)*r,yy=end+Math.cos(u)*r*.32-h;
    fx.lineStyle(1.6,0xb898ff,.75*focus).lineBetween(xx,yy,xx,yy+3+fall*19);
   }
  }else if(age<1350){
   const q=age/1350,p=1-(1-q)**4;
   for(const offset of [0,.13]){
    const a=clamp((q-offset)*1.7);
    if(a>0)fx.lineStyle(5-4*a,offset?0xc78aff:0xffefd5,(1-a)**2).strokeEllipse(x,end,80+p*410-offset*450,24+p*126-offset*140);
   }
   for(let i=0;i<44;i++){
    const u=i*2.39996,dx=Math.cos(u),dy=Math.sin(u)*.32,r=33+p*(52+i%7*19);
    const v=clamp(age/(400+i%9*68)),z=4*v*(1-v)*(17+i%6*10);
    const xx=x+dx*r,yy=end+dy*r;
    fx.fillStyle(i%2?0xf3bc9a:0x996c87,.27*(1-q)**2).fillEllipse(xx,yy-8*p,18+p*49,7+p*23);
    fx.fillStyle(i%3?0xffcba0:0xe3a5ff,.94*(1-v)).fillTriangle(xx,yy-z-6,xx-4,yy-z+3,xx+4,yy-z);
   }
   fx.fillStyle(0xffeadf,.72*(1-clamp(age/170))**2).fillEllipse(x,end-18,192,98);
  }
  if(t>=6500&&t<7500){const p=clamp((t-6500)/1000);x+=ease(p)*6;}
  if(t>=7500&&t<7720){const p=clamp((t-7500)/220);x+=6-15*(1-Math.pow(1-p,3));}
  if(t>=7720&&t<8370){x-=9*(1-ease((t-7720)/650));}
  const seen=canSeeBody(bx,by);
  const pose=openingPose(t);
  if(scene.textures.exists(VESPER_POSES))showVesperPose(body,pose,false,.4*scale);
  else body.setOrigin(.5,.91).setDisplaySize(178.5*scale,195*scale);
  swordFX(fx,t,x,end+1);
  body.setPosition(x,y).setAlpha(opacity).setVisible(seen);shadow.setPosition(x,end-4).setScale(.4+.6*ease(t/land)).setAlpha(.15+.46*ease(t/land)).setVisible(seen);
  if(t>=7440&&t<7970){const q=clamp((t-7440)/295),fade=1-clamp((t-7720)/250);for(let i=0;i<5;i++){const endAngle=.05+q*Math.PI,start=Math.max(.05,endAngle-(.35+q*1.7));fx.lineStyle(8-i*1.3,i?0xa65dff:0xf4deff,fade*(.6-i*.1));fx.beginPath();for(let n=0;n<=32;n++){const an=start+(endAngle-start)*n/32,px=(bx+.5)*T-Math.cos(an)*(117+i),py=end-70+Math.sin(an)*(40+i);if(n===0)fx.moveTo(px,py);else fx.lineTo(px,py);}fx.strokePath();}}
  const hit=t-9670;if(hit>=0&&hit<1100){const q=hit/1100;fx.lineStyle(3,0xd0a0ff,(1-q)*.8).strokeEllipse((bx+.5)*T,(by+1.1)*T,35+q*350,12+q*90);for(let i=0;i<22;i++){const an=i*2.39996,d=(30+i%5*9)*Math.min(1,hit/400),lift=Math.sin(Math.min(1,hit/800)*Math.PI)*(18+i%4*6);fx.fillStyle(0xc4a4b6,(1-q)*.7).fillTriangle((bx+.5)*T+Math.cos(an)*d,(by+1.1)*T+Math.sin(an)*d*.3-lift,(bx+.5)*T+Math.cos(an)*d+4,(by+1.1)*T+Math.sin(an)*d*.3-lift+3,(bx+.5)*T+Math.cos(an)*d+1,(by+1.1)*T+Math.sin(an)*d*.3-lift-4);}
   const stamp=b.at+':impact';if(lastStamp!==stamp){lastStamp=stamp;scene.cameras.main.shake(260,.004);if(hit<250)playBossStab(scene);}}
 },destroy(){body.destroy();shadow.destroy();fx.destroy();for(const o of rubble.values())o.destroy();}};
}
