import {backKeyArt} from './backKey';
import {trackIconSources} from './iconCache';
import {directions,footprint,heading,type Heading} from './skillAim';
import {castTime,playAbsorb,playSix,preloadSix,sixPose,technique} from './sixCast';
import {returnMs} from './arcAbsorb';
import {family as weaponFamily,wielded,slotInfo,sockets,describeSkill} from './mastery';
import {commonArts,playCommon} from './commonFx';
import {showMastery} from './masteryFx';
import {mountDossier,mountGuide,mountFloorHints} from './ramilGuide';
import {openPrologue} from './prologue';
import {townSignStyle} from './townSign';
import {translate as translateVillage} from '../i18n';
import {mountVillage} from './village';
import {loadCues,cue as actionCue,proximity} from './actionCues';
import {defending,noxTarget} from './adventure/noxDefense';
import {ramilBlocks} from './adventure/ramilBlocking';
import {setVillageRace,townName,publicPlaza,plazaSeat} from './townMode';
import {aqua} from './aquabelle';

import {trackReturn} from './resume';
import {isSanctuary,mountSanctuary,lessonBlocked,objects} from './firstSteps';
import {soloRoom,quietSolo,previewStep,routeDuration} from './soloMotion';
import {mountZeroAudio,preloadZeroAudio,attackVoice,swingCue,zeroCue,commonCue} from './zeroAudio';
import {activeArmorSet} from '../armorSets';
import {arcadiaArt} from '../astralWeapons';
import {growthBudget,xpNeeded} from './growth';
import {DEEP_THEMES,MAX_DUNGEON_FLOOR} from './adventure/deepThemes';
import {innBlocked,innInteractionAt,mountInnInterior} from './inn';
import {MapAssetCache} from './mapAssets';
import {preloadNpcVoices,installNpcVoice,playNpcVoice} from './npcVoices';
import {mountFloorRoster} from './floorHud';
import {createSessionPoll} from './sessionPoll';
import {installInputCleanup} from './inputCleanup';
import {mountPerformanceTrace} from './performanceTrace';
import {firstMetadataOffset,deferredReadDelay,backgroundRetryDelay} from './requestTiming';
import {combatSyncInterval,worldSyncInterval,needsCombatRefresh} from './syncCadence';
import {mergeTownLive,townLive} from './townLive';
import {actionSoundVolume} from './actionAudio';
import {playRecallEffect} from './adventure/recallEffect';
import {preloadBoots,prepareBoots,preloadGloves} from './bootsArt';
import {mountElementImpacts,playSpiritImpactSound,preloadElementImpacts} from './adventure/elementEffects';
import {playSpiritSkillEffect,spiritSkillImpactMs} from './adventure/spiritSkillEffects';
import {preloadPlayerEffects,mountPlayerEffects} from './adventure/playerEffects';
import {preloadEnemyEffects}from './adventure/enemyEffects';
import {dungeonWalk}from './adventure/motion';
import {RoomFrames} from './adventure/roomFrames';
import {combatPulse,mergeCombatPulse,reconcileWorldMetadata,type CombatPulse}from './adventure/realtimePulse';
import {quickSlots} from './quickSlots';
import {mountRedesignedModals} from './redesignedModals';
import {preloadPanelAudio,playPanelChanges} from './adventure/panelAudio';
import {bossCinematicLocked} from './adventure/bossCinematic';
import {bossStage,inStage} from './adventure/stage';
import {emoteText,speakEmote,emoteFromMessage,emoteFrame,EMOTE_ART,prepareEmoteArt,preloadEmoteVoices,installEmoteVoice} from './emotes';
import {mountInbox} from './inbox';
import {neutralHudPanel,crystalPanel,crystalMenu,crystalStatus,crystalFrames,crystalRefresh,crystalMiniMap,hudCaption,MENU_ART_KEY,MENU_ART_PATH,refreshRequestBadges} from './crystalHud';
import {railPose,railPropSide,railwayForFloor} from './adventure/railRoute';
import {renderRailActor,railNow} from './adventure/railway';
import {movementStepMs,attackTiming,attackPhaseAt,offhandDelay,skillTiming,baseAttackMs,weaponAttackSpeed,enemyAttackSpeed,type AttackMotion} from './adventure/combatProfiles';
import {originalMuzzle} from '../motionLab/originalWeaponRig';
import {installMovementKeys} from './movementKeys';
import {isTap,isPrimaryAction,startTapAction,advanceTapAction,type TapTarget} from './tapActions';
import {IMPACT_TYPES,impactPath,playWeaponImpact} from './weaponImpact';
import {mountCriticalImpact,preloadCriticalImpact} from './criticalImpact';
import {equippedLook} from './moonlit/look';
import {prepareOutfit,releaseOutfits} from './moonlit/paint';
import {plazaObjects} from './gardenPlaza';
import {baseEquipmentKey,equippedExtraHp,isEquipmentVariant,equipmentCatalogKey} from '../equipmentVariants';
import {requestEquipmentArt} from '../lazyEquipmentArt';
import {windEquipmentKey} from '../windEquipment';
import {SE_DEFS} from '../audio/config';
import {Audio} from '../audio/manager';
import {onlineCameraFollow} from './cameraFollow';
import {mountDeathTransition} from './deathTransition';
import {ACTOR_FALL_DURATION,actorFallPose,type ActorFall} from './actorFall';
import {mountActorFallArt,prepareActorFallArt,type ActorFallLook} from './actorFallArt';
import {crestKey} from './crest';
import {GUILD_FLAGS} from './guildFlags';
import {openCommerce} from './commerceUI';
import {openBarber,drawBarber} from './barber';
import {mountHousingUI,mountHousingTown,mountHouseInterior} from './housingUI';
import {HOUSES,HOUSING_STALL,houseAtDoor,houseBlocked} from './housingCatalog';
import {adventureBgm} from './adventure/music';
import {predictedWorld, movementAccepted, lootSoundForAction} from './responsiveness';
import {installTownTextInput} from './textInput';
import {WEAPON_AUDIO,playTownWeaponSound} from './weaponAudio';
import type Phaser from 'phaser';
import {SNOW_FLOOR} from './adventure/snowLayout';
import {MAGMA_FLOOR} from './adventure/magmaLayout';
import {STORM_FLOOR} from './adventure/stormLayout';
import {DARK_FLOOR} from './adventure/darkLayout';
import {elementalFloor,isElementalFloor} from './adventure/elementalLayout';
import {SAKURA_FLOOR} from './adventure/sakuraLayout';
import {darkLordVeiled} from './adventure/darkLordArt';
import {mountAdventureView} from './adventure/view';
import {SURVEYOR_ID} from './adventure/surveyor';
import {mergeSideEvent,requestSideEvent,sameSideTile,sideEventBlocked,sideEventStrikeTarget,type SideEventAction} from './adventure/sideEvents';
import {ORIGIN_FLOOR, ZERO_FLOOR, floorName, elementalDestination} from './adventure/floorLabels';
import {openZeroStairs, zeroDestinationPayload} from './adventure/zeroStairs';
import './adventure/zeroStairs.css';
import {openSideEventShop} from './adventure/sideEventShop';
import {entrySafe,adventureBlocked,ADVENTURE_W,ADVENTURE_H,ADVENTURE_MONSTERS,ADVENTURE_PROPS} from './adventure/layout';
import {equipmentIconTexture} from '../artRefresh';
import {NPC_DIRECTION_FRAME,NPC_GESTURE_CYCLE_MS,NPC_IDLE_INTERVAL,npcGestureFrame} from './npcPresentation';
import {BOOTS_DEFS,NECKLACE_DEFS,expansionEquipmentKey,expansionArt} from '../townEquipment';
import {WAREHOUSE_DOOR,interactionAt,canInteract,townInteractions,type TownInteraction} from './townInteractions';
import {mountTownEquipmentUI} from './equipmentUI';
import { Player, makeWeapon, makeShield } from '../player';
import { PlayerAnimation } from '../playerAnimation';
import { TOWN_STEP_MS,townWalkPose } from './walkPose';
import {weaponSkill,planSkill} from '../weaponSkills';
import {BOW_DRAW_MS,playPaintedSkill,skillImpactTime,VOLLEY_MOTION_MS,volleyPhase} from '../skillEffects';
import {chatBubbleText} from './chatBubble';
import { ELEMENT_INFO, makeItem } from '../data';
import { ITEM_CATALOG, ITEM_CATALOG_CODE } from '../itemCatalog';
import {defensiveSlots,equipmentDefence} from './equipmentDefence';
import type {Item,ItemKind,Weapon,Shield} from '../types';
import {createCelestialAura} from './celestialAura';
import {EquipmentRenderer} from '../equipmentRenderer';
import {groundDropAvailable,walkoverDrop} from './groundLoot';
import {mountGroundLootView} from './groundLootView';
import {BOSS_CHEST_IDS,CHEST_REACH,bossChestBlocks,fixedChestBlocks} from './adventure/chests';
import {townPath,type TownTile} from './gridPath';
import {entrySeats,snowSeats,waystationSeats,townSeats,houseSeats,seatAtCell,seatAtPoint,seatBodyPosition,type SeatSpot} from './seats';
import {townArtClaimsClick} from './townPointer';
import {mountVillageShopView} from './villageShopView';
import { versionedPlayerAssetPath,playerFrameIndex, playerSheetKey,makePlayerArmor,isPlayerArmor } from '../playerAppearance';
import { IS_MOBILE, MAP_X,MAP_Y,MAP_W,MAP_H,GAME_W,GAME_H } from '../layout';
import { world, dungeonAttack, townMetadata, type GroundItem, type OnlineCharacter, type WorldState, type WorldPlayer, type TrainingHit } from './worldApi';
import { getSpiritEgg } from './spiritEggs';
import { SPIRIT_SKILLS, SPIRIT_SKILL_POWER, SPIRIT_SKILL_STEPS, spiritSkillTiles } from './spiritSkills';
import {readPanelSkill,type PanelSkillKind} from './panelSkillSelection';
import { combatPointVisible, mountCombatFeedback } from './combatFeedback';
import { TOWN_COLUMNS,TOWN_ROWS,TOWN_MIN_X,TOWN_MIN_Y,TOWN_MAX_X,TOWN_MAX_Y,TOWN_TILE as TILE,TOWN_TREES,TOWN_LAMPS,TRAINING_TARGET,townBlocked } from './townLayout';
import {entryMessageId,messagesAfterEntry,playTownSound,preloadFootsteps} from './presentation';
import {mountTownLoading,type TownLoading} from './townLoading';
import { mountTownChat } from './chat';



// Use the running game's Phaser and UIScene. This also keeps deployed solo rules intact.
export function installOnlineScenes(host:Phaser.Scene,lobby:(scene:Phaser.Scene)=>void){
 if(host.scene.manager.keys.OnlineTownScene)return;
 const SceneBase=Object.getPrototypeOf(Object.getPrototypeOf(host)).constructor as new(key:string)=>Phaser.Scene;
 const HudBase=host.scene.get('UIScene').constructor as new()=>any;
 class Lobby extends SceneBase{
  constructor(){super('OnlineLobbyScene');}
  create(){
   const image=this.add.image(GAME_W/2,GAME_H/2,'title_citadel_v1');image.setScale(Math.max(GAME_W/image.width,GAME_H/image.height));lobby(this as Phaser.Scene);}
 }
 class Town extends SceneBase{
  levelCueCharacter?:string;levelCueLevel=1;
  playerSignature='';adventureBoardPending=false;musicName='';cameraFollow?:ReturnType<typeof onlineCameraFollow>;deathRevision=0;deathPlaying=false;deathReveal=false;remoteDeaths:Record<string,number>={};deathReady?:()=>void;
  moveQueue:TownTile[]=[];moveSending=false;lastMoveSent=0;confirmedPacket?:WorldState;
  private pendingBossWarp?:{revision:number;retryAt:number;failures:number;requesting:boolean};
  private heldAdventureInteraction?:{id:string;direction:string;x:number;y:number};
  combatPulseTimer?:ReturnType<typeof setInterval>;combatPulseBusy=false;lastWorldSnapshotAt=0;
  get playerAttackMs(){return this.packet.active?.attackCooldownMs??baseAttackMs(this.player.weapon?.weaponType);}
  get moveStepMs(){return movementStepMs(this.packet?.active?.moveStepMs,this.speedPanelActive(this.packet?.active?.id));}
  speedPanelActive(id?:string){const a=this.packet?.adventure;return !!(id&&a?.inside&&a.floor<=2&&(a.snapshot.speedPanelUntil?.[id]??0)>railNow(this));}
  lastMotionReplyAt=0;motionPause=false;attackPending=false;motionSession=crypto.randomUUID();motionSequence=0;
  lastBatchAccepted=1;
  ramilTour=false;
  dossier?:ReturnType<typeof mountDossier>;
  private prologue=false;
  lessonView?:ReturnType<typeof mountSanctuary>;
  get confirmedDungeonWalk(){return this.inDungeon&&!this.preview&&!this.lessonView;}
  get walkOrigin(){return this.confirmedDungeonWalk?this.moveQueue[this.moveQueue.length-1]??this.player:this.player;}
  private stopForBossWarp(revision:number){
   if(this.pendingBossWarp){
    this.pendingBossWarp.revision=Math.max(this.pendingBossWarp.revision,revision);
    return;
   }
   this.pendingBossWarp={revision,retryAt:0,failures:0,requesting:false};
   this.requestRevision++;
   this.stopClickPath();
   this.clearMoveInput();
   this.moveQueue.length=0;
   this.cancelAim();
   const self=this.actors.get(this.packet.active?.id??'');
   if(self){
    this.tweens.killTweensOf(self.anchor);
    self.queue.length=0;
    self.stepping=false;
    self.stepTarget=undefined;
    self.movingUntil=0;
   }
  }
  private newerBossWarp(revision:number|undefined,roomId:string|undefined,characterId:string|undefined){
   const current=this.confirmedPacket??this.packet;
   return !!current.adventure?.inside&&roomId===current.adventure.id&&characterId===current.active?.id&&
    (revision??0)>(current.adventure.bossWarpRevision??0);
  }
  private applyBossWarpPacket(state:WorldState,entryLoading?:TownLoading){
   const a=state.adventure,revision=a?.bossWarpRevision??0;
   if(!a?.inside||!this.newerBossWarp(revision,a.id,state.active?.id)||
    revision<(this.pendingBossWarp?.revision??0))return false;
   this.stopForBossWarp(revision);
   if(!this.transitioning){
    this.transitioning=true;
    this.confirmedPacket=state;
    // The new cohort may have arrived from other floors. Restart with the full actor list.
    this.scene.restart({state,preview:this.preview,entryLoading});
   }
   return true;
  }
  private noticeBossWarp(pulse:CombatPulse){
   if(!this.newerBossWarp(pulse.bossWarpRevision,pulse.roomId,pulse.characterId))return false;
   this.stopForBossWarp(pulse.bossWarpRevision!);
   void this.refreshBossWarp();
   return true;
  }
  private async refreshBossWarp(){
   const pending=this.pendingBossWarp;
   if(!pending||this.transitioning||pending.requesting||document.hidden||performance.now()<pending.retryAt)return;
   const generation=this.generation;
   pending.requesting=true;
   try{
    const state=await world('poll');
    if(generation!==this.generation)return;
    if(this.applyBossWarpPacket(state))return;
    const current=this.confirmedPacket??this.packet;
    if(!state.adventure?.inside||state.adventure.id!==current.adventure?.id||state.active?.id!==current.active?.id){
     this.pendingBossWarp=undefined;
     this.packet=this.confirmedPacket=state;
     this.syncPlayer();this.drawPlayers();
     return;
    }
    pending.retryAt=performance.now()+backgroundRetryDelay(++pending.failures,320,2400);
   }catch{
    if(generation===this.generation)
     pending.retryAt=performance.now()+backgroundRetryDelay(++pending.failures,320,2400);
   }finally{pending.requesting=false;}
  }
  private keyboardSteps=new WeakSet<TownTile>();
  private heldSteps=new WeakMap<TownTile,string>();
  get soloDungeon(){return this.confirmedDungeonWalk&&soloRoom(this.packet);}
  private partyPress?:{dir:string;token:string};
  async queueMove(x:number,y:number,key?:string,repeat=false,press?:string){
   if(this.motionPause||this.pendingBossWarp)return;
   if(bossCinematicLocked(this.packet.adventure,railNow(this),this.packet.active?.id)){this.stopClickPath();this.clearMoveInput();return;}
   if(this.packet.adventure?.railTrip)return;
   if(this.bossPlanning){try{await this.action('move',{x,y,press});}catch(e){this.log((e as Error).message);}return;}
   const confirmedWalk=this.confirmedDungeonWalk;
   if(this.moveQueue.length>=(confirmedWalk?6:3))return;
   const gen=this.generation,tile=press?{x,y,press}:{x,y};
   if(key&&confirmedWalk){
    this.keyboardSteps.add(tile);
    if(repeat&&this.moveSending)this.heldSteps.set(tile,key);
   }
   this.moveQueue.push(tile);
   if(!confirmedWalk){this.packet=predictedWorld(this.confirmedPacket??this.packet,this.moveQueue);this.drawPlayers();}
   if(this.moveSending)return;this.moveSending=true;
   if(confirmedWalk){
    this.requestRevision++;
    const actor=this.actors.get(this.packet.active?.id??'');
    if(actor&&!actor.stepping){
     actor.dir=x!==this.player.x?(x>this.player.x?'right':'left'):(y>this.player.y?'down':'up');
     actor.movingUntil=this.time.now+Math.min(90,this.moveStepMs);
    }
   }
   try{while(this.moveQueue.length&&gen===this.generation){
    if(confirmedWalk){
     if(this.motionPause)break;
     if(this.requestBusy){await new Promise(r=>setTimeout(r,16));continue;}
     const a=this.confirmedPacket?.adventure;if(!a?.inside)break;
     // Cancel only unsent auto-repeat steps. A tap or an in-flight receipt is never dropped.
     const held=this.heldSteps.get(this.moveQueue[0]);
     if(held&&this.movementKeys?.direction()!==held){this.moveQueue=[];this.lastMove=-Infinity;break;}
     const steps=this.moveQueue.slice(0,3),sequence=this.motionSequence+1;
     const reply=await dungeonWalk({session:this.motionSession,sequence,
      roomId:a.id,floor:a.floor,bossWarpRevision:a.bossWarpRevision??0,steps},()=>this.motionPause||gen!==this.generation);
     if(gen!==this.generation||!reply)break;
     this.motionSequence=sequence;
     if(this.noticeBossWarp(reply)||this.pendingBossWarp)break;
     this.lastMotionReplyAt=performance.now();this.moveQueue.splice(0,reply.ack.accepted);
     const merged=mergeCombatPulse(this.confirmedPacket??this.packet,reply);if(merged){playPanelChanges(this as Phaser.Scene,this.confirmedPacket,merged);this.confirmedPacket=merged;}
     if(reply.ack.stopped||this.motionPause||this.confirmedPacket?.adventure?.railTrip)this.moveQueue=[];
     if(merged){
      this.packet=merged;this.syncPlayer();this.drawPlayers(reply.ack.route??steps.slice(0,reply.ack.accepted));
      if(merged.adventure?.floor===2&&reply.ack.route&&reply.ack.route.length>reply.ack.accepted)
       this.adventureView?.slide?.(reply.ack.route);
     }
     if(reply.ack.stopped||this.motionPause){this.destination=undefined;break;}
     if(reply.ack.retryAfterMs>0)await new Promise(r=>setTimeout(r,reply.ack.retryAfterMs));
     continue;
    }
    const delay=Math.max(0,this.moveStepMs-(Date.now()-this.lastMoveSent));if(delay)await new Promise(resolve=>setTimeout(resolve,delay));if(gen!==this.generation)break;
    const candidates=this.moveQueue.slice(0,3),nearEnemy=this.inDungeon&&this.packet.adventure!.snapshot.enemies.some(e=>e.hp>0&&candidates.some(p=>Math.abs(e.x-p.x)+Math.abs(e.y-p.y)<=9));
    const batch=candidates.slice(0,!this.preview&&!this.inHouse&&!nearEnemy?3:1),batched=batch.length>1;
    const send=()=>this.action(batched?'walk_batch':'move',batched?{steps:batch}:{...batch[0]});this.lastMoveSent=Date.now();
    try{await send();}catch(e){if(gen!==this.generation||!/(移動が速すぎます|少し待ってください)/.test((e as Error).message))throw e;await new Promise(resolve=>setTimeout(resolve,this.moveStepMs));if(gen!==this.generation)break;this.lastMoveSent=Date.now();await send();}
    this.moveQueue.splice(0,batched?Math.max(1,this.lastBatchAccepted):1);
   }}catch(e){if(gen===this.generation){this.motionSession=crypto.randomUUID();this.motionSequence=0;this.moveQueue=[];this.destination=undefined;if(!confirmedWalk&&this.confirmedPacket){this.packet=this.confirmedPacket;this.syncPlayer();const a=this.actors.get(this.packet.active?.id??'');if(a){this.tweens.killTweensOf(a.anchor);a.queue=[];a.stepping=false;a.stepTarget=undefined;}this.drawPlayers();}this.log((e as Error).message);}}
   finally{if(gen===this.generation){this.moveSending=false;this.moveQueue=[];}}
  }
  adventureView?:ReturnType<typeof mountAdventureView>;adventureHover?:string;sceneWorld='town';sceneFloor=1;transitioning=false;
  housingUI?:ReturnType<typeof mountHousingUI>;housingModal=false;hoverHousing?:string;housePending?:string;
  get bossPlanning(){return this.inDungeon&&!!this.packet.adventure?.snapshot.turn&&this.player.x>=41&&this.player.x<=58&&this.player.y>=3&&this.player.y<=22;}
  get inInn(){return this.packet?.house?.id==='adventurers-inn';}
  innInteractionAt=innInteractionAt;
  get inHouse(){return !!this.packet?.house;}
  get worldKind(){return this.inHouse?'house:'+this.packet.house!.id:this.inDungeon?(bossStage(this.packet.adventure)?'dungeon:boss':'dungeon'):'town';}
  get inDungeon(){return !!this.packet?.adventure?.inside;}
  get sideEvent(){return this.inDungeon?this.packet.sideEvent??undefined:undefined;}
  blocked(x:number,y:number){
   if(this.lessonView)return lessonBlocked(this.packet as any,x,y);
   if(this.inInn)return innBlocked(x,y);
   if(this.inHouse)return houseBlocked(x,y,this.packet.house!);
   const adventure=this.packet.adventure;
   if(!this.inDungeon||!adventure)return townBlocked(x,y);
   const duel=adventure.snapshot.bossEncounter?.nox;
   if(duel&&adventure.floor===1&&duel.party[this.packet.active!.id]&&defending(duel,railNow(this))
     &&(!inStage(true,x,y)||duel.ramil.x===x&&duel.ramil.y===y))return true;
   const escort=adventure.snapshot.ramil;
   if(ramilBlocks(x,y,adventure.floor,adventure.snapshot.bossEncounter?.phase,escort&&"x" in escort?escort:undefined))return true;
   if(sideEventBlocked(this.sideEvent,x,y))return true;
   const {snapshot}=adventure,veil=snapshot.darkKingVeil;
   if(adventure.floor===5&&veil?.fromX===x&&veil.fromY===y&&darkLordVeiled(snapshot,railNow(this)))return true;
   const opened=snapshot.personalChests?.[this.packet.active?.id??''];
   if(snapshot.arsenal?.some(a=>(a.kind==='stone'||a.kind==='wall')&&a.until>railNow(this)&&a.tiles.some(t=>t.x===x&&t.y===y)))return true;
   return adventureBlocked(x,y,{...adventure.snapshot,floor:adventure.floor,railGates:adventure.railGates},opened);
  }
  enemyAt(x:number,y:number){
   if(this.lessonView?.kingAt(x,y))return this.packet.adventure!.snapshot.enemies[0];
   if(this.inHouse)return;
   if(!this.inDungeon)return x===TRAINING_TARGET.x&&y===TRAINING_TARGET.y?true:undefined;
   const adventure=this.packet.adventure;
   if(!adventure)return;
   const n=adventure.snapshot.bossEncounter?.nox;
   if(adventure.floor===1&&n?.party[this.packet.active!.id]){
    const foe=noxTarget(n,railNow(this),x,y);
    if(foe)return foe;
   }
   const veiled=adventure.floor===5&&darkLordVeiled(adventure.snapshot,railNow(this));
   return adventure.snapshot.enemies.find(e=>e.hp>0&&e.x===x&&e.y===y&&!(veiled&&e.id==='dark_lord'));
  }
  hoverInteraction?:TownInteraction;
  npcSprites=new Map<'guide'|'merchant',{sprite:Phaser.GameObjects.Image;row:number}>();
  private nextNpcPoseAt=0;
  private npcGesturesReady=false;
  warehousePending=false;
  packet!:WorldState;preview=false;player=new Player();playerGender='male';difficulty='normal';eventMode=false;floor=1;turn=0;
  playerHitEffects?:ReturnType<typeof mountPlayerEffects>;
  elementImpacts?:ReturnType<typeof mountElementImpacts>;
  dungeon={};discovered=new Set();discoveredEquipment=new Set(['w_iron_dagger','armor_leather']);secretQuests={fragments:0,kills:{},claimed:[],announced:[]};
  logHistory:{msg:string;type:string}[]=[];damageHistory:any[]=[];adventureHistory:any[]=[];
  busy=false;gameEnded=false;reviving=false;inBossRoom=false;floorBossDefeated=true;bossRewardClaimed=false;pendingEquipment=null;
  secretDualUnlocked=false;transformation=null;timeStopTurns=0;lanceSkillTurns=0;skillStepsRemaining=0;skillChargeRequired=100;skillPreview:any;
  holdBoostTier=0;holdStartedAt=0;heldDir=null;touchDir:string|null=null;shopRemaining={};weaponWonThisFloor=false;
  actors=new Map<string,{aura?:ReturnType<typeof createCelestialAura>;guildFlag?:any;body:any;anchor:any;shadow:any;leftFoot:any;rightFoot:any;label:any;x:number;y:number;dir:WorldPlayer['dir'];movingUntil:number;animation:PlayerAnimation;lastSnapshotAt:number;distance:number;weight:number;lastPoseTime:number;previousX:number;previousY:number;attackUntil:number;attackStarted:number;attackWindup:number;attackMotion?:AttackMotion;projectileLaunched:boolean;attackPoint?:{x:number;y:number};culled?:boolean;appearance?:WorldPlayer;weaponKey?:string|null;shieldKey?:string|null;renderer:EquipmentRenderer;weapon:Weapon|null;shield:Shield|null;stepMs?:number;queue:TownTile[];stepTarget?:TownTile;stepping:boolean;lastFacing:WorldPlayer['dir'];fall?:ActorFall;fallArt?:ReturnType<typeof mountActorFallArt>;knockbackAt?:number}>();
  combatFeedback?:ReturnType<typeof mountCombatFeedback>;
  criticalImpact?:ReturnType<typeof mountCriticalImpact>;
  private anticipation?:{dir:WorldPlayer['dir'];at:number;motion:AttackMotion};
  private attackCues:{at:number;run:()=>void}[]=[];
  // Phaser timer deltas are smoothed after a slow frame. Use the same absolute
  // scene clock as the rig for normal attacks so a hit never trails its pose.
  private attackCue(normal:AttackMotion|undefined,delay:number,run:()=>void){
   if(!normal){this.time.delayedCall(delay,run);return;}
   this.attackCues.push({at:this.time.now+delay,run});
  }
  private stepLead={x:0,y:0};
  private sessionPoll?:ReturnType<typeof createSessionPoll>;
  combatImpactUntil=0;attackVisualUntil=0;bubbles=new Map<string,{root:any;until:number}>();lastBubbleId:number|undefined;lastHitId:number|undefined;trainingBarrel:any;attackTarget=false;spaceKey:any;
  cursorTile:any;groundLoot?:ReturnType<typeof mountGroundLootView>;autoPickupIgnored=new Set<string>();
  entryLoading?:TownLoading;chatAfterId=0;
  chat?:ReturnType<typeof mountTownChat>;pollTimer?:ReturnType<typeof setInterval>;requestBusy=false;pollBusy=false;requestRevision=0;generation=0;lastMove=0;destination?:{x:number;y:number};hud:any;cursors:any;movementKeys?:ReturnType<typeof installMovementKeys>;
  get playerArmor(){return this.player.armor?.key??'leather';}
  constructor(){super('OnlineTownScene');}
  init(data:{state:WorldState;preview?:boolean;entryLoading?:TownLoading;deathReady?:()=>void}){if(this.entryLoading&&this.entryLoading!==data.entryLoading)this.entryLoading.destroy();this.deathReady=data.deathReady;this.entryLoading=data.deathReady?undefined:data.entryLoading??mountTownLoading(this as Phaser.Scene,data.state.adventure?.inside?`${data.state.adventure.name}へ`:undefined);this.chatAfterId=entryMessageId(data.state.messages);this.preview=!!data.preview&&(import.meta as any).env.DEV&&['localhost','127.0.0.1','[::1]'].includes(location.hostname);this.lessonView=undefined;this.prologue=false;this.dossier=undefined;const existing=this.villageUI?.snapshot();
   if(existing&&data.state.active?.id===this.packet?.active?.id)(data.state as any).village??=existing;
   this.attackCues.length=0;this.anticipation=undefined;
   this.villageUI=undefined;this.packet=data.state;const arrivalRace=this.packet.village?.race??this.packet.active?.race??'human';setVillageRace(arrivalRace);this.levelCueCharacter=data.state.active?.id;this.levelCueLevel=data.state.active?.level??1;this.deathPlaying=!!data.deathReady;this.deathReveal=!!data.deathReady;this.remoteDeaths={...data.state.adventure?.snapshot.deaths};this.deathRevision=data.state.adventure?.snapshot.deaths?.[data.state.active?.id??'']??0;this.entryLoading?.setDestination(this.inHouse?`${this.packet.house!.ownerName}の家へ`:this.inDungeon?(bossStage(this.packet.adventure)?'結晶門の守護者 · ボスエリアへ':this.packet.adventure?.floor===ZERO_FLOOR?'零層・時の還る海へ':`${this.packet.adventure?.name} · 第${this.packet.adventure?.floor}層へ`):townName()+'へ',this.inDungeon?this.packet.adventure?.floor:undefined,arrivalRace,this.inInn);this.tapTarget=undefined;this.moveQueue=[];this.moveSending=false;this.lastMotionReplyAt=0;this.motionPause=false;this.attackPending=false;this.lastMoveSent=0;this.confirmedPacket=data.state;this.playerSignature='';this.inventorySignature='';this.lastPlayerEquipment=undefined;this.adventureBoardPending=false;this.sceneWorld=this.worldKind;this.housingModal=false;this.hoverHousing=undefined;this.housePending=undefined;this.sceneFloor=this.packet.adventure?.floor??1;this.transitioning=false;this.adventureView=undefined;this.adventureHover=undefined;this.generation++;this.gameEnded=false;this.requestBusy=false;this.pollBusy=false;this.actors=new Map();this.destination=undefined;this.lastMove=0;this.logHistory=[];this.adventureHistory=[];this.lastBubbleId=undefined;this.lastHitId=undefined;this.bubbles.clear();this.autoPickupIgnored=new Set();this.attackTarget=false;this.attackVisualUntil=0;this.combatImpactUntil=0;this.aim=undefined;this.player=new Player();this.player.onlineEquipmentRules=true;this.player.weapons=[makeWeapon('w_iron_dagger',[])];this.player.armors[0].trait=undefined;this.syncPlayer();}
  private bench?:{x:number;y:number;since:number;seat:SeatSpot};
  rigReady:Promise<unknown>=Promise.resolve();
  private readonly mapAssets=new MapAssetCache();
  preload(){
   trackIconSources(this as Phaser.Scene);
   this.mapAssets.preload(this,this.packet);
   if(this.inDungeon){
    preloadSix(this as Phaser.Scene);
    if(!this.textures.exists('common-arts'))this.load.image('common-arts',commonArts);
   }
   preloadZeroAudio(this,this.inDungeon,this.packet.active?.gender);
   this.load.image('online_emotes_v1',EMOTE_ART);preloadEmoteVoices(this);loadCues(this);
   this.load.svg('crystal_corner','assets/ui/auth-corner.svg',{width:64,height:64});
   this.bench=undefined;
   this.events.once('shutdown',releaseOutfits);
   // Wait only for the local player. Visible teammates stream independently.
   const hero=this.packet.active, gear=hero?.gear;
   this.rigReady=hero&&gear?Promise.allSettled([prepareOutfit(equippedLook(hero))]):Promise.resolve();
   if(!this.textures.exists('abyss-eye'))this.load.svg('abyss-eye','assets/online/clan-flags-v2/abyss.svg',{width:100,height:116});
   for(const flag of GUILD_FLAGS)if(!this.textures.exists('guild_flag_'+flag.id))this.load.svg('guild_flag_'+flag.id,flag.path,{width:48,height:56});
   this.load.image('ui_nav_guild','assets/online/guild-v1.svg');
   this.load.image('ui_online_map','assets/terrain/objects/room-props/map-table.png');
   this.load.spritesheet('adventure_props','assets/online/adventure-v1/props.webp',{frameWidth:256,frameHeight:256});
   preloadCriticalImpact(this as Phaser.Scene);
   for(const type of IMPACT_TYPES)if(!this.cache.audio.exists(`online_impact_${type}`))this.load.audio(`online_impact_${type}`,impactPath(type));
   for(const [kind,path]of Object.entries(WEAPON_AUDIO))if(!this.cache.audio.exists(`online_weapon_${kind}`))this.load.audio(`online_weapon_${kind}`,path);
   preloadFootsteps(this,this.inDungeon);
   preloadPanelAudio(this);
   if(this.inDungeon)preloadEnemyEffects(this);
   preloadPlayerEffects(this);
   preloadElementImpacts(this);
   preloadBoots(this);
   preloadNpcVoices(this);
   preloadGloves(this);
   for(const slot of ['leather','chain','plate','arcane','dragon']){
    const key='hd_armor_'+slot;
    if(!this.textures.exists(key))this.load.image(key,'assets/online/regalia-v1/armor_'+slot+'.webp');
   }
   for(const entry of ITEM_CATALOG.filter(e=>e.key.includes('dual_sword'))){
    for(const prefix of ['','star_']){
     const key=prefix+entry.key;
     if(!this.textures.exists('hd_'+key))this.load.image('hd_'+key,'assets/online/regalia-v1/'+key+'.webp');
    }
   }
   this.load.image('online_bullet','assets/online/projectile-v1/bullet.png');
   this.load.on('progress',(progress:number)=>this.entryLoading?.update(.12+progress*.84));
   if(!this.cache.audio.exists('online_charia_step'))this.load.audio('online_charia_step','assets/online/charia-step-v1.wav');
   for(const kind of ['hit','equip','jingle','pickup','drop','deny'] as const){
     const key=`online_charia_${kind}`;
     if(this.cache.audio.exists(key))continue;
     const group=kind==='drop'?'loot':kind==='equip'||kind==='jingle'?'equipment':'charia';
     this.load.audio(key,kind==='pickup'?SE_DEFS.pickup.path:`assets/online/se-v1/${group}-${kind}.wav`);
   }
   const manifest=this.registry.get('assetManifest') as any[]??[];
   const equipment=this.packet.active?.equipment;
   // World sprites that are already equipped must be ready at spawn. Leave
   // other alternate finishes in the catalogue until first use.
   const visibleWeapons=new Set([hero?.gear.weapon_key,...this.packet.players.map(p=>p.weapon)]);
   const ownedWind=new Set([...(equipment?.weapon??[]),...(equipment?.shield??[])].map(baseEquipmentKey).filter(windEquipmentKey));
   for(const {key} of ITEM_CATALOG){const url=backKeyArt(key);if(url&&!this.textures.exists(key))this.load.image(key,url);}
   const needed=new Set(ITEM_CATALOG.filter(e=>this.packet.superAccount||this.packet.active?.inventory[e.key]||
    equipment?.weapon.some(k=>k.replace(/^star_/, '')===e.key)||equipment?.shield.includes(e.key)||ownedWind.has(e.key)
   ).flatMap(e=>windEquipmentKey(e.key)?[e.key,`star_${e.key}`,`icon_star_${e.key}`,`held_${e.key}`,`held_star_${e.key}`]:
    [e.textureKey,`star_${e.textureKey}`,`icon_${e.textureKey}`,`arrow_${e.key}`,`held_${e.key}`,`sheath_${e.key}`]));
   for(const e of manifest.filter(e=>needed.has(e.key)||!e.path.includes('/wind-equipment-v1/')&&(ADVENTURE_MONSTERS.some(m=>m.key===e.key)||/^(ui_|armor_|player_|held_|arrow_|sheath_|katana_|fx_hw_|fx_bolt$|fx_|skill_|w_soldier_blade$|s_iron_round$|w_iron_dagger$|terrain_healing_fountain$|gacha_ritual_v2$|coin$|i_potion$|potion$|held_w_iron_dagger$)/.test(e.key)))){
    const source=this.textures.exists(e.key)?this.textures.get(e.key).getSourceImage():null;
    if((source as HTMLImageElement|null)?.tagName==='IMG'&&!(source as HTMLImageElement).src.startsWith('data:'))continue;
    if(this.textures.exists(e.key))this.textures.remove(e.key);
    if(e.kind==='spritesheet')this.load.spritesheet(e.key,versionedPlayerAssetPath(e.path),e.config);else this.load.image(e.key,versionedPlayerAssetPath(e.path));
   }
   for(const entry of ITEM_CATALOG.filter(e=>e.category==='weapon'&&!windEquipmentKey(e.key))){
    const key=`star_${entry.key}`;
    const menuKey='icon_'+key;
    if(!visibleWeapons.has(key)&&!equipment?.weapon.includes(key))continue;
    if(!this.textures.exists(menuKey))this.load.image(menuKey,arcadiaArt(key)??(entry.key.startsWith('w_dark_handgun_')?'assets/online/dark-gun-v4/star.png':`assets/online/item-icons-v3/${key}.webp`));
    const source=this.textures.exists(key)?this.textures.get(key).getSourceImage():null;if((source as HTMLImageElement|null)?.tagName!=='IMG'){if(this.textures.exists(key))this.textures.remove(key);this.load.image(key,arcadiaArt(key)??(expansionEquipmentKey(entry.key)?entry.key.startsWith('w_dark_handgun_')?'assets/online/dark-gun-v4/star.png':`assets/online/equipment-v2/${key}.webp`:`assets/star-weapons-v1/${key}.webp`));}if(entry.key.startsWith('w_katana_')||entry.key.includes('_katana_')){const sheath=`sheath_${key}`;if(!this.textures.exists(sheath))this.load.image(sheath,expansionEquipmentKey(entry.key)?`assets/online/equipment-v2/${sheath}.webp`:`assets/katana-sheaths-v1/${sheath}.webp`);}}
   this.load.spritesheet('online_npcs_v1','assets/online/moonlit-npcs/people.webp',{frameWidth:128,frameHeight:128});
   this.load.image('ui_nav_friends','assets/online/warehouse-v1/friends.webp');
   if(!this.textures.exists(MENU_ART_KEY))this.load.spritesheet(MENU_ART_KEY,MENU_ART_PATH,{frameWidth:128,frameHeight:128});
   if(!this.cache.audio.exists('level_golden'))this.load.audio('level_golden','assets/online/se-v1/action-audio/level-golden.wav');
   if(!this.cache.audio.exists('gacha_variant'))this.load.audio('gacha_variant','assets/online/se-v1/action-audio/variant.wav');
   this.load.audio('gacha_rattle','assets/online/se-v1/action-audio/gacha-rattle.wav');
   for(const n of NECKLACE_DEFS)this.load.image(n.key,expansionArt(n.key));
  }
  create(){
   this.pendingBossWarp=undefined;
   if(!this.preview)trackReturn(this,this.packet);
   this.heldAdventureInteraction=undefined;
   installInputCleanup(this);
   mountZeroAudio(this,()=>this.inDungeon?this.packet.adventure?.floor??0:0);
   this.npcSprites.clear();
   this.nextNpcPoseAt=0;
   const reducedMotion=this.game.canvas.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches??false;
   this.npcGesturesReady=!this.inDungeon&&!this.inHouse&&!reducedMotion;
   this.exitedTown=false;prepareBoots(this);installNpcVoice(this);mountPerformanceTrace(this);const playerEffects=mountPlayerEffects(this);this.playerHitEffects=playerEffects;const elements=mountElementImpacts(this);this.elementImpacts=elements;
   const combatFeedback=mountCombatFeedback(this as Phaser.Scene);
   this.combatFeedback=combatFeedback;
   const criticalImpact=mountCriticalImpact(this as Phaser.Scene);
   this.criticalImpact=criticalImpact;
   this.events.once('shutdown',()=>{playerEffects.destroy();elements.destroy();combatFeedback.destroy();criticalImpact.destroy();});
   prepareEmoteArt(this);installEmoteVoice(this);this.musicName='';if(this.inDungeon&&this.packet.adventure?.floor===1){
    const release=Audio.preloadBgm('boss');
    if(release)this.events.once('shutdown',release);
   }
   this.busy=true;this.entryLoading?.update(.98,this.inDungeon?'遺跡と冒険者を準備中…':'町と冒険者を準備中…');
   const loading=this.game.canvas.ownerDocument.getElementById('loading-screen');if(loading)loading.style.display='none';
   this.cameras.main.setZoom(1);
   if(this.inHouse){
    this.trainingBarrel=undefined;
    if(this.inInn)mountInnInterior(this);
    else mountHouseInterior(this);
    this.cursorTile=this.add.rectangle(0,0,TILE,TILE,0xffffff,.12).setStrokeStyle(1,0xffffff,.3).setDepth(34).setVisible(false);
   }else if(this.inDungeon){this.trainingBarrel=undefined;this.adventureView=isSanctuary(this.packet)?(this.lessonView=mountSanctuary(this)) as any:mountAdventureView(this);const adventureView=this.adventureView;this.events.once('shutdown',()=>adventureView!.destroy());this.cursorTile=this.add.rectangle(0,0,TILE,TILE,0xffffff,.12).setStrokeStyle(1,0xffffff,.3).setDepth(34).setVisible(false);}else{
   this.cameras.main.setViewport(MAP_X,MAP_Y,MAP_W,MAP_H).setBounds(TOWN_MIN_X*TILE,TOWN_MIN_Y*TILE,TOWN_COLUMNS*TILE,TOWN_ROWS*TILE).setBackgroundColor('#253c33');
   const garden=mountHousingTown(this);
   {const door=garden.plaza.get('倉庫')!.setInteractive();door.on('pointerover',()=>this.hoverInteraction=WAREHOUSE_DOOR);door.on('pointerout',()=>this.hoverInteraction=undefined);door.on('pointerdown',(p:any,_x:any,_y:any,event:any)=>{if(!this.acceptsTownArtClick(p))return;event?.stopPropagation();this.approachWarehouse();});}
   const board=this.add.image((aqua?13:3.5)*TILE,(aqua?9.98:10)*TILE,aqua?'aq-props':'adventure_props',aqua?'p6':8).setOrigin(.5,1).setDisplaySize(aqua?92:98,aqua?108:100).setDepth(10).setInteractive();board.on('pointerdown',(p:any,_x:any,_y:any,e:any)=>{if(!this.acceptsTownArtClick(p))return;e?.stopPropagation();this.approachAdventureBoard();});
   this.add.text((aqua?13:3.5)*TILE,(aqua?7.68:10)*TILE+3,aqua?'冒険のクリスタル':'冒険の掲示板',townSignStyle).setOrigin(.5).setDepth(90);
   this.warehousePending=false;
   this.cursorTile=this.add.rectangle(0,0,TILE,TILE,0xffffff,.12).setStrokeStyle(1,0xffffff,.3).setDepth(34).setName('cursor-tile').setVisible(false);
   for(const n of townInteractions(this.packet.village)){if(n.shop)continue;if(n.id==='guide'||n.id==='merchant')this.addNpc(n,n.id==='guide'?0:1,n.id==='guide'?64:56);else{const art=(n.id==='inn'?garden.innDoor:garden.plaza.get(n.label)!).setInteractive();art.on('pointerover',()=>this.hoverInteraction=n);art.on('pointerout',()=>this.hoverInteraction=undefined);art.on('pointerdown',(p:any,_x:any,_y:any,e:any)=>{if(p.rightButtonDown()||isPrimaryAction(p)){if(!this.acceptsTownArtClick(p))return;e?.stopPropagation();if(isPrimaryAction(p))this.tapNpc(n);else this.tryInteract(n);}});}this.add.text((n.x+.5)*TILE,(n.y+1)*TILE+(aqua&&(n.y===21||n.id==='merchant')?-24:4),n.label,townSignStyle).setOrigin(.5).setDepth(90);}
   if(aqua)this.add.text(22.5*TILE,21.5*TILE,'倉庫',townSignStyle).setOrigin(.5).setDepth(90);
   if(!aqua)for(const [x,y,label]of [[3,3,'冒険者の宿'],[22,3,'倉庫 · 入口'],[7,3,'住宅案内所']] as const)this.add.text((x+.5)*TILE,(y+1)*TILE+4,label,townSignStyle).setOrigin(.5).setDepth(90);
   this.trainingBarrel=garden.plaza.get('訓練用の樽')!.setInteractive({useHandCursor:true});
   this.trainingBarrel.on('pointerdown',(pointer:any,_x:any,_y:any,event:any)=>{if(pointer.rightButtonDown()||!this.acceptsTownArtClick(pointer))return;event?.stopPropagation();if(isTap(pointer))this.tapEnemy(TRAINING_TARGET.x,TRAINING_TARGET.y);else startTapAction(this,{x:TRAINING_TARGET.x,y:TRAINING_TARGET.y,reach:1,run:()=>{}});});
   this.add.text((TRAINING_TARGET.x+.5)*TILE,(TRAINING_TARGET.y+1)*TILE-82,aqua?'練習樽':'練習樽 · 壊れません',townSignStyle).setOrigin(.5,1).setDepth(90);
   }
   if(!this.inHouse&&!this.inDungeon&&(aqua||publicPlaza))mountVillageShopView(this);
   this.skillPreview=this.add.graphics().setDepth(33);
   this.input.mouse?.disableContextMenu();
   this.installSkillKeys();this.installAimInput();
   if(this.inDungeon){
    this.dossier=mountDossier(this);
    if(this.lessonView)mountGuide(this,true);
    else if(this.packet.adventure?.floor===1&&this.packet.active)mountFloorHints(this);
   }else if(!this.inInn&&!this.inHouse)mountGuide(this,false);
   this.movementKeys=installMovementKeys(this);this.events.once('shutdown',()=>this.movementKeys?.destroy());this.cursors=this.input.keyboard?.createCursorKeys();this.spaceKey=this.input.keyboard?.addKey('SPACE');
   this.input.on('pointerdown',(p:any)=>{if(this.busy||this.housingModal||this.hud?.overlayMode!=='none'||p.x<MAP_X||p.y<MAP_Y||p.x>MAP_X+MAP_W||p.y>MAP_Y+MAP_H)return;if(this.hud?.isSkillPointer(p.x,p.y))return;const point=this.cameras.main.getWorldPoint(p.x,p.y);const x=Math.floor(point.x/TILE),y=Math.floor(point.y/TILE);if(this.dossier&&isPrimaryAction(p)){
    const enemy=this.enemyAt(x,y);
    if(enemy&&enemy!==true&&(enemy.id==='onyx'||enemy.id==='scarlet'))this.dossier.select(enemy.id);
    else if(enemy&&enemy!==true){const id=enemy.id;this.dossier.select(id,()=>{const mob=this.packet.adventure?.snapshot.enemies.find(m=>m.id===id);return !!mob&&!!this.enemyAt(mob.x,mob.y)});}
    else this.dossier.close();
   }
   if(isPrimaryAction(p)&&this.tapBenchAtPoint(point.x/TILE,point.y/TILE))return;const chest=(isPrimaryAction(p)||p.rightButtonDown())&&this.adventureView?.chestAt(x,y);if(chest){this.tapAdventure(chest);return;}if(this.inInn){const cell=this.innInteractionAt(x,y);const doorway=point.x>=6.55*TILE&&point.x<8.45*TILE&&point.y>=9.25*TILE&&point.y<10*TILE;if(doorway||(cell==='patron'&&this.tryInnCell(x,y))){if(doorway)this.tryInnCell(7,9);return;}}if(isTap(p)){this.tapTarget=undefined;const target=this.packet.players.find(a=>a.character_id!==this.packet.active?.id&&a.x===x&&a.y===y);if(target&&!this.inDungeon&&!this.inHouse){startTapAction(this,{x,y,reach:3,run:()=>void this.hud?.townUI?.inspectPlayer(target.character_id)});return;}if(this.enemyAt(x,y)){this.tapEnemy(x,y);return;}const npc=!this.inDungeon&&!this.inHouse?interactionAt(x,y,this.packet.village):undefined;if(npc){this.tapNpc(npc);return;}}if(!isTap(p)&&isPrimaryAction(p)){const target=this.packet.players.find(a=>a.character_id!==this.packet.active?.id&&a.x===x&&a.y===y);if(target&&!this.inDungeon&&!this.inHouse){startTapAction(this,{x,y,reach:3,run:()=>void this.hud?.townUI?.inspectPlayer(target.character_id)});return;}const npc=!this.inDungeon&&!this.inHouse?interactionAt(x,y,this.packet.village):undefined;if(npc){this.tapNpc(npc);return;}if(this.inDungeon&&this.adventureHover){this.tapAdventure(this.adventureHover);return;}}if(p.rightButtonDown()){const housing=this.hoverHousing??(!aqua&&!this.inDungeon&&!this.inHouse?houseAtDoor(x,y)?.id:undefined);if(housing){this.approachHouse(housing);return;}if(this.inDungeon&&this.adventureHover){this.interactAdventure(this.adventureHover);return;}const target=this.inDungeon||this.inHouse?undefined:this.hoverInteraction?.id!=='inn'?this.hoverInteraction??interactionAt(x,y,this.packet.village):interactionAt(x,y,this.packet.village);if(target){this.tryInteract(target);return;}this.stopClickPath();const dx=x-this.player.x,dy=y-this.player.y;const dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):dy?(dy>0?'down':'up'):this.player.dir;void this.performAttack(dir);return;}this.tapTarget=undefined;this.warehousePending=false;if(!this.inHouse&&!this.inDungeon&&x===WAREHOUSE_DOOR.x&&y===WAREHOUSE_DOOR.y){this.approachWarehouse();return;}if(x===this.player.x&&y===this.player.y){this.stopClickPath();if(!this.requestBusy)void this.action('wait').catch(e=>this.log(e.message));return;}if(this.inHouse||this.inDungeon||x!==TRAINING_TARGET.x||y!==TRAINING_TARGET.y)this.attackTarget=false;if(!this.blocked(x,y)&&!this.enemyAt(x,y)&&!this.occupiedByOther(x,y))this.destination={x,y};else if(this.occupiedByOther(x,y))this.log('そこにはほかの冒険者がいます。');});
   this.cameraFollow=this.inInn&&!IS_MOBILE?undefined:onlineCameraFollow(this.cameras.main,this.inDungeon&&!this.lessonView,this.inHouse,this.stepLead);this.scene.launch('OnlineUIScene');this.hud=this.scene.get('OnlineUIScene');
   this.housingUI=mountHousingUI(this);this.events.once('shutdown',()=>this.housingUI?.destroy());
   this.chat=mountTownChat(this as Phaser.Scene,async (message,channel)=>{await this.action(channel==='chat'?'chat':'channel_chat',{message,channel});});this.chat.updateChannels(this.packet);if(!this.preview&&!this.lessonView)this.villageUI=mountVillage(this);if(this.inHouse){const label=this.inInn?'酒場':'家';const input=this.chat.root.querySelector('input');if(input){input.placeholder=label+'の中にメッセージ';input.setAttribute('aria-label',input.placeholder);}this.chat.root.setAttribute('aria-label',label+'のログとチャット');}const stopTextInput=installTownTextInput(this);this.events.once('shutdown',stopTextInput);
   this.log(this.lessonView?'始まりの聖域':this.inInn?'冒険者の宿の酒場に入りました。南の扉から町へ戻れます。':this.inHouse?`${this.packet.house!.ownerName}の家に入りました。クリスタルで家具と入室を管理できます。南の扉で町へ戻れます。`:this.inDungeon?'冒険を再開しました。Q・E・Rで武器、Fでパネルスキル。':townName()+'に入場しました。落ちたアイテムはそのマスに乗ると拾えます。');
   const groundLoot=mountGroundLootView(this,item=>this.groundItemInfo(item).texture,(item,pointer,event)=>{
    if(!isPrimaryAction(pointer)||this.busy||this.housingModal||this.hud?.overlayMode!=='none')return;
    event?.stopPropagation();
    this.warehousePending=false;
    startTapAction(this,{
     x:item.x,y:item.y,reach:1,
     valid:()=>{
      const now=railNow(this);
      return !!this.packet.drops?.some(drop=>drop.id===item.id&&groundDropAvailable(drop,now));
     },
     run:()=>this.pickupDrop(item),
    });
   });
   this.groundLoot=groundLoot;
   this.events.once('shutdown',()=>{groundLoot.destroy();this.groundLoot=undefined;});
   this.drawPlayers();
   const readyForInput=()=>{
    if(!this.lessonView){this.busy=false;return}
    this.prologue=true;
    openPrologue(this,()=>{this.prologue=false;this.busy=false});
   };
   const entryLoading=this.entryLoading;this.events.once('shutdown',()=>entryLoading?.destroy());void this.rigReady.then(()=>{if(!this.scene.isActive()||this.entryLoading!==entryLoading)return;this.game.events.once('postrender',()=>{if(!this.scene.isActive()||this.entryLoading!==entryLoading)return;void entryLoading?.finish(readyForInput,i=>this.actors.get(this.packet.active?.id??'')?.renderer.characterRig.primeWalk(i));if(this.deathReady){const ready=this.deathReady;this.deathReady=undefined;ready();}else if(!entryLoading)readyForInput();});});
   const generation=this.generation;
   this.combatPulseBusy=false;
   this.anticipation=undefined;this.stepLead.x=this.stepLead.y=0;
   this.lastWorldSnapshotAt=performance.now();
   const frames=new RoomFrames();
   // Offset the first timers, not the actual combat cadence.
   const offset=firstMetadataOffset(this.packet.roomRoster,this.packet.active?.id);
   let pollAfter=this.inDungeon?performance.now()+3000+offset:0;
   let pulseAfter=performance.now()+Math.random()*240,pollFailures=0,pulseFailures=0;
   const applyPulse=(pulse:CombatPulse)=>{
    if(this.noticeBossWarp(pulse))return;
    const merged=mergeCombatPulse(this.confirmedPacket??this.packet,pulse);
    if(!merged)return;
    playPanelChanges(this as Phaser.Scene,this.confirmedPacket,merged);
    this.confirmedPacket=merged;
    if(bossCinematicLocked(merged.adventure,railNow(this),merged.active?.id)||(merged.adventure?.snapshot.deaths?.[merged.active!.id]??0)>this.deathRevision)this.moveQueue=[];
    this.packet=merged;
    this.syncPlayer();this.drawPlayers();
   };
   let supportsTownLive=true,supportsTownMetadata=true,pollStarted=0;
   let pollDeferrals=0,pulseDeferrals=0,pressureUntil=0;
   // Full state already contains combat. Give movement priority after a slow response.
   const afterState=(started:number,failed=false)=>{
    const now=performance.now();
    if(failed||now-started>=450)pressureUntil=now+5000;
    if(this.inDungeon){
     pulseAfter=Math.max(pulseAfter,now+(now<pressureUntil?260:120));
     if(now<pressureUntil)pollAfter=Math.max(pollAfter,now+3000);
    }
   };
   const sessionPoll=this.sessionPoll=createSessionPoll();
   this.pollTimer=setInterval(async()=>{
    if(this.pendingBossWarp){void this.refreshBossWarp();return;}
    const now=performance.now();
    const elapsed=now-this.lastWorldSnapshotAt;
    const town=!this.inDungeon&&!this.inHouse&&this.packet.active?.location==='town';
    const liveTown=town&&supportsTownLive;
    const liveOnly=liveTown&&elapsed<4000;
    const interval=liveTown?650:worldSyncInterval(this.inDungeon,elapsed);
    if(this.lessonView||this.deathPlaying||this.preview||this.moveSending||this.requestBusy||this.pollBusy||
       this.movementKeys?.pending()||
       this.combatPulseBusy||!this.scene.isActive()||document.hidden||now<pollAfter||
       elapsed<(liveTown?650:this.inDungeon?3000:800))return;
    if(this.inDungeon&&elapsed<5000&&quietSolo(this.packet)&&!pollDeferrals)return;
    this.pollBusy=true;pollStarted=now;
    const revision=this.requestRevision;
    pollAfter=now+interval;
    try{
     const current=this.confirmedPacket??this.packet;
     let response:WorldState|undefined;
     if(liveOnly){
      const live=await townLive(this.lastBubbleId??0,this.lastHitId??0);
      if(generation!==this.generation)return;
      if(live===undefined){supportsTownLive=false;pollAfter=0;return;}
      response=mergeTownLive(current,live);
     }else if(town&&supportsTownMetadata){
      const metadata=await sessionPoll(current,true)??await townMetadata();
      if(generation!==this.generation||revision!==this.requestRevision||this.requestBusy)return;
      if(metadata===undefined){supportsTownMetadata=false;pollAfter=0;return;}
      response='worldChanged' in metadata?await world('poll'):metadata;
     }else if(this.inDungeon){
      response=await sessionPoll(current,false,undefined,pollDeferrals>0);
      if(generation!==this.generation||revision!==this.requestRevision||this.requestBusy)return;
      response??=await world('poll');
     }else response=await world('poll');
     if(generation!==this.generation)return;
     pollFailures=0;pollDeferrals=0;
     afterState(pollStarted);
     if(!response||revision!==this.requestRevision||this.requestBusy)return;
     if(!liveOnly&&(town||this.inDungeon))this.lastWorldSnapshotAt=performance.now();
     if(this.applyBossWarpPacket(response))return;
     const state=reconcileWorldMetadata(response,this.confirmedPacket);
     playPanelChanges(this as Phaser.Scene,this.confirmedPacket,state);
     this.sharedTurnFeedback(this.confirmedPacket,state);
     this.confirmedPacket=state;
     this.packet=this.confirmedDungeonWalk?state:predictedWorld(state,this.moveQueue);
     this.syncPlayer();this.drawPlayers();
    }catch(error){
     if(generation!==this.generation)return;
     if((error as Error).name==='DeferredPoll'){
      if(this.inDungeon)pollAfter=performance.now()+deferredReadDelay('poll',++pollDeferrals);
      const pulse=(error as {pulse?:CombatPulse}).pulse;
      if(pulse&&revision===this.requestRevision&&!this.requestBusy&&!this.moveSending&&!this.moveQueue.length)applyPulse(pulse);
      return;
     }
     afterState(pollStarted,true);
     pollAfter=performance.now()+backgroundRetryDelay(++pollFailures,interval,8000);
     if(pollFailures===2)this.log('通信が混み合っています。同期を再試行します。');
    }finally{if(generation===this.generation)this.pollBusy=false;}
   },100);
   let nextRecovery=0;
   this.combatPulseTimer=setInterval(async()=>{
    if(this.lessonView||!this.inDungeon||this.preview||this.deathPlaying||this.pendingBossWarp||this.requestBusy||this.moveSending||this.combatPulseBusy||document.hidden||!this.scene.isActive())return;
    const now=performance.now(),packet=this.confirmedPacket??this.packet;
    const recover=now>=nextRecovery&&(pulseFailures>=2||pulseDeferrals>=3||
      needsCombatRefresh(packet.adventure,(packet.serverTime??0)+Math.max(0,now-(packet.clockReceivedAt??now))));
    if((!recover&&(this.moveQueue.length>0||this.movementKeys?.pending()))||(this.pollBusy&&(pressureUntil>performance.now()||performance.now()-pollStarted<160))||(!recover&&(now-this.lastMotionReplyAt<140||now<pulseAfter)))return;
    const revision=this.requestRevision;
    const pulseStart=performance.now();
    pulseAfter=pulseStart+(quietSolo(this.packet)?800:combatSyncInterval(this.packet.adventure));
    this.combatPulseBusy=true;
    try{
     // On a stalled delta stream fetch one authoritative full pulse.
     if(recover)nextRecovery=now+1500;
     const pulse=await combatPulse(recover?undefined:frames);
     if(generation!==this.generation)return;
     pulseFailures=0;
     if(performance.now()-pulseStart>=450)pressureUntil=performance.now()+5000;
     if(performance.now()<pressureUntil)pulseAfter=Math.max(pulseAfter,performance.now()+180);
     if(pulse.deferred){pulseAfter=Math.max(pulseAfter,performance.now()+deferredReadDelay('combat',++pulseDeferrals));return;}
     pulseDeferrals=0;
     if(revision!==this.requestRevision||this.requestBusy)return;
     applyPulse(pulse);
    }catch{
     if(generation===this.generation)pulseAfter=performance.now()+backgroundRetryDelay(++pulseFailures,320,2400);
    }finally{if(generation===this.generation)this.combatPulseBusy=false;}
   },80);
   this.events.once('shutdown',()=>{this.generation++;this.sessionPoll=undefined;clearInterval(this.pollTimer);clearInterval(this.combatPulseTimer);this.chat?.destroy();this.chat=undefined;this.scene.stop('OnlineUIScene');if(!this.transitioning){this.mapAssets.release(this);void Audio.playBgm('title');if(!this.preview&&!this.lessonView&&!this.exitedTown)void world('leave').catch(()=>{});}});
  }
  private seatSpots(){return this.inDungeon?(this.packet.adventure?.floor===1?entrySeats:this.packet.adventure?.floor===2?snowSeats:waystationSeats(this.packet.adventure?.floor??0)):this.inInn?[]:this.inHouse?houseSeats(this.packet.house!):townSeats(publicPlaza?'public':aqua?'aqua':'garden');}
  private acceptsTownArtClick(pointer:any){
   if(this.inDungeon||this.inHouse)return true;
   const point=this.cameras.main.getWorldPoint(pointer.x,pointer.y);
   return townArtClaimsClick(isPrimaryAction(pointer),{x:Math.floor(point.x/TILE),y:Math.floor(point.y/TILE)},(x,y)=>this.blocked(x,y),(x,y)=>this.occupiedByOther(x,y));
  }
  private tapBenchAtPoint(x:number,y:number){
   const seat=seatAtPoint(this.seatSpots(),x,y)??seatAtCell(this.seatSpots(),Math.floor(x),Math.floor(y));
   return seat?this.takeSeat(seat,true):false;
  }
  private tapBench(x:number,y:number){
   const seat=seatAtCell(this.seatSpots(),x,y);
   return seat?this.takeSeat(seat,false):false;
  }
  private takeSeat(seat:SeatSpot,toggle:boolean){
   const {standX:x,standY:y}=seat;
   if(this.bench?.seat.id===seat.id){if(toggle)this.bench=undefined;this.stopClickPath();this.clearMoveInput();return true;}
   this.bench=undefined;
   if(this.blocked(x,y))return false;
   this.clearMoveInput();
   if(this.occupiedByOther(x,y)){this.stopClickPath();this.log('この席は使用中です。');return true;}
   const generation=this.generation;
   // Use the walkable tile in front. The bench itself stays solid for everyone.
   startTapAction(this,{x,y,reach:0,valid:()=>this.generation===generation&&this.seatSpots().some(s=>s.id===seat.id)&&!this.occupiedByOther(x,y),run:()=>{
    this.attackTarget=false;
    this.bench={x,y,since:0,seat};
   }});
   return true;
  }
  exitedTown=false;
  async exitToRoster(){
   if(this.exitedTown||this.transitioning)return;
   this.exitedTown=true;
   this.stopClickPath();this.clearMoveInput();
   try{
    if(!this.preview&&!this.lessonView)await world('leave');
    this.scene.start('OnlineLobbyScene');
   }catch(e:any){this.exitedTown=false;this.log(e.message);}
  }
  approachAdventureBoard(){if(this.busy||this.requestBusy||this.moveSending||this.hud?.overlayMode!=='none')return;if(Math.abs(this.player.x-(aqua?13:3))+Math.abs(this.player.y-9)<=3){this.stopClickPath();this.hud?.townUI?.openBoard();}else{this.adventureBoardPending=true;this.destination=aqua?{x:13,y:10}:{x:4,y:10};}}
  addNpc(n:Extract<TownInteraction,{id:'guide'|'merchant'}>,row:number,size:number){
   const vendor=aqua&&n.id==='merchant';
   const x=(n.x+.5)*TILE,y=(n.y+1)*TILE-(vendor?28:0),depth=n.y+.9;
   if(vendor)size=76;
   const sprite=this.add.image(x,y,'online_npcs_v1',row*4).setOrigin(.5,1).setDisplaySize(size,size).setDepth(depth);
   sprite.setName('town-npc-'+n.id);
   this.npcSprites.set(n.id,{sprite,row});
   const hitArea=this.add.zone(x,vendor?15*TILE:y,vendor?4*TILE:size,vendor?3.5*TILE:size).setOrigin(.5,1).setDepth(vendor?15:depth).setInteractive();
   hitArea.on('pointerover',()=>this.hoverInteraction=n);
   hitArea.on('pointerout',()=>this.hoverInteraction=undefined);
   hitArea.on('pointerdown',(pointer:any,_x:any,_y:any,event:any)=>{
    if(pointer.rightButtonDown()||isPrimaryAction(pointer)){
     if(!this.acceptsTownArtClick(pointer))return;
     event?.stopPropagation();
     if(isPrimaryAction(pointer))this.tapNpc(n);else this.tryInteract(n);
    }
   });
  }
  approachHouse(id:string){if(this.packet.house?.village&&id==='exit'){startTapAction(this,{x:Math.floor(this.packet.house.width/2),y:this.packet.house.height-2,reach:1,run:()=>{void this.action('house_exit').catch(e=>this.log(e.message));}});return;}if(aqua||this.busy||this.housingModal||this.requestBusy||this.hud?.overlayMode!=='none')return;const h=HOUSES.find(h=>h.id===id),room=this.packet.house;if(h&&!this.packet.houses?.find(house=>house.id===id)?.ownerId){this.housePending=undefined;this.stopClickPath();this.log('販売中の家です。住宅案内所で購入してください。');return;}const p=id==='sale'?HOUSING_STALL:id==='settings'&&room?{x:room.width-3,y:2}:id==='exit'&&room?{x:Math.floor(room.width/2),y:room.height-1}:h?{x:h.doorX,y:h.doorY}:undefined;if(!p)return;if(Math.abs(this.player.x-p.x)+Math.abs(this.player.y-p.y)<=2){this.housePending=undefined;this.stopClickPath();if(id==='sale'){playNpcVoice(this,'housing');this.housingUI?.sale();}else if(id==='settings')this.housingUI?.settings();else void this.action(id==='exit'?'house_exit':'house_enter',id==='exit'?{}:{house_id:id}).catch(e=>this.log(e.message));}else{this.housePending=id;const choices=[{x:p.x,y:p.y+1},{x:p.x,y:p.y-1},{x:p.x-1,y:p.y},{x:p.x+1,y:p.y}].filter(q=>!this.blocked(q.x,q.y));choices.sort((a,b)=>Math.abs(a.x-this.player.x)+Math.abs(a.y-this.player.y)-Math.abs(b.x-this.player.x)-Math.abs(b.y-this.player.y));this.destination=choices[0];}}
  tryInnCell(x:number,y:number){
   const target=innInteractionAt(x,y);if(!target)return false;
   startTapAction(this,{x,y,reach:1,run:()=>{
    if(target==='exit'){void this.action('inn_exit').catch(e=>this.log(e.message));return;}
    this.log('黒いフードの人物は、黙ってこちらを見た。');
   }});return true;
  }
  tryHousingCell(x:number,y:number){if(this.inInn)return this.innInteractionAt(x,y)==='patron'&&this.tryInnCell(x,y);if(this.inHouse){const h=this.packet.house!;if(x===h.width-3&&y===2){this.approachHouse('settings');return true;}if(x===Math.floor(h.width/2)&&y===h.height-1){this.approachHouse('exit');return true;}}else if(!aqua&&!this.inDungeon){if(x===HOUSING_STALL.x&&y===HOUSING_STALL.y){this.approachHouse('sale');return true;}const h=houseAtDoor(x,y);if(h){this.approachHouse(h.id);return true;}}return false;}
  approachWarehouse(){if(this.busy||this.hud?.overlayMode!=='none'||this.requestBusy)return;if(canInteract(this.player,WAREHOUSE_DOOR)){this.stopClickPath();void this.action('warehouse_enter').then(()=>this.hud?.townUI?.refresh()).catch(e=>this.log(e.message));}else{this.warehousePending=true;this.destination={x:WAREHOUSE_DOOR.x,y:WAREHOUSE_DOOR.y+1};}}
  async tryInteract(n:TownInteraction){if(this.busy||this.hud?.overlayMode!=='none'||this.requestBusy)return;if(n.id==='warehouse'){this.approachWarehouse();return;}if(!canInteract(this.player,n)){this.log('近づいてクリックしてください。');return;}this.stopClickPath();if(this.villageUI&&!this.villageUI.services()&&n.id!=='guide'){this.log('施設は利用できません。');return;}if(n.id==='inn'){void this.action('house_enter').catch(e=>this.log(e.message));return;}if(n.id==='forge'){playNpcVoice(this,'forge');this.hud.townUI?.openForge();return;}if(n.id==='barber'){playNpcVoice(this,'barber');openBarber(this);return;}if(n.id==='market'||n.id==='lottery'){playNpcVoice(this,n.id);openCommerce(this,n.id);return;}if(n.id!=='gacha'){try{await this.action('npc_talk',{id:n.id});}catch(e){this.log((e as Error).message);return;}}playNpcVoice(this,n.id);if(n.id==='guide')this.hud.townUI?.openGuide();else this.hud.townUI?.open(n.id==='gacha'?'gacha':'shop');}
  private inventorySignature='';
  private lastPlayerEquipment?:OnlineCharacter;
  private supportsTownWalk=true;
  playGoldenLevelCue(){
   const volume=actionSoundVolume(this as Phaser.Scene);
   if(volume>0&&!zeroCue(this,'level')&&this.cache.audio.exists('level_golden')){
    this.sound.stopByKey('level_golden');
    this.sound.play('level_golden',{volume});
   }
   const actor=this.actors.get(this.packet.active?.id??'');
   if(!actor||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
   const light=this.add.graphics().setBlendMode( 'ADD' );
   this.tweens.addCounter({from:0,to:1,duration:1150,onUpdate:tween=>{
    if(!actor.anchor.active){light.setVisible(false);return;}
    const t=tween.getValue()??0,burst=Math.max(0,1-Math.abs(t-.4)*5);
    light.clear().setPosition(actor.anchor.x,actor.anchor.y+26).setDepth(actor.anchor.y/TILE+.35);
    light.lineStyle(2,0xffcf48,(1-t)*.85).strokeEllipse(0,0,32+60*t,10+22*t);
    for(let i=0;i<14;i++){
     const u=(t-(i%5)*.05)/.8;
     if(u<0||u>1)continue;
     const x=Math.sin(i*2.4)*(13+16*u),y=-u*(63+i%4*12),alpha=Math.sin(u*Math.PI);
     light.lineStyle(2,0xffbb36,alpha*.55).lineBetween(x,y,x,y+12*alpha);
     light.fillStyle(0xffed97,alpha).fillCircle(x,y,1.6+burst);
    }
    if(burst>0)light.lineStyle(2,0xffe486,burst).strokeEllipse(0,-2,72+32*(t-.4),23);
   },onComplete:()=>light.destroy()});
  }
  syncPlayer(){const c=this.packet.active;if(!c)return;const level=c.level??1;if(this.levelCueCharacter===c.id&&level>this.levelCueLevel){const earned=growthBudget(level)-growthBudget(this.levelCueLevel);this.playGoldenLevelCue();this.log('レベルアップ！ Lv.'+level+'　ステータスポイント +'+earned);this.hud?.showLevelUp?.(level,earned);}this.levelCueCharacter=c.id;this.levelCueLevel=level;this.player.level=level;this.player.baseHpMax=100+level-1+3*(c.growth?.[2]??0);this.player.growthAttackRate=1+(c.growth?.[0]??0)*.005;this.player.exp=c.exp??0;this.player.expNext=xpNeeded(level);this.skillStepsRemaining=c.skillStepsRemaining??0;this.timeStopTurns=c.timeStopTurns??0;const buff=this.inDungeon&&this.packet.adventure?.floor===1?this.packet.adventure.snapshot.fountainBuffs?.[c.id]??1:1;const pb=this.inDungeon&&this.packet.adventure?.floor===1?this.packet.adventure.snapshot.panelBuffs?.[c.id]??{}:{};this.player.panelAttackRate=(pb.attack_up?.rate??1)*(pb.attack_down?.rate??1);this.player.panelDefenceRate=(pb.defense_up?.rate??1)*(pb.defense_down?.rate??1);this.player.fountainBlessingFloor=buff>1?1:null;this.player.fountainBlessingPower=buff as 1.1|1.5;this.player.hp=c.hp;this.player.gold=c.gold??0;const last=this.lastPlayerEquipment;
   this.lastPlayerEquipment=c;
   if(!this.preview&&!this.lessonView&&last?.id===c.id&&last.name===c.name&&last.gender===c.gender&&
      last.gear===c.gear&&last.equipment===c.equipment&&last.instances===c.instances&&
      last.inventory===c.inventory&&last.catalogUnlocked===c.catalogUnlocked){
    this.hud?.refreshSkillButton?.();return;
   }
   const sig=JSON.stringify([c.id,c.name,c.gender,c.gear,c.equipment,c.instances,c.inventory,c.catalogUnlocked]);if(sig===this.playerSignature){this.hud?.refreshSkillButton?.();return;}this.playerSignature=sig;this.villageUI?.sync();this.player.gold=c.gold??0;this.player.bootsDefBonus=c.gear.boots?BOOTS_DEFS.find(b=>b.key===baseEquipmentKey(c.gear.boots_key))?.defBonus??0:0;this.player.necklace=c.gear.necklace?NECKLACE_DEFS.find(n=>n.key===baseEquipmentKey(c.gear.necklace_key))??null:null;this.player.name=c.name;this.playerGender=c.gender;this.player.hp=c.hp;this.skillStepsRemaining=c.skillStepsRemaining??0;this.timeStopTurns=c.timeStopTurns??0;
   const completeSet=activeArmorSet(c.gear);
   this.player.onlineVariantHp=equippedExtraHp(c.gear)+(completeSet?.hp??0);
   this.player.forgeAtk=c.gear.forgeAtk??0;
   this.player.onlineEquipmentDefence=(completeSet?.defence??0)+(c.gear.forgeDef??0)+defensiveSlots.reduce((total,slot)=>{
    if(!c.gear[slot])return total;
    const key=equipmentCatalogKey(slot,c.gear[`${slot}_key`]??(slot==='armor'?'leather':''));
    const grade=ITEM_CATALOG.find(entry=>entry.key===key&&entry.category===slot)?.grade;
    return total+equipmentDefence(slot,grade);
   },0);
   const equipment=c.equipment??{weapon:['w_iron_dagger'],armor:['leather'],shield:[]};
   this.player.weapons=equipment.weapon.map((id,i)=>{const w=makeWeapon(id.replace(/^star_/,''),[]);w.variantRolled=true;w.dur=c.instances?.weapon?.[i]?.dur??w.dur;if(id.startsWith('star_')){w.starred=true;w.name+='★';}return w;});
   this.player.armors=equipment.armor.map(key=>{const base=baseEquipmentKey(key);const a=makePlayerArmor(isPlayerArmor(base)?base:'leather');a.starred=isEquipmentVariant(key);a.trait=undefined;return a;});this.player.shields=equipment.shield.map((key,i)=>{const s=makeShield(baseEquipmentKey(key));s.starred=isEquipmentVariant(key);s.dur=c.instances?.shield?.[i]?.dur??s.dur;return s;});
   const weaponKey=c.gear.weapon_key??'w_iron_dagger',armorKey=c.gear.armor_key??'leather';
   const wi=c.instances?.weapon?.findIndex(w=>w.id===c.gear.weapon_instance_id)??-1;this.player.weapon=c.gear.weapon?(wi>=0?this.player.weapons[wi]:this.player.weapons.find(w=>(w.starred?'star_':'')+w.key===weaponKey))??null:null;
   const ai=c.instances?.armor?.findIndex(a=>a.id===c.gear.armor_instance_id)??-1;
   this.player.armor=c.gear.armor?(ai>=0?this.player.armors[ai]:this.player.armors.find(a=>(a.starred?'star_':'')+a.key===armorKey))??null:null;const si=c.instances?.shield?.findIndex(s=>s.id===c.gear.shield_instance_id)??-1;this.player.shield=c.gear.shield?(si>=0?this.player.shields[si]:this.player.shields.find(s=>(s.starred?'star_':'')+s.key===c.gear.shield_key))??null:null;
   this.discoveredEquipment=new Set(['weapon','armor','shield','gloves','boots','necklace'].flatMap(slot=>((equipment as Record<string,string[]>)[slot]??[]).flatMap(key=>{const base=equipmentCatalogKey(slot,key);return isEquipmentVariant(key)?[base,'star_'+base]:[base];})));
   const inventorySignature=JSON.stringify(c.inventory);
   if(inventorySignature!==this.inventorySignature){
    this.inventorySignature=inventorySignature;this.player.inventory=[];
    // The server inventory owns quantities. The legacy HUD needs one item per kind.
    for(const [kind,count]of Object.entries(c.inventory)){
     if(count>0&&ITEM_CATALOG.some(e=>e.category==='item'&&e.key===kind))this.player.inventory.push(makeItem(kind as ItemKind));
    }
   }
   this.events.emit('refresh');
  }
  actorFallLook(player?:WorldPlayer):ActorFallLook{
   const local=player&&player.character_id===this.packet.active?.id?this.packet.active:undefined;
   return {
    gender:local?.gender??player?.gender??'male',
    armor:(local?(local.gear.armor?local.gear.armor_key:null):player?.armor)??'',
    hair:local?.hair_color??player?.hair_color??'brown',
   };
  }
  renderActorFall(a:typeof this.actors extends Map<string,infer T>?T:never,time:number){
   if(!a.fall)return;
   const pose=actorFallPose(a.fall,time);
   const depth=a.anchor.y/TILE+.2,ground=a.anchor.y+26;
   a.renderer.hide();
   if(!a.renderer.characterRig.fall(a.fall,time-a.fall.at,a.dir,a.anchor.x+pose.x,ground,depth)){
    if(!a.fallArt){
     prepareActorFallArt(this as Phaser.Scene,this.actorFallLook(a.appearance));
     a.fallArt=mountActorFallArt(this as Phaser.Scene);
     a.body.once('destroy',()=>a.fallArt?.destroy());
    }
    a.fallArt.update(a.body,pose,this.actorFallLook(a.appearance),a.dir,a.fall,a.anchor.x,ground,depth);
   }else a.fallArt?.hide();
   a.shadow.setPosition(a.anchor.x+pose.x,ground+1).setScale(pose.shadowWidth,1).setDepth(depth-.03);
   a.label.setPosition(a.anchor.x,a.anchor.y+30);
   a.guildFlag?.setPosition(a.label.x-a.label.width/2-10,a.label.y);
   a.leftFoot.setVisible(false);a.rightFoot.setVisible(false);
  }
  finishActorFall(a:typeof this.actors extends Map<string,infer T>?T:never){
   if(a.fall?.kind==='death'){
    a.renderer.hide();
    a.body.setData('awaitRevivalPose',true);
   }
   a.fall=undefined;
   a.fallArt?.hide();
   a.body.setVisible(true);
  }
  playDeathReturn(){
   if(actionSoundVolume(this as Phaser.Scene)>0)void Audio.playSe('hurt');
   this.anticipation=undefined;this.stepLead.x=this.stepLead.y=0;
   this.deathPlaying=true;this.busy=true;this.stopClickPath();this.clearMoveInput();this.moveQueue=[];this.cancelAim();
   const id=this.packet.active?.id??'',fallen=this.actors.get(id);
   if(fallen)fallen.fall={kind:'death',at:this.time.now,side:fallen.dir==='left'?-1:1};
   this.cameraFollow?.stop();for(const actor of this.actors.values()){this.tweens.killTweensOf(actor.anchor);actor.queue=[];actor.stepping=false;actor.stepTarget=undefined;}
   const curtain=mountDeathTransition(this as Phaser.Scene,()=>{
    if(this.worldKind!==this.sceneWorld){
     return new Promise<void>(resolve=>{
      curtain.holdAcrossRestart();this.transitioning=true;
      this.scene.restart({state:this.packet,preview:this.preview,deathReady:()=>{curtain.bindShutdown();resolve();}});
     });
    }
    this.deathReveal=true;const self=this.packet.players.find(p=>p.character_id===id),actor=self&&this.actors.get(id);
    if(self&&actor){const x=(self.x+.5)*TILE,y=(self.y+.45)*TILE;this.finishActorFall(actor);actor.anchor.setPosition(x,y);actor.x=self.x;actor.y=self.y;actor.previousX=x;actor.previousY=y;actor.weight=0;actor.attackUntil=0;actor.animation.play('idle',this.time.now);}
    this.drawPlayers();this.update(this.time.now);this.cameras.main.preRender();
   },()=>{this.deathReveal=false;this.deathPlaying=false;this.busy=false;this.log('ダンジョンの入口で目を覚ましました。');this.drawPlayers();});
  }
  drawPlayers(confirmedSteps:readonly TownTile[]=[]){
   if(this.pendingBossWarp)return;
   const death=this.packet.adventure?.snapshot.deaths?.[this.packet.active?.id??'']??0;if(this.inDungeon&&death>this.deathRevision&&!this.deathPlaying){this.deathRevision=death;this.playDeathReturn();return;}if(this.deathPlaying&&!this.deathReveal)return;
   if(this.worldKind!==this.sceneWorld||(this.inDungeon&&(this.packet.adventure?.floor??1)!==this.sceneFloor)){this.transitioning=true;this.scene.restart({state:this.packet,preview:this.preview});return;}

   this.hud?.townUI?.refresh();if(!this.packet.players.some(p=>p.character_id===this.packet.active?.id))this.cameraFollow?.stop();
   for(const [id,revision]of Object.entries(this.packet.adventure?.snapshot.deaths??{})){
    if(revision<=(this.remoteDeaths[id]??0)||id===this.packet.active?.id)continue;
    this.remoteDeaths[id]=revision;
    const fallen=this.packet.players.find(p=>p.character_id===id);
    this.villageUI?.notify((fallen?.name??'仲間')+translateVillage('が倒れました。'),'#ff7777');
    const actor=this.actors.get(id);if(!actor)continue;
    this.tweens.killTweensOf(actor.anchor);actor.queue=[];actor.stepping=false;actor.stepTarget=undefined;
    actor.fall={kind:'death',at:this.time.now,side:actor.dir==='left'?-1:1};
    this.time.delayedCall(870,()=>this.drawPlayers());
   }
   const adventure=this.packet.adventure;
   const smash=adventure?.snapshot.bossEncounter?.smash;
   const kingHit=adventure?.floor===5?adventure.snapshot.darkKingKnockback:undefined;
   const rainHit=adventure?.floor===1?adventure.snapshot.bossEncounter?.rainHit:undefined;
   const knockback=rainHit??kingHit??(smash?.applied?smash:undefined);
   const knockbackUntil=rainHit?rainHit.at+950:kingHit?kingHit.at+950:smash?smash.at+smash.duration+450:0;
   const visiblePlayers=this.packet.players.filter(p=>p.character_id===this.packet.active?.id||!this.inDungeon||this.packet.adventure?.floor!==1||inStage(bossStage(this.packet.adventure),p.x,p.y));
   const living=new Set(visiblePlayers.map(p=>p.character_id));
   for(const [id,a] of this.actors){
    if(living.has(id)||a.fall?.kind==='death'&&this.time.now-a.fall.at<850)continue;
    a.aura?.destroy();
    // An off-camera rig may never have bound to the body it would normally follow.
    a.renderer.characterRig.destroy();
    a.renderer.weapon.destroy();a.renderer.offhand.destroy();a.renderer.scabbard.destroy();a.renderer.waistFitting.destroy();a.renderer.sparkles.destroy();
    this.bubbles.get(id)?.root.destroy();this.bubbles.delete(id);
    a.body.destroy();a.anchor.destroy();a.shadow.destroy();a.leftFoot.destroy();a.rightFoot.destroy();a.label.destroy();a.guildFlag?.destroy();
    this.actors.delete(id);
   }
   for(const p of visiblePlayers){let a=this.actors.get(p.character_id);if(a?.fall?.kind==='death'&&this.time.now-a.fall.at<850)continue;const x=(p.x+.5)*TILE,y=(p.y+.45)*TILE;
    if(!a){
     const renderer=new EquipmentRenderer(this as Phaser.Scene);
     const anchor=this.add.zone(x,y,1,1);
     const shadow=this.add.ellipse(x,y+27,25,7,0x000000,.22);
     const leftFoot=this.add.ellipse(x-7,y+28,12,4,0x000000,.17);
     const rightFoot=this.add.ellipse(x+7,y+28,12,4,0x000000,.17);
     const armor=baseEquipmentKey(p.armor);
     const body=this.add.image(x,y,playerSheetKey(p.gender,isPlayerArmor(armor)?armor:'leather'),playerFrameIndex(p.dir,'idle')).setDisplaySize(64,64);
     // Dungeon actors cannot be inspected. A hidden rig anchor must not intercept a chest tap.
     if(!this.inDungeon&&!this.inHouse&&p.character_id!==this.packet.active?.id){
      if(this.deathReveal&&p.character_id===this.packet.active?.id)body.setData('awaitRevivalPose',true);
      body.setInteractive().on('pointerdown',(pointer:any,_x:number,_y:number,event:any)=>{
       if(!(pointer.rightButtonDown()||isPrimaryAction(pointer))||this.busy||this.hud?.overlayMode!=='none')return;
       if(!this.acceptsTownArtClick(pointer))return;
       event?.stopPropagation();
       this.stopClickPath();
       const inspect=()=>void this.hud?.townUI?.inspectPlayer(p.character_id);
       if(isPrimaryAction(pointer)){
        const target=this.packet.players.find(v=>v.character_id===p.character_id)??p;
        startTapAction(this,{x:target.x,y:target.y,reach:3,run:inspect});
       }else inspect();
      });
     }
     const label=this.add.text(x,y+30,p.name,{fontFamily:'Meiryo',fontSize:'14px',fontStyle:'bold',resolution:2,color:'#fff4d4',stroke:'#070c16',strokeThickness:4}).setOrigin(.5).setDepth(95);
     a={guildFlag:this.add.image(x,y,'guild_flag_1').setDisplaySize(14,16).setDepth(95).setVisible(false),renderer,body,anchor,shadow,leftFoot,rightFoot,label,x:p.x,y:p.y,dir:p.dir,movingUntil:0,animation:new PlayerAnimation(),lastSnapshotAt:this.time.now,distance:0,weight:0,lastPoseTime:this.time.now,previousX:x,previousY:y,attackUntil:0,attackStarted:0,attackWindup:58,projectileLaunched:false,weapon:null,shield:null,queue:[],stepping:false,lastFacing:p.dir};
     this.actors.set(p.character_id,a);
    }
    a.stepMs=p.character_id===this.packet.active?.id?this.moveStepMs:movementStepMs(p.moveStepMs,this.speedPanelActive(p.character_id));
    const first=p.character_id===this.packet.active?.id?confirmedSteps[0]:undefined,last=confirmedSteps[confirmedSteps.length-1];
    const hasRoute=first&&last?.x===p.x&&last.y===p.y&&Math.abs(first.x-a.x)+Math.abs(first.y-a.y)===1;
    if(!p.railTrip&&a.body.getData('railRider')){
     this.tweens.killTweensOf(a.anchor);
     a.queue=[];a.stepping=false;a.stepTarget=undefined;
     a.anchor.setPosition(x,y);a.previousX=x;a.previousY=y;a.movingUntil=0;a.weight=0;
    }else if(!p.railTrip&&(hasRoute||a.x!==p.x||a.y!==p.y)){
     const impact=knockback&&a.knockbackAt!==knockback.at&&knockback.knockbacks?.some(k=>k.id===p.character_id&&k.x===p.x&&k.y===p.y)&&railNow(this)<knockbackUntil;
     if(impact&&knockback){
      if(rainHit&&p.character_id===this.packet.active?.id){this.stopClickPath();this.clearMoveInput();this.moveQueue=[];this.cancelAim();}
      a.knockbackAt=knockback.at;a.fall={kind:'knockback',at:this.time.now,side:p.x<a.x?-1:1};
      a.attackUntil=0;a.queue=[];a.stepping=false;a.stepTarget=undefined;this.tweens.killTweensOf(a.anchor);
      this.tweens.add({targets:a.anchor,x,y,duration:195,ease:'Quad.easeOut'});
     }else if(this.inDungeon&&this.packet.trainingHits?.some(h=>h.id>(this.lastHitId??Infinity)&&h.mastery?.code==='pierce'&&h.mastery.ally===p.character_id)){
      if(p.character_id===this.packet.active?.id){this.stopClickPath();this.clearMoveInput();this.moveQueue=[];this.cancelAim();}
      this.tweens.killTweensOf(a.anchor);
      a.queue=[];a.stepping=false;a.stepTarget=undefined;a.x=p.x;a.y=p.y;a.dir=p.dir;
      a.movingUntil=this.time.now+680;
      this.tweens.add({targets:a.anchor,x,y,delay:330,duration:350,ease:'Cubic.easeOut'});
     }else if(this.inDungeon&&this.packet.trainingHits?.some(h=>h.id>(this.lastHitId??Infinity)&&h.character_id===p.character_id&&h.mastery?.code==='line')){
      this.tweens.killTweensOf(a.anchor);
      a.queue=[];a.stepping=false;a.stepTarget=undefined;a.x=p.x;a.y=p.y;a.dir=p.dir;
      a.movingUntil=this.time.now+275;
      this.tweens.add({targets:a.anchor,x,y,delay:105,duration:175,ease:'Cubic.easeOut'});
     }else if(hasRoute){a.movingUntil=0;a.queue.push(...confirmedSteps);this.advanceActor(a);}
     else this.moveActor(a,p);
    }
    a.appearance=p;
    if(p.character_id===this.packet.active?.id){
     a.weapon=this.player.weapon;
     a.shield=this.player.shield;
    }else{
     const weaponKey=p.weapon===undefined?'w_iron_dagger':p.weapon;
     if(a.weaponKey!==weaponKey){a.weaponKey=weaponKey;a.weapon=this.visualWeapon(weaponKey);}
     if(a.shieldKey!==p.shield){
      a.shieldKey=p.shield;
      a.shield=p.shield?{...makeShield(baseEquipmentKey(p.shield)),starred:isEquipmentVariant(p.shield)}:null;
     }
    }
    const armor=p.character_id===this.packet.active?.id?this.playerArmor:baseEquipmentKey(p.armor);const texture=playerSheetKey(p.gender,isPlayerArmor(armor)?armor:'leather');requestEquipmentArt(texture);if(a.body.texture.key!==texture)a.body.setTexture(texture,playerFrameIndex(p.dir,a.animation.sample(this.time.now))).setDisplaySize(64,64);a.body.setDepth(p.y+.8);if(!a.stepping)a.dir=p.dir;a.lastFacing=p.dir;a.x=p.x;a.y=p.y;a.lastSnapshotAt=this.time.now;
    if(p.character_id===this.packet.active?.id){this.player.x=p.x;this.player.y=p.y;this.player.dir=p.dir;this.cameraFollow?.follow(a.anchor);}
   }
   this.chat?.updateChannels(this.packet);
   this.chat?.update(messagesAfterEntry(this.packet.messages,this.chatAfterId));
   this.renderTownEvents();this.adventureView?.sync();
  }
  renderTownEvents(){
   const messageCursor=this.lastBubbleId;
   let newestMessage=messageCursor??0;
   for(const message of this.packet.messages){
    const id=Number(message.id);
    newestMessage=Math.max(newestMessage,id);
    if(messageCursor===undefined||id<=messageCursor||id<=this.chatAfterId||!message.character_id||!this.actors.has(message.character_id))continue;
    this.showBubble(message.character_id,message.message);
    speakEmote(this,message.message,this.emoteSpeaker(message.character_id),proximity(this,message.character_id));
   }
   this.lastBubbleId=newestMessage;

   const hits=this.packet.trainingHits??[],cursor=this.lastHitId;
   let newestHit=cursor??0;
   const latestRemoteShots=new Set<string>();
   const fresh:TrainingHit[]=[];
   // When a delayed snapshot batches several old shots from a remote player,
   // only its latest normal shot can be animated. Keep skills, criticals and all local hits.
   for(let i=hits.length-1;i>=0;i--){
    const hit=hits[i],id=Number(hit.id);
    newestHit=Math.max(newestHit,id);
    if(cursor===undefined||id<=cursor)continue;
    if(hit.action_kind==='attack'&&hit.character_id!==this.packet.active?.id){
     if(latestRemoteShots.has(hit.character_id)&&!hit.critical)continue;
     latestRemoteShots.add(hit.character_id);
    }
    fresh.push(hit);
   }
   this.lastHitId=newestHit;
   for(let i=fresh.length-1;i>=0;i--)this.showTrainingHit(fresh[i]);
  }
  emoteSpeaker(id:string){
   return id===this.packet.active?.id?this.packet.active:this.packet.players.find(p=>p.character_id===id)??this.actors.get(id)?.appearance;
  }
  showBubble(id:string,message:string){this.bubbles.get(id)?.root.destroy();const emote=emoteFromMessage(message);if(emote&&this.textures.exists('online_emotes_v1')){const sticker=this.add.image(0,0,'online_emotes_v1','emote-'+emoteFrame(emote.id,this.emoteSpeaker(id))).setOrigin(.5,1).setDisplaySize(58,68);const label=this.add.text(0,-2,emote.label,{fontFamily:'Meiryo',fontSize:'11px',color:'#fff',stroke:'#071829',strokeThickness:4}).setOrigin(.5,1);const root=this.add.container(0,0,[sticker,label]).setDepth(120);root.setScale(.65);this.tweens.add({targets:root,scaleX:1,scaleY:1,duration:200,ease:'Back.easeOut'});this.bubbles.set(id,{root,until:this.time.now+4500});return;}message=emoteText(message);const text=this.add.text(0,0,chatBubbleText(message),{fontFamily:'Meiryo',fontSize:'12px',color:'#17241f',wordWrap:{width:164,useAdvancedWrap:true},lineSpacing:3}).setOrigin(.5,1);const w=Math.max(36,text.width+18),h=text.height+14;const bg=this.add.graphics();bg.fillStyle(0xfff9e8,.97).fillRoundedRect(-w/2,-h,w,h,8);bg.lineStyle(1,0x9f8960,.95).strokeRoundedRect(-w/2,-h,w,h,8);bg.fillStyle(0xfff9e8,.97).fillTriangle(-5,0,5,0,0,7);text.setY(-7);const root=this.add.container(0,0,[bg,text]).setDepth(120);this.bubbles.set(id,{root,until:this.time.now+6000});}
  queueTraining(){this.attackTarget=true;this.destination=undefined;}
  tryTraining(){const dx=TRAINING_TARGET.x-this.player.x,dy=TRAINING_TARGET.y-this.player.y;const type=this.player.weapon?.weaponType;const reach=type==='bow'||type==='handgun'?3:type==='lance'?2:1;
   if((dx===0||dy===0)&&Math.abs(dx)+Math.abs(dy)<=reach){
    if(!this.canAttack())return;
    this.attackTarget=false;this.destination=undefined;
    void this.performAttack(dx>0?'right':dx<0?'left':dy>0?'down':'up',false,true);
    return;
   }
   if(!this.destination){const options=[[0,1],[-1,0],[1,0],[0,-1]].map(([dx,dy])=>({x:TRAINING_TARGET.x+dx,y:TRAINING_TARGET.y+dy})).filter(p=>!townBlocked(p.x,p.y)&&!this.occupiedByOther(p.x,p.y));options.sort((a,b)=>Math.abs(a.x-this.player.x)+Math.abs(a.y-this.player.y)-Math.abs(b.x-this.player.x)-Math.abs(b.y-this.player.y));this.destination=options[0];if(!this.destination){this.attackTarget=false;this.log('樽の周りが埋まっています。');}}
  }
  private snowFrozen(now=railNow(this)){
   const a=this.packet.adventure;
   return this.inDungeon&&a?.floor===2&&(a.snapshot.cold?.[this.packet.active?.id??'']?.until??0)>now;
  }
  private canAttack(){
   if(this.snowFrozen()||this.inDungeon&&this.packet.adventure?.floor===2&&this.player.y>=85&&this.player.x<=37)return false;
   if(this.inDungeon&&this.packet.adventure?.floor===1&&entrySafe(this.player.x,this.player.y))return false;
   return !this.inHouse&&!this.busy&&!this.requestBusy&&!this.attackPending&&
    this.hud?.overlayMode==='none'&&this.time.now>=this.attackVisualUntil;
  }
  async performAttack(dir:WorldPlayer['dir'],skill=false,training=false,masterSlot=0){
   if(!this.canAttack())return;
   this.attackPending=true;
   const interval=this.playerAttackMs;
   this.attackVisualUntil=this.time.now+interval;
   try{
    const actor=this.actors.get(this.packet.active?.id??'');
    if(!skill&&!this.moveSending&&!this.bossPlanning&&actor&&!actor.stepping&&this.time.now>=actor.attackUntil){
     actor.body.setData('weaponSkill',false);
     this.anticipation={dir,at:this.time.now,motion:attackTiming(this.player.weapon?.weaponType,interval)};
    }
    if(training){await this.action('train');return;}
    const target=sideEventStrikeTarget(this.sideEvent);
    const x=this.player.x+(dir==='left'?-1:dir==='right'?1:0);
    const y=this.player.y+(dir==='up'?-1:dir==='down'?1:0);
    if(!skill&&sameSideTile(target,x,y)&&!this.enemyAt(x,y)&&!this.moveSending){
     await this.strikeSideEvent(x,y,dir);
    }else{
     const held=wielded(this.packet.active);
     await this.action(skill?'skill':'attack',skill&&held?{dir,masterSlot,masterId:held.id,six:true}:{dir});
    }
   }catch(e){if(skill)this.skillWarning((e as Error).message);else this.log((e as Error).message);}
   finally{this.attackPending=false;this.anticipation=undefined;}
  }
  private queuedSkill?:{code:string;until:number};
  private installSkillKeys(){
   const doc=this.game.canvas.ownerDocument;
   const clear=()=>{this.cancelAim();};
   const down=(event:KeyboardEvent)=>{
    if(!['KeyQ','KeyE','KeyR','KeyF'].includes(event.code)||event.defaultPrevented||event.repeat||
       event.isComposing||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||!this.allowSkillInput())return;
    event.preventDefault();
    if(event.code==='KeyF'){this.queuedSkill=undefined;void this.usePanelSkill();return;}
    if(wielded(this.packet.active)&&!this.lessonView){
     this.queuedSkill={code:event.code,until:performance.now()+Math.min(850,this.playerAttackMs+150)};this.flushSkillKey();return;
    }
    if(event.code!=='KeyQ')return;
    if(event.code==='KeyQ'&&this.skillStepsRemaining>0){
     this.skillWarning(`武器スキルはあと${this.skillStepsRemaining}秒で使えます。`);return;
    }
    // Keep only the latest press for at most one attack recovery. Never
    // wait out a skill cooldown or replay a request already sent.
    this.queuedSkill={code:event.code,until:performance.now()+(event.code==='KeyQ'?Math.min(850,this.playerAttackMs+150):350)};
    this.flushSkillKey();
   };
   doc.addEventListener('keydown',down);
   const focus=(e:FocusEvent)=>{if(e.target!==this.game.canvas&&!(e.target as Element)?.closest('.town-skill-socket'))clear();};
   doc.addEventListener('focusin',focus);
   doc.addEventListener('visibilitychange',clear);
   window.addEventListener('blur',clear);
   this.events.once('shutdown',()=>{
    clear();
    doc.removeEventListener('keydown',down);
    doc.removeEventListener('focusin',focus);
    doc.removeEventListener('visibilitychange',clear);
    window.removeEventListener('blur',clear);
   });
  }
  private allowSkillInput(){
   const doc=this.game.canvas.ownerDocument;
   return this.scene.isActive()&&!doc.hidden&&!this.busy&&!this.housingModal&&!this.deathPlaying&&
    !this.pendingBossWarp&&!this.transitioning&&!this.packet.adventure?.railTrip&&
    !bossCinematicLocked(this.packet.adventure,railNow(this),this.packet.active?.id)&&this.hud?.overlayMode==='none'&&
    !doc.activeElement?.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
  }
  private flushSkillKey(){
   const press=this.queuedSkill;
   if(!press)return;
   if(performance.now()>press.until||!this.allowSkillInput()){this.queuedSkill=undefined;if(this.allowSkillInput())this.skillWarning('今はスキルを使えません。');return;}
   if(this.requestBusy||this.motionPause||this.attackPending||
      ((press.code==='KeyQ'||!!wielded(this.packet.active))&&this.time.now<this.attackVisualUntil))return;
   this.queuedSkill=undefined;
   if(wielded(this.packet.active)&&!this.lessonView)this.castMaster(sockets.indexOf(press.code.slice(3)));
   else if(press.code==='KeyQ')this.castWeaponSkill();


  }
  private warningAt=-Infinity;
  private warningLabel?:Phaser.GameObjects.Text;
  skillWarning(message:string){
   if(this.time.now-this.warningAt<300)return;
   this.warningAt=this.time.now;
   actionCue(this,'blocked');
   this.warningLabel?.destroy();
   const label=this.warningLabel=this.hud.add.text(MAP_X+MAP_W/2,MAP_Y+MAP_H-22,message,{
    fontFamily:'Meiryo,sans-serif',fontSize:'15px',fontStyle:'bold',backgroundColor:'#240e16ed',color:'#ffd3af',
    padding:{x:14,y:7},align:'center',wordWrap:{width:MAP_W-50}
   }).setOrigin(.5,1).setDepth(2000).setScrollFactor(0);
   this.hud.tweens.add({targets:label,delay:1500,duration:320,alpha:0,onComplete:()=>label.destroy()});
  }
  castMaster(i:number){
   this.queuedSkill=undefined;
   const c=this.packet.active,w=wielded(c);
   if(!w||!c||i<0||i>=sockets.length||!this.allowSkillInput())return;
   const {k,locked}=slotInfo(w,i,c.gear.learnedSkills,c.gear.weaponSkills,c.gear.skillsOpen);
   if(locked)return this.skillWarning('スキルが未設定です。');
   if(!this.inDungeon&&k!=='base')return this.skillWarning('ダンジョン内で使用可能');
   const cd=Math.max(k==='base'?this.skillStepsRemaining:0,Math.ceil(((c.masteryReady?.[k]??0)-railNow(this))/1000));
   if(cd>0)return this.skillWarning(cd+'s');
   if(!this.canAttack())return this.skillWarning('今はスキルを使えません。');
   this.armSkill({slot:i,key:k,family:weaponFamily(w),weaponId:w.id});
  }
  castWeaponSkill(){
   this.queuedSkill=undefined;
   if(!this.player.weapon||!weaponSkill(this.player.weapon.weaponType))return this.skillWarning('武器スキルを使えません。');
   if(!this.canAttack())return this.skillWarning('今はスキルを使えません。');
   if(this.skillStepsRemaining>0){this.skillWarning(`武器スキルはあと${this.skillStepsRemaining}秒で使えます。`);return;}
   this.armSkill({slot:0,key:"base",family:this.player.weapon.weaponType});
  }
  async usePanelSkill(kind=readPanelSkill(this.packet.active?.id,this.packet.active?.level,this.packet.active?.gear.skillsOpen)){
   this.queuedSkill=undefined;
   if(this.busy||this.hud?.overlayMode!=='none')return;
   if(!this.inDungeon){this.skillWarning('パネルスキルはダンジョン内で使えます。');return;}
   const seconds=Math.ceil(((this.packet.active?.panelSkillReadyAt??0)-railNow(this))/1000);
   if(seconds>0){this.skillWarning(`パネルスキルはあと${seconds}秒で使えます。`);return;}
   this.armSkill({slot:3,key:'panel',family:'',panel:kind});
  }
  private async runDockSkill(action:'cast_panel_skill',payload:{kind:PanelSkillKind;dir:Heading}){
   try{await this.action(action,payload);}
   catch(error){this.skillWarning((error as Error).message);}
  }
  showTrainingHit(hit:TrainingHit){
   const local=hit.character_id===this.packet.active?.id;
   const fx=hit.mastery;
   if(fx&&playCommon(this as Phaser.Scene,fx,hit.dir,railNow(this))){
    const gain=local?1:proximity(this,hit.character_id);
    if(local){
     attackVoice(this,this.packet.active?.gender,true,{id:hit.id,...fx});
     this.log(describeSkill('',fx.code)[0]+'！');
     if(fx.code==='line'){this.stopClickPath();this.clearMoveInput();}
    }
    if(fx.code==='surge'&&hit.damage>0){
     const cell=hit.hit_tiles?.find(p=>combatPointVisible(this as Phaser.Scene,(p.x+.5)*TILE,(p.y+.3)*TILE));
     if(cell)this.combatFeedback?.damage(hit.damage,(cell.x+.5)*TILE,(cell.y+.3)*TILE,false,!local);
     if(local)this.log(hit.damage+'ダメージ。');
    }
    if(gain>0&&!commonCue(this,fx.code,gain)){
     if(fx.code==='heal'||fx.code==='great_heal')void Audio.playSe('heal');
     else zeroCue(this,fx.code==='surge'?'fire':fx.code==='line'?'thunder':fx.code==='nova'?'awaken':fx.code==='burst'?'greatsword3':'rift',gain*.85);
    }
    return;
   }
   const six=technique(this as Phaser.Scene,hit);
   if(!six&&showMastery(this as Phaser.Scene,this.actors,hit)){
    if(local&&hit.mastery?.code==='heal')attackVoice(this,this.packet.active?.gender,true,{id:hit.id,...hit.mastery});
    void Audio.playSe('heal');return;
   }
   if(hit.action_kind==='spirit_skill'){
    if(local)attackVoice(this,this.packet.active?.gender,true);
    this.showSpiritSkill(hit);return;
   }
   const actor=this.actors.get(hit.character_id);
   if(hit.action_kind==='wait'){
    if(actor)actor.movingUntil=this.time.now+TOWN_STEP_MS;
    if(local)this.time.delayedCall(TOWN_STEP_MS/2,()=>playTownSound(this as Phaser.Scene,'step'));
    return;
   }
   const gain=proximity(this,hit.character_id);
   const animate=!!actor&&(local||combatPointVisible(this as Phaser.Scene,actor.anchor.x,actor.anchor.y));
   const hitTiles=hit.hit_tiles?.length?hit.hit_tiles:undefined;
   if(!animate&&!local&&!hitTiles?.some(cell=>combatPointVisible(this as Phaser.Scene,(cell.x+.5)*TILE,(cell.y+.3)*TILE)))return;

   const weapon=hit.weapon_key===undefined?actor?.weapon??(local?this.player.weapon:null):
    actor?.weaponKey===hit.weapon_key?actor?.weapon??null:this.visualWeapon(hit.weapon_key);
   const type=weapon?.weaponType;
   // Town practice events carry only a weapon. Use the actual item to distinguish
   // hammers and twin daggers from the families they share in the server catalogue.
   const family=hit.mastery?.family??(weapon?.key.includes('w_hammer_')?'hammer':type??hit.skill_type??'');
   const code=hit.mastery?.code??'base';
   if(local&&hit.action_kind==='skill'&&hit.skill_type!=='dagger_finish'){
    attackVoice(this,this.packet.active?.gender,true,{id:hit.id,family,code});
   }
   const pending=local&&this.anticipation?.dir===hit.dir?this.anticipation:undefined;
   const normal=hit.action_kind==='skill'?undefined:
    attackTiming(type,hit.attack_ms??pending?.motion.cooldown??(local?this.playerAttackMs:undefined));
   const timing=normal??skillTiming(type);
   const cast=six&&playSix(this as Phaser.Scene,six,hit,actor?.renderer.characterRig.image,local);
   let windup=timing.windup, skillImpact=0;
   if(animate&&actor){
    if(local&&hit.action_kind!=='skill')attackVoice(this,this.packet.active?.gender,false);
    actor.dir=hit.dir;
    const origin={x:hit.origin_x??Math.round(actor.anchor.x/TILE-.5),y:hit.origin_y??Math.round(actor.anchor.y/TILE-.45)};
    actor.attackPoint=origin;
    for(let n=1;n<=3;n++){
     const x=origin.x+(hit.dir==='left'?-n:hit.dir==='right'?n:0);
     const y=origin.y+(hit.dir==='up'?-n:hit.dir==='down'?n:0);
     const barrel=!this.inDungeon&&x===TRAINING_TARGET.x&&y===TRAINING_TARGET.y;
     if(this.blocked(x,y)&&!barrel)break;
     actor.attackPoint={x,y};
     if(this.inDungeon?this.enemyAt(x,y):barrel)break;
    }
    if(hitTiles?.length&&(type==='handgun'||type==='bow'))actor.attackPoint=hitTiles[0];
    if(hit.weapon_key!==undefined){actor.weapon=weapon;actor.weaponKey=hit.weapon_key;}
    actor.attackMotion=normal;
    actor.attackWindup=windup;
    actor.animation.attackFrameMs=normal?(normal.duration-windup)/4:26*timing.rate;
    actor.animation.windupFrameMs=windup/2;
    actor.body.setData('attackRate',timing.rate);
    actor.body.setData('weaponSkill',hit.action_kind==='skill');
    actor.body.setData('motionImpact',normal?.contact??timing.impact);
    const lead=normal&&pending?Math.min(windup,Math.max(0,this.time.now-pending.at)):0;
    if(local)this.anticipation=undefined;
    actor.attackStarted=this.time.now-lead;
    actor.attackUntil=actor.attackStarted+timing.duration;
    actor.projectileLaunched=hit.action_kind==='skill';
    actor.animation.play('atkWindup',actor.attackStarted);
    windup-=lead;
    const skill=hit.action_kind==='skill'&&type?weaponSkill(type):undefined;
    actor.body.setData('sixCast',cast??null);
    if(six){
     const clock=castTime(six);
     actor.attackWindup=windup=clock.windup;
     actor.attackUntil=this.time.now+clock.duration;
     skillImpact=clock.impact;
     this.attackCue(undefined,windup,()=>{
      if(!swingCue(this,type,local,gain,'skill'))playTownWeaponSound(this as Phaser.Scene,type,gain);
     });
     if(local)this.log((six.variant?'✦ ':'')+describeSkill(six.type,six.key)[0]+'！');
    }else if(skill&&weapon&&type){
     const plan=planSkill(type,origin,hit.dir,{
      blocked:(x,y)=>this.blocked(x,y)&&!(!this.inDungeon&&x===TRAINING_TARGET.x&&y===TRAINING_TARGET.y),
      enemyAt:(x,y)=>this.enemyAt(x,y)??null,canHit:()=>true,
     });
     windup=(type==='katana'?170:weapon.key==='w_hero_sword'?200:0)*timing.rate;
     skillImpact=windup+skillImpactTime(type)*timing.rate;
     actor.attackWindup=windup;
     const skillDuration=windup+(type==='handgun'?VOLLEY_MOTION_MS:Math.max(350,skillImpactTime(type)))*timing.rate;
     // Skill effects may cover the entire interval. Leave the painted body
     // enough time to draw and recover without changing the actual effect.
     const release=type==='bow'?windup+BOW_DRAW_MS*timing.rate:skillImpact;
     actor.body.setData('motionImpact',Math.max(skillDuration*.12,Math.min(release,skillDuration*.78)));
     actor.attackUntil=this.time.now+skillDuration;
     const extra=hit.mastery&&(hit.mastery.code!=='base'||hit.mastery.family==='hammer');
     if(extra){if(!swingCue(this,type,local,gain,'skill'))playTownWeaponSound(this as Phaser.Scene,type,gain);}
     else this.time.delayedCall(windup,()=>playPaintedSkill(
      this as Phaser.Scene,type,origin,hit.dir,hit.skill_type==='dagger_finish'?plan.tiles.slice(0,1):plan.tiles,
      (weapon.starred?'star_':'')+weapon.key,weapon.element?ELEMENT_INFO[weapon.element].color:skill.color,TILE,timing.rate,
      type==='bow'||type==='handgun'?this.projectileOrigin(actor):undefined,()=>{if(!swingCue(this,type,local,gain,'skill'))playTownWeaponSound(this as Phaser.Scene,type,gain)},
     ));
     if(local&&!extra)this.log((hit.skill_type==='dagger_finish'?describeSkill('dagger','base')[0]+'の追撃':describeSkill(family,code)[0])+'！'+
      (!this.inDungeon&&type==='dagger'&&hit.skill_type!=='dagger_finish'?' 5回の移動・足踏み後に正面へ追撃します。':''));
    }
    const rangedSkill=hit.action_kind==='skill'&&(type==='bow'||type==='handgun');
    if(!six&&!rangedSkill&&Math.abs(actor.x-this.player.x)+Math.abs(actor.y-this.player.y)<=8){
     const cue=weapon?.key==='w_hero_sword'?'greatsword':type;
     this.attackCue(normal,windup,()=>{if(!swingCue(this,cue,local,gain,this.inDungeon?'normal':'town'))playTownWeaponSound(this as Phaser.Scene,cue,gain)});
    }
   }
   if(hit.hit_target===false||hit.damage===0)return;
   const critical=hit.critical===true&&hit.action_kind==='attack';
   const impact=this.inDungeon?(hitTiles?.[0]??actor?.attackPoint??{x:hit.origin_x??this.player.x,y:hit.origin_y??this.player.y}):TRAINING_TARGET;
   const delay=actor?skillImpact||Math.max(0,timing.impact-(local?Math.max(0,this.time.now-actor.attackStarted):0)):0;
   // A fresh volley must not keep the preceding enemy HP display frozen.
   if(this.inDungeon&&!this.combatImpactUntil)this.combatImpactUntil=this.time.now+delay;
   this.attackCue(normal,delay,()=>{
    if(local){
     playWeaponImpact(this as Phaser.Scene,type,normal?offhandDelay(normal):undefined);
     this.log((critical?'会心！ ':'')+(this.inDungeon?`${hit.damage}ダメージ。`:`練習樽に${hit.damage}ダメージ。樽は壊れません。`));
    }
    const barrel=!this.inDungeon&&this.trainingBarrel?.active?this.trainingBarrel:undefined;
    const targets=this.inDungeon?hitTiles??[impact]:[TRAINING_TARGET];
    if(actor?.anchor.active&&hit.action_kind==='skill'&&family==='longsword'&&code==='base'&&(hitTiles||!this.inDungeon)){
     const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
     if(!reduced)playAbsorb(this as Phaser.Scene,actor.anchor,targets);
     const amount=fx?.absorbed??0;
     if(local&&amount>0)this.time.delayedCall(reduced?0:returnMs,()=>{
      if(actor.anchor.active)this.combatFeedback?.recovery(amount,actor.anchor.x,actor.anchor.y-42);
     });
    }
    const barrelY=barrel?.getBounds().centerY;
    let shown=false;
    for(const cell of targets){
     const x=barrel?.x??(cell.x+.5)*TILE, y=barrelY??(cell.y+.3)*TILE;
     if(!combatPointVisible(this as Phaser.Scene,x,y))continue;
     this.playerHitEffects?.hit(type,x,y,hit.dir,barrel?1.65:1);
     this.elementImpacts?.hit(weapon?.element,x,y,hit.dir,barrel?29:23,!shown);
     // A piercing attack can also hit a second enemy. Only the first hit was multiplied.
     if(critical){
      const amount=hit.critical_damage??hit.damage;
      if(cell===targets[0]){
       if(!local||!this.criticalImpact?.hit(amount,x,y,local))this.combatFeedback?.damage(amount,x,y,false,!local);
      }
      else if(cell===targets[1]&&hit.damage>amount)this.combatFeedback?.damage(hit.damage-amount,x,y,false,!local);
     }else if(!shown)this.combatFeedback?.damage(hit.damage,x+(Math.random()-.5)*18,y,false,!local);
     shown=true;
    }
    if(barrel&&shown){
     this.tweens.killTweensOf(barrel);
     barrel.setAngle(-3).setTint(0xffd395);
     this.tweens.add({targets:barrel,angle:3,duration:55,yoyo:true,repeat:1,onComplete:()=>{barrel.setAngle(0).clearTint();}});
    }
   });
  }
  private showSpiritSkill(hit:TrainingHit){
   const element=getSpiritEgg(hit.skill_type)?.element;
   if(!element||hit.origin_x===undefined||hit.origin_y===undefined)return;
   const origin={x:hit.origin_x,y:hit.origin_y},tiles=hit.hit_tiles??[];
   const local=hit.character_id===this.packet.active?.id;
   const visible=({x,y}:{x:number;y:number})=>combatPointVisible(this as Phaser.Scene,(x+.5)*TILE,(y+.5)*TILE);
   if(!local&&!visible(origin)&&!tiles.some(visible))return;
   const delay=spiritSkillImpactMs(element);
   if(this.inDungeon&&hit.damage>0)this.combatImpactUntil=Math.max(this.combatImpactUntil,this.time.now+delay);
   playSpiritSkillEffect(this as Phaser.Scene,element,tiles,origin,hit.dir);
   this.time.delayedCall(delay,()=>{
    playSpiritImpactSound(this as Phaser.Scene,element,proximity(this,hit.character_id));
    for(const target of hit.spirit_hits??[]){
     if(visible(target))this.combatFeedback?.damage(target.damage,(target.x+.5)*TILE,(target.y+.23)*TILE,false,!local);
    }
    if(local)this.log(`${SPIRIT_SKILLS[element].name}！${hit.damage>0?` 合計${hit.damage}ダメージ。`:''}`);
   });
  }
  projectileOrigin(a:any){
   const pointOnArt=a.renderer.characterRig.projectilePoint(a.dir);
   if(pointOnArt)return {...pointOnArt,depth:a.body.depth+(a.dir==='up'?-.01:.3)};
   const rig=a.renderer.characterRig.image,point=originalMuzzle(a.weapon.weaponType,a.dir,Math.min(1,(this.time.now-a.attackStarted)/(268*Number(a.body.getData('attackRate')??1)))),scale=rig.visible?rig.scaleX*2:a.body.displayWidth/43.52;return {x:(rig.visible?rig.x:a.body.x)+point[0]*scale,y:(rig.visible?rig.y:a.body.y+a.body.displayHeight*.41)+point[1]*scale,depth:a.body.depth+(a.dir==='up'?-.01:.3)};}
  visualWeapon(id:string|null){if(!id)return null;const weapon=makeWeapon(id.replace(/^star_/,''),[]);weapon.starred=id.startsWith('star_');return weapon;}
  occupiedByOther(x:number,y:number){return !this.inDungeon&&this.packet.players.some(p=>p.character_id!==this.packet.active?.id&&p.x===x&&p.y===y);}
  moveActor(a:any,p:{x:number;y:number;dir:WorldPlayer['dir']}){if(this.inDungeon&&Math.abs(a.x-p.x)+Math.abs(a.y-p.y)>4){this.tweens.killTweensOf(a.anchor);a.anchor.setPosition((p.x+.5)*TILE,(p.y+.45)*TILE);a.previousX=a.anchor.x;a.previousY=a.anchor.y;a.queue=[];a.stepping=false;a.stepTarget=undefined;a.x=p.x;a.y=p.y;a.dir=p.dir;a.lastFacing=p.dir;return;}const start=a.stepTarget??{x:Math.round(a.anchor.x/TILE-.5),y:Math.round(a.anchor.y/TILE-.45)};a.queue=townPath(start,p,this.inDungeon?[]:this.packet.players.filter(other=>this.actors.get(other.character_id)!==a),(x,y)=>this.blocked(x,y));a.x=p.x;a.y=p.y;a.lastFacing=p.dir;this.advanceActor(a);}
  advanceActor(a:any){if(a.stepping||!a.queue.length)return;const tile=a.queue.shift()!;a.stepTarget=tile;a.stepping=true;
   const local=this.actors.get(this.packet.active?.id??'')===a;
   if(local&&this.confirmedDungeonWalk){
    const ox=(tile.x+.5)*TILE-a.anchor.x,oy=(tile.y+.45)*TILE-a.anchor.y;
    if(ox*this.stepLead.x+oy*this.stepLead.y>0&&Math.abs(ox*this.stepLead.y-oy*this.stepLead.x)<.01)
     a.anchor.setPosition(a.anchor.x+this.stepLead.x,a.anchor.y+this.stepLead.y);
    this.stepLead.x=this.stepLead.y=0;
   }
   const dx=(tile.x+.5)*TILE-a.anchor.x,dy=(tile.y+.45)*TILE-a.anchor.y;a.dir=Math.abs(dx)>.1?(dx>0?'right':'left'):(dy>0?'down':'up');a.animation.play('walk1',this.time.now);
   const ms=a.stepMs??this.moveStepMs;
   const duration=local&&(this.confirmedDungeonWalk||!this.inDungeon)
    ?routeDuration(ms,Math.hypot(dx,dy),TILE,a.queue.length):ms;
   this.tweens.add({targets:a.anchor,x:(tile.x+.5)*TILE,y:(tile.y+.45)*TILE,duration,ease:'Linear',onComplete:()=>{a.stepping=false;a.stepTarget=undefined;if(this.actors.get(this.packet.active?.id??'')===a)playTownSound(this as Phaser.Scene,'step');if(a.queue.length)this.advanceActor(a);else a.dir=a.lastFacing;}});}
  groundItemInfo(item:{kind:string;category?:string;amount?:number}){
   if(item.kind==='gold')return {name:`${item.amount??0} G`,texture:'coin'};
   const entry=ITEM_CATALOG.find(e=>e.key===baseEquipmentKey(item.kind));
   return {name:(entry?.name??item.kind)+(item.kind.startsWith('star_')?'★':''),texture:entry?equipmentIconTexture((item.kind.startsWith('star_')?'star_':'')+entry.textureKey,this):'ui_nav_inventory'};
  }
  villageUI?:ReturnType<typeof mountVillage>;
  private pickupDrop(item:GroundItem){
   void this.action('pickup_item',{drop_id:item.id}).then(()=>{
    if(!this.packet.drops?.some(drop=>drop.id===item.id))this.log(this.groundItemInfo(item).name+'を拾いました。');
   }).catch(error=>{
    this.autoPickupIgnored.add(item.id);
    this.log(error.message);
   });
  }
  ignoreOwnDrops(previous:Set<string>){for(const item of this.packet.drops??[])if(!previous.has(item.id)&&item.x===this.player.x&&item.y===this.player.y)this.autoPickupIgnored.add(item.id);}

  dropWeapon(index:number){this.dropEquipment('weapon',index);}
  dropArmor(index:number){this.dropEquipment('armor',index);}
  dropShield(index:number){this.dropEquipment('shield',index);}
  dropEquipment(slot:'weapon'|'armor'|'shield',index:number){const item=slot==='weapon'?this.player.weapons[index]:slot==='armor'?this.player.armors[index]:this.player.shields[index];if(!item)return;const key=item.starred?'star_'+item.key:item.key;const previous=new Set((this.packet.drops??[]).map(d=>d.id));void this.action('drop_equipment',{slot,index,key,instanceId:this.packet.active?.instances?.[slot]?.[index]?.id}).then(()=>{this.ignoreOwnDrops(previous);this.log(`${item.name}を落としました。`);if(this.hud?.overlayMode==='inv')this.hud.setOverlay('inv');}).catch(e=>{this.log(e.message);this.hud?.setOverlay('none');});}
  async dropItem(kind:string){const previous=new Set((this.packet.drops??[]).map(d=>d.id));await this.action('drop_item',{kind});this.ignoreOwnDrops(previous);this.log(`${this.groundItemInfo({kind}).name}を1個落としました。ほかのプレイヤーも拾えます。`);}
  sharedTurnFeedback(before:WorldState|undefined,after:WorldState){
   const a=before?.adventure,b=after.adventure;if(!a||!b||a.id!==b.id||b.snapshot.turnResolved===undefined||a.snapshot.turnResolved===b.snapshot.turnResolved)return;
   for(const r of b.snapshot.turnResults??[]){if(r.characterId!==after.active?.id)continue;if(r.message)this.log(r.message);else if(r.action==='use_item'&&r.kind==='potion')void Audio.playSe('heal');}
  }
  async action(action:string,payload:Record<string,unknown>={}){if(this.lessonView)return this.lessonView.action(action,payload);
   const defense=this.packet.adventure?.snapshot.bossEncounter?.nox;
   if(action==='use_item'&&defense?.party[this.packet.active!.id]&&defending(defense,railNow(this)))throw Error('護衛戦中はアイテムを使用できません。');
   if(this.pendingBossWarp)throw Error('ボス部屋へ移動しています。');if(this.inDungeon&&this.moveSending&&!this.preview){if(this.motionPause)throw Error('処理中です。');const generation=this.generation;this.motionPause=true;this.destination=undefined;while(this.moveSending&&generation===this.generation)await new Promise(r=>setTimeout(r,16));if(generation!==this.generation)return;this.motionPause=false;if(this.pendingBossWarp)throw Error('ボス部屋へ移動しています。');}if(bossCinematicLocked(this.packet.adventure,railNow(this),this.packet.active?.id)&&!['poll','list','chat','channel_chat'].includes(action)){this.stopClickPath();this.clearMoveInput();this.moveQueue.length=0;if(action==='skill'||action==='use_item'||action==='cast_character_skill'||action==='cast_panel_skill')throw Error('演出中は使えません。');return;}if(this.deathPlaying||this.packet.adventure?.railTrip&&!['poll','chat'].includes(action)){if(action==='skill'||action==='use_item'||action==='cast_character_skill'||action==='cast_panel_skill')throw Error('今は使えません。');return;}const selected=this.packet.adventure?.intent;if(this.bossPlanning&&selected?.action===action&&JSON.stringify(selected.payload)===JSON.stringify(payload)){if(action==='skill')this.skillWarning('今はスキルを使えません。');return;}if(this.requestBusy)throw Error('処理中です。少し待ってからお試しください。');this.requestBusy=true;this.requestRevision++;const gen=this.generation;const activeFloor=this.packet.adventure?.floor;
   const elementalExit=isElementalFloor(activeFloor)&&payload.id===elementalFloor(activeFloor).prefix+'_exit';
   const travel=action==='room_board_leave'&&this.inDungeon||['room_board_create','room_board_join','room_board_resume','room_create','room_join','room_enter','room_teleport','room_return','room_finish','room_stairs','house_enter','house_exit','inn_enter','inn_exit','boss_test_warp'].includes(action)||action==='interact'&&(elementalExit||['stairs','snow_stairs','magma_exit','storm_exit','dark_exit','sakura_exit'].includes(String(payload.id)))||action==='use_item'&&payload.kind==='warp';const rail=action==='interact'&&/^(?:(?:snow|magma|storm|dark|wind|light|water|twin|spore|sand|wreck|gear|tempest|root|rose|mirror|rift|scales|steam|aurora|torrent|cinder|chime|abyss|solar|blizzard|umbra|prism)_)?rail_(entry|boss)$/.test(String(payload.id));const recall=action==='use_item'&&payload.kind==='warp';let loading=travel&&!recall?mountTownLoading(this as Phaser.Scene,['room_board_leave','room_return','room_finish','house_exit','inn_exit'].includes(action)?undefined:action==='inn_enter'?'酒場へ':action==='house_enter'?'住まいへ':payload.id==='magma_exit'?'第4層へ':payload.id==='storm_exit'?'第5層へ':payload.id==='dark_exit'?'第6層へ':payload.id==='sakura_exit'?'第7層へ':elementalExit?elementalDestination(activeFloor!,payload.nextFloor,townName()):'ダンジョンへ'):undefined;const apply=(state:WorldState)=>{if(this.applyBossWarpPacket(state,loading))return;if(this.pendingBossWarp){loading?.destroy();return;}state=reconcileWorldMetadata(state,this.confirmedPacket);const previous=this.confirmedPacket;playPanelChanges(this as Phaser.Scene,previous,state);this.sharedTurnFeedback(previous,state);if(action==='cast_panel_skill'&&state.placedPanel)this.log('近くにパネルを設置しました。');this.confirmedPacket=state;const moving=action==='move'||action==='walk_batch';this.lastBatchAccepted=action==='walk_batch'?state.walkBatch?.accepted??0:1;const rest=moving?this.moveQueue.slice(this.lastBatchAccepted):[];const valid=action==='walk_batch'?!state.walkBatch?.stopped:action!=='move'||movementAccepted(state,payload);if(!valid){this.moveQueue.splice(Math.max(1,this.lastBatchAccepted));this.destination=undefined;}this.packet=predictedWorld(state,valid?rest:[]);if(state.adventure?.railTrip)this.stopClickPath();this.syncPlayer();if(action==='cast_character_skill'&&payload.key!=='spirit'||action==='use_item'&&payload.kind==='mystery_bread')void Audio.playSe('heal');if(!previous?.adventure?.snapshot.turn&&action==='use_item'&&payload.kind==='potion'&&(state.active?.inventory.potion??0)<(previous?.active?.inventory.potion??0))void Audio.playSe('heal');if(action==='use_item'&&payload.kind==='warp'&&(state.active?.inventory.warp??0)<(previous?.active?.inventory.warp??0))void Audio.playSe('warp');
    if((action==='room_stairs'||action==='interact'&&travel)&&activeFloor!==undefined&&
       state.adventure?.inside&&state.adventure.floor===activeFloor+1)playTownSound(this as Phaser.Scene,'stairs');
    const sound=lootSoundForAction(action,previous,state);if(sound)playTownSound(this as Phaser.Scene,sound);if(loading){this.transitioning=true;this.scene.restart({state,preview:this.preview,entryLoading:loading});}else this.drawPlayers();};try{if(recall){await playRecallEffect(this);if(gen!==this.generation)return;loading=mountTownLoading(this as Phaser.Scene,'階層の入口へ');}if(this.preview){if(action==='map_pin')this.packet.mapPins=[{characterId:this.packet.active!.id,name:this.packet.active!.name,scope:payload.scope as 'party'|'room',floor:this.packet.adventure?.floor??1,x:Number(payload.x),y:Number(payload.y)}];
    if((import.meta as any).env.DEV){const transport=this.registry.get('townTestTransport');if(transport){apply(await transport(action,payload));return this.packet;}}
    const c=this.packet.active!,me=this.packet.players.find(p=>p.character_id===c.id)!;
    if(action==='set_quick_slot'){c.quickSlots=quickSlots(c.quickSlots);c.quickSlots[Number(payload.index)]=payload.ref as any;}
    else if(action==='swap_quick_slots'){c.quickSlots=quickSlots(c.quickSlots);const a=Number(payload.from),b=Number(payload.to);[c.quickSlots[a],c.quickSlots[b]]=[c.quickSlots[b],c.quickSlots[a]];}
    else if(action==='equip'){const slot=String(payload.slot);(c.gear as any)[slot]=!!payload.equipped;(c.gear as any)[slot+'_key']=payload.key;if(slot==='weapon')me.weapon=payload.equipped?String(payload.key):null;}
    if(action==='wait'){c.skillStepsRemaining=Math.max(0,(c.skillStepsRemaining??0)-1);c.timeStopTurns=Math.max(0,(c.timeStopTurns??0)-1);this.packet.trainingHits??=[];this.packet.trainingHits.push({id:Math.max(0,...this.packet.trainingHits.map(h=>h.id))+1,character_id:c.id,damage:0,dir:me.dir,action_kind:'wait',hit_target:false});}
    else if(action==='move'){c.spiritSkillStepsRemaining=Math.max(0,(c.spiritSkillStepsRemaining??0)-1);c.skillStepsRemaining=Math.max(0,(c.skillStepsRemaining??0)-1);c.timeStopTurns=Math.max(0,(c.timeStopTurns??0)-1);const nx=Number(payload.x),ny=Number(payload.y);me.dir=nx>me.x?'right':nx<me.x?'left':ny>me.y?'down':'up';me.x=nx;me.y=ny;const a=this.packet.adventure;if(a){a.x=nx;a.y=ny;const gate=a.floor!==6&&railwayForFloor(a.floor).stations.find(p=>p.padX===nx&&p.padY===ny)?.id;if(gate&&a.railGates?.[gate]&&(c.gold??0)>=500){c.gold=(c.gold??0)-500;a.railTrip={started:Date.now(),duration:20000,reverse:gate==='boss'};me.railTrip=a.railTrip;this.stopClickPath();}}}
    else if(action==='interact'&&(rail||/^(?:(?:snow|magma|storm|dark|wind|light|water|twin|spore|sand|wreck|gear|tempest|root|rose|mirror|rift|scales|steam|aurora|torrent|cinder|chime|abyss|solar|blizzard|umbra|prism)_)?(?:rail_)?board_(entry|boss)$/.test(String(payload.id)))){const a=this.packet.adventure!;if(!a.railUnlocked)throw Error('ボス戦に参加すると解放されます。');const gate=railPropSide(String(payload.id));a.railGates??={};if(rail){a.railGates[gate]=true;}else{if(!a.railGates[gate])throw Error('先に改札を開けてください。');if((c.gold??0)<500)throw Error('乗車には500G必要です。');c.gold=(c.gold??0)-500;a.railTrip={started:Date.now(),duration:20000,reverse:gate==='boss'};me.railTrip=a.railTrip;this.stopClickPath();}}
    else if(action==='use_item'&&payload.kind==='invis'){if(!this.inDungeon||(c.inventory.invis??0)<1)throw Error('透明ポーションを持っていません。');c.inventory.invis--;c.invisibleUntil=Date.now()+10000;me.invisibleUntil=c.invisibleUntil;}
    else if(action==='use_item'&&payload.kind==='warp'){if(!this.packet.adventure?.inside)throw Error('ダンジョン内で使ってください。');if(!(c.inventory.warp>0))throw Error('リコールベルを持っていません。');const end=this.packet.adventure.floor===1?{x:49,y:77}:this.packet.adventure.floor===2?SNOW_FLOOR.spawn:this.packet.adventure.floor===3?MAGMA_FLOOR.spawn:this.packet.adventure.floor===4?STORM_FLOOR.spawn:this.packet.adventure.floor===5?DARK_FLOOR.spawn:isElementalFloor(this.packet.adventure.floor)?elementalFloor(this.packet.adventure.floor).spawn:SAKURA_FLOOR.spawn;if(me.x!==end.x||me.y!==end.y){c.inventory.warp--;me.x=this.packet.adventure.x=end.x;me.y=this.packet.adventure.y=end.y;}}
    else if(action==='appearance_hair'){c.hair_color=String(payload.hair_color);me.hair_color=c.hair_color;}
    else if(action==='chat'){this.packet.messages.push({id:Math.max(0,...this.packet.messages.map(m=>Number(m.id)))+1,name:c.name,message:String(payload.message),character_id:c.id});this.packet.messages=this.packet.messages.slice(-50);}
    else if(action==='attack'||action==='skill'){c.invisibleUntil=0;me.invisibleUntil=0;const weapon=this.player.weapon,type=weapon?.weaponType,skill=weaponSkill(type);if(action==='skill'&&(!skill||this.skillStepsRemaining>0))throw Error('スキルのチャージが必要です。');me.dir=payload.dir as WorldPlayer['dir'];if(action==='skill'){c.skillStepsRemaining=100;if(type==='dagger')c.timeStopTurns=5;}const plan=type?planSkill(type,me,me.dir,{blocked:(x,y)=>this.blocked(x,y)&&!(!this.inDungeon&&x===TRAINING_TARGET.x&&y===TRAINING_TARGET.y),enemyAt:(x,y)=>this.enemyAt(x,y)??null,canHit:()=>true}):{targets:[]};this.packet.trainingHits??=[];this.packet.trainingHits.push({id:Math.max(0,...this.packet.trainingHits.map(h=>h.id))+1,character_id:c.id,damage:plan.targets.length?18:0,dir:me.dir,weapon_key:weapon?.key??null,action_kind:action==='skill'?'skill':'attack',skill_type:action==='skill'?type:null,origin_x:me.x,origin_y:me.y,hit_target:!!plan.targets.length});}
    else if(action==='train'){if(Math.abs(me.x-TRAINING_TARGET.x)+Math.abs(me.y-TRAINING_TARGET.y)>3)throw Error('練習樽の近くまで移動してください。');this.packet.trainingHits??=[];this.packet.trainingHits.push({id:Math.max(0,...this.packet.trainingHits.map(h=>h.id))+1,character_id:c.id,weapon_key:this.player.weapon?(this.player.weapon.starred?'star_':'')+this.player.weapon.key:null,damage:Math.round((this.player.atkMin+this.player.atkMax)/2),dir:me.x<TRAINING_TARGET.x?'right':me.x>TRAINING_TARGET.x?'left':me.y<TRAINING_TARGET.y?'down':'up'});}
    else if(action==='drop_equipment'||action==='drop_weapon'){const index=Number(payload.index),key=String(payload.key);c.equipment??={weapon:['w_iron_dagger'],armor:['leather'],shield:[]};const slot=(payload.slot??'weapon') as 'weapon'|'armor'|'shield';if(c.equipment[slot][index]!==key)throw Error('その武器は持っていません。');c.equipment[slot].splice(index,1);if((c.gear[`${slot}_key`]??(slot==='weapon'?'w_iron_dagger':slot==='armor'?'leather':null))===key){c.gear[slot]=false;if(slot==='weapon')c.hp=Math.min(c.hp,100);}this.packet.drops=[...(this.packet.drops??[]),{id:crypto.randomUUID(),kind:slot==='armor'?'armor_'+key:key,category:slot,x:me.x,y:me.y}];}
    else if(action==='drop_item'){if(!c.inventory.potion)throw Error('落とせるアイテムがありません。');c.inventory.potion--;this.packet.drops=[...(this.packet.drops??[]),{id:crypto.randomUUID(),kind:'potion',x:me.x,y:me.y}];}
    else if(action==='pickup_item'){const item=this.packet.drops?.find(d=>d.id===payload.drop_id);if(!item||!groundDropAvailable(item,railNow(this))||Math.abs(item.x-me.x)+Math.abs(item.y-me.y)>1)throw Error('アイテムの近くまで移動してください。');this.packet.drops=this.packet.drops!.filter(d=>d.id!==item.id);if(item.category&&item.category!=='item'){c.equipment??={weapon:['w_iron_dagger'],armor:['leather'],shield:[]};c.equipment[item.category as 'weapon'|'armor'|'shield'].push(item.category==='armor'?item.kind.slice(6):item.kind);}else c.inventory.potion++;}
    apply(this.packet);return;
   }
   if(this.supportsTownWalk&&!this.inDungeon&&!this.inHouse&&this.packet.active?.location==='town'&&
      (action==='move'||action==='walk_batch')){
    const current=this.confirmedPacket??this.packet;
    const steps=(action==='walk_batch'?payload.steps:[payload]) as {x:number;y:number}[];
    const live=await townLive(this.lastBubbleId??0,this.lastHitId??0,steps);
    if(gen!==this.generation)return;
    if(live){
     const state=mergeTownLive(current,live);
     if(!state)throw Error('現在地を同期しています。');
     apply(state);return;
    }
    this.supportsTownWalk=false;
   }
   const floor=this.packet.adventure?.floor??0;
   // A full attack reply occasionally refreshes the roster even during uninterrupted fire.
   const withFreshMetadata=performance.now()-this.lastWorldSnapshotAt<4500;
   const inCombat=action==='attack'&&this.inDungeon&&floor>=1&&floor<=MAX_DUNGEON_FLOOR;
   const response=inCombat&&!withFreshMetadata&&typeof payload.dir==='string'?
    await this.sessionPoll?.(this.confirmedPacket??this.packet,false,payload.dir)??await world(action,payload):
    inCombat&&withFreshMetadata?
    await dungeonAttack(payload):await world(action,payload);
   if(gen===this.generation){
    if('compactAttack' in response){
     const pulse={
      ...response.compactAttack,clockReceivedAt:response.clockReceivedAt,clockLatencyMs:response.clockLatencyMs,
     };
     if(this.noticeBossWarp(pulse)||this.pendingBossWarp)return;
     const state=mergeCombatPulse(this.confirmedPacket??this.packet,pulse);
     if(state){this.lastMotionReplyAt=performance.now();apply(state);}
    }else{
     this.lastWorldSnapshotAt=performance.now();
     apply(response);
    if(['buy','sell_equipment','sell_batch','market_buy','lottery_buy'].includes(action))actionCue(this,'coins');
    if(action==='set_quick_slot'||action==='swap_quick_slots')actionCue(this,'slot');
    if(action==='equip')actionCue(this,payload.slot==='weapon'?'weapon':payload.slot==='shield'?'shield':'cloth');

    }
   }}catch(error){loading?.destroy();if(gen===this.generation){this.drawPlayers();}throw error;}finally{if(gen===this.generation)this.requestBusy=false;}}
  updateCursorTile(){const p=this.input.activePointer;const valid=this.input.isOver&&!p.wasTouch&&this.hud?.overlayMode==='none'&&p.x>=MAP_X&&p.x<MAP_X+MAP_W&&p.y>=MAP_Y&&p.y<MAP_Y+MAP_H;if(!valid){this.cursorTile?.setVisible(false);return;}const point=this.cameras.main.getWorldPoint(p.x,p.y);const x=Math.floor(point.x/TILE),y=Math.floor(point.y/TILE);this.cursorTile?.setPosition((x+.5)*TILE,(y+.5)*TILE).setVisible(!this.blocked(x,y));}
  tapTarget?:TapTarget;
  private attemptedSideGem?:number;
  private async runSideEvent(action:SideEventAction,detail:{key?:string;index?:number}={}){
   const {adventure}=this.packet;
   const event=this.sideEvent;
   if(!event||!adventure?.inside||this.busy||this.requestBusy||this.moveSending||
      this.pendingBossWarp||this.deathPlaying||adventure.railTrip||bossCinematicLocked(adventure,railNow(this),this.packet.active?.id)){
    throw Error('今は仕掛けを操作できません。');
   }
   const generation=this.generation;
   this.requestBusy=true;
   this.requestRevision++;
   try{
    const result=await requestSideEvent(action,{id:event.id,roomId:adventure.id,floor:adventure.floor,...detail});
    if(generation!==this.generation||this.pendingBossWarp)return;
    const state=mergeSideEvent(this.confirmedPacket??this.packet,result);
    if(!state)return;
    this.confirmedPacket=this.packet=state;
    this.syncPlayer();
    this.drawPlayers();
    if(result.message)this.log(result.message);
    if(action==='claim'||action==='gem'||action==='catch')playTownSound(this as Phaser.Scene,'pickup');
    return result.message;
   }finally{if(generation===this.generation)this.requestBusy=false;}
  }
  private async strikeSideEvent(x:number,y:number,dir:WorldPlayer['dir']){
   if(!await this.runSideEvent('strike'))return;
   const character_id=this.packet.active?.id;
   if(character_id)this.showTrainingHit({id:0,character_id,damage:0,dir,
    origin_x:this.player.x,origin_y:this.player.y,hit_tiles:[{x,y}]});
  }
  tapSideEvent(action:Exclude<SideEventAction,'buy'>,x:number,y:number,index?:number){
   const event=this.sideEvent;
   if(!event)return;
   const {nodes}=event.layout;
   const push=action==='push'&&nodes.weight&&nodes.plateB;
   const reach=push||action==='gem'?0:action==='interact'&&event.kind==='E'?2:1;
   const target=push&&nodes.weight&&nodes.plateB?
    {x:2*nodes.weight.x-nodes.plateB.x,y:2*nodes.weight.y-nodes.plateB.y}:{x,y};
   startTapAction(this,{...target,reach,valid:()=>this.sideEvent?.id===event.id&&(action!=='claim'||!this.sideEvent.claimed),run:()=>{
    if(action==='strike'){
     const dir=x!==this.player.x?(x>this.player.x?'right':'left'):(y>this.player.y?'down':'up');
     void this.performAttack(dir,false);
    }else if(action==='interact'&&event.kind==='B')void this.visitSideMerchant().catch(error=>this.log(error.message));
    else void this.runSideEvent(action,{index}).catch(error=>this.log(error.message));
   }});
  }
  private async visitSideMerchant(){
   const generation=this.generation;
   if(!await this.runSideEvent('interact')||generation!==this.generation||this.housingModal)return;
   this.clearMoveInput();
   this.stopClickPath();
   this.housingModal=true;
   this.hud.overlayMode='commerce';
   const shop=openSideEventShop(
    ()=>({gold:this.packet.active?.gold??0,bought:this.sideEvent?.bought??[]}),
    key=>this.runSideEvent('buy',{key}),
    ()=>{
     if(generation===this.generation){this.housingModal=false;this.hud.overlayMode='none';}
     this.events.off('shutdown',cleanup);
    });
   const cleanup=()=>shop.destroy();
   this.events.once('shutdown',cleanup);
  }
  private pickUpSideGem(){
   const event=this.sideEvent;
   if(event?.kind!=='E'||this.moveSending||this.requestBusy||this.tapTarget)return false;
   const index=event.state.trail?.findIndex(point=>sameSideTile(point,this.player.x,this.player.y))??-1;
   if(index<0){this.attemptedSideGem=undefined;return false;}
   if(index===this.attemptedSideGem||event.picked.includes(index))return false;
   this.attemptedSideGem=index;
   void this.runSideEvent('gem',{index}).catch(error=>this.log(error.message));
   return true;
  }
  get adventureProps(){if(this.lessonView)return objects.filter(o=>o.id==='lessonExit'?(this.packet as any).lesson.stage===7:(this.packet as any).lesson.stage===2) as any as typeof ADVENTURE_PROPS;const f=this.packet.adventure?.floor;if(isElementalFloor(f))return elementalFloor(f).props;return this.packet.adventure?.floor===2?SNOW_FLOOR.props:this.packet.adventure?.floor===3?MAGMA_FLOOR.props:this.packet.adventure?.floor===4?STORM_FLOOR.props:this.packet.adventure?.floor===5?DARK_FLOOR.props:this.packet.adventure?.floor===6?SAKURA_FLOOR.props:ADVENTURE_PROPS;}
  tapAdventure(id:string){
   const state=this.packet.adventure?.snapshot;
   const bossChest=BOSS_CHEST_IDS.has(id)?state?.bossChest:undefined;
   if(BOSS_CHEST_IDS.has(id)&&bossChest?.id!==id)return;
   const p=bossChest??this.adventureProps.find(prop=>prop.id===id);
   if(!p)return;
   if(bossChest&&!bossChest.eligible){this.log('この宝箱はボス戦に参加した人が開けられます。');return;}
   if(bossChest?bossChest.opened:state?.personalChests?.[this.packet.active?.id??'']?.includes(id))return;
   const chest=!!bossChest||'kind' in p&&p.kind==='chest';
   startTapAction(this,{x:p.x,y:p.y,reach:chest?CHEST_REACH:1,diagonal:!!chest,
    valid:bossChest?()=>{
     const current=this.packet.adventure?.snapshot.bossChest;
     return current?.id===id&&current.x===bossChest.x&&current.y===bossChest.y&&current.eligible&&!current.opened;
    }:undefined,
    run:()=>this.interactAdventure(id)});
  }
  tapNpc(n:TownInteraction){startTapAction(this,{x:n.x,y:n.y,reach:1,diagonal:true,run:()=>void this.tryInteract(n)});}
  tapEnemy(x:number,y:number){const type=this.player.weapon?.weaponType,reach=type==='bow'||type==='handgun'?3:type==='lance'?2:1;startTapAction(this,{x,y,reach,aligned:true,valid:()=>!!this.enemyAt(x,y),run:()=>{const dx=x-this.player.x,dy=y-this.player.y;void this.performAttack(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');}});}
  update(time:number){
   if(this.prologue)return;
   this.flushSkillKey();
   if(this.hud?.overlayMode!=='none')this.movementKeys?.clear();
   const held=this.heldAdventureInteraction;
   if(held&&((this.touchDir??this.movementKeys?.direction())!==held.direction||
      this.player.x!==held.x||this.player.y!==held.y))this.heldAdventureInteraction=undefined;
   if(this.pendingBossWarp)return;
   this.combatFeedback?.update(time);
   for(let i=0;i<this.attackCues.length;){
    const cue=this.attackCues[i];
    if(time<cue.at){i++;continue;}
    this.attackCues.splice(i,1);
    cue.run();
   }
   if(this.combatImpactUntil&&time>=this.combatImpactUntil){
    this.combatImpactUntil=0;
    this.adventureView?.sync();
   }
   if(this.preview&&this.packet.adventure?.railTrip){const a=this.packet.adventure,t=a.railTrip!,me=this.packet.players.find(p=>p.character_id===this.packet.active?.id)!;const pose=railPose(t,Date.now(),a.floor);me.x=a.x=Math.round(pose.x);me.y=a.y=Math.round(pose.y);if(pose.progress>=1){const end=railwayForFloor(a.floor).stations.find(p=>p.id===(t.reverse?'entry':'boss'))!;me.x=a.x=end.padX;me.y=a.y=end.padY;me.railTrip=undefined;a.railTrip=null;this.drawPlayers();}}if(this.housingModal)return;if(this.deathPlaying&&!this.deathReveal){
   const id=this.packet.active?.id??'',a=this.actors.get(id);
   if(a?.fall){a.aura?.hide();this.renderActorFall(a,time);}
   return;
  }
   advanceTapAction(this);
   if(this.housePending&&!this.requestBusy&&!this.busy)this.approachHouse(this.housePending);
   if(this.adventureBoardPending&&!this.inDungeon&&!this.requestBusy&&Math.abs(this.player.x-(aqua?13:3))+Math.abs(this.player.y-9)<=3){this.adventureBoardPending=false;this.approachAdventureBoard();}
   const serverNow=railNow(this);
   if(this.npcSprites.size&&time>=this.nextNpcPoseAt){
    this.nextNpcPoseAt=time+NPC_IDLE_INTERVAL;
    for(const [id,{sprite,row}]of this.npcSprites){
     if(!combatPointVisible(this as Phaser.Scene,sprite.x,sprite.y))continue;
     const speaking=this.packet.npcs?.find(state=>state.id===id&&state.until>serverNow);
     const direction=speaking?.dir??'down';
     const pose=this.npcGesturesReady&&!speaking?npcGestureFrame(id,time,1):undefined;
     const frame=pose===undefined?row*4+NPC_DIRECTION_FRAME[direction]:8+row*2+Math.floor(time/NPC_GESTURE_CYCLE_MS)%2;
     if(Number(sprite.frame.name)!==frame)sprite.setFrame(frame);
    }
   }
   this.updateCursorTile();
   this.groundLoot?.update(time,serverNow,this.packet.drops,this.inDungeon&&this.packet.adventure?.floor===1?bossStage(this.packet.adventure):undefined);
   if(this.chat)this.chat.root.style.visibility=this.hud?.overlayMode==='none'?'visible':'hidden';
   const music=this.lessonView?.music??(!this.inDungeon&&this.villageUI?this.villageUI.music():adventureBgm(this.packet.adventure));if(this.musicName!==music){this.musicName=music;void Audio.playBgm(music);}
   if(this.hud?.topText)this.hud.topText.setText(this.lessonView?'始まりの聖域':this.inInn?'冒険者の宿 · 酒場':this.inHouse?`${this.packet.house!.ownerName}の家 · ${this.packet.house!.name}`:this.inDungeon?(this.packet.adventure?.floor===2?'第2層 · 白嶺の氷鐘堂':this.packet.adventure?.floor===3?'第3層 · 熔冠の火炉迷宮':this.packet.adventure?.floor===4?'第4層 · 雷雲の天空楼':this.packet.adventure?.floor===5?'第5層 · 黒蝕の王廟':this.packet.adventure?.floor===6?'第6層 · '+SAKURA_FLOOR.name:isElementalFloor(this.packet.adventure?.floor)?floorName(this.packet.adventure.floor)+' · '+elementalFloor(this.packet.adventure.floor).name:`${this.packet.adventure?.name} · ${this.packet.adventure?.floor}層`):townName());this.adventureView?.update();
   this.showSkillRangePreview(this.skillArmed||!!this.hud?.skillHovered);
   // Resolve input before drawing so even a tap between frames starts on this frame.
   this.updateMovement(time,serverNow);
   for(const [actorId,a]of this.actors){
    const remote=actorId!==this.packet.active?.id;
    a.renderer.characterRig.crowded=remote&&this.actors.size>6;
    if(remote&&!a.appearance?.railTrip&&!combatPointVisible(this as Phaser.Scene,a.anchor.x,a.anchor.y,112)){
     if(!a.culled){
      a.body.setVisible(false);a.shadow.setVisible(false);a.label.setVisible(false);
      a.leftFoot.setVisible(false);a.rightFoot.setVisible(false);a.guildFlag?.setVisible(false);
      a.fallArt?.hide();
      a.renderer.hide();a.aura?.hide();a.culled=true;
     }
     a.previousX=a.anchor.x;a.previousY=a.anchor.y;a.lastPoseTime=time;a.weight=0;
     const bubble=this.bubbles.get(actorId);
     if(bubble){
      if(time>bubble.until){bubble.root.destroy();this.bubbles.delete(actorId);}
      else bubble.root.setVisible(false);
     }
     continue;
    }
    if(a.culled){
     a.culled=false;a.body.setVisible(true);a.shadow.setVisible(true);a.label.setVisible(true);
     this.bubbles.get(actorId)?.root.setVisible(true);
    }
    if(a.fall){
     if(time-a.fall.at<ACTOR_FALL_DURATION[a.fall.kind]){a.aura?.hide();this.renderActorFall(a,time);continue;}
     this.finishActorFall(a);
    }
    a.body.setData('seated',false);a.shadow.setScale(1);a.leftFoot.setVisible(true);a.rightFoot.setVisible(true);
    const appearance=a.appearance;
    if(renderRailActor(this,a,appearance)){a.aura?.hide();continue;}
    const visualX=a.anchor.x+(remote?0:this.stepLead.x),visualY=a.anchor.y+(remote?0:this.stepLead.y);
    const dx=visualX-a.previousX,dy=visualY-a.previousY,moved=Math.hypot(dx,dy),dt=Math.max(0,Math.min(100,time-a.lastPoseTime));
    a.previousX=visualX;a.previousY=visualY;a.lastPoseTime=time;a.distance+=moved;
    const stamping=time<a.movingUntil;if(stamping&&moved<=.02)a.distance+=dt*TILE/(a.stepMs??this.moveStepMs);const walking=moved>.02||stamping||a.stepping||a.queue.length>0;a.weight+=(Number(walking)-a.weight)*Math.min(1,dt/65);
    const attacking=time<a.attackUntil;
    if(attacking){
     const release=a.attackStarted+a.attackWindup;
     if(time>=release&&a.animation.action!=='attack')a.animation.play('atk',release);
    }else a.animation.play(walking?'walk1':'idle',time);
    const pose=townWalkPose(a.distance,a.weight,a.dir);
    // Show the local wind-up while awaiting confirmation. Never predict hits,
    // projectiles, sounds or cooldowns. A rejected action simply drops the pose.
    const prepare=!remote&&!attacking&&!walking?this.anticipation:undefined;
    const poseSix=attacking?sixPose(a.body.getData('sixCast'),time-a.attackStarted):undefined;
    const facing=poseSix?.facing??prepare?.dir??a.dir;
    const frame=prepare?(time-prepare.at<prepare.motion.windup/2?'atkWindup':'atkWindup2')
     :attacking?a.animation.sample(time):walking?pose.frame:a.animation.sample(time);
    const strikeElapsed=time-a.attackStarted-a.attackWindup;
    const type=a.weapon?.weaponType,ranged=type==='bow'||type==='handgun';
    const verticalGreatsword=type==='greatsword'&&(a.dir==='up'||a.dir==='down');
    let attackPhase:number|undefined;
    if(poseSix){
     attackPhase=poseSix.phase;
    }else if(prepare){
     attackPhase=attackPhaseAt(prepare.motion,Math.min(time-prepare.at,prepare.motion.windup*.96));
    }else if(attacking&&a.attackMotion){
     attackPhase=attackPhaseAt(a.attackMotion,time-a.attackStarted);
    }else if(attacking){
     const duration=Math.max(1,a.attackUntil-a.attackStarted);
     const impact=Math.max(1,Math.min(duration-1,a.body.getData('motionImpact')??duration*.51));
     const age=time-a.attackStarted;
     attackPhase=type==='handgun'&&a.body.getData('weaponSkill')
      ?volleyPhase(age/Number(a.body.getData('attackRate')??1))
      :age<impact?.51*age/impact:.51+.49*(age-impact)/(duration-impact);
    }
    const lungeMs=a.attackMotion?a.attackMotion.impact-a.attackMotion.windup:
     (type==='greatsword'?130:116*.45)*Number(a.body.getData('attackRate')??1);
    const swing=a.attackMotion??prepare?.motion;
    const pullback=swing&&!ranged&&!walking
     ?Math.min(type==='greatsword'?10:7,swing.cooldown/145)*Math.sin(Math.PI*Math.min(1,Math.max(0,(time-(prepare?.at??a.attackStarted))/swing.windup)))
     :0;
    const lunge=poseSix?poseSix.lunge:attacking&&!ranged&&!verticalGreatsword&&strikeElapsed>=0&&strikeElapsed<lungeMs*2
     ?(type==='greatsword'?19:15)*(1-Math.pow(1-Math.min(strikeElapsed,2*lungeMs-strikeElapsed)/lungeMs,2)):-pullback;
    // Camera and sprite share this offset. Collision and actions use the confirmed tile.
    let leadX=0,leadY=0;
    if(!remote){
     const step=this.confirmedDungeonWalk&&!a.stepping&&!a.queue.length&&!attacking&&!prepare?this.moveQueue[0]:undefined;
     const dx=step?step.x-this.player.x:0,dy=step?step.y-this.player.y:0;
     const keyboard=step&&this.keyboardSteps.has(step)&&Math.abs(dx)+Math.abs(dy)===1;
     if(keyboard){
      const previous=dx*this.stepLead.x+dy*this.stepLead.y;
      const safe=(this.soloDungeon||!this.packet.players.some(p=>p.character_id!==this.packet.active?.id&&Math.abs(p.x-step.x)+Math.abs(p.y-step.y)<=1))&&!this.packet.adventure?.railTrip&&!this.bossPlanning&&!this.motionPause&&
       !this.packet.adventure?.snapshot.enemies.some(e=>e.hp>0&&Math.abs(e.x-step.x)+Math.abs(e.y-step.y)<=1);
      const amount=previewStep(previous,dt,TILE,a.stepMs??this.moveStepMs,!!safe);
      leadX=this.stepLead.x=dx*amount;
      leadY=this.stepLead.y=dy*amount;
     }else{
      const scale=Math.abs(dx)+Math.abs(dy)===1?TILE*.2:0;
      const mix=1-Math.exp(-dt/40);
      leadX=this.stepLead.x+=(dx*scale-this.stepLead.x)*mix;
      leadY=this.stepLead.y+=(dy*scale-this.stepLead.y)*mix;
     }
    }
    a.body.setPosition(a.anchor.x+leadX+(attacking||prepare?(facing==='left'?-lunge:facing==='right'?lunge:0):pose.sway),a.anchor.y+leadY-(poseSix?.height??0)+(attacking||prepare?(facing==='up'?-lunge:facing==='down'?lunge:0):pose.bob)).setAngle(attacking?0:pose.angle).setFrame(playerFrameIndex(facing,frame));
    a.label.setPosition(a.anchor.x+leadX,a.anchor.y+leadY+30);const flag=appearance?.guild_flag;if(a.guildFlag){const base='guild_flag_'+(flag??1),key=appearance?.guild_crest?crestKey(this.textures,appearance.guild_crest,base):base;if(a.guildFlag.texture.key!==key)a.guildFlag.setTexture(key).setDisplaySize(14,16);a.guildFlag.setVisible(!!flag).setPosition(a.label.x-a.label.width/2-10,a.label.y);}
    const depth=a.anchor.y/TILE+.2;a.shadow.setPosition(a.anchor.x+leadX,a.anchor.y+leadY+27);if(a.shadow.depth!==depth-.03)a.shadow.setDepth(depth-.03);
    a.leftFoot.setPosition(a.anchor.x+leadX-7,a.anchor.y+leadY+28+pose.footOffset).setAlpha(pose.leftFoot);if(a.leftFoot.depth!==depth-.02)a.leftFoot.setDepth(depth-.02);
    a.rightFoot.setPosition(a.anchor.x+leadX+7,a.anchor.y+leadY+28-pose.footOffset).setAlpha(pose.rightFoot);if(a.rightFoot.depth!==depth-.02)a.rightFoot.setDepth(depth-.02);
    const local=actorId===this.packet.active?.id?this.packet.active:undefined,gear=local?.gear;
    a.body.setData('walkPhase',pose.phase);if(a.body.depth!==depth)a.body.setDepth(depth);a.body.setData('race',local?.race??appearance?.race??'human');a.body.setData('hairColor',local?.hair_color??appearance?.hair_color??'brown');
    const armorKey=gear?(gear.armor?gear.armor_key:null):appearance?.armor;
    const necklaceKey=gear?(gear.necklace?gear.necklace_key:null):appearance?.necklace;
    a.body.setData('wornArmor',armorKey??'');
    a.body.setData('wornNecklace',necklaceKey);
    a.body.setData('variantArmor',isEquipmentVariant(armorKey)?armorKey:undefined);
    a.body.setData('variantNecklace',isEquipmentVariant(necklaceKey)?necklaceKey:undefined);
    a.body.setData('wornGloves',gear?(gear.gloves?gear.gloves_key:null):appearance?.gloves);
    a.body.setData('wornBoots',gear?(gear.boots?gear.boots_key:null):appearance?.boots);
    if(local&&this.bench){
     const seat=this.bench;
     if((this.inDungeon&&!this.seatSpots().includes(seat.seat))||this.player.x!==seat.x||this.player.y!==seat.y||attacking||this.moveQueue.length||this.destination){
      this.bench=undefined;
     }else if(!walking){
      seat.since||=time;
      const progress=Math.min(1,(time-seat.since)/520);
      const blend=Math.min(1,progress*2),position=seatBodyPosition(seat.seat,TILE);
      a.body.setData('seated',true);a.body.setData('sitPhase',progress);
      a.body.x+=(position.x-a.body.x)*blend;a.body.y+=(position.y-a.body.y)*blend;
      a.shadow.setPosition(a.body.x,a.body.y+31).setScale(.7);
      a.leftFoot.setVisible(false);a.rightFoot.setVisible(false);
      a.label.setPosition(a.body.x,a.body.y+30);
      if(a.guildFlag)a.guildFlag.setPosition(a.label.x-a.label.width/2-10,a.label.y);
     }else if(seat.since){
      // A final tween/stamp can end a frame after the tap callback. Keep the
      // seat request while that settles instead of losing it on a stale pose.
      seat.since=0;
     }
    }
    const gender=local?.gender??appearance?.gender??'male';
    a.renderer.characterRig.charged=remote?!!appearance?.charged:(gear?.forgeAtk??0)>=10;
    a.renderer.update(a.body,a.weapon,a.shield,facing,frame,gender,attacking?Math.max(0,time-a.animation.since):0,true,attackPhase);const hidden=(appearance?.invisibleUntil??(actorId===this.packet.active?.id?this.packet.active?.invisibleUntil:0)??0)>railNow(this),alpha=hidden?.3:1;for(const layer of [a.body,a.renderer.weapon,a.renderer.offhand,a.renderer.scabbard,a.renderer.waistFitting,a.renderer.sparkles])layer?.setAlpha(alpha);
    // Use the resolved costume so even rapid swaps and remote updates change
    // the hood and the mist on the same frame, after the new art has loaded.
    const tint=([undefined,'aqua','violet','ember'] as const)[gear?.awakening??0]??a.renderer.characterRig.auraColor;
    if(tint){
     a.aura??=createCelestialAura(this);
     const pulse=attackPhase===undefined?0:Math.max(0,1-Math.abs(attackPhase-.51)*4);
     a.aura.update(tint,a.body.x,a.body.y+27,depth,time,a.body.visible&&!hidden&&!a.body.getData('seated'),pulse);
    }else if(a.aura){
     a.aura.destroy();
     a.aura=undefined;
    }
    if(attacking&&a.attackMotion&&!a.projectileLaunched&&time-a.attackStarted>=a.attackWindup&&
       time-a.attackStarted<a.attackMotion.impact&&ranged&&a.weapon){
     a.projectileLaunched=true;
     const arrow=a.weapon.weaponType==='bow',key=arrow?`arrow_${a.weapon.key}`:'online_bullet';
     if(this.textures.exists(key)){
      const origin=this.projectileOrigin(a);
      const vertical=a.dir==='up'||a.dir==='down';
      const tx=vertical?origin.x:((a.attackPoint?.x??TRAINING_TARGET.x)+.5)*TILE;
      const ty=vertical?((a.attackPoint?.y??TRAINING_TARGET.y)+.5)*TILE:origin.y;
      this.combatFeedback?.projectile(key,origin.x,origin.y,tx,ty,origin.depth,
       a.attackStarted+a.attackMotion.impact-time,arrow);
     }
    }

    this.adventureView?.showActor(a.renderer.characterRig.image);
    const bubble=this.bubbles.get(actorId);if(bubble){if(time>bubble.until){bubble.root.destroy();this.bubbles.delete(actorId);}else bubble.root.setPosition(a.anchor.x,a.anchor.y-48);}

   }
  }
  private blockedKey?:{dir:string;until:number};
  private updateMovement(time:number,serverNow:number){
   if(this.skillArmed)return;
   const physical=this.touchDir??this.movementKeys?.direction();
   if(!this.confirmedDungeonWalk||!physical||physical!==this.partyPress?.dir||this.movementKeys?.fresh()||
      this.hud?.overlayMode!=='none'||this.packet.adventure?.railTrip||this.motionPause)this.partyPress=undefined;
   // Wait for the server before queuing a step beyond a teammate.
   if(this.moveQueue.some(tile=>'press' in tile))return;
   if(this.snowFrozen(serverNow)||bossCinematicLocked(this.packet.adventure,serverNow,this.packet.active?.id)){this.stopClickPath();this.clearMoveInput();return;}
   if(this.packet.adventure?.railTrip)return;
   if(this.inDungeon&&!this.movementKeys?.fresh()&&this.canAttack()&&(this.spaceKey?.isDown||(!this.aim&&!this.skillRightHeld&&this.input.activePointer.rightButtonDown()))){const point=this.cameras.main.getWorldPoint(this.input.activePointer.x,this.input.activePointer.y),dx=point.x/TILE-.5-this.player.x,dy=point.y/TILE-.5-this.player.y;const dir=this.spaceKey?.isDown?this.player.dir:Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';void this.performAttack(dir as WorldPlayer['dir']);}
   if(this.motionPause||(this.requestBusy&&!this.moveSending)||this.moveQueue.length>=(this.confirmedDungeonWalk?6:3)||time-this.lastMove<this.moveStepMs||this.hud?.overlayMode!=='none'||this.busy||['INPUT','TEXTAREA'].includes(document.activeElement?.tagName??''))return;
   const self=this.actors.get(this.packet.active?.id??''),buffered=this.confirmedDungeonWalk&&this.moveQueue.length>0;
   const stillWalking=!!self?.stepping||!!self?.queue.length;
   // Once the normal step interval has elapsed, buffer one town tile behind
   // the current tween. Never build up repeated input while turning or stopping.
   if(this.confirmedDungeonWalk){
    if((self?.queue.length??0)>2)return;
   }else if(stillWalking&&(this.inDungeon||this.inHouse||self?.queue.length||this.warehousePending||this.attackTarget||this.spaceKey?.isDown))return;
   if(!this.inDungeon&&!this.moveSending&&!this.requestBusy&&this.warehousePending&&this.player.x===WAREHOUSE_DOOR.x&&this.player.y===WAREHOUSE_DOOR.y+1){this.warehousePending=false;this.approachWarehouse();return;}
   if(!this.inDungeon&&this.spaceKey?.isDown)this.queueTraining();if(!this.inDungeon&&this.attackTarget)this.tryTraining();if((this.requestBusy&&!this.moveSending)||this.attackTarget&&!this.destination||time<(this.actors.get(this.packet.active?.id??'')?.attackStarted??-1000)+80)return;
   const loot=walkoverDrop(this.packet.drops??[],this.player,this.autoPickupIgnored,serverNow);if(loot){if(this.moveSending||stillWalking)return;this.pickupDrop(loot);return;}
   if(!stillWalking&&this.pickUpSideGem())return;

   // Don't build six stale keyboard steps while a movement receipt is delayed.
   const backedUp=this.confirmedDungeonWalk&&this.moveQueue.length>=2;
   const freshKey=this.movementKeys?.fresh();
   const heldDirection=this.touchDir??this.movementKeys?.take(backedUp)??null;
   if(backedUp&&!heldDirection&&this.movementKeys?.direction()){this.stopClickPath();return;}
   let dir=heldDirection;
   if(dir){this.tapTarget=undefined;this.destination=undefined;this.attackTarget=false;}
   else if(this.destination){const dx=this.destination.x-this.walkOrigin.x,dy=this.destination.y-this.walkOrigin.y;if(!dx&&!dy){if(!buffered)this.destination=undefined;}else dir=this.pathStep(this.destination.x,this.destination.y);}
   if(!dir)return;
   if(heldDirection&&!freshKey&&this.blockedKey?.dir===dir&&time<this.blockedKey.until)return;
   this.blockedKey=undefined;
   const origin=this.walkOrigin,x=origin.x+(dir==='left'?-1:dir==='right'?1:0),y=origin.y+(dir==='up'?-1:dir==='down'?1:0);
   if(heldDirection&&!this.inDungeon){
    const enter=!this.inHouse&&heldDirection==='up'&&x===3&&y===(aqua?7:3);
    const exit=this.inInn&&heldDirection==='down'&&(innInteractionAt(x,y)==='exit'||innInteractionAt(origin.x,origin.y)==='exit');
    if(enter||exit){
     if(stillWalking||this.moveSending||this.requestBusy)return;
     this.lastMove=time;this.stopClickPath();this.clearMoveInput();
     if(enter){void this.action('house_enter').catch(e=>this.log(e.message));return;}void this.action('inn_exit').catch(e=>this.log(e.message));
     return;
    }
   }
   const enemy=this.enemyAt(x,y);
   const adventure=this.inDungeon?this.packet.adventure:undefined;
   const chest=adventure?.snapshot.bossChest;
   const opened=adventure?.snapshot.personalChests?.[this.packet.active?.id??''];
   const prop=adventure?this.adventureProps.find(p=>p.x===x&&p.y===y&&
    p.id!==SURVEYOR_ID&&!['reset','decor','pad','start','gate','crest'].includes(p.kind)&&
    (p.kind!=='chest'||fixedChestBlocks(p.id,opened))&&
    (p.kind!=='stairs'||adventure.snapshot.stairs||adventure.snapshot.exitUnlocked)&&
    !(p.kind==='rail'&&adventure.railGates?.[p.id.endsWith('entry')?'entry':'boss'])&&
    !(p.kind==='rail_board'&&adventure.floor>=2)):undefined;
   // Event chests are dynamic and never appear in adventureProps. Stop on
   // the adjoining tile until the server has confirmed the approach.
   const reward=this.adventureView?.sideEventAt?.(x,y);
   if(!enemy&&reward?.action==='claim'){
    if(buffered||stillWalking||this.moveSending)return;
    this.lastMove=time;
    this.clearMoveInput();
    this.tapSideEvent('claim',x,y);
    return;
   }
   const interaction=chest&&bossChestBlocks(chest,x,y)?this.adventureView?.chestAt(x,y):prop?.id;
   if((buffered||stillWalking)&&(enemy||interaction))return;
   if(this.inDungeon&&heldDirection&&!enemy&&!interaction&&this.tapBench(x,y))return;
   if(!enemy&&!interaction&&this.inDungeon&&(this.blocked(x,y)||this.occupiedByOther(x,y))){
    if(heldDirection)this.blockedKey={dir:heldDirection,until:time+80};
    else this.lastMove=time;
    return;
   }
   this.lastMove=time;
   if(!this.inDungeon&&heldDirection&&this.tapBench(x,y))return;
   if(!this.inHouse&&!this.inDungeon&&x===TRAINING_TARGET.x&&y===TRAINING_TARGET.y){this.queueTraining();this.tryTraining();return;}
   if(this.tryHousingCell(x,y))return;
   if(enemy){void this.performAttack(dir as WorldPlayer['dir']);return;}
   if(interaction){this.interactAdventure(interaction,heldDirection??undefined);return;}
   if(!this.inDungeon&&!this.inHouse){
    const npc=interactionAt(x,y,this.packet.village);if(npc){void this.tryInteract(npc);return;}
    if((aqua?(x===12||x===13):x===3)&&y===9){this.approachAdventureBoard();return;}
   }
   if(!this.inDungeon&&(this.blocked(x,y)||this.occupiedByOther(x,y)))return;
   let press:string|undefined;
   if(this.confirmedDungeonWalk&&this.packet.players.some(p=>p.character_id!==this.packet.active?.id&&!p.railTrip&&p.x===x&&p.y===y)){
    if(buffered){this.lastMove=-Infinity;return;}
    if(heldDirection&&physical===dir){
     this.partyPress??={dir,token:crypto.randomUUID()};
     press=this.partyPress.token;
    }
   }else this.partyPress=undefined;
   void this.queueMove(x,y,!this.touchDir&&heldDirection?heldDirection:undefined,!freshKey,press);
  }
  private chooseZeroStair() {
   if(this.housingModal||this.requestBusy)return;
   const generation=this.generation,room=this.packet.adventure;
   if(room?.floor!==ORIGIN_FLOOR||!room.snapshot.stairs)return;
   this.clearMoveInput();
   this.housingModal=true;
   this.hud.overlayMode='commerce';
   const cleanup=openZeroStairs(choice=>{
    this.events.off('shutdown',cleanup);
    if(generation!==this.generation)return;
    this.housingModal=false;
    this.hud.overlayMode='none';
    const current=this.packet.adventure;
    if(!choice||!current?.inside||current.id!==room.id||current.floor!==ORIGIN_FLOOR||!current.snapshot.stairs)return;
    void this.action('interact',zeroDestinationPayload(choice)).catch(e=>this.log(e.message));
   });
   this.events.once('shutdown',cleanup);
  }
  interactAdventure(id:string,heldDirection?:string){
   const previous=this.packet.adventure?.snapshot;
   const bossReward=BOSS_CHEST_IDS.has(id);
   const bossChest=bossReward?previous?.bossChest:undefined;
   if(bossReward?bossChest?.id!==id||!bossChest.eligible||bossChest.opened:previous?.personalChests?.[this.packet.active?.id??'']?.includes(id))return;
   if(this.requestBusy||this.hud?.overlayMode!=='none')return;
   // A failed interaction should require fresh input, not repeat at the walk cadence.
   if(heldDirection&&this.heldAdventureInteraction?.id===id)return;
   const held=heldDirection?{id,direction:heldDirection,x:this.player.x,y:this.player.y}:undefined;
   if(held)this.heldAdventureInteraction=held;
   const prop=this.adventureProps.find(p=>p.id===id);
   const chestTarget=bossChest??(prop?.kind==='chest'?prop:undefined);
   if(chestTarget&&!canInteract(this.player,chestTarget)){this.log('宝箱に近づいてください。');return;}
   this.stopClickPath();
   if(id===SURVEYOR_ID){
    if(this.inDungeon&&this.packet.adventure?.floor===1&&prop&&
       Math.abs(this.player.x-prop.x)+Math.abs(this.player.y-prop.y)<=1)
     this.adventureView?.talkToSurveyor();
    return;
   }
   if(id==='origin_exit'){this.chooseZeroStair();return;}
   void this.action('interact',id==='storm_exit'?{id,nextFloor:5}:id==='dark_exit'?{id,nextFloor:6}:['sakura_exit','wind_exit','light_exit','water_exit','twin_exit',...DEEP_THEMES.slice(0,-1).map(t=>t[0]+'_exit')].includes(id)?{id,nextFloor:(this.packet.adventure?.floor??0)+1}:{id}).then(()=>{
    if(held&&this.heldAdventureInteraction===held)this.heldAdventureInteraction=undefined;
    const current=this.packet.adventure?.snapshot;
    if(id==='entry_crystal')this.hud?.townUI?.openBoard();
    else if(id==='snow_hearth'||id==='magma_hearth'){
     this.log('暖炉で体力が回復しました。');void Audio.playSe('heal');
    }else if(id==='dark_hearth'&&current?.darkHearthUsed?.includes(this.packet.active?.id??'')){
     this.log('篝火のそばで体力が回復しました。');void Audio.playSe('heal');
    }else if(id==='snow_furnace')this.log('炉心が灯り、氷鐘堂への門が開きました。');
    else if(bossReward){
     if(current?.bossChest?.id===id&&current.bossChest.opened){
      const rewards=this.packet.bossChestRewards?.map(item=>{
       const name=this.groundItemInfo(item).name;
       return item.kind!=='gold'&&(item.amount??1)>1?`${name} ×${item.amount}`:name;
      });
      if(rewards?.length)this.log(`ダイヤの宝箱から ${rewards.join('、')} を手に入れました。`);
      else this.log(rewards?.length===0||bossChest?.rewardPending===false?'ダイヤの宝箱を開けました。':'ダイヤの宝箱を開け、報酬を手に入れました。');
      if(!zeroCue(this,'diamond'))void Audio.playSe('chest');
     }
    }else if(prop?.kind==='chest'){
     if(current?.personalChests?.[this.packet.active?.id??'']?.includes(id)){this.log('宝箱を開けました。');if(!zeroCue(this,'chest'))void Audio.playSe('chest');}
    }
    else if(id.startsWith('dark_seal_')&&(current?.darkSeals?.[id]??0)>(previous?.darkSeals?.[id]??0)){
     const now=railNow(this);
     const count=DARK_FLOOR.seals.filter(seal=>(current?.darkSeals?.[seal.id]??0)>now).length;
     this.log(current?.darkGateOpen?'三つの封印が解け、黒蝕の大門が開きました。':
      '封印を解きました（'+count+' / '+DARK_FLOOR.seals.length+'）。制限時間内にほかの封印を解いてください。');
     void Audio.playSe('seal');
    }else if(id.startsWith('dark_brazier_')&&(current?.darkBraziers?.[id]??0)>(previous?.darkBraziers?.[id]??0)){
     this.log('守護の火を灯しました。光の輪が18秒間、安全地帯になります。');
     void Audio.playSe('seal');
    }
   }).catch(e=>this.log(e.message));
  }
  pathStep(tx:number,ty:number){const origin=this.walkOrigin,allies=this.packet.players.filter(p=>p.character_id!==this.packet.active?.id&&(!this.inDungeon||!p.railTrip)),occupied=this.inDungeon?[...this.packet.adventure!.snapshot.enemies.filter(e=>e.hp>0),...allies]:allies;const next=townPath(origin,{x:tx,y:ty},occupied,(x,y)=>this.blocked(x,y))[0];if(!next){this.destination=undefined;return null;}return next.x>origin.x?'right':next.x<origin.x?'left':next.y>origin.y?'down':'up';}
  log(msg:string,type='sys'){this.logHistory.push({msg,type});if(this.logHistory.length>20)this.logHistory.shift();this.adventureHistory.push({msg,type,floor:0,turn:0});if(this.adventureHistory.length>20)this.adventureHistory.shift();this.chat?.notice(msg);if(/ Gを拾いました/.test(msg))this.villageUI?.notify(msg,'#85f9ae',[{label:msg,image:this.hud?.townUI?.pickupItem('item','gold').image}]);this.events.emit('log',{msg,type});}
  floorHasGate(){return false;}clearMoveInput(){this.partyPress=undefined;this.movementKeys?.clear();this.touchDir=null;this.heldDir=null;}stopClickPath(){this.destination=undefined;this.attackTarget=false;this.tapTarget=undefined;}setBoostTier(){}showDynamiteRangePreview(){}
  aim?:{slot:number;key:string;family:string;weaponId?:string;panel?:PanelSkillKind};
  get skillArmed(){return !!this.aim;}
  private armSkill(aim:NonNullable<Town['aim']>){
   if(this.aim?.slot===aim.slot){this.cancelAim();return;}
   this.stopClickPath();this.clearMoveInput();
   this.aim=aim;
   this.hud?.townUI?.refresh();
  }
  private cancelAim(){
   const armed=!!this.aim;
   this.aim=undefined;
   if(armed&&this.scene.isActive())this.hud?.townUI?.refresh();
   this.queuedSkill=undefined;
   this.skillPreview?.clear();
  }
  private aimValid(){
   const aim=this.aim;
   if(!aim||!this.allowSkillInput())return false;
   const c=this.packet.active,w=wielded(c);
   if(!aim.weaponId)return true;
   if(!w||w.id!==aim.weaponId||!c)return false;
   return w.master.bar[aim.slot]===aim.key;
  }
  private aimDirection(x:number,y:number){
   const point=this.cameras.main.getWorldPoint(x,y);
   return heading(Math.floor(point.x/TILE)-this.player.x,Math.floor(point.y/TILE)-this.player.y,this.player.dir);
  }
  // Phaser also reads the pressed buttons on mousemove, even when we consumed mousedown.
  private skillRightHeld=false;
  private installAimInput(){
   const canvas=this.game.canvas,doc=canvas.ownerDocument;
   const hint=doc.createElement('div');
   hint.className='zero-aim-hint';
   hint.hidden=true;doc.body.appendChild(hint);
   const update=()=>{
    hint.hidden=!this.aim||!!this.lessonView?.guideUp();
    if(hint.hidden)return;
    const r=canvas.getBoundingClientRect();
    hint.style.left=(r.left+(MAP_X+MAP_W/2)*r.width/GAME_W)+'px';
    const messages=doc.querySelector('.map-messages:has(.map-line.shown)');
    const bottom=r.top+(MAP_Y+MAP_H-12)*r.height/GAME_H;
    hint.style.top=Math.min(bottom,messages?messages.getBoundingClientRect().top-6:bottom)+'px';
    const msg=translateVillage(IS_MOBILE?'タップで発動・同じスキルで解除':'左・右クリックで発動・Esc または同じスキルで解除');
    if(hint.textContent!==msg)hint.textContent=msg;
   };
   const escape=(e:KeyboardEvent)=>{
    if(e.code!=='Escape'||(!this.aim&&!this.queuedSkill))return;
    e.preventDefault();e.stopImmediatePropagation();this.cancelAim();
   };
   // Intercept before Phaser dispatches a click to a mob, chest or walking handler.
   const click=(e:MouseEvent|TouchEvent)=>{
    const aim=this.aim;
    if(!aim)return;
    const p='touches' in e?e.touches[0]:e;
    if(!p)return;
    const r=canvas.getBoundingClientRect(),x=(p.clientX-r.left)*GAME_W/r.width,y=(p.clientY-r.top)*GAME_H/r.height;
    if(x<MAP_X||x>=MAP_X+MAP_W||y<MAP_Y||y>=MAP_Y+MAP_H||this.hud?.isSkillPointer(x,y))return;
    e.preventDefault();e.stopImmediatePropagation();
    if('button' in e){
     if(e.button===2)this.skillRightHeld=true;
     else if(e.button!==0){this.cancelAim();return;}
    }
    if(!this.aimValid()){this.cancelAim();return;}
    if(!aim.panel&&!this.canAttack()){this.skillWarning('今はスキルを使えません。');return;}
    const dir=this.aimDirection(x,y);
    if(this.lessonView?.guideUp()&&dir!=='up'){this.skillWarning('上のマスを選ぼう');return;}
    this.cancelAim();
    if(aim.panel)void this.runDockSkill('cast_panel_skill',{kind:aim.panel,dir});
    else void this.performAttack(dir,true,false,aim.slot);
   };
   const releaseRight=(e:MouseEvent)=>{if(e.button===2)this.skillRightHeld=false;};
   // A fresh press also resets the guard if mouseup happened outside the window.
   doc.addEventListener('mousedown',releaseRight,true);
   doc.addEventListener('mouseup',releaseRight,true);
   doc.addEventListener('keydown',escape,true);
   canvas.addEventListener('mousedown',click,true);
   canvas.addEventListener('touchstart',click,{capture:true,passive:false});
   this.events.on('postupdate',update);
   this.events.once('shutdown',()=>{
    this.skillRightHeld=false;
    doc.removeEventListener('mousedown',releaseRight,true);
    doc.removeEventListener('mouseup',releaseRight,true);
    doc.removeEventListener('keydown',escape,true);
    canvas.removeEventListener('mousedown',click,true);
    canvas.removeEventListener('touchstart',click,true);
    this.events.off('postupdate',update);hint.remove();
   });
  }
  showSkillRangePreview(show=false){
   const g=this.skillPreview;
   g?.clear();
   if(this.aim&&!this.aimValid()){this.cancelAim();return;}
   if(!show||!g||this.hud?.overlayMode!=='none')return;
   const key=this.aim?.key??'base',type=this.aim?.family??this.player.weapon?.weaponType;
   if(!type&&key!=='panel')return;
   const p=this.input.activePointer;
   const dir=this.lessonView?.guideUp()?'up':p.x>=MAP_X&&p.x<MAP_X+MAP_W&&p.y>=MAP_Y&&p.y<MAP_Y+MAP_H?this.aimDirection(p.x,p.y):this.player.dir;
   const color=key==='pierce'?0xd092ff:key.includes('heal')||key==='panel'?0x74ffb2:key==='surge'?0xff8840:0x7fe5ff;
   const preview=(d:Heading)=>footprint(key,type??'',d,(ox,oy)=>{
    const x=this.player.x+ox,y=this.player.y+oy;
    if(this.lessonView?.guideUp()&&key==='panel'&&oy===-1)return 'open';
    if(this.enemyAt(x,y))return 'enemy';
    const nox=this.packet.adventure?.snapshot.bossEncounter?.nox;
    if(nox&&defending(nox,railNow(this))&&nox.ramil.x===x&&nox.ramil.y===y)return 'ally';
    if(this.packet.players.some(a=>a.character_id!==this.packet.active?.id&&a.x===x&&a.y===y))return 'ally';
    if(this.blocked(x,y)||(this.inDungeon&&this.packet.adventure?.floor===1&&entrySafe(x,y)))return 'wall';
    if((key==='pierce'||key==='line')&&this.packet.adventure?.floor===1){
     const ramil=this.packet.adventure.snapshot.ramil;
     if(ramil&&'x' in ramil&&ramil.x===x&&ramil.y===y)return 'wall';
    }
    return 'open';
   });
   const draw=(plan:ReturnType<typeof preview>,active:boolean)=>{
    for(const t of plan.tiles){
     const x=(this.player.x+t.x)*TILE+2,y=(this.player.y+t.y)*TILE+2;
     g.fillStyle(color,active ? .31 : .08).fillRoundedRect(x,y,TILE-4,TILE-4,4);
     g.lineStyle(active?2:1,active?color:0xf4da99,active ? .96 : .45).strokeRoundedRect(x,y,TILE-4,TILE-4,4);
    }
   };
   const selected=preview(dir);
   if(this.aim&&selected.directional&&!this.lessonView?.guideUp()){
    for(const d of Object.keys(directions) as Heading[])if(d!==dir)draw(preview(d),false);
   }
   draw(selected,true);
   if(this.aim&&selected.directional){
    const [dx,dy]=directions[dir],x=(this.player.x+.5+dx*.7)*TILE,y=(this.player.y+.5+dy*.7)*TILE;
    g.fillStyle(selected.tiles.length?0xffeeaf:0xff6666,1).fillTriangle(x+dx*8,y+dy*8,x-dx*6-dy*8,y-dy*6+dx*8,x-dx*6+dy*8,y-dy*6-dx*8);
   }
  }
  useWeaponSkill(){this.castWeaponSkill();}
  saveRun(){return true;}
  equipWeapon(index:number){const w=this.player.weapons[index];if(w)void this.action('equip',{slot:'weapon',equipped:true,key:(w.starred?'star_':'')+w.key}).catch(e=>this.log(e.message));}
  equipArmor(index:number){const a=this.player.armors[index];if(a)void this.action('equip',{slot:'armor',equipped:true,key:(a.starred?'star_':'')+a.key}).catch(e=>this.log(e.message));}
  equipShield(index:number){const s=this.player.shields[index];if(s)void this.action('equip',{slot:'shield',equipped:true,key:(s.starred?'star_':'')+s.key}).catch(e=>this.log(e.message));}
  unequipEquipment(slot:string){void this.action('equip',{slot,equipped:false}).catch(e=>this.log(e.message));}
  useItem(index:number){const item=this.player.inventory[index];if(item)void this.action('use_item',{kind:item.kind}).catch(e=>this.log(e.message));}
  ownsArmor(key:string){return this.player.armors.some(a=>a.key===key);}weaponSellPrice(){return 0;}armorSellPrice(){return 0;}shieldSellPrice(){return 0;}itemSellPrice(){return 0;}
  sellWeapon(index?:number){if(typeof index==='number')this.dropWeapon(index);else this.log('町のお店は準備中です。');}sellArmor(index?:number){if(typeof index==='number')this.dropArmor(index);else this.sellWeapon();}sellShield(index?:number){if(typeof index==='number')this.dropShield(index);else this.sellWeapon();}sellItem(kind:string){if(kind!=='potion'){this.log('この道具のドロップは準備中です。');return;}void this.dropItem(kind).then(()=>this.hud?.setOverlay('inv')).catch(e=>{this.log(e.message);this.hud?.setOverlay('none');});}buyItem(){this.sellWeapon();}repairEquipment(){return false;}
  async openSuperItemCatalog(){if(!this.packet.superAccount)throw Error('スーパーアカウント専用です。');if(!this.packet.active?.catalogUnlocked)await this.action('redeem_code',{code:ITEM_CATALOG_CODE});}
  async claimOnlineItem(key:string,starred:boolean){await this.action('claim_item',{key,starred});this.log('アイテム一覧から装備・道具を取得しました。');}
  redeemCode(){return false;}unlockDualWieldSecret(){return false;}claimCatalogItem(){return{status:'rejected',message:'オンラインの通常アカウントでは使えません。'};}
 }
 class TownHud extends HudBase{
  // Phaser depth cannot cross the DOM layers used by the minimap and status bar.
  private hudTip?:HTMLDivElement;
  showTooltip(title:string,desc:string,x:number,y:number,source='ui'){
   if(this.overlayMode&&this.overlayMode!=='none'){
    this.hudTip?.remove();
    this.tooltip.setAlpha(1);
    super.showTooltip(title,desc,x,y,source);
    return;
   }
   this.tooltipSource=source;
   this.tooltip.setAlpha(0).setVisible(true);
   if(!this.hudTip){
    this.hudTip=document.createElement('div');
    this.hudTip.className='zero-hud-tip';
    this.hudTip.setAttribute('role','tooltip');
    this.events.once('shutdown',()=>this.hudTip?.remove());
   }
   const tip=this.hudTip,heading=document.createElement('strong');
   heading.textContent=title;
   tip.replaceChildren(heading,document.createTextNode(desc));
   document.body.append(tip);
   const rect=this.game.canvas.getBoundingClientRect();
   const scale=Math.min(rect.width/GAME_W,rect.height/GAME_H);
   tip.style.transform='scale('+scale+')';
   const w=tip.offsetWidth*scale,h=tip.offsetHeight*scale;
   const ax=rect.left+x*rect.width/GAME_W,ay=rect.top+y*rect.height/GAME_H;
   tip.style.left=Math.max(rect.left+4,Math.min(rect.right-w-4,ax-w/2))+'px';
   tip.style.top=Math.max(rect.top+4,Math.min(rect.bottom-h-4,ay-h-8>=rect.top?ay-h-8:ay+24*scale))+'px';
  }
  hideTooltip(){
   this.hudTip?.remove();
   super.hideTooltip();
  }
  get theme(){return {...super.theme,color:0x79cdeb,text:'#dcefff'};}
  inboxUI?:ReturnType<typeof mountInbox>;
  floorRoster?:ReturnType<typeof mountFloorRoster>;
  packetRefreshing=false;
  townUI?:ReturnType<typeof mountTownEquipmentUI>;
  modernModals?:ReturnType<typeof mountRedesignedModals>;
  stackInventory(inventory:Item[]){
   const counts=this.gs.packet.active?.inventory;
   const groups:{kind:ItemKind;item:Item;count:number;firstIndex:number}[]=super.stackInventory(inventory);
   return groups.map(group=>({...group,count:counts?.[group.kind]??0}));
  }
  create(){super.create();this.modernModals=mountRedesignedModals(this);this.events.once('shutdown',()=>this.modernModals?.destroy());this.townUI=mountTownEquipmentUI(this,this.gs);this.inboxUI=mountInbox(this);this.floorRoster=mountFloorRoster(this.game.canvas,id=>void this.townUI?.inspectPlayer(id,true));this.events.once('shutdown',()=>this.floorRoster?.destroy());this.events.once('shutdown',()=>this.inboxUI?.destroy());this.events.once('shutdown',()=>this.townUI?.destroy());}
  rebuildItems(){this.itemContainer?.removeAll(true);this.townUI?.refresh();}
  refresh(){this.packetRefreshing=true;try{super.refresh();}finally{this.packetRefreshing=false;}this.townUI?.refresh();this.hpBar?.setData('resource-key',null);crystalRefresh(this);}
  buildMobileLayout(){super.buildMobileLayout();for(const child of this.children.list as any[])if(child.text==='ちゃりだんじょん')child.setText('Chari Dungeon: ZERO').setFontSize(12);this.equipIconSize=32;this.equipSlots.forEach((slot:any,i:number)=>{const oldX=slot.rect[0],x=14+i*74;slot.rect=[x,520,70,52];slot.icon.setPosition(x+22,546);hudCaption(this as unknown as Phaser.Scene,x+42,526,slot.tag,{width:27,height:16,size:10,source:slot.name});slot.sub.setPosition(x+43,546).setWordWrapWidth(40);for(const object of this.children.list as any[]){if(object.type==='Zone'&&object.x===oldX&&object.y===520&&object.width===116){object.setPosition(x,520).setSize(70,52);if(object.input?.hitArea){object.input.hitArea.width=70;object.input.hitArea.height=52;}}}});}
  buildTopBar(){this.topText=this.add.text(0,0,'').setVisible(false);}

  update(){super.update();this.inboxUI?.update();refreshRequestBadges(this);this.floorRoster?.update(this.gs.packet,this.overlayMode!=='none'||this.gs.deathPlaying||!!this.gs.bossCinematicActive);const speed=(1000/this.gs.playerAttackMs).toFixed(1),move=(1000/this.gs.moveStepMs).toFixed(1);if(this.atkLabel.style.fontSize!==(IS_MOBILE?'9px':'12px'))this.atkLabel.setFontSize(IS_MOBILE?'9px':'12px');if(IS_MOBILE)this.atkLabel.setText(`攻 ${this.gs.player.atkMin}-${this.gs.player.atkMax}  防 ${this.gs.player.def}\n攻速 ${speed}/s · 移速 ${move}/s${this.gs.player.weapon?.weaponType==='handgun'?' · 銃威力70%':''}`);if(!IS_MOBILE){crystalMiniMap(this,this.time.now);crystalRefresh(this);}if(IS_MOBILE)crystalRefresh(this);if(this.skillCounter)this.skillCounter.setText(this.gs.timeStopTurns>0?`時停止 ${this.gs.timeStopTurns}`:this.gs.skillStepsRemaining>0?String(this.gs.skillStepsRemaining)+'s':this.gs.skillArmed?'選択中':'');if(this.skillButton)this.skillButton.setAlpha(this.gs.skillArmed?1:.85);}
  panel(x:number,y:number,w:number,h:number,title?:string){
   if(IS_MOBILE&&title==='装備'&&x===8&&y===498){
    hudCaption(this as unknown as Phaser.Scene,24,502,title,{width:160,height:16,size:12});
    return crystalPanel(this,x,y,w,h);
   }
   if(x===8&&(y===52||y===568))return neutralHudPanel(this,x,y,w,h,title);
   return crystalPanel(this,x,y,w,h,title);
  }
  buildFrames(){crystalFrames(this);}
  buildStatusPanel(){crystalStatus(this);}
  buildLeftMenu(){crystalMenu(this);}

  refreshSkillButton(){this.skillButton?.setVisible(false);}
  showLevelUp(level:number,earned:number){const text=this.add.text(MAP_X+MAP_W/2,MAP_Y+112,'LEVEL UP  ·  Lv.'+level+'　ステータスポイント +'+earned,{fontFamily:'Meiryo',fontStyle:'bold',fontSize:IS_MOBILE?'16px':'24px',color:'#ffe3a0',stroke:'#241900',strokeThickness:4}).setOrigin(.5).setDepth(2000);
   // Golden Fanfare's final chord starts at 460 ms.
   if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    text.setShadow(0,0,'#ffb31e',10,true,true);
    this.tweens.add({targets:text,delay:330,duration:130,scale:1.12,yoyo:true,ease:'Sine.easeOut'});
   }
   this.tweens.add({targets:text,y:text.y-16,alpha:0,delay:1250,duration:550,onComplete:()=>text.destroy()});}
  buildMobileNav(){this.panel(8,800,374,36);crystalMenu(this,true);}
  showControlsGuide(){this.gs.log('矢印キー・WASD・地面クリックで移動。左下のチャットで会話できます。');}
  buildBottom(){
   this.panel(8,568,450,184);this.logTexts=[];this.panel(466,568,GAME_W-474,184);
   const scene=this as unknown as Phaser.Scene;
   hudCaption(scene,476,576,'武器スキル',{width:258,height:21,size:14,center:true});
   hudCaption(scene,742,576,'パネル',{width:94,height:21,size:14,center:true});
   hudCaption(scene,846,576,'ショートカット',{width:426,height:21,size:14,center:true});
   this.itemContainer=this.add.container(0,0);
  }
  submitCode(){if(this.gs.requestBusy)return;const code=this.codeDigits;this.codeMessage='確認中…';this.rebuildOverlay();void this.gs.redeemOnlineCode(code).then(()=>{this.codeDigits='';this.codeMessage='';if(code===ITEM_CATALOG_CODE){this.catalogCategory='all';this.catalogPageIndex=0;this.catalogDetail=null;this.setOverlay('itemcatalog');}else{this.codeMessage='体力を全回復しました';this.rebuildOverlay();}}).catch((e:Error)=>{this.codeMessage=e.message;this.rebuildOverlay();});}
  buildItemCatalogOverlay(x:number,y:number,w:number,h:number){if(this.overlayMode!=='itemcatalog'||!this.gs.packet.superAccount){super.buildItemCatalogOverlay(x,y,w,h);return;}const bw=IS_MOBILE?128:180;for(const [i,amount]of [10000,100000,1000000,10000000].entries())this.overlay.add(this.rowButton(x+16+(i%(IS_MOBILE?2:4))*(bw+10),y+49+Math.floor(i/(IS_MOBILE?2:4))*42,bw,`＋${amount.toLocaleString()} G`,true,()=>{if(this.gs.requestBusy)return;void this.gs.action('claim_gold',{amount}).then(()=>{this.gs.log(`${amount.toLocaleString()} Gを生成しました。`);this.rebuildOverlay();}).catch((e:Error)=>this.gs.log(e.message));}));super.buildItemCatalogOverlay(x,y+(IS_MOBILE?88:46),w,h-(IS_MOBILE?88:46));}
  selectCatalogItem(entry:any){if(this.overlayMode==='equipmentcatalog'){super.selectCatalogItem(entry);return;}if(this.gs.requestBusy)return;if(!this.catalogDetail){this.catalogDetail=entry;this.catalogVariant='normal';this.catalogClaimMessage='通常・色違いを選んで取得できます。';this.rebuildOverlay();return;}this.catalogClaimMessage='取得中…';this.rebuildOverlay();void this.gs.claimOnlineItem(entry.key,entry.textureKey.startsWith('star_')).then(()=>{this.catalogClaimMessage='1個取得しました。所持品に保存しました。';this.catalogDetail=ITEM_CATALOG.find(e=>e.key===entry.key)??entry;this.rebuildOverlay();}).catch((e:Error)=>{this.catalogClaimMessage=e.message;this.rebuildOverlay();});}
  editCode(value:string){this.codeDigits=value.normalize('NFKC').replace(/\D/g,'').slice(0,10);this.codeMessage='';const text=this.overlay?.getByName('settings-code-digits');text?.setText(this.codeDigits||'コードを入力').setColor(this.codeDigits?'#ffffff':'#63787b');this.overlay?.getByName('settings-code-message')?.setText('');}
  rebuildOverlay(){if(this.packetRefreshing)return;super.rebuildOverlay();for(const child of this.overlay?.list??[])if(typeof child.text==='string'&&child.text.includes('絵を押すと1個取得'))child.setText(child.text.replace('絵を押すと1個取得','絵を押して通常・色違いを選択'));for(const icon of [...(this.overlay?.list??[])])if(icon.type==='Image'&&icon.texture?.key?.includes('star_'))for(const [dx,dy]of [[-.3,-.3],[.3,.25],[.1,-.4],[-.35,.2],[.4,-.1],[-.1,.35]]){const spark=this.add.text(icon.x+icon.displayWidth*dx,icon.y+icon.displayHeight*dy,'✦',{fontFamily:'serif',fontSize:'7px',color:'#ffe69a'}).setOrigin(.5);this.overlay.add(spark);this.tweens.add({targets:spark,alpha:.15,scale:.5,duration:700,delay:dx<0?0:350,yoyo:true,repeat:-1});spark.once('destroy',()=>this.tweens.killTweensOf(spark));}if(this.overlayMode==='equip')for(const child of this.overlay?.list??[])if(child.text==='装備・売却')child.setText('装備・ドロップ');}
  rowButton(x:number,y:number,w:number,label:string,highlight:boolean,onClick:()=>void,enabled=true,palette?:any){if(label==='特殊個体')label='色違い ★';if(w===112&&label.startsWith('売却 '))label='1個落とす';if((w===94||w===72)&&(/^(売却 \d+G|装備中)$/.test(label))){label='落とす';enabled=!this.gs.requestBusy;}return super.rowButton(x,y,w,label,highlight,onClick,enabled,{fill:0x28414a,dim:0x19252f,hover:0x334b57,accent:highlight?0x83dce0:0x7c93a1,text:'#e8eff4'});}
  setOverlay(mode:string){if(['settings','codex','equipmentcatalog','itemcatalog'].includes(mode)&&this.modernModals){this.townUI?.close();this.hideTooltip();this.modernModals.open(mode as 'settings'|'codex'|'equipmentcatalog'|'itemcatalog');return;}if(this.modernModals?.visible)this.modernModals.close();if(['inv','equip','pick','shop','gacha','repair'].includes(mode)&&this.townUI){this.hideTooltip();this.townUI.open(mode==='shop'||mode==='gacha'?mode:'inventory',mode==='pick'?['weapon','armor','shield'][this.pickSlot]:undefined);return;}if(mode==='quests')return;this.townUI?.close();if(mode==='itemcatalog'&&(!this.gs.packet.superAccount||!this.gs.packet.active?.catalogUnlocked)){this.gs.log('設定の「専用操作」からアイテム取得を開いてください。');return;}super.setOverlay(mode);this.townUI?.refresh();}
  buildSettingsOverlay(x:number,y:number,w:number,h:number){super.buildSettingsOverlay(x,y,w,h);const row=this.overlay.getByName('settings-return-title');if(row){const hit=row.getByName('row-hit');hit?.removeAllListeners('pointerdown');hit?.on('pointerdown',()=>{this.gs.scene.stop('OnlineUIScene');this.gs.scene.start('TitleScene');});}}
 }
 host.scene.add('OnlineLobbyScene',new Lobby());host.scene.add('OnlineTownScene',new Town());const hud=new TownHud();hud.sys.settings.key='OnlineUIScene';host.scene.add('OnlineUIScene',hud);
}

