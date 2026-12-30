import type Phaser from 'phaser';
import {summit as summitSpecs} from './arcThemes';
import {prismElements,prismElement} from './deepSpecial';
import {actionSoundVolume} from '../actionAudio';

type Cue='gel'|'brush'|'skitter'|'bat'|'raven'|'fang'|'beast'|'stone'|'blade'|'frost'|'flame'|'thunder'|'shade'|'pulse'|'hit'|'split';
type Profile=readonly [cue:Cue,rate?:number];
type Tile={x:number;y:number};
type Attacker=Tile&{key:string;attackBeat?:number};
const PATH='assets/online/se-v1/mob-attack-audio/';
const key=(name:Cue)=>'online-mob-attack-'+name;
const profiles: Record<string,Profile>[]=[
 {m_jelly:['gel'],m_moss:['blade',1.12],m_mush:['brush',1.15],m_bat:['bat'],m_spider:['skitter'],
  m_ghost:['shade',1.14],m_wisp:['pulse'],m_guard:['blade',.82],m_golem:['stone'],boss_vesper:['blade',.69],
  vesper_retainer:['blade',.88]},
 {snow_wolf:['fang'],snow_raven:['raven'],snow_hare:['skitter',1.29],snow_golem:['stone',1.12],
  snow_bear:['beast',1.13],snow_behemoth:['beast',.86],snow_glacio:['beast',.86],snow_retainer:['frost',.96],
  snow_healer:['frost',1.18]},
 {magma_bat:['bat',.84],magma_salamander:['flame',1.12],magma_golem:['stone',.85],
  magma_sentinel:['blade',.82],magma_dragon:['flame',.76]},
 {storm_wisp:['thunder',1.18],storm_hound:['fang',1.09],storm_golem:['stone',1.01],
  storm_conductor:['pulse',.83],storm_roc:['thunder',.78]},
 {dark_wraith:['shade'],dark_hound:['fang',.76],dark_knight:['blade',.91],
  dark_warden:['blade',.77],dark_lord:['blade',.65]},
 {sakura_fox:['fang',1.22],sakura_lantern:['shade',1.18],sakura_samurai:['blade',.93],sakura_oboro:['beast',.79]},
 {wind_fox:['brush',1.25],wind_guard:['raven',.93],wind_verga:['beast',.88]},
 {light_eye:['pulse',1.3],light_knight:['blade',1.12],light_luxia:['pulse',.79]},
 {water_crab:['skitter',.86],water_jelly:['gel',1.18],water_nereus:['pulse',.62]},
 {twin_lizard:['flame',1.1],twin_ram:['frost',1.03],twin_ignivel:['flame',.71]},
 {spore_cap:['brush',.88],spore_moth:['bat',1.24],spore_miseria:['brush',.72]},
 {sand_scarab:['skitter',.93],sand_guard:['stone',1.06],sand_kairos:['stone',.73]},
 {wreck_wisp:['shade',1.12],wreck_sailor:['blade',.9],wreck_morgan:['shade',.77]},
 {gear_drone:['skitter',1.15],gear_soldier:['blade',.91],gear_gerhardt:['stone',.68]},
 {tempest_fox:['brush',1.17],tempest_ram:['thunder',1.13],tempest_twins:['beast',.73]},
 {root_bird:['raven',1.15],root_golem:['stone',.92],root_elda:['brush',.72]},
 {rose_bat:['bat',.94],rose_knight:['blade',.9],rose_valeris:['shade',.81]},
 {mirror_jelly:['gel',1.17],mirror_sentinel:['blade',1.14],mirror_rifrea:['frost',.85]},
 {rift_spark:['thunder',1.12],rift_knight:['blade',.89],rift_void:['split',.84]},
 {scales_eye:['pulse',1.29],scales_guard:['shade',.97],scales_justia:['pulse',.68]},
 {steam_newt:['flame',1.22],steam_crab:['skitter',.78],steam_salamandra:['flame',.68]},
 {aurora_owl:['raven',1.06],aurora_bear:['beast',.92],aurora_skoll:['frost',.81]},
 {torrent_eel:['thunder',1.23],torrent_kappa:['brush',.91],torrent_raiju:['thunder',.73]},
 {cinder_hawk:['raven',1.2],cinder_lion:['flame',.91],cinder_garuda:['brush',.72]},
 {chime_bell:['pulse',1.34],chime_armor:['frost',.95],chime_seraph:['pulse',.76]},
 {abyss_angler:['fang',.94],abyss_siren:['gel',1.11],abyss_kraken:['shade',.67]},
 {solar_scarab:['skitter',1.04],solar_priest:['flame',1.05],solar_sol:['beast',.74]},
 {blizzard_hare:['skitter',1.33],blizzard_yak:['beast',.96],blizzard_hresvelgr:['frost',.74]},
 {umbra_imp:['thunder',1.15],umbra_knight:['blade',.86],umbra_vlad:['split',.71]},
 {prism_whelp:['pulse',1.11],prism_sentinel:['blade',.93],prism_iris:['beast',.67]},
];
for(const s of summitSpecs.slice(10)) profiles.push({
 [s.scout]:[prismElement(s.element).cue,1.1],
 [s.guard]:[prismElement(s.secondary).cue,.86],
 [s.boss]:[prismElement(s.element).cue,.71]
});
const byEnemy=new Map(profiles.flatMap(list=>Object.entries(list)));
export const mobAttackProfile=(enemyKey:string):Profile=>byEnemy.get(enemyKey)??['blade'];

export function preloadMobAttackAudio(scene:Phaser.Scene,floor:number){
 const list=profiles[floor-1];
 if(!list||scene.game.config.audio.noAudio)return;
 const cues=new Set<Cue>(['hit','blade',...Object.values(list).map(([cue])=>cue)]);
 const summit=summitSpecs[floor-21];
 if(summit){
  // Only the final encounter can channel every element on the same floor.
  if(floor===30)for(const e of prismElements)cues.add(e.cue);
  else {cues.add(prismElement(summit.element).cue);cues.add(prismElement(summit.secondary).cue);}
 }
 if(floor===5)cues.add('split');
 if(floor>=7){
  cues.add('pulse');
  if(!scene.cache.audio.exists('elemental_rage'))scene.load.audio('elemental_rage','assets/online/se-v1/elemental-rage.wav');
 }
 if(floor===6){cues.add('stone');cues.add('pulse');}
 for(const cue of cues){
  if(!scene.cache.audio.exists(key(cue)))scene.load.audio(key(cue),PATH+cue+'.wav');
 }
}

export function playDarkKingSplitAudio(scene:Phaser.Scene){
 const volume=actionSoundVolume(scene);
 if(volume>0&&scene.cache.audio.exists(key('split')))scene.sound.play(key('split'),{volume:volume*.92});
}

const distance=(a:Tile,b:Tile)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const MAX_SOUNDS=5;

/** One short cue per confirmed strike, audible only around the current camera's players. */
export function mountMobAttackAudio(scene:Phaser.Scene){
 const sounds=new Set<Phaser.Sound.BaseSound>();
 const lastCueAt=new Map<Cue,number>();
 let lastAttackAt=-Infinity;
 const play=(cue:Cue,volume:number,rate:number,pan:number)=>{
  if(volume<=0||sounds.size>=MAX_SOUNDS||!scene.cache.audio.exists(key(cue)))return false;
  const sound=scene.sound.add(key(cue),{volume:Math.min(1,volume),rate,pan});
  sounds.add(sound);
  const retire=()=>{if(sounds.delete(sound))sound.destroy();};
  sound.once('complete',retire);
  if(!sound.play()){retire();return false;}
  lastCueAt.set(cue,scene.time.now);
  return true;
 };
 return{
  attack(enemy:Attacker,listener:Tile,target?:Tile){
   const range=Math.min(distance(enemy,listener),target?distance(target,listener)+2:Infinity);
   if(range>10)return;
   const [cue,baseRate=1]=mobAttackProfile(enemy.key);
   const time=scene.time.now;
   if(time-lastAttackAt<65||time-(lastCueAt.get(cue)??-Infinity)<160)return;
   const volume=actionSoundVolume(scene)*.86/(1+range*.12);
   const rate=baseRate*(1+(((enemy.attackBeat??0)%5)-2)*.018);
   const pan=Math.max(-.48,Math.min(.48,(enemy.x-listener.x)*.075));
   if(play(cue,volume,rate,pan))lastAttackAt=time;
  },
  playerHit(heavy:boolean){
   if(scene.time.now-(lastCueAt.get('hit')??-Infinity)<135)return;
   play('hit',actionSoundVolume(scene)*(heavy?.94:.78),heavy?.78:1.04,0);
  },
  destroy(){
   for(const sound of sounds)sound.destroy();
   sounds.clear();
  },
 };
}
