import {mapMessages} from '../mapMessages';
import {mountEntry} from './entryGate';
import {mountGuardianPortal} from './guardianPortal';
import {mountEffectPanels} from './effectPanels';
import {BOSS_ENTRY_SEALED,mountRisingBridge,mountTriggerPanel} from './triggerPanels';
import {mountBossCinematic} from './bossCinematic';
import {railNow} from './railway';
import {bossStage} from './stage';
import {streamTerrain,TERRAIN_CHUNK} from './terrainChunks';
import {drawContinuousWalls} from './continuousWalls';
import {ADVENTURE_CONFIG as C,mazeStageGround} from './layout';
import {townSoundLevel} from '../presentation';
import {drawVesperArenaInlay,mountVesperArenaScenery,vesperArenaFrame} from './vesperArenaArt';
const T=48;
// Sample adjacent slabs in pairs to let mineral glints cross a seam.
// World coordinates keep the pattern stable when chunks are unloaded.
function slateFrame(x:number,y:number){
 // Stagger rows so identical highlights never sit next to each other.
 const u=x>>1,v=y>>1;
 const patch=(u*5+v*2+Math.floor(v/3)*2)%9;
 return (patch%3)*2+(x&1)+6*(Math.floor(patch/3)*2+(y&1));
}
export function drawMazeGround(scene:any){
 const {bridge}=C.cooperative;
 const arena=bossStage(scene.packet.adventure);
 const floor=scene.make.image({x:0,y:0,key:arena?'maze_floor':'ravine_slate',add:false}).setOrigin(0).setDisplaySize(T,T);
 const shade=scene.make.graphics({x:0,y:0},false);
 streamTerrain(scene,C.width,C.height,(cx,cy)=>{
 const rt=scene.add.renderTexture(cx*T,cy*T,TERRAIN_CHUNK*T,TERRAIN_CHUNK*T).setOrigin(0).setDepth(-5);
 shade.clear();
 rt.beginDraw();for(let y=cy;y<Math.min(cy+TERRAIN_CHUNK,C.height);y++)for(let x=cx;x<Math.min(cx+TERRAIN_CHUNK,C.width);x++){
 if(x>=bridge.x&&x<bridge.x+bridge.w&&y>=bridge.y&&y<bridge.y+bridge.h)continue;
 if(!mazeStageGround(arena,x,y))continue;
 const px=(x-cx)*T,py=(y-cy)*T;
 floor.setFrame(arena?vesperArenaFrame(x,y):slateFrame(x,y));
 rt.batchDraw(floor,px,py);
 if(arena)shade.fillStyle(0x2a252f,.24).fillRect(px,py,T,T);
 else {
  // Narrow dark grout and a wet, light-catching lip on the upper edge.
  shade.fillStyle(0x06151d,.93).fillRect(px,py,T,1).fillRect(px,py,1,T);
  shade.fillStyle(0x071c24,.48).fillRect(px+1,py+T-1,T-1,1).fillRect(px+T-1,py+1,1,T-2);
  shade.fillStyle(0xabedff,.18).fillRect(px+2,py+1,T-4,1).fillRect(px+1,py+2,1,T-4);
 }
 }
 rt.batchDraw(shade,0,0);
 rt.endDraw();return rt;});
 scene.events.once('shutdown',()=>{floor.destroy();shade.destroy();});
 drawContinuousWalls(scene,arena?'arena':'maze');
 if(arena)drawVesperArenaInlay(scene);
}
export function mountMazeMechanics(scene:any){
 const portal=mountGuardianPortal(scene,T);
 const seals=C.props.filter(p=>p.kind==='seal').map(p=>({p,ring:mountGuardianPortal(scene,T,true)}));
 const cinematic=mountBossCinematic(scene),panels=mountEffectPanels(scene);
 const {bridge:crossing,panel:switchTile}=C.cooperative,bossPad=C.boss.pads[0];
 const hasBridge=C.areas.some(area=>area.id==="coop");
 const bridgeView=hasBridge?mountRisingBridge(scene,crossing,false):null,bridgePanel=hasBridge?mountTriggerPanel(scene,switchTile.x,switchTile.y,'bridge',true):null;
 const entry=bossStage(scene.packet.adventure)?null:mountEntry(scene,motor);
 const startPanel=mountTriggerPanel(scene,bossPad.x,bossPad.y,'boss');
 const bars=scene.add.graphics().setDepth(27);
 const scenery=bossStage(scene.packet.adventure)?mountVesperArenaScenery(scene):undefined;
 const messages=mapMessages(scene);
 let lastBridge='',initial=true;
 function motor(x:number,y:number){if(Math.abs(scene.player.x-x)+Math.abs(scene.player.y-y)>12)return;const volume=townSoundLevel(scene.registry.get('onlineAudio'),scene.sound.mute,scene.game.config.audio.noAudio||new URLSearchParams(location.search).get('mute')==='1','equip');if(volume>0)scene.sound.play('maze_motor',{volume});}
 return {introPose:cinematic.introPose,update(stairsOpen:boolean,canSee:(x:number,y:number)=>boolean,canSeeBody=canSee){const a=scene.packet.adventure;if(!a||a.floor!==1)return;const s=a.snapshot,bridge=s.bridge??{phase:'down',at:0},boss=s.bossEncounter??{phase:'waiting',at:0};
  if(!initial&&bridge.phase!==lastBridge)motor(switchTile.x,switchTile.y);lastBridge=bridge.phase;initial=false;
  bars.clear();
  const arena=bossStage(a),phase=boss.phase;
  const fallen=!arena&&s.keys?.includes('amber')&&(s.enemies.some((m:{id:string;hp:number})=>m.id==='guardian'&&m.hp<=0)||s.guardianPortal)&&{x:24,y:12};
  const visible=fallen&&canSee(fallen.x,fallen.y),ready=phase==='waiting'||phase==='cleared';
  portal.update(visible?fallen:undefined,ready);
  const nearPortal=visible&&Math.hypot(scene.player.x-fallen.x,scene.player.y-fallen.y)<=5;
  let sealHint='';
  for(const {p,ring} of seals){
   const seen=!arena&&canSee(p.x,p.y);
   ring.update(seen?p:undefined,true);
   if(seen&&Math.hypot(scene.player.x-p.x,scene.player.y-p.y)<=3)
    sealHint=p.id==='seal_return'?'転送陣に触れて泉の大広間へ戻る':scene.packet.active?.inventory?.back_key_1?'転送陣に触れて裏鍵No1を使う':'封印を解くには裏鍵No1が必要です。';
  }
  entry?.update(canSee);
  bridgeView?.update(bridge.phase,(x,y)=>!arena&&canSee(x,y));
  bridgePanel?.update(!arena&&canSee(switchTile.x,switchTile.y),bridge.phase==='rising'||bridge.phase==='up');
  startPanel.update(arena&&phase==='waiting'&&canSee(bossPad.x,bossPad.y));
  cinematic.update(canSeeBody);panels.update(canSee);
  scenery?.update(canSee);
  if(['opening','battle','returning'].includes(phase)){const rear=C.boss.rear;bars.fillStyle(0x342934).fillRect(rear.x*T,rear.y*T,rear.w*T,T);bars.lineStyle(4,0xd3b57d);for(let x=rear.x*T+6;x<(rear.x+rear.w)*T;x+=12)bars.lineBetween(x,rear.y*T,x,(rear.y+1)*T);
  }

  const nearBridge=hasBridge&&scene.player.x>=70&&scene.player.x<crossing.x+crossing.w+C.cooperative.room.w&&Math.abs(scene.player.y-crossing.y)<=4;
  const nearSealedEntry=!arena&&['opening','battle','returning'].includes(phase)&&
   [C.boss.rear].some(door=>Math.abs(scene.player.x-door.x-(door.w-1)*.5)+Math.abs(scene.player.y-door.y)<=5);
  const afterStory=phase==='cleared'&&stairsOpen&&(!(boss.tutorial||boss.nox)||railNow(scene)>=(boss.untilMs??0));
  let hint=sealHint;
  if(nearPortal)hint=ready?'転送陣の中央を踏むとボス部屋へ進みます（一方通行）':BOSS_ENTRY_SEALED;
  else if(nearSealedEntry)hint=BOSS_ENTRY_SEALED;
  else if(arena){
   if(phase==='waiting'&&!scene.ramilTour)hint='「ボス開始」を踏むと戦闘開始';
   if(phase==='opening'&&cinematic.falling(boss.at)&&!boss.tutorial)hint='頭上から守護者が降ってくる！';
   if(phase==='battle')hint='ボス戦中：出口は封鎖されています';
   if(phase==='returning')hint='全滅：守護者が姿を消す…';
   if(afterStory)hint=boss.nox?.party[scene.packet.active?.id]?'ノクスを追って、第2層へ。ラミルを救い出そう！':boss.tutorial&&boss.captives?.some((p:any)=>p.id===scene.packet.active?.id)
    ?'２層に行ってみよう！':'討伐成功：出口を開放しました';
  }else if(nearBridge){
   hint=bridge.phase==='down'?'岩を攻撃して右のスイッチまで押そう':bridge.phase==='rising'?'道がせり上がっています…':'橋が開いた！　宝物室へ進もう';
  }
  messages.show('hint',hint,'#ffe8ad',hint==='２層に行ってみよう！'?8500:4000);
 },destroy(){for(const {ring} of seals)ring.destroy();entry?.destroy();portal.destroy();panels.destroy();cinematic.destroy();bridgeView?.destroy();bridgePanel?.destroy();startPanel.destroy();scenery?.destroy();bars.destroy();messages.clear('hint');}};
}
