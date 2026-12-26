import './unifiedModals.css';
import './onyx.css';
import {installDomModalMotion} from '../modalMotion';
import type Phaser from 'phaser';
import {interactionAt,canInteract} from './townInteractions';
import {MAP_X,MAP_Y,MAP_W,MAP_H} from '../layout';
import {TOWN_TILE,TRAINING_TARGET} from './townLayout';
import './online.css';

export interface TownAudioSettings {seOn:boolean;seVolume:number;}

/** Read the shared audio settings at playback time, including after opening settings. */
export function townSoundLevel(audio:TownAudioSettings|undefined,muted:boolean,noAudio:boolean,kind:'hit'|'step'|'equip'|'jingle'|'pickup'|'drop'|'deny') {
  if(!audio?.seOn||muted||noAudio)return 0;
  return Math.max(0,Math.min(1,audio.seVolume))*(kind==='pickup'?.80:kind==='step'?.12:kind==='hit'?.5:kind==='deny'?.30:.35);
}

const lastPickup=new WeakMap<Phaser.Scene,number>();
const footIndex = new WeakMap<Phaser.Scene,number>();
export function preloadFootsteps(scene:Phaser.Scene,dungeon:boolean){
  if(scene.game.config.audio.noAudio)return;
  const surface=dungeon?'stone':'street';
  const files=[0,1,2,3].map(i=>surface+'-'+i);
  if(dungeon)files.push('stairs');
  for(const file of files){
    const key='foot_'+file;
    if(!scene.cache.audio.exists(key))scene.load.audio(key,'assets/online/footsteps-v1/'+file+'.wav');
  }
}

export function playTownSound(scene:Phaser.Scene,kind:'hit'|'step'|'equip'|'jingle'|'pickup'|'drop'|'deny'|'stairs') {
  const volume=townSoundLevel(scene.registry.get('onlineAudio'),scene.sound.mute,
    scene.game.config.audio.noAudio||new URLSearchParams(location.search).get('mute')==='1',kind==='stairs'?'step':kind);
  if(!volume)return;
  if(kind==='step'||kind==='stairs'){
    if(typeof document!=='undefined'&&document.hidden)return;
    const i=footIndex.get(scene)??0;
    const surface=(scene as Phaser.Scene & {inDungeon?:boolean}).inDungeon?'stone':'street';
    const sample=kind==='stairs'?'foot_stairs':'foot_'+surface+'-'+i;
    if(scene.cache.audio.exists(sample)){
      if(kind==='step')footIndex.set(scene,(i+1)%4);
      scene.sound.play(sample,{volume,rate:kind==='stairs'?1:.985+Math.random()*.03});
      return;
    }
    if(kind==='stairs')return;
  }
  const key=`online_charia_${kind}`;
  // The same grant can arrive in both the action response and the inventory update.
  if(kind==='pickup'&&scene.cache.audio.exists(key)){
    const now=performance.now();
    if(now-(lastPickup.get(scene)??-Infinity)<90)return;
    lastPickup.set(scene,now);
  }
  if(volume>0&&scene.cache.audio.exists(key))scene.sound.play(key,{volume,rate:kind==='hit'?.92+Math.random()*.16:kind==='step'?.96+Math.random()*.08:1});
}

export function entryMessageId(messages:readonly {id:number}[]) {
  return Math.max(0,...messages.map(message=>Number(message.id)));
}
export function messagesAfterEntry<T extends {id:number}>(messages:readonly T[],afterId:number):T[] {
  return messages.filter(message=>Number(message.id)>afterId);
}

/** A canvas-scoped CSS cursor wins over Phaser's built-in hand pointer. */
export function installGamePresentation(game:Phaser.Game,audio?:TownAudioSettings) {
  if(!game.canvas){game.events.once('ready',()=>installGamePresentation(game,audio));return;}
  if(audio)game.registry.set('onlineAudio',audio);
  if(game.registry.get('gamePresentationInstalled'))return;
  game.registry.set('gamePresentationInstalled',true);
  document.body.classList.add('zero-unified-modals');
  const stopModalMotion=installDomModalMotion();game.events.once('destroy',()=>{stopModalMotion();document.body.classList.remove('zero-unified-modals');});
  const canvas=game.canvas;
  const preload=canvas.ownerDocument.createElement('link');preload.rel='preload';preload.as='image';preload.href=new URL('assets/new-world/throne-wide-v1.webp',canvas.ownerDocument.baseURI).href;canvas.ownerDocument.head.append(preload);
  canvas.classList.add('chari-game-cursor');
  const update=()=>{
    let cursor='arrow';
    const town=game.scene.keys.OnlineTownScene as any;
    const solo=game.scene.keys.GameScene as any;
    const scene=town?.sys.isActive()?town:solo?.sys.isActive()?solo:undefined;
    if(scene){
      const pointer=scene.input.activePointer,hud=scene===town?scene.hud:game.scene.keys.UIScene;
      if(hud?.overlayMode==='none'&&pointer.x>=MAP_X&&pointer.x<MAP_X+MAP_W&&pointer.y>=MAP_Y&&pointer.y<MAP_Y+MAP_H&&!hud?.isSkillPointer?.(pointer.x,pointer.y)){
        const point=scene.cameras.main.getWorldPoint(pointer.x,pointer.y),size=scene===town?TOWN_TILE:32;
        const x=Math.floor(point.x/size),y=Math.floor(point.y/size);
        const npc=scene===town&&!scene.inDungeon&&!scene.inHouse?(scene.hoverInteraction??interactionAt(x,y)):undefined;
        if(scene.inInn&&scene.innInteractionAt(x,y))cursor=scene.innInteractionAt(x,y)==='patron'?'talk':'interact';else if(scene.hoverHousing)cursor='interact';else if(scene.inDungeon&&scene.adventureHover)cursor='interact';else if(npc&&canInteract(scene.player,npc))cursor=npc.cursor;
        else if(scene===town&&scene.skillArmed)cursor='skill';
        else if(scene===town?(scene.inDungeon?!!scene.enemyAt(x,y):x===TRAINING_TARGET.x&&y===TRAINING_TARGET.y):!!scene.enemyAt?.(x,y))cursor='attack';
      }
    }
    if(canvas.dataset.gameCursor!==cursor)canvas.dataset.gameCursor=cursor;
  };
  game.events.on('poststep',update);
  game.events.once('destroy',()=>game.events.off('poststep',update));
  update();
}
