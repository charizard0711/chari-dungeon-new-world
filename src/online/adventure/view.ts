import {mountArcBurst} from './arcBurst';
import {starRain} from './starRain';
import {mapMessages} from '../mapMessages';
import {MAZE_LAMPS} from './scenery';
import {showFinale} from './sovereignPoses';
import {mountWaystation,skinWaystone} from './waystationArt';
import {mountEntryCamp} from './entryCamp';
import {mountSpiritRavine} from './spiritRavine';
import {enemyLead} from '../soloMotion';
import {MAX_DUNGEON_FLOOR, pathLabel} from './deepThemes';
import {VESPER_ART,RETAINER_ART,VESPER_STRIKE_MS,VESPER_SWING_MS,prepareVesperMotion,applyVesperMotion,drawVesperSlash,drawVesperSweep} from './vesperArt';
import {mountArenaCombatEffects} from './arenaCombatEffects';
import {applyVesperGroundStab,bossCinematicLocked} from './bossCinematic';
import {mountBossDefeat} from './bossDefeat';
import {mountRamil} from './ramil';
import {mountBossIntroPresentation} from './bossIntroPresentation';
import {drawTerraceWalls} from './continuousWalls';
import {mountBossOverhang,PARTY_FOG_DEPTH} from './bossPresentation';
import {enemyAttackElement} from './elementEffects';
import {actionSoundVolume}from '../actionAudio';
import {mountEnemyEffects}from './enemyEffects';
import {bossTurnLabel} from './bossTurns';
import {bossStage,bossStairsVisible,inBossRoom,inStage,stationDecorVisible} from './stage';
import {railPose,railStationAt,railTrackAt} from './railRoute';
import {railNow} from './railway';
import {prepareRailArt,mountRailStations} from './railway';

import {drawMazeGround,mountMazeMechanics} from './mazeView';
import {isTap,isPrimaryAction,startTapAction} from '../tapActions';
import {EncounterClock,telegraphLabel,enemyMoveDuration} from './encounterClock';
import {ruinsLineOfSight,partyCanSee,partySightRadius,partyHasLight,enemyVisible,terrainVisibility,eclipseLightAt} from './visibility';
import {mazeStageGround,northStationFloor,ADVENTURE_CONFIG as C,ADVENTURE_AREAS,ADVENTURE_PROPS,adventureAreaAt} from './layout';
import {SCENERY,terrainFrame,BRIDGES,insideRect} from './scenery';
import {MAP_X,MAP_Y,MAP_W,MAP_H} from '../../layout';
import {townPath} from '../gridPath';
import {SNOW_FLOOR,inSnowArena,snowBarrier,snowTile} from './snowLayout';
import {drawSnowGround,mountSnowScenery,snowEnemyFrame} from './snowArt';
import {snowPropArt} from './snowStructures';
import {applySnowBossMotion,SNOW_BOSS_STRIKE_MS,SNOW_BOSS_SWING_MS} from './snowBossMotion';
import {MAGMA_FLOOR,inMagmaArena,magmaGround,magmaBarrier} from './magmaLayout';
import {drawMagmaGround,mountMagmaScenery,magmaPropArt} from './magmaArt';
import {magmaEnemyTexture,updateMagmaEnemy,mountMagmaCombat} from './magmaCombat';
import {STORM_FLOOR,inStormArena,stormGround,stormBarrier} from './stormLayout';
import {drawStormGround,mountStormFog,mountStormScenery,stormPropArt} from './stormArt';
import {stormEnemyTexture,updateStormEnemy,mountStormCombat} from './stormCombat';
import {DARK_FLOOR,darkGround,darkBarrier,darkTile,inDarkArena} from './darkLayout';
import {drawDarkGround,mountDarkScenery,mountDarkFog,darkPropArt} from './darkArt';
import {darkEnemyTexture,updateDarkEnemy,mountDarkCombat} from './darkCombat';
import {darkLordVeiled,hasDarkLordRose} from './darkLordArt';
import {SAKURA_FLOOR,sakuraGround,sakuraBarrier,inSakuraArena} from './sakuraLayout';
import {drawSakuraGround,mountSakuraScenery,sakuraPropArt} from './sakuraArt';
import {drawSakuraEnemy,sakuraEnemyArt} from './sakuraMotion';
import {elementalFloor,elementalTile,elementalBarrier,inElementalArena,isElementalFloor} from './elementalLayout';
import {drawElementalGround,mountElementalScenery,elementalPropArt} from './elementalArt';
import {mountElementalCombat,elementalWarningColor} from './elementalCombat';
import {drawElementalEnemy,elementalEnemyArt} from './elementalMotion';
import {mountSakuraCombat} from './sakuraCombat';
import type {AdventureSnapshot} from './types';
import {renderArsenal} from '../arsenalField.js';
import {mountEffectPanels} from './effectPanels';
import {mountDungeonSign} from './dungeonSign';
import {mountDungeonLights,propLight} from './dungeonLights';
import {cardinalMob,drawCardinalMob,releaseCardinalMobs} from './mobCardinalArt';
import {BOSS_CHEST_IDS} from './chests';
import {mountSideEventArt} from './sideEventArt';
import {armedStrike,contactMs,drawArmedStrike} from './knightStrike';
import {drawFirstStrike} from './firstStrike';
import {mountSurveyorSpeech,SURVEYOR_ID,SURVEYOR_TEXTURE} from './surveyor';
const MOB_FRAMES:Record<string,{sheet:string;row:number}>={m_jelly:{sheet:'a',row:0},m_bat:{sheet:'a',row:3},m_moss:{sheet:'b',row:0},m_ghost:{sheet:'b',row:3},m_spider:{sheet:'c',row:0},m_guard:{sheet:'c',row:3},m_wisp:{sheet:'d',row:0},m_mush:{sheet:'d',row:3}};
const ATLAS:Record<string,string>={arch:'adventure_arch_v2',detail:'adventure_detail_v2',old:'adventure_props',npc:'online_npcs_v1'};
const DIRECTION={down:0,left:1,right:2,up:3};
export function mountAdventureView(scene:any){
 const enemyEffects=mountEnemyEffects(scene),arenaFX=mountArenaCombatEffects(scene),rain=starRain(scene);
 const swordArc=scene.add.graphics().setDepth(105);
 const areaPending=new Map<string,{warn:any;deadline:number}>(),areaPlayed=new Set<string>();
 const seenWeaponEchoes=new Set<string>();
 const areaKey=(w:any)=>String(w.id??[w.source,w.castAt,w.resolvesAt,w.name,JSON.stringify(w.tiles)].join(':'));
 const playArea=(key:string,w:AdventureSnapshot['telegraphs'][number])=>{
  if(areaPlayed.has(key))return;
  areaPlayed.add(key);
  if(areaPlayed.size>64)areaPlayed.delete(areaPlayed.values().next().value!);
  snow?.area(w);
  const source=enemyIndex.get(w.source)??scene.packet.adventure.snapshot.enemies.find((e:any)=>e.id===w.source);
  if(source?.boss)arcBurst?.play(w);
  floorCombat?.area(w,source??enemies.get(w.source));
  const caster=enemies.get(w.source);
  if(w.kind!=='starRain'&&w.pattern!==undefined&&caster){caster.swingAt=scene.time.now-85;caster.swingDir=caster.dir;}
  if(floorCombat)return;
  if(w.kind==='starRain'){
   if(caster)caster.rainImpact=w.resolvesAt;
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)scene.cameras.main.shake(215,.004);
   if(source)enemyEffects.sound(source,w.tiles[0]);
   return;
  }
  if(!snow)enemyEffects.area(w.tiles,/剣|震|衝|踏/.test(w.name??'')?2:3);
  const nearby=w.tiles.filter(t=>Math.abs(t.x-scene.player.x)+Math.abs(t.y-scene.player.y)<=9);
  if(source&&w.kind!=='wind')enemyEffects.sound(source,nearby.find(t=>Math.abs(t.x-scene.player.x)+Math.abs(t.y-scene.player.y)<=3));
  const element=enemyAttackElement(source);
  if(element)for(const t of nearby.slice(0,18))scene.elementImpacts?.hit(element,(t.x+.5)*48,(t.y+.5)*48,source?.dir,25);
 };
 const arena=bossStage(scene.packet.adventure),belongs=(x:number,y:number)=>scene.packet.adventure.floor!==1||inStage(arena,x,y);
 if(arena)prepareVesperMotion(scene);
 const story=scene.packet.adventure.floor===1?mountRamil(scene,arena):undefined;
 const T=48,floor=scene.packet.adventure.floor;
 const sideEventArt=mountSideEventArt(scene,floor,target=>{
  if(!scene.busy&&scene.hud?.overlayMode==='none')scene.tapSideEvent(target.action,target.x,target.y,target.index);
 },id=>{if(id||scene.adventureHover?.startsWith('side-event-'))scene.adventureHover=id;});
 const stage=isElementalFloor(floor)?elementalFloor(floor):undefined;
 const {width:w,height:h}=stage??(floor===2?SNOW_FLOOR:floor===3?MAGMA_FLOOR:floor===4?STORM_FLOOR:floor===5?DARK_FLOOR:floor===6?SAKURA_FLOOR:C);
 scene.cameras.main.setViewport(MAP_X,MAP_Y,MAP_W,MAP_H).setBounds(0,floor===1?C.railway.northMinY*T:0,w*T,(h+(floor===1?-C.railway.northMinY:0))*T).setBackgroundColor('#07101b');
 if(arena)scene.cameras.main.setBounds(40*T,2*T,20*T,22*T);
 const bossId=floor===2?SNOW_FLOOR.boss.id:'vesper';
 const ending=arena||floor===2?mountBossDefeat(scene,bossId,floor===2,()=>{
  const volume=actionSoundVolume(scene);
  if(volume>0&&scene.cache.audio.exists('boss_last_groan'))scene.sound.play('boss_last_groan',{volume:.85*volume});
 }):undefined;
 const ground=(x:number,y:number)=>stage?elementalTile(floor,x,y)!=='#':floor===2?snowTile(x,y)!=='#':floor===3?magmaGround(x,y):floor===4?stormGround(x,y):floor===5?darkGround(x,y):floor===6?sakuraGround(x,y):mazeStageGround(arena,x,y)||!arena&&northStationFloor(x,y);
 const closedCrossing=(x:number,y:number)=>scene.packet.adventure.snapshot.bridge?.phase!=='up'&&
  floor===2&&snowTile(x,y)==='B';
 const sightWall=(x:number,y:number)=>sideEventArt.sightBlocked(x,y)||closedCrossing(x,y)||(stage?elementalBarrier(floor,x,y,scene.packet.adventure.snapshot):floor===2?snowBarrier(x,y,scene.packet.adventure.snapshot):floor===3?magmaBarrier(x,y,scene.packet.adventure.snapshot):floor===4?stormBarrier(x,y,scene.packet.adventure.snapshot):floor===5?darkBarrier(x,y,scene.packet.adventure.snapshot):floor===6?sakuraBarrier(x,y,scene.packet.adventure.snapshot):!ground(x,y)||floor===1&&C.gates.some(g=>x>=g.x&&x<g.x+g.w&&y>=g.y&&y<g.y+g.h&&(g.key==='both'?!['amber','violet'].every(k=>scene.packet.adventure.snapshot.keys.includes(k)):!scene.packet.adventure.snapshot.keys.includes(g.key))));
 const fog=scene.add.graphics().setDepth(PARTY_FOG_DEPTH).setName('party-sight-fog'),flow=scene.add.graphics().setDepth(32);let sightSignature='',visibilitySignature='';const sightCache=new Map<number,boolean>();let sourceEnemies:any;let enemyIndex=new Map<string,any>();
 const overhang=mountBossOverhang(scene,fog);
 let tileCovered=(x:number,y:number)=>false;
 const eclipseMarkers=floor===5?scene.add.graphics().setDepth(fog.depth+2).setName('dark-eclipse-markers'):undefined;
 const eclipseSafeKeys=new Set<number>();
 let eclipseHint:any;
 const webSprites=new Map<string,any>();
 const grid=scene.add.graphics().setDepth(-2),props=new Map<string,any>(),gates=new Map<string,any>(),enemies=new Map<string,any>(),numbers:any[]=[],danger=scene.add.graphics().setDepth(34),traps=scene.add.graphics().setDepth(-1);
 if(stage)drawElementalGround(scene,floor);else if(floor===1)drawMazeGround(scene);else if(floor===2)drawSnowGround(scene);else if(floor===4)drawStormGround(scene);else if(floor===5)drawDarkGround(scene);else if(floor===6)drawSakuraGround(scene);else drawMagmaGround(scene);
 const terrace=stage??(floor===4?STORM_FLOOR:floor===5?DARK_FLOOR:floor===6?SAKURA_FLOOR:undefined);
 const perimeter=terrace?drawTerraceWalls(scene,floor,terrace):undefined;
 const mechanisms=floor===1?mountMazeMechanics(scene):undefined;const railway=(!arena&&floor!==6?mountRailStations(scene):undefined);const snow=floor===2?mountSnowScenery(scene):undefined;const magmaScenery=floor===3?mountMagmaScenery(scene,image=>overhang.show(image,tileCovered),fog):undefined;
 const magmaCombat=floor===3?mountMagmaCombat(scene):undefined;
 const stormScenery=floor===4?mountStormScenery(scene,image=>overhang.show(image,tileCovered)):undefined;
 const camp=floor===1&&!arena?mountEntryCamp(scene):undefined;
 const waystation=floor>=3?mountWaystation(scene,floor,image=>overhang.show(image,tileCovered)):undefined;
 const spiritRavine=floor===1?mountSpiritRavine(scene,fog):undefined;
 const stormFog=floor===4?mountStormFog(scene,fog):undefined;
 const stormCombat=floor===4?mountStormCombat(scene):undefined;
 const darkScenery=floor===5?mountDarkScenery(scene,(image,depthOffset)=>overhang.show(image,tileCovered,undefined,depthOffset)):undefined;
 const darkFog=floor===5?mountDarkFog(scene,fog):undefined;
 const darkCombat=floor===5?mountDarkCombat(scene):undefined;
 const sakuraScenery=floor===6?mountSakuraScenery(scene,image=>overhang.show(image,tileCovered),fog):undefined;
 const sakuraCombat=floor===6?mountSakuraCombat(scene):undefined;
 const elementalScenery=stage?mountElementalScenery(scene,floor,(image:any)=>overhang.show(image,tileCovered),fog):undefined;
 const elementalCombat=stage?mountElementalCombat(scene,floor):undefined;
 const arcBurst=floor>=3&&floor<=MAX_DUNGEON_FLOOR?mountArcBurst(scene,floor):undefined;
 const floorCombat=magmaCombat??stormCombat??darkCombat??sakuraCombat??elementalCombat;
 const inOpeningRoom=stage?(x:number,y:number)=>inElementalArena(floor,x,y):floor===1?inBossRoom:floor===2?inSnowArena:floor===3?inMagmaArena:floor===4?inStormArena:floor===5?inDarkArena:inSakuraArena;
 const introPose=mechanisms?.introPose??snow?.introPose??floorCombat?.introPose;
 const bossIntro=mountBossIntroPresentation(scene,stage?stage.boss.name:floor===1?'結晶門の守護者 ヴェスパー':
  (floor===2?SNOW_FLOOR:floor===3?MAGMA_FLOOR:floor===4?STORM_FLOOR:floor===5?DARK_FLOOR:SAKURA_FLOOR).boss.name);
 let treasureSign:ReturnType<typeof mountDungeonSign>|undefined;
 const floorPanels=floor>=3?mountEffectPanels(scene):undefined;
 if(!arena&&floor!==6)prepareRailArt(scene);
 if(floor===1){
  for(const b of BRIDGES.filter(b=>belongs(b.x,b.y)))scene.add.image((b.x+b.w/2)*T,(b.y+b.h/2)*T,'adventure_bridges_v3',b.vertical?0:1).setDisplaySize((b.w+(b.vertical?.55:0))*T,(b.h+(b.vertical?0:.55))*T).setDepth(-1.9);
  for(const a of ADVENTURE_AREAS.filter(a=>belongs(a.x+a.w/2,a.y+a.h/2))){
   const name=a.label?`${a.label}  ${a.name}`:a.name;
   const signY=a.id==='hall_north'?a.y-.5:a.id==='hall_south'?a.y+a.h+.5:a.y+a.h-1.1;
   const sign=mountDungeonSign(scene,(a.x+a.w/2)*T,signY*T,name);
   if(a.id==='coop')treasureSign=sign;
   sign.setVisible(a.id!=='coop');
  }
  for(const p of SCENERY.filter(p=>belongs(p.x,p.y)))scene.add.image((p.x+.5)*T,(p.y+1)*T,ATLAS[p.atlas],p.frame).setOrigin(.5,1).setDisplaySize(p.w*T,p.h*T).setDepth(p.ground?-1.8:p.y+.65);
  for(const g of C.gates.filter(g=>belongs(g.x,g.y))){const p=g.visual;gates.set(g.id,scene.add.image((p.x+.5)*T,(p.y+1)*T,'adventure_props',2).setOrigin(.5,1).setDisplaySize(p.w*T,p.h*T).setDepth(p.y+.7));}
 }
 const lightAnchors=floor===1
  ? MAZE_LAMPS.filter(p=>belongs(p.x,p.y)).map(p=>propLight(p,.715,.445,10,'lamp'))
  : floor===2
   ? SNOW_FLOOR.props.filter(p=>p.frame===3).map(p=>propLight(p,.81,.425,8,'lamp'))
   : [];
 const objectLights=lightAnchors.length?mountDungeonLights(scene,lightAnchors):undefined;
 const interactProps:any[]=floor===1?ADVENTURE_PROPS.filter(p=>belongs(p.x,p.y)):floor===2?SNOW_FLOOR.props.filter(p=>!['decor','pad','start'].includes(p.kind)):(stage?stage.props:floor===4?STORM_FLOOR.props:floor===5?DARK_FLOOR.props:floor===6?SAKURA_FLOOR.props:MAGMA_FLOOR.props).filter(p=>!['decor','start','gate','crest'].includes(p.kind));
 const surveyorTile=interactProps.find(p=>p.id===SURVEYOR_ID);
 let surveyorSpeech:ReturnType<typeof mountSurveyorSpeech>|undefined;
 let bossChestImage:any;
 const revival=scene.add.graphics().setDepth(1.1);
 const countdown=scene.add.text(0,0,'',{fontSize:'13px',fontFamily:'Meiryo',backgroundColor:'#071729ed',color:'#ffe2a2',padding:{x:7,y:4}}).setOrigin(.5,1).setDepth(120).setVisible(false);
 let openedChests=new Set<string>();
 function updateChestImage(p:{id:string;y:number;chestType?:string},goldChests?:readonly string[]){
  const image=props.get(p.id);
  if(!image)return;
  const opened=openedChests.has(p.id);
  const texture=`online_chest_${goldChests?.includes(p.id)||['rare','gold'].includes(p.chestType??'')?'rare':'common'}${opened?'-open':''}`;
  if(image.texture.key!==texture||image.displayWidth!==43)image.setTexture(texture).setDisplaySize(43,43);
  const depth=p.y+(opened ? .38 : .8);
  if(image.depth!==depth)image.setDepth(depth);
 }
 for(const p of interactProps){
  if(floor>=2&&p.kind==='rail_board'||BOSS_CHEST_IDS.has(p.id))continue;
  const winterKey=floor===2?(p.kind==='rail_board'||p.kind==='rail'?'snow_rail':p.id==='entry_crystal'||['hearth','furnace','pad','start'].includes(p.kind)?'snow_props':undefined):undefined;
  const propArt=stage?elementalPropArt(p):floor===2?snowPropArt(scene,p):floor===3?magmaPropArt(p):floor===4?stormPropArt(p):floor===5?darkPropArt(p):floor===6?sakuraPropArt(p):undefined;
  const key=propArt?.key??winterKey??(p.kind==='rail_board'?'maze_rail_directions':p.kind==='rail'?'maze_rail_gate':p.kind==='stairs'?'boss_stage_stairs':p.kind==='blessing'?'maze_fountain_'+(scene.packet.adventure.snapshot.fountainKind==='normal'?'healing':scene.packet.adventure.snapshot.fountainKind??'healing'):p.kind==='chest'?`online_chest_${p.chestType==='gold'?'rare':p.chestType??'common'}`:ATLAS[p.atlas??'detail']),frame=propArt?propArt.frame:winterKey?String(p.kind==='rail_board'?2:p.kind==='rail'?4:p.id==='entry_crystal'?1:p.frame):p.kind==='rail_board'?'south':p.kind==='rail'||p.kind==='chest'||p.kind==='stairs'||p.kind==='blessing'?undefined:p.frame;
  const isSurveyor=p.id===SURVEYOR_ID;
  const image=scene.add.image((p.x+.5)*T,(p.y+1)*T,isSurveyor?SURVEYOR_TEXTURE:key,isSurveyor?0:frame).setOrigin(.5,1).setDisplaySize(p.w?p.w*T:p.size??60,p.h?p.h*T:p.size??60).setDepth(p.y+.8);
  if(floor>=3&&p.id==='entry_crystal')skinWaystone(image,floor);
  if(p.kind==='seal')image.setTint(0xd294ff).setY((p.y+.65)*T).setName(p.id);
  if(isSurveyor){
   image.setName('dungeon-surveyor').setDisplaySize(68,68).setVisible(false);
   surveyorSpeech=mountSurveyorSpeech(scene,image,p);
  }
  if(!['pad','start','rail_board'].includes(p.kind)||floor===1)image.setInteractive();
  if(floor===2&&['reset','pad','start'].includes(p.kind))image.setOrigin(.5,.5).setY((p.y+.5)*T).setDepth(-1.2);props.set(p.id,image);if(p.kind==='stairs'&&floor===1)image.setDepth(p.y+.3);if(p.kind==='rail_board')image.setOrigin(.5,.5).setPosition((p.x+.5)*T,(p.y+.5)*T).setDisplaySize(floor===2?74:90,floor===2?100:180);if(p.kind==='rail')image.setAlpha(.001);if(propArt?.alpha!==undefined)image.setAlpha(propArt.alpha);
  image.on('pointerdown',(pointer:any,_x:any,_y:any,event:any)=>{event?.stopPropagation();if(!(pointer.rightButtonDown()||isPrimaryAction(pointer)||p.kind==='rail'||p.kind==='rail_board')||scene.busy||scene.hud?.overlayMode!=='none')return;if(isSurveyor||p.kind==='chest')scene.tapAdventure(p.id);else if(isPrimaryAction(pointer))startTapAction(scene,{x:p.x,y:p.y,reach:1,run:()=>scene.interactAdventure(p.id)});else scene.interactAdventure(p.id);});image.on('pointerover',()=>scene.adventureHover=p.id);image.on('pointerout',()=>scene.adventureHover=undefined);
 }
 const falls=floor===1?[...SCENERY.filter(p=>belongs(p.x,p.y)&&p.atlas==='arch'&&p.frame===6).map(p=>({x:(p.x+.5)*T,y:(p.y+1)*T,h:p.h*T*.7})),...ADVENTURE_PROPS.filter(p=>belongs(p.x,p.y)&&(p.id==='spring'||p.id==='fountain')).map(p=>({x:(p.x+.5)*T,y:(p.y+1)*T,h:p.h*T*.7}))]:[];
 let lastSnapshot:any,lastPending=false,propSignature='',webSignature='',warningSignature='',hp=scene.player.hp;const encounterClock=new EncounterClock();
 const mobWarnings=new Map<string,AdventureSnapshot['telegraphs'][number]>();
 let crestCount:number|undefined,alternate:boolean|undefined,sideComplete:boolean|undefined;
 function hit(n:any){n.hitUntil=scene.time.now+220;scene.tweens.killTweensOf(n.body);n.body.setAngle(-5).setX(-3).setTint(0xffced5);scene.tweens.add({targets:n.body,angle:4,x:3,duration:45,yoyo:true,repeat:1,onComplete:()=>{if(n.body.active)n.body.setAngle(0).setX(0).clearTint();}});}
 function createEnemy(e:any){
  const motion=stage?elementalEnemyArt(e.key):floor===6?sakuraEnemyArt(e.key):undefined;
  const winter=floor===2?snowEnemyFrame(e):undefined,floorTexture=motion?.texture??(floor===3?magmaEnemyTexture(e):floor===4?stormEnemyTexture(e):floor===5?darkEnemyTexture(e):undefined);
  const isWisp=e.key==='snow_healer',art=e.boss?undefined:cardinalMob(floor===1&&e.elite?e.id:e.key);
  const mob=MOB_FRAMES[e.key],directional=e.boss||e.retainer||e.elite||mob,key=floorTexture??winter?.key??(e.boss?VESPER_ART:e.retainer?RETAINER_ART:e.elite?'adventure_guardians_v2':mob?'adventure_mobs_'+mob.sheet:e.key),size=motion?.size??(e.boss?(floor===5?168:floorTexture?162:114):isWisp?45:e.retainer?64:e.elite?82:e.fragment?36:54);
  const body=scene.add.image(0,0,key,floorTexture?undefined:winter?(winter.key==='snow_behemoth'?winter.frame:String(winter.frame)):directional?(e.elite?(e.id==='weaver'?4:0):(mob?.row??0)*4)+(DIRECTION[e.dir as keyof typeof DIRECTION]??0):undefined).setOrigin(.5,1).setDisplaySize(size,size).setInteractive();
  if(floorTexture)body.setOrigin(.5,.93).setDisplaySize(size*body.width/Math.max(1,body.height),size);
  else if(winter){
   body.setDisplaySize(size*body.width/Math.max(1,body.height),size);
   if(e.boss)body.setTint(0xacc9fa);
  }
  else if(e.boss||e.retainer)body.setOrigin(.5,.91).setDisplaySize(e.retainer?72:138,e.retainer?78:151);
  const shadow=scene.add.ellipse(0,-2,size*(isWisp?.37:.45),8,0x000000,isWisp?.2:.25),bar=scene.add.graphics().setY(isWisp?-15:0),label=scene.add.text(0,-size-(isWisp?26:12),e.name,{fontFamily:'Meiryo',fontSize:e.boss?'16px':'13px',fontStyle:'bold',resolution:2,color:e.boss?'#ff5159':e.elite?'#e5baff':'#fff1cf',stroke:'#070c16',strokeThickness:4}).setOrigin(.5,1),root=scene.add.container((e.x+.5)*T,(e.y+.95)*T,[shadow,body,bar,label]).setDepth(e.y+.85).setName('adventure-enemy-'+e.id);
  if(e.id==='vesper'){
   label.setY(-131);bar.setY(-7);
  }
  const n={art,mob,key,root,body,bar,label,size,hp:e.hp,x:e.x,y:e.y,dir:e.dir??'down',moving:false,attackBeat:e.attackBeat??-1,hitUntil:0,dead:false,queue:[] as {x:number;y:number;split?:boolean}[],stepTarget:undefined as {x:number;y:number}|undefined,stepping:false,stepDuration:480,strideAt:0,lastFacing:e.dir??'down',swingAt:-Infinity,swingDir:e.dir??'down'};
  body.on('pointerdown',(pointer:any,_x:any,_y:any,event:any)=>{event?.stopPropagation();if(scene.busy||scene.hud?.overlayMode!=='none')return;const target=scene.packet.adventure.snapshot.enemies.find((m:any)=>m.id===e.id);if(!target||target.hp<=0)return;if(isPrimaryAction(pointer))scene.dossier?.select(e.id,()=>!n.dead&&root.active&&root.visible&&!!body.input?.enabled);if(isTap(pointer)){scene.tapEnemy(target.x,target.y);return;}if(pointer.rightButtonDown()){const dx=target.x-scene.player.x,dy=target.y-scene.player.y;void scene.performAttack(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');}else{const choices=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:target.x+dx,y:target.y+dy})).filter(p=>!scene.blocked(p.x,p.y)&&!scene.enemyAt(p.x,p.y));choices.sort((a,b)=>Math.abs(a.x-scene.player.x)+Math.abs(a.y-scene.player.y)-Math.abs(b.x-scene.player.x)-Math.abs(b.y-scene.player.y));scene.destination=choices[0];}});return n;
 }
 function advanceEnemy(n:any){
  if(n.stepping||n.dead||!n.root.active)return;
  const next=n.queue.shift();if(!next){n.moving=false;n.dir=n.lastFacing;return;}
  n.lead=undefined;
  n.stepTarget=next;n.stepping=true;n.moving=true;n.strideAt=scene.time.now;
  const dx=(next.x+.5)*T-n.root.x,dy=(next.y+.95)*T-n.root.y;n.dir=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';
  scene.tweens.add({targets:n.root,x:(next.x+.5)*T,y:(next.y+.95)*T,duration:n.stepDuration,ease:'Linear',onComplete:()=>{
   n.stepping=false;n.stepTarget=undefined;
   if(scene.soloDungeon&&!next.split&&!n.queue.length&&n.x===next.x&&n.y===next.y&&Math.hypot(dx,dy)<=T*1.2){
    const vx=Math.round(dx/T),vy=Math.round(dy/T);
    if(Math.abs(vx)+Math.abs(vy)===1&&!scene.blocked(n.x+vx,n.y+vy))
     n.lead={vx,vy,at:scene.time.now,x:n.root.x,y:n.root.y};
   }
   advanceEnemy(n);
  }});
 }
 const messages=mapMessages(scene),intentMarkers=scene.add.graphics().setDepth(38);
 const sync=()=>{const a=scene.packet.adventure;if(!a)return;sideEventArt.sync(scene.sideEvent);const pending=scene.time.now<(scene.combatImpactUntil??0);encounterClock.observe(scene.packet.serverTime??a.snapshot.simAtMs,scene.packet.clockReceivedAt??performance.now(),scene.packet.clockLatencyMs);  if(scene.player.hp<hp){const amount=hp-scene.player.hp;scene.log(`敵の攻撃で${amount}ダメージ。`);enemyEffects.playerHit(amount>=scene.player.hpMax*.25);const actor=scene.actors.get(scene.packet.active?.id),x=actor?.anchor.x??(scene.player.x+.5)*T,y=(actor?.anchor.y??(scene.player.y+.5)*T)-24;scene.combatFeedback?.damage(amount,x,y,true);}hp=scene.player.hp;if(!scene.preview&&lastSnapshot===a.snapshot&&lastPending===pending)return;lastSnapshot=a.snapshot;lastPending=pending;const state={...a.snapshot,enemies:a.snapshot.enemies.filter((e:any)=>belongs(e.x,e.y)).map((e:any)=>pending&&enemies.get(e.id)&&e.hp<enemies.get(e.id)!.hp?{...e,hp:enemies.get(e.id)!.hp}:e)};
  openedChests=new Set(state.personalChests?.[scene.packet.active?.id]??[]);
  if(floor===1){
   const opened=state.personalChests?.[scene.packet.active?.id]??[];
   const propsKey=JSON.stringify([state.keys,state.stairs,state.springUsed,state.fountainUsed,state.goldChests,opened]);if(propsKey!==propSignature){propSignature=propsKey;
   for(const g of C.gates)gates.get(g.id)?.setVisible(!(g.key==='both'?state.keys.includes('amber')&&state.keys.includes('violet'):state.keys.includes(g.key)));
   for(const p of ADVENTURE_PROPS){const image=props.get(p.id);image?.setVisible(p.id!=='stairs'||state.stairs);if(p.kind==='heal')image?.setAlpha(state.springUsed?.[p.id]?.includes(scene.packet.active?.id)?.28:1);if(p.kind==='blessing')image?.setAlpha(state.fountainUsed?.includes(scene.packet.active?.id)?.28:1);if(p.kind==='chest')updateChestImage(p,state.goldChests);}
   }const websKey=JSON.stringify([state.webs,state.trapDisabled]);if(websKey!==webSignature){webSignature=websKey;
   traps.clear();const webKeys=new Set<string>();for(const web of state.webs??[]){if(!belongs(web.x,web.y))continue;const key=`${web.x},${web.y}`;webKeys.add(key);if(!webSprites.has(key))webSprites.set(key,scene.add.image((web.x+.5)*T,(web.y+.5)*T,'adventure_web').setDisplaySize(44,44).setDepth(-.8).setAlpha(.9));}for(const [key,image]of webSprites)if(!webKeys.has(key)){image.destroy();webSprites.delete(key);}if(!state.trapDisabled)for(const t of C.traps.filter(t=>belongs(t.x,t.y)))traps.fillStyle(0xf94149,.2).fillRect(t.x*T,t.y*T,T,T);
   }
  }
  if(stage){
   const count=state.elementCrests?.length??0,alt=!!state.elementAlt,completed=!!state.eventDone;
   if(crestCount!==undefined&&(count>crestCount||alternate!==alt)){
    const branch=floor>10?'通路が切り替わりました（'+pathLabel(floor,alt)+'）':floor===7?(alt?'東の島へ風が吹く':'北の島へ風が吹く'):floor===8?'光の道が変わった':floor===9?(alt?'干潮で海底道が現れた':'満潮で桟橋が浮かんだ'):(alt?'東の氷が融けた':'西の溶岩が固まった');
    scene.log(branch+'。'+(state.elementGateOpen?'ボスの門は開いています。':'仕掛け '+count+' / '+stage.crests.length));
    const volume=actionSoundVolume(scene);
    if(volume>0&&scene.cache.audio.exists('online-mob-attack-pulse'))scene.sound.play('online-mob-attack-pulse',{volume:volume*.42});
   }
   if(sideComplete===false&&completed)scene.log('寄り道の宝箱の封印が解けました。');
   crestCount=count;alternate=alt;sideComplete=completed;
  }
  if(floor===6){
   const count=state.sakuraCrests?.length??0;
   if(crestCount!==undefined&&count>crestCount){
    scene.log(state.sakuraGateOpen?'三つの花紋が灯り、鳥居が開きました。':`花紋が灯りました（${count} / ${SAKURA_FLOOR.crests.length}）。`);
    const volume=actionSoundVolume(scene);
    if(volume>0&&scene.cache.audio.exists('online-mob-attack-pulse'))scene.sound.play('online-mob-attack-pulse',{volume:volume*.42});
   }
   crestCount=count;
  }
  if(floor>=2&&floor<=MAX_DUNGEON_FLOOR){
   for(const p of interactProps)if(p.kind==='chest')updateChestImage(p,state.goldChests);
  }
  if(floor>=1&&floor<=MAX_DUNGEON_FLOOR){
   const liveEnemies=new Set(state.enemies.map((e:any)=>e.id));for(const [id,n]of enemies)if(!liveEnemies.has(id)){scene.tweens.killTweensOf(n.root);scene.tweens.killTweensOf(n.body);n.root.destroy();enemies.delete(id);}
   const warnings=JSON.stringify(state.telegraphs.map((warn:any)=>[warn.id,warn.source,warn.resolvesAt,warn.mode,warn.remaining,warn.tiles,warn.arenaWide,warn.safeTiles,warn.kind]));
   if(warnings!==warningSignature){mobWarnings.clear();for(const warn of state.telegraphs)mobWarnings.set(warn.source,warn);const clock=encounterClock.now(performance.now()),keys=new Set(state.telegraphs.map(areaKey));for(const [key,old]of areaPending)if(!keys.has(key)){if(clock>=old.deadline-100)playArea(key,old.warn);areaPending.delete(key);}for(const warn of state.telegraphs)if(warn.mode!=='turn'&&warn.resolvesAt&&!areaPlayed.has(areaKey(warn)))areaPending.set(areaKey(warn),{warn,deadline:warn.resolvesAt});warningSignature=warnings;danger.clear();for(const n of numbers)n.text.setVisible(false);let numberIndex=0;
    for(const warn of state.telegraphs as AdventureSnapshot["telegraphs"]){
     if(warn.kind==='starRain'||floor===5&&warn.arenaWide)continue;
     const collapse=floor===3&&warn.source==='magma_dragon'&&warn.pattern===3;
     const labelTiles=collapse?new Set(warn.tiles.filter(t=>t.x===43&&(t.y===8||t.y===18)||t.y===13&&(t.x===39||t.x===47))):
      floor===2||floor>=4?new Set(warn.tiles.map(tile=>({
      tile,distance:Math.abs(tile.x-scene.player.x)+Math.abs(tile.y-scene.player.y),
     })).filter(({distance})=>distance<=12).sort((a,b)=>a.distance-b.distance)
      .slice(0,8).map(({tile})=>tile)):undefined;
     for(const t of warn.tiles){if(!belongs(t.x,t.y))continue;const rose=floor===5&&warn.kind?.startsWith('dark-rose-');const color=stage?elementalWarningColor(floor,warn,t):rose?0xcb2671:floor===2?(warn.kind==='rush'?0xff672b:warn.kind==='wind'?0xaadaef:warn.pattern===2?0xb860ff:warn.pattern===1?0x267fe8:0x24b9e1):floor===3?(warn.pattern===0?0xd95516:warn.pattern===1?0xbe3b24:0xf9a936):floor===4?(warn.pattern===0?0x38cbef:warn.pattern===1?0x975ad6:0xe6bd42):floor===6?(warn.pattern===0?0xe65e90:warn.pattern===1?0xe39d53:0xbe69cb):floor===5?(warn.pattern===0?0x934dc9:warn.pattern===1?0xd052a7:0x685cf3):warn.pattern===1?0xbc63e2:warn.pattern===2?0xea782c:0xe32b53;
     if(collapse){
      danger.fillStyle(0xee3908,.46).fillRect(t.x*T,t.y*T,T,T);
      danger.fillStyle(0xff9b34,.28).fillRect(t.x*T,t.y*T,T,2).fillRect(t.x*T,t.y*T,2,T);
     }else danger.fillStyle(color,.4).fillRect(t.x*T+2,t.y*T+2,T-4,T-4).lineStyle(2,rose?0xffabd6:floor===6?0xffd6d2:floor===5?0xe5b6ff:floor===2||floor===4?0xb6edff:0xffd06b,.9).strokeRect(t.x*T+2,t.y*T+2,T-4,T-4);
     if(labelTiles&&!labelTiles.has(t))continue;
     const deadline=warn.resolvesAt??encounterClock.now(performance.now())+(warn.remaining??3)*1000;
     const label=warn.mode==='turn'?`${warn.remaining}`:telegraphLabel(deadline,encounterClock.now(performance.now()));let n=numbers[numberIndex++];if(!n){const text=scene.add.text(0,0,'',{fontFamily:'Meiryo',fontSize:'17px',fontStyle:'bold',color:'#fff8cf',stroke:'#49132a',strokeThickness:4}).setOrigin(.5).setDepth(36);n={text};numbers.push(n);}n.text.setPosition((t.x+.5)*T,(t.y+.5)*T).setText(label).setVisible(true);n.deadline=deadline;n.turns=warn.mode==='turn'?warn.remaining:undefined;n.lastLabel=label;
     }
    }
   }
   for(const e of state.enemies){let n=enemies.get(e.id);if(e.hp<=0){if(n&&!n.dead){n.dead=true;n.queue=[];scene.tweens.killTweensOf(n.root);if(e.boss){scene.tweens.killTweensOf(n.body);n.root.destroy();enemies.delete(e.id);continue;}hit(n);scene.tweens.add({targets:n.root,alpha:0,duration:230,onComplete:()=>{n.root.destroy();enemies.delete(e.id);}});}continue;}if(!n){
     // A hit may be buffered until weapon contact. Show the split on the
     // same frame as the parent dies, never alongside a still-living parent.
     const parent=e.fragment?enemies.get(e.parentId??e.id.split(':mini:')[0]):undefined;
     if(pending&&parent&&!parent.dead)continue;
     n=createEnemy(e);enemies.set(e.id,n);
     if(parent?.dead&&parent.root.active&&Math.abs(parent.x-e.x)+Math.abs(parent.y-e.y)===1){
      n.root.setPosition((parent.x+.5)*T,(parent.y+.95)*T);
      n.queue.push({x:e.x,y:e.y,split:true});n.stepDuration=170;
      advanceEnemy(n);
     }
    }
    if(n.dead)continue;
    n.root.setAlpha(e.hidden?.12:e.key==='m_ghost'&&!e.vulnerable?.4:1);n.lastFacing=e.dir??n.lastFacing;
    const blink=floor===5&&e.id==='dark_lord'?state.darkKingBlink:undefined;
    if(blink&&n.blinkAt!==blink.at&&e.x===blink.toX&&e.y===blink.toY){
     n.blinkAt=blink.at;n.lead=undefined;
     scene.tweens.killTweensOf(n.root);
     n.queue=[];n.stepTarget=undefined;n.stepping=false;n.moving=false;
     n.root.setPosition((e.x+.5)*T,(e.y+.95)*T);
     n.x=e.x;n.y=e.y;n.dir=n.lastFacing;
    }
    const pulled=(e as typeof e & {chainAt?:number}).chainAt;
    if(pulled&&n.root.getData('chainAt')!==pulled&&Math.abs(railNow(scene)-pulled)<700&&(n.x!==e.x||n.y!==e.y)){
     n.root.setData('chainAt',pulled);scene.tweens.killTweensOf(n.root);
     n.lead=undefined;n.queue=[];n.stepTarget=undefined;n.stepping=false;n.moving=false;
     n.x=e.x;n.y=e.y;
     scene.tweens.add({targets:n.root,x:(e.x+.5)*T,y:(e.y+.95)*T,delay:330,duration:350,ease:'Cubic.easeOut'});
    }
    if(n.x!==e.x||n.y!==e.y){
     n.lead=undefined;
     const start=n.stepTarget??{x:Math.round(n.root.x/T-.5),y:Math.round(n.root.y/T-.95)};
     const route=Math.abs(start.x-e.x)+Math.abs(start.y-e.y)===1?[{x:e.x,y:e.y}]:townPath(start,e,[],(x,y)=>scene.blocked(x,y));
     if(route.length&&route.length<=8){n.queue=route;n.stepDuration=enemyMoveDuration(e.moveIntervalMs,route.length);
      if(scene.soloDungeon&&!e.boss&&!e.elite&&route.length>1)n.stepDuration=Math.max(110,n.stepDuration/Math.min(3,route.length));advanceEnemy(n);}
     else if(n.stepping){
      // A new snapshot can replace the remaining path while a tile tween runs.
      n.queue=[];
      if(start.x!==e.x||start.y!==e.y){
       scene.tweens.killTweensOf(n.root);
       n.stepTarget=undefined;n.stepping=false;n.moving=false;
       n.root.setPosition((e.x+.5)*T,(e.y+.95)*T);
      }
     }else{n.root.setPosition((e.x+.5)*T,(e.y+.95)*T);n.moving=false;}
     n.x=e.x;n.y=e.y;
    }else if(!n.moving)n.dir=n.lastFacing;
    if(e.hp<n.hp)hit(n);n.hp=e.hp;if((e.attackBeat??-1)>n.attackBeat){n.attackBeat=e.attackBeat;const respond=()=>{if(!n.root.active||n.dead||!n.root.visible)return;const target=scene.packet.players.find((p:any)=>p.character_id===e.target)??{x:e.x+(n.dir==='right'?1:n.dir==='left'?-1:0),y:e.y+(n.dir==='down'?1:n.dir==='up'?-1:0)};if(floor>=1&&floor<=MAX_DUNGEON_FLOOR){n.swingAt=scene.time.now;n.swingDir=e.dir??n.dir;}
     if(e.id==='vesper'||e.retainer){
      n.swingAt=scene.time.now;n.swingDir=e.dir??n.dir;
      enemyEffects.sound(e,target);
      return;
     }
     if(floor===1&&armedStrike(e.key)&&!e.rangedAttack){
      const beat=n.attackBeat,point={x:target.x,y:target.y},dir=n.swingDir;
      scene.time.delayedCall(contactMs(e.key),()=>{
       if(n.root.active&&n.root.visible&&!n.dead&&beat===n.attackBeat)
        enemyEffects.attack(e,n.root,point,(x:number,y:number)=>scene.elementImpacts?.hit(enemyAttackElement(e),x,y,dir,25));
      });
      return;
     }
     enemyEffects.attack(e,n.root,target,(x:number,y:number)=>scene.elementImpacts?.hit(enemyAttackElement(e),x,y,n.dir,25));if(floor>1&&floor<6&&!n.art&&!(floor===2&&e.boss)&&n.hitUntil<scene.time.now){scene.tweens.killTweensOf(n.body);scene.tweens.add({targets:n.body,angle:n.dir==='left'?-12:12,duration:75,yoyo:true,onComplete:()=>n.body.active&&n.body.setAngle(0)});}};respond();}
    if(n.barHp!==e.hp||n.barMax!==e.max){n.barHp=e.hp;n.barMax=e.max;const bw=e.boss?100:e.elite?64:e.fragment?28:38,ratio=Math.max(0,Math.min(1,e.hp/Math.max(1,e.max)));n.bar.clear().fillStyle(0x21121e,.95).fillRect(-bw/2,-n.size,bw,5).fillStyle(e.boss?0xe775ce:0xb5d26e).fillRect(-bw/2,-n.size,bw*ratio,5);}
   }
  }

 };
 function chestAt(x:number,y:number){
  const bossChest=scene.packet.adventure?.snapshot.bossChest;
  if(bossChestImage?.input?.enabled&&bossChest&&!bossChest.opened&&bossChest.x===x&&bossChest.y===y)return bossChest.id as string;
  const prop=interactProps.find(p=>p.kind==='chest'&&p.x===x&&p.y===y);
  return prop&&!openedChests.has(prop.id)&&props.get(prop.id)?.input?.enabled?prop.id as string:undefined;
 }
 sync();return{sync,showActor:(image:Phaser.GameObjects.Image)=>overhang.show(image,tileCovered),chestAt,talkToSurveyor:()=>surveyorSpeech?.speak(),sideEventAt:sideEventArt.at,slide:snow?.slide,update(){overhang.begin();sideEventArt.sync(scene.sideEvent);
 camp?.update();spiritRavine?.update();stormFog?.update();darkFog?.update();const source=scene.packet.adventure.snapshot.enemies;if(source!==sourceEnemies){sourceEnemies=source;enemyIndex=new Map(source.map((e:any)=>[e.id,e]));}const now=encounterClock.now(performance.now());for(const [key,item]of areaPending)if(now>=item.deadline){playArea(key,item.warn);areaPending.delete(key);}const turn=scene.bossPlanning?scene.packet.adventure.snapshot.turn:undefined;messages.show('turn',turn?bossTurnLabel(turn,!!scene.packet.adventure.intent,now):'','#e7f5ff',0);intentMarkers.clear();for(const intent of scene.packet.adventure.intents??[]){if(intent.action==='move'&&intent.payload.x!==undefined&&intent.payload.y!==undefined)intentMarkers.lineStyle(3,intent.characterId===scene.packet.active?.id?0x63cfff:0x81e7ac,.95).strokeRect(intent.payload.x*T+4,intent.payload.y*T+4,T-8,T-8);}for(const n of numbers){if(!n.text.visible)continue;const label=n.turns!==undefined?`${n.turns}`:telegraphLabel(n.deadline,now);if(label!==n.lastLabel){n.text.setText(label);n.lastLabel=label;}}const view=scene.cameras.main.worldView;
 const clip={x:Math.floor(view.x/T)-1,y:Math.floor(view.y/T)-1,r:Math.ceil(view.right/T)+1,b:Math.ceil(view.bottom/T)+1};
 const state=scene.packet.adventure.snapshot as AdventureSnapshot;
 const riding=!!scene.packet.adventure.railTrip;
 const allies=scene.packet.players.filter((p:any)=>belongs(p.x,p.y)).map((p:any)=>{
  if(!p.railTrip)return p;
  const pose=railPose(p.railTrip,railNow(scene),floor);
  return {...p,x:Math.round(pose.x),y:Math.round(pose.y)};
 });
 const opening=!scene.deathPlaying&&!riding&&bossCinematicLocked(scene.packet.adventure,state.bossEncounter?.phase==='cleared'?railNow(scene):now,scene.packet.active?.id);
 scene.bossCinematicActive=opening;
 if(opening){
  if(scene.hud?.overlayMode==='inbox'||scene.hud?.overlayMode==='emotes')scene.hud.inboxUI?.close();
  if(scene.hud?.overlayMode&&scene.hud.overlayMode!=='none')scene.hud.setOverlay('none');
  scene.stopClickPath();scene.clearMoveInput();scene.moveQueue.length=0;
 }
 const eclipse=floor===5&&state.bossEncounter?.phase==='battle'&&inDarkArena(scene.player.x,scene.player.y)
  ?state.telegraphs.find(warn=>warn.kind==='eclipse'&&warn.arenaWide&&(warn.resolvesAt??0)>now):undefined;
 if(eclipse&&scene.hud&&!eclipseHint){
  eclipseHint=scene.hud.add.text(MAP_X+MAP_W/2,MAP_Y+12,'',{fontFamily:'Meiryo',fontSize:'15px',fontStyle:'bold',
   align:'center',color:'#ffe0a7',backgroundColor:'#211228e8',padding:{x:14,y:7}})
   .setOrigin(.5,0).setDepth(1250).setName('dark-eclipse-countdown');
 }
 eclipseHint?.setVisible(!!eclipse&&scene.hud?.overlayMode==='none');
 if(eclipse)eclipseHint?.setText('黒蝕まで '+telegraphLabel(eclipse.resolvesAt!,now)+'　篝火を灯し、光の輪へ');
 const radius=riding?Infinity:partySightRadius(state);
 // Light and shared vision must not reveal the sealed treasure room.
 const sealedRoom=floor===1&&state.bridge?.phase!=='up'&&!insideRect(scene.player.x,scene.player.y,C.cooperative.room);
 const sig=JSON.stringify([clip,opening,riding,radius,state.bridge?.phase,sealedRoom,state.lightTurns,state.keys,state.snowGateOpen,state.wallBroken,state.magmaGateOpen,
  state.stormGateOpen,state.darkGateOpen,state.sakuraGateOpen,state.elementGateOpen,state.elementAlt,state.iceWalls,sideEventArt.sightKey,state.bossEncounter?.phase,allies.map((p:any)=>[p.x,p.y]),
  eclipse?.id??eclipse?.resolvesAt,eclipse?warningSignature:undefined]);
 if(sig!==visibilitySignature){
  visibilitySignature=sig;sightCache.clear();eclipseSafeKeys.clear();
  for(const tile of eclipse?.safeTiles??[])eclipseSafeKeys.add(tile.y*w+tile.x);
 }
 const crossing=C.cooperative.bridge;
 const atBridge=floor===1&&allies.some((p:{x:number;y:number})=>
  p.x>=crossing.x-4&&p.x<crossing.x+crossing.w+C.cooperative.room.w&&p.y>=crossing.y-3&&p.y<=crossing.y+3);
 const tileSight=(x:number,y:number)=>{
  if(sealedRoom&&insideRect(x,y,C.cooperative.room))return false;
  if(atBridge&&insideRect(x,y,crossing))return true;
  if(!belongs(x,y)||x<0||x>=w||y<0||y>=h)return false;
  const key=y*w+x,cached=sightCache.get(key);
  if(cached!==undefined)return cached;
  const visible=!sideEventArt.conceals(x,y)&&!!(opening&&inOpeningRoom(x,y)||partyCanSee(x,y,allies,radius,riding?undefined:sightWall,state,floor===1?ruinsLineOfSight:undefined));
  sightCache.set(key,visible);return visible;
 };
 const canSeeNormal=(x:number,y:number)=>x>=clip.x&&x<=clip.r&&y>=clip.y&&y<=clip.b&&tileSight(x,y);
 const eclipseSight=(x:number,y:number)=>!eclipse||!inDarkArena(x,y)||eclipseSafeKeys.has(y*w+x)
  ||eclipseLightAt(x,y,allies,DARK_FLOOR.braziers);
 const canSee=(x:number,y:number)=>canSeeNormal(x,y)&&eclipseSight(x,y);
 if(treasureSign){
  const {room,chest}=C.cooperative;
  treasureSign.setVisible(canSee(Math.floor(room.x+room.w/2),room.y+room.h-1));
  props.get('coop_gold')?.setVisible(canSee(chest.x,chest.y));
 }
 sideEventArt.update(canSee,now);
 if(surveyorTile)surveyorSpeech?.update(canSee(surveyorTile.x,surveyorTile.y),scene.player);
 // Tall sprites can enter the view before their feet; use the same wall and Eclipse sight checks.
 const canSeeBody=(x:number,y:number)=>x>=clip.x-3&&x<=clip.r+3&&y>=clip.y&&y<=clip.b+5
  &&tileSight(x,y)&&eclipseSight(x,y);
 // The first frame of the cut may start beyond the player's old camera bounds.
 const canSeePresentation=(x:number,y:number)=>opening&&inOpeningRoom(x,y)||canSeeBody(x,y);
 renderArsenal(scene,state,now,canSeeBody);
 for(const echo of state.weaponEchoHits??[]){
  if(now-echo.at>750||seenWeaponEchoes.has(echo.id))continue;
  seenWeaponEchoes.add(echo.id);
  if(seenWeaponEchoes.size>64)seenWeaponEchoes.delete(seenWeaponEchoes.values().next().value!);
  if(!canSeeBody(echo.x,echo.y))continue;
  const x=(echo.x+.5)*T,y=(echo.y+.5)*T;
  scene.elementImpacts?.hit(['S','tornado','second','push'].includes(echo.code)?'wind':['Z','meteor','rain','relay'].includes(echo.code)?'thunder':echo.code==='mirror'?'water':['mark','sanctuary'].includes(echo.code)?'light':['blast','incendiary','burn','cross','eruption'].includes(echo.code)?'fire':echo.code==='freeze'?'ice':'dark',x,y,undefined,24);
  scene.combatFeedback?.damage(echo.damage,x,y-20);
 }
 if(sig!==sightSignature){
  sightSignature=sig;
  const stationVisible=(x:number,y:number)=>{
   if(floor===1)return !arena&&stationDecorVisible(x,y,allies);
   const stop=railStationAt(floor,x,y);
   if(!stop)return false;
   if(floor===2)return snowTile(x,y)!=='#'&&allies.some((p:any)=>Math.abs(p.y-stop.gateY)<=6&&Math.abs(p.x-stop.gateX)<=12);
   return allies.some((p:any)=>stop.id==='entry'&&Math.abs(p.x-stop.gateX)<=11&&Math.abs(p.y-stop.gateY)<=6
    ||railStationAt(floor,p.x,p.y)===stop);
  };
  // A wall is revealed by the visible floor it borders, never by a ray
  // through empty sky. Otherwise detached corner stones float over the fog.
  const visibleGround=(x:number,y:number)=>(perimeter?perimeter.ground(x,y):ground(x,y))||riding&&railTrackAt(floor,x,y);
  const terrainSight=(sight:(x:number,y:number)=>boolean)=>terrainVisibility(w,h,
   perimeter?(x,y)=>!perimeter.wall(x,y)&&sight(x,y):sight,visibleGround,clip,!!perimeter);
  const terrainCanSee=terrainSight(canSee);
  const normalTerrain=eclipse?terrainSight(canSeeNormal):undefined;
  const shadow=(x:number,y:number)=>floor===1&&state.bridge?.phase==='down'&&insideRect(x,y,crossing)?2:sealedRoom&&insideRect(x,y,C.cooperative.room)?2:terrainCanSee(x,y)||stationVisible(x,y)?0:normalTerrain?.(x,y)?1:2;
  fog.clear();
  const left=Math.max(0,clip.x),right=Math.min(w,clip.r+1),top=Math.max(0,clip.y),bottom=Math.min(h,clip.b+1);
  tileCovered=(x,y)=>x>=left&&x<right&&y>=top&&y<bottom&&shadow(x,y)>0;
  for(let y=top;y<bottom;y++){
   for(let x=left;x<right;){
    const shade=shadow(x,y);
    if(shade===0){x++;continue;}
    const start=x++;while(x<right&&shadow(x,y)===shade)x++;
    fog.fillStyle(shade===1?0x100819:0x030912,shade===1?.88:1).fillRect(start*T,y*T,(x-start)*T+.5,T+.5);
   }
  }
  eclipseMarkers?.clear();
  if(eclipseMarkers&&eclipse){
   const risk=(x:number,y:number)=>inDarkArena(x,y)&&canSeeNormal(x,y)&&darkTile(x,y)!=='#'&&darkTile(x,y)!=='M'
    &&!eclipseSafeKeys.has(y*w+x);
   for(let y=top;y<bottom;y++){
    for(let x=left;x<right;){
     if(!risk(x,y)){x++;continue;}
     const start=x++;while(x<right&&risk(x,y))x++;
     eclipseMarkers.fillStyle(0xa737b3,.18).fillRect(start*T+1,y*T+1,(x-start)*T-2,T-2)
      .lineStyle(1,0xe291ee,.48).strokeRect(start*T+2,y*T+2,(x-start)*T-4,T-4);
    }
   }
   for(const {x,y} of eclipse.safeTiles??[]){
    if(!canSeeNormal(x,y))continue;
    eclipseMarkers.fillStyle(0xe4be62,.22).fillRect(x*T+2,y*T+2,T-4,T-4)
     .lineStyle(2,0xffe3a1,.92).strokeRect(x*T+3,y*T+3,T-6,T-6);
   }
  }
 }
 waystation?.update(canSeeBody,scene.player,scene.time.now);
 const endingActive=ending?.update(arena||floor===2&&inSnowArena(scene.player.x,scene.player.y),now,canSeeBody);
 revival.clear();
 for(const mark of state.respawning??[]){
  if(mark.due<now||!canSee(mark.x,mark.y))continue;
  const x=(mark.x+.5)*T,y=(mark.y+.6)*T,r=T*(.28+.085*Math.sin(now*.008));
  revival.fillStyle(0x84ffed,.18).fillEllipse(x,y,2*r,r).lineStyle(1.6,0x9cfff4,.9).strokeEllipse(x,y,r*2,r);
  for(let i=0;i<5;i++){const angle=now*.003+i*2*Math.PI/5;revival.fillStyle(0xf1ffff,.88).fillCircle(x+r*Math.cos(angle),y+r*.5*Math.sin(angle),2);}
 }
 countdown.setVisible(false);
 if(state.bossDue&&state.bossDue>now&&state.stairs){
  const exit=interactProps.find((p:any)=>p.kind==='stairs');
  if(exit&&canSee(exit.x,exit.y)){
   const mins=Math.ceil((state.bossDue-now)/60000);
   const text='ボス復活まで '+Math.floor(mins/60)+'h '+mins%60+'m';
   if(countdown.getData('label')!==text)countdown.setData('label',text).setText(text);
   countdown.setPosition((exit.x+.5)*T,(exit.y-.25)*T).setVisible(true);
  }
 }
 const stairsOpen=bossStairsVisible(state,now,bossId,endingActive);
 mechanisms?.update(stairsOpen,canSee,canSeePresentation);railway?.update(canSee);snow?.update(canSee,stairsOpen,canSeePresentation);
 arcBurst?.update(canSee);
 const defeatActive=floorCombat?.update(state,now,canSee,canSeePresentation);
 bossIntro.update(opening&&state.bossEncounter?.phase==='opening'?introPose:undefined,arena?11.08*T:undefined);
 story?.update(railNow(scene),canSeeBody);
 const floorStairsOpen=scene.packet.adventure.snapshot.stairs&&!defeatActive;
 const bossChest=state.bossChest;
 const bossChestVisible=!!bossChest&&(floor>=3?floorStairsOpen:stairsOpen)&&belongs(bossChest.x,bossChest.y)&&canSee(bossChest.x,bossChest.y);
 if(bossChest&&bossChestVisible){
  const texture=bossChest.opened?'online_chest_diamond_open':'online_chest_diamond';
  if(!bossChestImage){
   bossChestImage=scene.add.image((bossChest.x+.5)*T,(bossChest.y+1)*T+4,texture).setOrigin(.5,1)
    .setDisplaySize(67,67).setDepth(bossChest.y+.85).setName('boss-diamond-chest').setInteractive({useHandCursor:true});
   bossChestImage.on('pointerdown',(pointer:any,_x:number,_y:number,event:any)=>{
    event?.stopPropagation();
    const id=scene.packet.adventure?.snapshot.bossChest?.id;
    if(id&&(isPrimaryAction(pointer)||pointer.rightButtonDown())&&!scene.busy&&scene.hud?.overlayMode==='none')scene.tapAdventure(id);
   });
  }else if(bossChestImage.texture.key!==texture)bossChestImage.setTexture(texture).setDisplaySize(67,67);
  const x=(bossChest.x+.5)*T,y=(bossChest.y+1)*T+4,depth=bossChest.y+(bossChest.opened ? .38 : .85);
  if(bossChestImage.x!==x||bossChestImage.y!==y)bossChestImage.setPosition(x,y);
  if(bossChestImage.depth!==depth)bossChestImage.setDepth(depth);
  bossChestImage.setAlpha(bossChest.eligible?1:.6);
 }
 if(bossChestImage){bossChestImage.setVisible(bossChestVisible);bossChestImage.input.enabled=bossChestVisible&&!bossChest?.opened;}
 magmaScenery?.update(canSee,floorStairsOpen);stormScenery?.update(canSee,floorStairsOpen);darkScenery?.update(canSee,floorStairsOpen);sakuraScenery?.update(state,canSee);elementalScenery?.update(state,canSee);floorPanels?.update(canSee);objectLights?.update(canSee);for(const p of interactProps){const image=props.get(p.id);if(p.kind==='rail_board')image?.setVisible(canSee(p.x,p.y)&&!scene.packet.players.some((r:any)=>r.railTrip&&r.railTrip.reverse===p.id.endsWith('boss')));if(p.id==='stairs')image?.setVisible(stairsOpen||state.exitUnlocked===true);if(p.id==='snow_stairs')image?.setVisible((stairsOpen||state.exitUnlocked===true)&&canSee(p.x,p.y));if(floor>=3&&(p.kind==='stairs'||p.id==='magma_reward'||p.id==='storm_reward'||p.id==='dark_reward'))image?.setVisible((floorStairsOpen||p.kind==='stairs'&&state.exitUnlocked===true)&&canSee(p.x,p.y));if(floor===3&&p.kind==='hearth')image?.setAlpha(scene.packet.adventure.snapshot.magmaHearthUsed?.includes(scene.packet.active?.id)?.55:1);if(p.id==='storm_hearth')image?.setAlpha(scene.packet.adventure.snapshot.stormHearthUsed?.includes(scene.packet.active?.id)?.55:1);if(p.id==='dark_hearth')image?.setAlpha(scene.packet.adventure.snapshot.darkHearthUsed?.includes(scene.packet.active?.id)?.55:1);if(p.id==='snow_hearth')image?.setAlpha(scene.packet.adventure.snapshot.snowHearthUsed?.includes(scene.packet.active?.id)?.55:1);if(p.id==='snow_reset')image?.setVisible(!state.wallBroken&&!!state.snowball&&(state.snowball.x!==p.x||state.snowball.y!==p.y)&&canSee(p.x,p.y));if(p.id==='snow_start')image?.setVisible(scene.packet.adventure.snapshot.bossEncounter?.phase==='waiting'&&canSee(p.x,p.y));const clickable=image?.visible&&canSee(p.x,p.y)&&!(p.kind==='chest'&&openedChests.has(p.id));if(image?.input)image.input.enabled=clickable;if(scene.adventureHover===p.id&&!clickable)scene.adventureHover=undefined;}flow.clear();if(floor===1){for(const f of falls){for(let i=0;i<8;i++){const dy=(scene.time.now*.14+i*f.h/8)%f.h;flow.lineStyle(1.4,0xc2fffa,.2+(i%3)*.12).lineBetween(f.x-6+(i%3)*5,f.y-f.h+dy,f.x-6+(i%3)*5,f.y-f.h+Math.min(f.h,dy+16));}flow.lineStyle(1,0x9ff9ff,.25).strokeEllipse(f.x,f.y-4,14+(scene.time.now*.04)%22,4);}}swordArc.clear();const lightVisible=partyHasLight(allies,state);
 const veil=floor===5&&darkLordVeiled(state,now);
 let roseAuraPoint: {x:number;y:number}|undefined;
 let roseAuraDepth=0;
 for(const [id,n]of enemies){
 if(n.dead)continue;
 const enemy=enemyIndex.get(id);
 if(floor===1&&n.stepping&&scene.time.now-n.strideAt>Math.max(750,n.stepDuration*3)){
  scene.tweens.killTweensOf(n.root);
  n.stepping=false;n.moving=false;n.queue=[];n.stepTarget=undefined;n.lead=undefined;
  n.root.setPosition((n.x+.5)*T,(n.y+.95)*T);
 }
 const tall=!!(enemy?.boss||enemy?.elite||enemy?.retainer);
 const visible=!(enemy?.boss&&scene.bossCinematicActive)&&!(id==='dark_lord'&&veil)&&(tall?canSeeBody:canSee)(n.x,n.y)&&enemyVisible(!!enemy?.hidden,allies,state);
 if(n.lead){
  const {vx,vy,at,x,y}=n.lead;
  const age=scene.time.now-at;
  const safe=scene.soloDungeon&&visible&&!tall&&!mobWarnings.has(id)&&
   Math.abs(n.x-scene.player.x)+Math.abs(n.y-scene.player.y)>3;
  const offset=safe?T*enemyLead(age,200):0;
  n.root.setPosition(x+vx*offset,y+vy*offset);
  if(!safe||age>=200)n.lead=undefined;
 }
 if(n.root.visible!==visible)n.root.setVisible(visible);
 if(n.body.input)n.body.input.enabled=visible;
 if(!visible)continue;
 // Phaser queues a display-list sort even when setDepth receives the same value.
 const depth=n.root.y/T-.1;
 if(n.root.depth!==depth)n.root.setDepth(depth);
 n.root.setAlpha(lightVisible?1:enemy?.key==='m_ghost'&&!enemy?.vulnerable?.4:1);
 if(enemy){
  const name=enemy.prismatic?'✦ '+enemy.name:enemy.name;
  if(n.label.text!==name)n.label.setText(name);
 }
 const direction=DIRECTION[n.dir as keyof typeof DIRECTION]??0;
 if(n.art&&enemy){
  const cue=mobWarnings.get(id);
  const healing=enemy.key==='snow_healer'?state.snowHealing:undefined;
  const boss=healing?enemyIndex.get(SNOW_FLOOR.boss.id):undefined;
  if(healing&&boss&&healing.x===n.x&&healing.y===n.y){
   const dx=boss.x-n.x,dy=boss.y-n.y;
   const dir=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
   if(drawCardinalMob(n,n.art,scene.time.now,now,{dir,castAt:healing.startedAt,resolvesAt:healing.endsAt})){overhang.show(n.body,tileCovered,n.root);continue;}
  }
  if(drawCardinalMob(n,n.art,scene.time.now,now,cue)){
   if(floor===1)drawFirstStrike(n,enemy.key,scene.time.now,swordArc,true);
   overhang.show(n.body,tileCovered,n.root);
   continue;
  }
 }
 if(floor===3&&enemy){
 updateMagmaEnemy(n,enemy,enemy.boss?state.telegraphs.find((w:any)=>w.source===enemy.id&&w.resolvesAt>now)??magmaCombat?.activeCast():undefined,scene.time.now,now);
 }else if(floor===4&&enemy){
  updateStormEnemy(n,enemy,enemy.boss?state.telegraphs.find((w:any)=>w.source===enemy.id&&w.resolvesAt>now)??stormCombat?.activeCast():undefined,scene.time.now,now);
 }else if(floor===5&&enemy){
  const rose=id==='dark_lord'&&hasDarkLordRose(state,enemy.hp,enemy.max);
  updateDarkEnemy(n,enemy,enemy.boss?(mobWarnings.get(id)?.resolvesAt??0)>now?
   mobWarnings.get(id):darkCombat?.activeCast():undefined,scene.time.now,now,rose);
  if(rose){
   roseAuraPoint={x:n.root.x,y:n.root.y};
   roseAuraDepth=n.root.depth;
  }
 }else if(stage&&enemy){
  const warning=mobWarnings.get(id);
  const resolved=enemy.boss?elementalCombat?.activeCast():undefined;
  drawElementalEnemy(n,enemy.key,scene.time.now,now,(warning?.resolvesAt??0)>now?warning:resolved&&{...resolved,resolved:true,poseImpactAt:n.swingAt,impactDuration:elementalCombat?.impactDuration()});
 }else if(floor===6&&enemy){
  const warning=mobWarnings.get(id);
  const resolved=enemy.boss?sakuraCombat?.activeCast():undefined;
  drawSakuraEnemy(n,enemy.key,scene.time.now,now,(warning?.resolvesAt??0)>now?warning:resolved&&{...resolved,resolved:true,poseImpactAt:n.swingAt});
 }else if(floor===2&&enemy){
 const age=scene.time.now-n.swingAt,attack=age>=0&&age<SNOW_BOSS_SWING_MS;
 const moving=n.moving?Math.max(0,Math.min(1,(scene.time.now-n.strideAt)/n.stepDuration)):0;
 const cast=enemy.boss?snow?.bossCastRow():undefined;
 if(enemy.boss){
  const facing=cast===undefined&&attack?(DIRECTION[n.swingDir as keyof typeof DIRECTION]??direction):direction;
  applySnowBossMotion(n.body,facing,n.moving?moving:undefined,age,n.size,cast);
  if(n.hitUntil<scene.time.now)n.body.setTint(0xacc9fa).setPosition(0,0).setAngle(0);
 }else{
 const phase=attack?Math.sin(age/SNOW_BOSS_SWING_MS*Math.PI):0;
 const flight=enemy.key==='snow_raven',hop=enemy.key==='snow_hare',wisp=enemy.key==='snow_healer';
 const cast=wisp?state.snowHealing:undefined,boss=cast?enemyIndex.get(SNOW_FLOOR.boss.id):undefined;
 const castFacing=boss?(Math.abs(boss.x-n.x)>Math.abs(boss.y-n.y)?(boss.x<n.x?'left':'right'):(boss.y<n.y?'up':'down')):n.dir;
 const bob=wisp?8+Math.sin(scene.time.now*.006)*3+(cast?3:0):flight?7+Math.sin(scene.time.now*.011)*3:n.moving?Math.abs(Math.sin(moving*Math.PI*(hop?1:2)))*(hop?10:4):Math.sin(scene.time.now*.003+id.length)*1.1;
 const pose=snowEnemyFrame({key:enemy.key,dir:attack?n.swingDir:castFacing});
 const airborne=enemy.key==='snow_raven'&&Math.sin(scene.time.now*.011)>0;
 const stride=n.moving&&(enemy.key==='snow_hare'?moving>.2&&moving<.82:Math.sin(moving*Math.PI*2)>.15);
 let key=airborne||stride?pose.key+'_walk':pose.key,frame=pose.frame;
 if(enemy.key==='snow_retainer'||wisp)key=pose.key;
 if(cast)frame+=4;
 const frameName=String(frame);
 if(n.body.texture.key!==key||n.body.frame.name!==frameName)n.body.setTexture(key,frameName);
 n.body.setDisplaySize(n.size*n.body.width/n.body.height*(1+phase*.08),n.size*(1-phase*.07));
 if(n.hitUntil<scene.time.now){
  const dx=n.dir==='left'?-1:n.dir==='right'?1:0,dy=n.dir==='up'?-1:n.dir==='down'?1:0;
  n.body.setPosition(wisp?Math.sin(scene.time.now*.003)*1.6:dx*phase*12,dy*phase*7-bob).setAngle((n.moving?Math.sin(moving*Math.PI*2)*2:0)+dx*phase*10);
 }
 }
 if(enemy.boss&&cast===undefined&&attack&&age>=SNOW_BOSS_STRIKE_MS&&age<350){
  const f=(age-SNOW_BOSS_STRIKE_MS)/(350-SNOW_BOSS_STRIKE_MS),theta=direction===1?Math.PI:direction===2?0:direction===3?-Math.PI/2:Math.PI/2;
  for(const [stroke,color,alpha] of [[12,0x2b8bff,.28],[5,0x80eaff,.7],[2,0xe0fbff,1]]){
   swordArc.lineStyle(stroke,color,alpha*(1-f));swordArc.beginPath();swordArc.arc(n.root.x,n.root.y-36,16+f*78,theta-1.5,theta+1.5,false);swordArc.strokePath();
  }
 }
 }else if(id==='vesper'||id.startsWith('vesper-retainer-')){
 const swingAge=scene.time.now-n.swingAt,activeSwing=swingAge<VESPER_SWING_MS;
 const facing=activeSwing?(DIRECTION[n.swingDir as keyof typeof DIRECTION]??direction):direction;
 const stride=n.moving?Math.max(0,Math.min(1,(scene.time.now-n.strideAt)/n.stepDuration)):undefined;
 const rest=scene.packet.adventure.snapshot.bossEncounter?.smash,age=rest?railNow(scene)-rest.at:-1;
 // A newer step or attack can interrupt the recovery. Never resume the stab after it.
 const sinceRecovery=age-1990;
 const stabbing=id==='vesper'&&rest&&!scene.packet.adventure.snapshot.bossEncounter?.rainUsed&&age>=0&&age<rest.duration&&
  (sinceRecovery<0||(!n.moving&&swingAge>=sinceRecovery&&scene.time.now-n.strideAt>=sinceRecovery));
 if(stabbing)applyVesperGroundStab(n.body,age);
 else{
  const cast=id==='vesper'?mobWarnings.get(id):undefined;
  const rainAt=cast?.kind==='starRain'?cast.resolvesAt:n.rainImpact;
  const dt=now-rainAt;
  if(id==='vesper'&&rainAt&&(dt<0||dt<535&&!n.moving&&swingAge>=dt)){
   const lift=Math.min(-220,(dt+(cast?.durationMs??1900))*1.39-1550);
   applyVesperGroundStab(n.body,1800+(dt<0?Math.max(dt,lift):dt*3.67));
  }else applyVesperMotion(n.body,facing,stride,swingAge,id!=='vesper');
  if(id==='vesper'&&activeSwing)drawVesperSweep(swordArc,n.root.x,n.root.y,facing,swingAge-VESPER_STRIKE_MS);
  else if(swingAge>=VESPER_STRIKE_MS&&activeSwing){
   drawVesperSlash(swordArc,n.root.x,n.root.y-24,facing,(swingAge-VESPER_STRIKE_MS)/(VESPER_SWING_MS-VESPER_STRIKE_MS),true);
  }
 }
 }else if(id==='guardian'||id==='weaver')n.body.setFrame((id==='weaver'?4:0)+direction);else if(n.mob)n.body.setFrame(n.mob.row*4+direction+(n.moving?(1+Math.floor(scene.time.now/100)%2)*4:0));if(floor===1&&id!=='vesper'&&n.hitUntil<scene.time.now)n.body.y=n.moving?-Math.abs(Math.sin(scene.time.now*.02))*2:Math.sin(scene.time.now*.003+id.length)*.6;
 if(floor===1&&enemy&&armedStrike(enemy.key)){
  const swing=drawArmedStrike(n,enemy.key,scene.time.now,swordArc);
  if(swing){overhang.show(swing,tileCovered,n.root);continue;}
 }else if(floor===1&&enemy&&!enemy.boss&&!enemy.retainer)drawFirstStrike(n,enemy.key,scene.time.now,swordArc);
 if(floor>=3&&enemy?.boss&&enemy.hp>0&&(enemy.stunnedUntil??0)>now){
  showFinale(n.body,floor,'hurt',n.size*(floor===3?1.18:floor===5?1.13:1));
 }
 if(enemy?.prismatic&&enemy.boss){
  if(n.hitUntil<scene.time.now)n.body.setTint(0xffcc52,0xfff7a5,0xff7981,0xffb442);
  const t=scene.time.now*.002;
  for(let i=0;i<9;i++){
   const a=t+i*2.4,x=n.root.x+Math.sin(a)*n.size*.47,y=n.root.y-n.size*((t*.24+i/9)%1);
   const r=1.8+Math.sin(3*a)*1.5;
   swordArc.lineStyle(1.7,0xffec91,.95).lineBetween(x-r,y,x+r,y).lineBetween(x,y-r*2,x,y+r*2);
  }
 }
 overhang.show(n.body,tileCovered,n.root);
 }
 if(darkCombat){
  const aura=darkCombat.roseAura;
  aura.update(roseAuraPoint,roseAuraDepth,scene.time.now);
  if(roseAuraPoint){
   overhang.show(aura.rear,tileCovered,undefined,-.03);
   overhang.show(aura.front,tileCovered,undefined,.03);
  }
 }
 if(arena)rain.update(state,now);arenaFX.update(arena,belongs);if(scene.packet.adventure?.snapshot.telegraphs.length)danger.setAlpha(.75+Math.sin(scene.time.now*.012)*.2);},destroy(){messages.clear('turn');scene.bossCinematicActive=false;story?.destroy();bossIntro.destroy();ending?.destroy();overhang.destroy();rain.destroy();arenaFX.destroy();swordArc.destroy();for(const n of enemies.values()){scene.tweens.killTweensOf(n.root);scene.tweens.killTweensOf(n.body);n.root.destroy();}enemies.clear();releaseCardinalMobs(scene,floor);for(const image of webSprites.values())image.destroy();webSprites.clear();enemyEffects.destroy();mechanisms?.destroy();railway?.destroy();snow?.destroy();magmaScenery?.destroy();stormScenery?.destroy();camp?.destroy();waystation?.destroy();spiritRavine?.destroy();stormFog?.destroy();darkScenery?.destroy();sakuraScenery?.destroy();elementalScenery?.destroy();darkFog?.destroy();eclipseMarkers?.destroy();eclipseHint?.destroy();arcBurst?.destroy();floorCombat?.destroy();floorPanels?.destroy();objectLights?.destroy();sideEventArt.destroy();surveyorSpeech?.destroy();}};
}
