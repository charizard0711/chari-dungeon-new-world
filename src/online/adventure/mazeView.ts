import {showVesperPose,VESPER_POSES,walkPose} from './vesperPoses';
import {mountGuardianPortal} from './guardianPortal';
import {mountEffectPanels} from './effectPanels';
import {BOSS_ENTRY_SEALED,mountRisingBridge,mountTriggerPanel} from './triggerPanels';
import {mountBossCinematic} from './bossCinematic';
import {bossStage} from './stage';
import {streamTerrain,TERRAIN_CHUNK} from './terrainChunks';
import {drawContinuousWalls} from './continuousWalls';
import {ADVENTURE_CONFIG as C,mazeStageGround} from './layout';
import {townSoundLevel} from '../presentation';
import {BOSS_PRESENTATION_DEPTH} from './bossPresentation';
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
 const cinematic=mountBossCinematic(scene),panels=mountEffectPanels(scene);
 const {bridge:crossing,panel:switchTile}=C.cooperative,bossPad=C.boss.pads[0];
 const hasBridge=C.areas.some(area=>area.id==="coop");
 const bridgeView=hasBridge?mountRisingBridge(scene,crossing,false):null,bridgePanel=hasBridge?mountTriggerPanel(scene,switchTile.x,switchTile.y,'bridge',true):null;
 const startPanel=mountTriggerPanel(scene,bossPad.x,bossPad.y,'boss');
 const g=scene.add.graphics().setDepth(-1.15),bars=scene.add.graphics().setDepth(27),emerging=scene.add.image(50.5*T,5*T,'vesper_greatsword',0).setOrigin(.5,.9).setDisplaySize(138,151).setDepth(BOSS_PRESENTATION_DEPTH).setVisible(false);
 const scenery=bossStage(scene.packet.adventure)?mountVesperArenaScenery(scene):undefined;
 const buff=scene.add.text(12,75,'',{fontFamily:'Meiryo',fontSize:'14px',color:'#ceffe1',backgroundColor:'#16382ee8',padding:{x:8,y:7}}).setScrollFactor(0).setDepth(2101),notice=scene.add.text(12,125,'',{fontFamily:'Meiryo',fontSize:'13px',color:'#ffe8ad',backgroundColor:'#15202ce0',padding:{x:8,y:7}}).setScrollFactor(0).setDepth(2101);
 let lastBridge='',lastBoss='',initial=true;
 function motor(x:number,y:number){if(Math.abs(scene.player.x-x)+Math.abs(scene.player.y-y)>12)return;const volume=townSoundLevel(scene.registry.get('onlineAudio'),scene.sound.mute,scene.game.config.audio.noAudio||new URLSearchParams(location.search).get('mute')==='1','equip');if(volume>0)scene.sound.play('maze_motor',{volume});}
 return {introPose:cinematic.introPose,update(stairsOpen:boolean,canSee:(x:number,y:number)=>boolean,canSeeBody=canSee){const a=scene.packet.adventure;if(!a||a.floor!==1)return;const s=a.snapshot,bridge=s.bridge??{phase:'down',at:0},boss=s.bossEncounter??{phase:'waiting',at:0};const now=(scene.packet.serverTime??Date.now())+performance.now()-(scene.packet.clockReceivedAt??performance.now());
  if(!initial&&bridge.phase!==lastBridge)motor(switchTile.x,switchTile.y);if(!initial&&boss.phase!==lastBoss&&['opening','returning'].includes(boss.phase))motor(50,7);lastBridge=bridge.phase;lastBoss=boss.phase;initial=false;
  g.clear();bars.clear();
  const arena=bossStage(a),phase=boss.phase;
  const fallen=!arena&&s.keys?.includes('amber')&&(s.enemies.find((m:{id:string;hp:number})=>m.id==='guardian'&&m.hp<=0)??s.guardianPortal);
  const visible=fallen&&canSee(fallen.x,fallen.y),ready=phase==='waiting'||phase==='cleared';
  portal.update(visible?fallen:undefined,ready);
  const nearPortal=visible&&Math.hypot(scene.player.x-fallen.x,scene.player.y-fallen.y)<=5;
  bridgeView?.update(bridge.phase,(x,y)=>!arena&&canSee(x,y));
  bridgePanel?.update(!arena&&canSee(switchTile.x,switchTile.y),bridge.phase==='rising'||bridge.phase==='up');
  startPanel.update(arena&&phase==='waiting'&&canSee(bossPad.x,bossPad.y));
  cinematic.update(canSeeBody);panels.update(canSee);
  const opening=phase==='opening'?Math.min(1,(now-boss.at)/1600):phase==='returning'?1-Math.min(1,(now-boss.at)/1600):['battle','cleared'].includes(phase)?1:0;
  scenery?.update(opening,phase==='cleared',canSee);
  const returnY=5+Math.max(0,Math.min(1,1-(now-boss.at)/1800))*5;
  emerging.setVisible(arena&&phase==='returning'&&canSeeBody(50,Math.floor(returnY)));
  if(emerging.visible){
   emerging.setPosition(50.5*T,returnY*T);
   if(scene.textures.exists(VESPER_POSES))showVesperPose(emerging,walkPose(3,Math.max(0,now-boss.at)/800));
  }
  if(['opening','battle','returning'].includes(phase)){const rear=C.boss.rear;bars.fillStyle(0x342934).fillRect(rear.x*T,rear.y*T,rear.w*T,T);bars.lineStyle(4,0xd3b57d);for(let x=rear.x*T+6;x<(rear.x+rear.w)*T;x+=12)bars.lineBetween(x,rear.y*T,x,(rear.y+1)*T);
  }
  buff.setVisible(false);
  const nearBridge=hasBridge&&scene.player.x>=switchTile.x-3&&scene.player.x<crossing.x+crossing.w+C.cooperative.room.w&&Math.abs(scene.player.y-crossing.y)<=4;
  const nearSealedEntry=!arena&&['opening','battle','returning'].includes(phase)&&
   [C.boss.rear].some(door=>Math.abs(scene.player.x-door.x-(door.w-1)*.5)+Math.abs(scene.player.y-door.y)<=5);
  notice.setVisible(arena&&(phase!=='cleared'||stairsOpen)||nearSealedEntry||nearBridge||nearPortal)
   .setText(nearPortal?(ready?'転送陣の中央を踏むとボス部屋へ進みます（一方通行）':BOSS_ENTRY_SEALED):nearSealedEntry?BOSS_ENTRY_SEALED:arena?(phase==='waiting'?'「ボス開始」を踏むと戦闘開始':phase==='opening'?'封印の檻が開く…':phase==='battle'?'ボス戦中：出口は封鎖されています':phase==='returning'?'全滅：守護者が檻へ戻る…':'討伐成功：出口を開放しました'):(bridge.phase==='down'?'仲間に「橋を上げる」を踏んでもらおう':bridge.phase==='rising'?'道がせり上がっています…':'道・宝物室に仲間がいる間は道を保持します'));
 },destroy(){portal.destroy();panels.destroy();cinematic.destroy();bridgeView?.destroy();bridgePanel?.destroy();startPanel.destroy();scenery?.destroy();g.destroy();bars.destroy();emerging.destroy();buff.destroy();notice.destroy();}};
}
