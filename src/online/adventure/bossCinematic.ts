import frames from '../../bossIntroFrames.json';
import {BOSS_ASCENT_MS,bossStage} from './stage';
import {VESPER_ART} from './vesperArt';
import {terrainFrame} from './scenery';
import {BOSS_STAB_PATH,actionSoundVolume,playBossStab}from '../actionAudio';
export const BOSS_INTRO_MS=14000,SMASH_MS=3800,SMASH_IMPACT_MS=1800;
import {inSnowArena} from './snowLayout';
export function bossCinematicLocked(a:any,_now:number){const b=a?.snapshot?.bossEncounter;return (bossStage(a)||a?.floor===2&&inSnowArena(a.x,a.y))&&b?.phase==='opening';}
export function preloadBossCinematic(scene:any){if(!scene.textures.exists('crystal_pit'))scene.load.image('crystal_pit_source','assets/online/combat-fx-v2/crystal-pit.png');scene.load.audio('boss_sword_stab',BOSS_STAB_PATH);scene.load.audio('boss_last_groan','assets/online/action-audio-v1/boss-last-groan.wav');if(!scene.textures.exists('boss_stage_stairs'))scene.load.image('boss_stage_stairs','assets/terrain/boss-entrances/boss-descent.png');for(const key of ['walk','attack'])if(!scene.textures.exists('boss_intro_'+key))scene.load.image('boss_intro_'+key,`assets/online/boss-intro-demo-v2/${key}.png`);}
const clamp=(n:number)=>Math.max(0,Math.min(1,n)),ease=(n:number)=>{n=clamp(n);return n*n*(3-2*n);};
const poses=[...frames.walk,...frames.attack];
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
 const index=passed<1050?18+Math.min(2,Math.floor(passed/350)):passed<1800?21+Math.min(1,Math.floor((passed-1050)/375)):23;
 const p=poses[index];body.setTexture('boss_intro_attack',index-8).setOrigin(p.ax,p.ay).setDisplaySize(151,151*p.h/p.w);
}
export function mountBossCinematic(scene:any){
 const T=48;for(const [name,list]of Object.entries(frames)){const tex=scene.textures.get('boss_intro_'+name);if(!tex.has(0))for(const [i,f]of list.entries())tex.add(i,0,f.x,f.y,f.w,f.h);}
 const body=scene.add.image(0,0,'boss_intro_walk',0).setDepth(40).setVisible(false),shadow=scene.add.ellipse(0,0,92,24,0x000000,.5).setDepth(1).setVisible(false),fx=scene.add.graphics().setDepth(45),bars=scene.add.graphics().setScrollFactor(0).setDepth(2200),label=scene.add.text(0,0,'',{fontFamily:'Meiryo',fontSize:'20px',color:'#f2e2ff',stroke:'#110a20',strokeThickness:4}).setScrollFactor(0).setDepth(2201).setOrigin(.5);
 const rubble=new Map<string,any>();let following=false,lastStamp='',ascentSoundAt=-1;
 let ascentCamera:{x:number;y:number}|undefined;
 const doorwayShape=scene.make.graphics({add:false});
 doorwayShape.fillStyle(0xffffff).fillRect(49.5*T,3.45*T,2.0*T,2.56*T).fillRect(40*T,6*T,20*T,18*T);
 const doorwayMask=doorwayShape.createGeometryMask();
 const spirit=scene.add.image(0,0,VESPER_ART,0).setOrigin(.5,.9).setDepth(105).setVisible(false);
 const glow=scene.add.graphics().setDepth(104);
 function drawAscent(a:any,b:any,stamp:number){
  const age=stamp-(b?.at??0),enemy=a?.snapshot?.enemies?.find((e:any)=>e.id==='vesper');
  const visible=bossStage(a)&&b?.phase==='cleared'&&enemy&&age>=0&&age<BOSS_ASCENT_MS;
  spirit.setVisible(!!visible);glow.clear();
  if(!visible){
   if(ascentCamera){ascentCamera=undefined;const actor=scene.actors.get(scene.packet.active?.id);if(actor)scene.cameraFollow?.follow(actor.anchor);}
   return false;
  }
  if(ascentSoundAt!==b.at){
   ascentSoundAt=b.at;
   const volume=actionSoundVolume(scene);
   if(age<650&&volume>0&&scene.cache.audio.exists('boss_last_groan'))scene.sound.play('boss_last_groan',{volume:.85*volume});
  }
  const fade=ease((age-1050)/1300),rise=ease((age-530)/1780);
  const x=(enemy.x+.5)*T,y=(enemy.y+.94)*T;
  const camera=scene.cameras.main;
  ascentCamera??={x:camera.midPoint.x,y:camera.midPoint.y};
  scene.cameraFollow?.stop();
  const focus=ease(age/450);
  camera.centerOn(ascentCamera.x+(x-ascentCamera.x)*focus,ascentCamera.y+(y-91-53*rise-ascentCamera.y)*focus);
  const direction=({down:0,left:1,right:2,up:3} as Record<string,number>)[enemy.dir]??0;
  spirit.setFrame(direction).setPosition(x+Math.sin(age*.075)*4*(1-ease(age/620)),y-104*rise)
   .setDisplaySize(138*(1+rise*.07),151*(1+rise*.07)).setAlpha(1-fade);
  if(age<450)spirit.clearTint();else spirit.setTintFill(age<800?0xd5abff:0xfff4dc);
  glow.fillStyle(0xc083ff,.16*(1-fade)).fillEllipse(x,y-5,120-36*rise,33);
  const flash=ease((age-260)/380)*(1-fade);
  glow.fillStyle(0xf1bcff,.2*flash).fillEllipse(x,y-40-77*rise,92,164*(.7+rise*.6));
  glow.lineStyle(2,0xffdfa3,.6*flash).strokeEllipse(x,y-3,87+29*rise,24+8*rise);
  for(let i=0;i<18;i++){
   const lift=((age*.00072+i/18)%1);
   glow.fillStyle(i%3?0xf4b4ff:0xffeed1,Math.sin(lift*Math.PI)*flash).fillCircle(x+Math.cos(i*2.399+lift*2)*(12+i%6*4),y-8-lift*183,1.3+i%3*.48);
  }
  return true;
 }
 const now=()=>(scene.packet.serverTime??Date.now())+performance.now()-(scene.packet.clockReceivedAt??performance.now());
 return {update(){const a=scene.packet.adventure,b=a?.snapshot.bossEncounter,stamp=now(),active=bossCinematicLocked(a,stamp),ascending=drawAscent(a,b,stamp);scene.bossCinematicActive=active;body.setVisible(active);shadow.setVisible(active);fx.clear();bars.clear();label.setVisible(active);
  const tiles=a?.snapshot.brokenFloors??[];const needed=new Set<string>();
  for(const p of tiles){const id=p.x+','+p.y;needed.add(id);if(!rubble.has(id))rubble.set(id,scene.add.image((p.x+.5)*T,(p.y+.5)*T,fracturedFloorTexture(scene,terrainFrame(undefined,p.x,p.y))).setDisplaySize(T,T).setDepth(-3.8));}
  if(bossStage(a)&&b?.phase==='opening'&&stamp-b.at>=9670){
   const id='50,11';needed.add(id);
   if(!rubble.has(id))rubble.set(id,scene.add.image(50.5*T,11.5*T,fracturedFloorTexture(scene,terrainFrame(undefined,50,11))).setDisplaySize(T,T).setDepth(-3.8));
  }
  for(const [id,o]of rubble)if(!needed.has(id)){o.destroy();rubble.delete(id);}
  if(!active){body.clearMask(false);if(following){following=false;const actor=scene.actors.get(scene.packet.active?.id);if(actor&&!ascending)scene.cameraFollow?.follow(actor.anchor);}return;}
  if(scene.hud?.overlayMode==='inbox')scene.hud.inboxUI?.close();
  if(scene.hud?.overlayMode&&scene.hud.overlayMode!=='none')scene.hud.setOverlay('none');
  scene.stopClickPath();scene.clearMoveInput();scene.moveQueue.length=0;
  const intro=b.phase==='opening',smash=b.smash,passed=now()-(intro?b.at:smash.at),t=intro?passed:passed<1800?8370+passed*1300/1800:9670+(passed-1800),bx=intro?50:smash.x,by=intro?10:smash.y,end=(by+1.08)*T;
  let f=8,x=(bx+.5)*T,y=end,scale=1,opacity=1;
  if(intro&&t<6300){
   const emergence=ease((t-650)/2800),step=Math.max(0,(t-650)/1100),foot=step%1,num=Math.floor(step);
   y=(4.9+(end/T-4.9)*ease((t-450)/5850))*T;
   scale=.49+.51*emergence;opacity=ease((t-350)/1050);
   f=(num%2)*4+(foot<.25?0:foot<.5?1:foot<.75?2:3);
   x+=Math.sin(foot*Math.PI)*(num%2?1:-1)*emergence;
  }
  if(t>=6500&&t<7500){const p=clamp((t-6500)/1000);f=[8,9,16,15][p<.18?0:p<.44?1:p<.7?2:3];x+=ease(p)*6;}
  if(t>=7500&&t<7720){const p=clamp((t-7500)/220);f=[10,13,12,11][Math.min(3,Math.floor(p*4))];x+=6-15*(1-Math.pow(1-p,3));}
  if(t>=7720&&t<8370){f=[14,17][Math.min(1,Math.floor((t-7720)/650*2))];x-=9*(1-ease((t-7720)/650));}
  if(t>=8370&&t<9420){f=18+Math.min(2,Math.floor((t-8370)/1050*3));y-=4*ease((t-8370)/1050);}
  if(t>=9420&&t<9670){f=21+Math.min(1,Math.floor((t-9420)/250*2));y-=7-15*ease((t-9420)/250);}
  if(t>=9670){f=23;y+=8;}
  if(intro&&y<7.3*T)body.setMask(doorwayMask);else body.clearMask(false);
  const p=poses[f];body.setTexture('boss_intro_'+(f<8?'walk':'attack'),f<8?f:f-8).setOrigin(p.ax,p.ay).setPosition(x,y).setDisplaySize(178.5*scale,178.5*scale*p.h/p.w).setAlpha(opacity).setDepth(40);shadow.setPosition(x,y-4).setScale(scale).setAlpha(y>5.85*T?.45*opacity:0);
  scene.cameraFollow?.stop();following=true;
  const player=scene.actors.get(scene.packet.active?.id)?.anchor;
  const baseY=(by+.5)*T;
  const viewY=intro?(7.25+1.35*ease((t-2100)/3000))*T:baseY+Math.max(-2*T,Math.min(2*T,((player?.y??baseY)-baseY)*.45))*ease((passed-1560)/430);
  scene.cameras.main.centerOn((bx+.5)*T,viewY);
  const vp=scene.cameras.main;bars.fillStyle(0x000000,.85).fillRect(0,0,vp.width,23).fillRect(0,vp.height-23,vp.width,23);label.setPosition(vp.width/2,vp.height-49).setText(intro?(t>10900?'結晶門の守護者 ヴェスパー':''):passed<1800?'大地が震える…':'結晶の衝撃');
  if(t>=7500&&t<7970){const q=clamp((t-7500)/220),fade=1-clamp((t-7720)/250);for(let i=0;i<5;i++){const endAngle=.05+q*Math.PI,start=Math.max(.05,endAngle-(.35+q*1.7));fx.lineStyle(8-i*1.3,i?0xa65dff:0xf4deff,fade*(.6-i*.1));fx.beginPath();for(let n=0;n<=32;n++){const an=start+(endAngle-start)*n/32,px=(bx+.5)*T+Math.cos(an)*(115+i),py=end-84+Math.sin(an)*(30+i);if(n===0)fx.moveTo(px,py);else fx.lineTo(px,py);}fx.strokePath();}}
  const hit=t-9670;if(hit>=0&&hit<1100){const q=hit/1100;fx.lineStyle(3,0xd0a0ff,(1-q)*.8).strokeEllipse((bx+.5)*T,(by+1.5)*T,35+q*350,12+q*90);for(let i=0;i<22;i++){const an=i*2.39996,d=(30+i%5*9)*Math.min(1,hit/400),lift=Math.sin(Math.min(1,hit/800)*Math.PI)*(18+i%4*6);fx.fillStyle(0xc4a4b6,(1-q)*.7).fillTriangle((bx+.5)*T+Math.cos(an)*d,(by+1.5)*T+Math.sin(an)*d*.3-lift,(bx+.5)*T+Math.cos(an)*d+4,(by+1.5)*T+Math.sin(an)*d*.3-lift+3,(bx+.5)*T+Math.cos(an)*d+1,(by+1.5)*T+Math.sin(an)*d*.3-lift-4);}
   const stamp=(intro?b.at:smash.at)+':impact';if(lastStamp!==stamp){lastStamp=stamp;scene.cameras.main.shake(260,.004);if(hit<250)playBossStab(scene);}}
 },destroy(){body.clearMask(false);doorwayMask.destroy();doorwayShape.destroy();spirit.destroy();glow.destroy();body.destroy();shadow.destroy();fx.destroy();bars.destroy();label.destroy();for(const o of rubble.values())o.destroy();scene.bossCinematicActive=false;}};
}
