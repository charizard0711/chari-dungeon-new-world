import type Phaser from 'phaser';
import {paintGreatsword,openingPose,stabPose,VESPER_STAB_MS} from './vesperGreatsword';
import {bossStage} from './stage';
import {terrainFrame} from './scenery';
import {BOSS_STAB_PATH,playBossStab}from '../actionAudio';
export const BOSS_INTRO_MS=14000,SMASH_MS=3800,SMASH_IMPACT_MS=VESPER_STAB_MS;
import {inSnowArena} from './snowLayout';
import {inMagmaArena} from './magmaLayout';
import {inStormArena} from './stormLayout';
import {inDarkArena} from './darkLayout';
import {isElementalFloor,inElementalArena} from './elementalLayout';
import {inSakuraArena} from './sakuraLayout';
import {BOSS_PRESENTATION_DEPTH} from './bossPresentation';
export function bossCinematicLocked(a:any,_now:number){const b=a?.snapshot?.bossEncounter;return (bossStage(a)||a?.floor===2&&inSnowArena(a.x,a.y)||a?.floor===3&&inMagmaArena(a.x,a.y)||a?.floor===4&&inStormArena(a.x,a.y)||a?.floor===5&&inDarkArena(a.x,a.y)||a?.floor===6&&inSakuraArena(a.x,a.y)||isElementalFloor(a?.floor)&&inElementalArena(a.floor,a.x,a.y))&&b?.phase==='opening';}
export function preloadBossStairsArt(scene:Phaser.Scene){
 if(!scene.textures.exists('boss_stage_stairs'))scene.load.image('boss_stage_stairs','assets/terrain/boss-entrances/boss-descent.png');
}
export function preloadFracturedFloor(scene:Phaser.Scene){
 if(!scene.textures.exists('crystal_pit'))scene.load.image('crystal_pit_source','assets/online/combat-fx-v2/crystal-pit.png');
}
export function preloadBossCinematic(scene:Phaser.Scene){
 scene.load.audio('boss_sword_stab',BOSS_STAB_PATH);
}
const clamp=(n:number)=>Math.max(0,Math.min(1,n)),ease=(n:number)=>{n=clamp(n);return n*n*(3-2*n);};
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
export function applyVesperGroundStab(body:any,passed:number){
 if(!paintGreatsword(body,stabPose(passed)))body.setTexture('vesper_greatsword',passed<SMASH_IMPACT_MS?8:12).setOrigin(.5,.91).setDisplaySize(138,151);
}
export function mountBossCinematic(scene:any){
 const T=48,costume='vesper_greatsword';
 const body=scene.add.image(0,0,costume,0).setDepth(BOSS_PRESENTATION_DEPTH).setVisible(false).setName('vesper-intro-pose'),shadow=scene.add.ellipse(0,0,92,24,0x000000,.5).setDepth(1).setVisible(false),fx=scene.add.graphics().setDepth(45);
 const rubble=new Map<string,any>();let lastStamp='';
 const doorwayShape=scene.make.graphics({add:false});
 doorwayShape.fillStyle(0xffffff).fillRect(49.5*T,3.45*T,2.0*T,2.56*T).fillRect(40*T,6*T,20*T,18*T);
 const doorwayMask=doorwayShape.createGeometryMask();
 const now=()=>(scene.packet.serverTime??Date.now())+performance.now()-(scene.packet.clockReceivedAt??performance.now());
 return {introPose:body,update(canSeeBody:(x:number,y:number)=>boolean){const a=scene.packet.adventure,b=a?.snapshot.bossEncounter,stamp=now(),active=bossCinematicLocked(a,stamp);body.setVisible(active);shadow.setVisible(active);fx.clear();
  const tiles=a?.snapshot.brokenFloors??[];const needed=new Set<string>();
  for(const p of tiles){const id=p.x+','+p.y;needed.add(id);if(!rubble.has(id))rubble.set(id,scene.add.image((p.x+.5)*T,(p.y+.5)*T,fracturedFloorTexture(scene,terrainFrame(undefined,p.x,p.y))).setDisplaySize(T,T).setDepth(-3.8));}
  if(bossStage(a)&&b?.phase==='opening'&&stamp-b.at>=9670){
   const id='50,11';needed.add(id);
   if(!rubble.has(id))rubble.set(id,scene.add.image(50.5*T,11.5*T,fracturedFloorTexture(scene,terrainFrame(undefined,50,11))).setDisplaySize(T,T).setDepth(-3.8));
  }
  for(const [id,o]of rubble)if(!needed.has(id)){o.destroy();rubble.delete(id);}
  if(!active){body.clearMask(false);return;}
  const t=stamp-b.at,bx=50,by=10,end=(by+1.08)*T;
  const x=(bx+.5)*T,y=(4.9+(end/T-4.9)*ease((t-450)/5850))*T;
  const scale=.49+.51*ease((t-650)/2800),opacity=ease((t-350)/1050);
  if(y<7.3*T)body.setMask(doorwayMask);else body.clearMask(false);
  const seen=canSeeBody(Math.floor(x/T),Math.floor(y/T));
  if(!paintGreatsword(body,openingPose(t),scale*1.18))body.setOrigin(.5,.91).setDisplaySize(178.5*scale,195*scale);
  body.setPosition(x,y).setAlpha(opacity).setVisible(seen);shadow.setPosition(x,y-4).setScale(scale).setAlpha(y>5.85*T?.45*opacity:0).setVisible(seen);
  const hit=t-9670;if(hit>=0&&hit<1100){const q=hit/1100;fx.lineStyle(3,0xd0a0ff,(1-q)*.8).strokeEllipse((bx+.5)*T,(by+1.5)*T,35+q*350,12+q*90);for(let i=0;i<22;i++){const an=i*2.39996,d=(30+i%5*9)*Math.min(1,hit/400),lift=Math.sin(Math.min(1,hit/800)*Math.PI)*(18+i%4*6);fx.fillStyle(0xc4a4b6,(1-q)*.7).fillTriangle((bx+.5)*T+Math.cos(an)*d,(by+1.5)*T+Math.sin(an)*d*.3-lift,(bx+.5)*T+Math.cos(an)*d+4,(by+1.5)*T+Math.sin(an)*d*.3-lift+3,(bx+.5)*T+Math.cos(an)*d+1,(by+1.5)*T+Math.sin(an)*d*.3-lift-4);}
   const stamp=b.at+':impact';if(lastStamp!==stamp){lastStamp=stamp;scene.cameras.main.shake(260,.004);if(hit<250)playBossStab(scene);}}
 },destroy(){body.clearMask(false);doorwayMask.destroy();doorwayShape.destroy();body.destroy();shadow.destroy();fx.destroy();for(const o of rubble.values())o.destroy();}};
}
