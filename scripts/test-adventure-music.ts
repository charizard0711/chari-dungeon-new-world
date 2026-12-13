import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import {adventureBgm} from '../src/online/adventure/music';
import {BGM_DEFS,FILE_BGM_NAMES,FLOOR_BGM_NAMES} from '../src/audio/config';
import {ADVENTURE_MONSTERS} from '../src/online/adventure/layout';
import {MAGMA_FLOOR} from '../src/online/adventure/magmaLayout';
import {STORM_FLOOR} from '../src/online/adventure/stormLayout';
import {DARK_FLOOR} from '../src/online/adventure/darkLayout';
import {SAKURA_FLOOR} from '../src/online/adventure/sakuraLayout';
import {elementalFloor} from '../src/online/adventure/elementalLayout';
import type {AdventureState} from '../src/online/adventure/types';

const floorBoss=ADVENTURE_MONSTERS.find(e=>e.boss)!;
const state={inside:true,status:'active',floor:1,x:10,y:29,snapshot:{enemies:structuredClone(ADVENTURE_MONSTERS),stairs:false}} as unknown as AdventureState;
assert.equal(adventureBgm(null),'title');
assert.equal(adventureBgm(state),'floor01');
state.x=73;state.y=10;assert.equal(adventureBgm(state),'floor01','key guardian is not the floor boss');
state.x=floorBoss.x;state.y=floorBoss.y;assert.equal(adventureBgm(state),'boss','enter floor boss room');
state.snapshot.enemies.find(e=>e.boss)!.hp=0;
assert.equal(adventureBgm(state),'floor01','another player killing the boss restores exploration music');
state.snapshot.enemies.find(e=>e.boss)!.hp=480;
state.x=93;state.y=28;assert.equal(adventureBgm(state),'floor01','leaving boss room restores exploration music');
state.x=floorBoss.x;state.y=floorBoss.y;state.snapshot.stairs=true;assert.equal(adventureBgm(state),'floor01');
state.inside=false;assert.equal(adventureBgm(state),'title');
const snow={inside:true,status:'active',floor:2,x:35,y:65,snapshot:{enemies:[],bossEncounter:{phase:'waiting',at:0}}} as unknown as AdventureState;
assert.equal(adventureBgm(snow),'snowExplore');
snow.x=35;snow.y=18;
assert.equal(adventureBgm(snow),'snowExplore','waiting at the boss panel keeps the exploration theme');
snow.snapshot.bossEncounter!.phase='opening';
assert.equal(adventureBgm(snow),'snowBoss');
snow.snapshot.bossEncounter!.phase='battle';
assert.equal(adventureBgm(snow),'snowBoss');
snow.y=65;
assert.equal(adventureBgm(snow),'snowExplore','an active boss elsewhere does not change the music');
snow.y=18;snow.snapshot.bossEncounter!.phase='cleared';
assert.equal(adventureBgm(snow),'snowExplore','clearing the boss restores the snow theme');
const magma={inside:true,status:'active',floor:3,...MAGMA_FLOOR.spawn,snapshot:{enemies:[],bossEncounter:{phase:'waiting',at:0}}} as unknown as AdventureState;
assert.equal(adventureBgm(magma),'magmaExplore');
Object.assign(magma,MAGMA_FLOOR.bossPad);
assert.equal(adventureBgm(magma),'magmaExplore','waiting at the dragon panel keeps the exploration theme');
magma.snapshot.bossEncounter!.phase='opening';
assert.equal(adventureBgm(magma),'magmaBoss');
magma.snapshot.bossEncounter!.phase='battle';
assert.equal(adventureBgm(magma),'magmaBoss');
Object.assign(magma,MAGMA_FLOOR.spawn);
assert.equal(adventureBgm(magma),'magmaExplore','an active dragon elsewhere on the floor does not change the music');
Object.assign(magma,MAGMA_FLOOR.bossPad);
magma.snapshot.bossEncounter!.phase='cleared';
assert.equal(adventureBgm(magma),'magmaExplore','clearing the dragon restores the exploration theme');
assert.equal(BGM_DEFS.magmaExplore.path,'assets/audio/floor03-ashlight-suno-v1.mp3');
assert.equal(BGM_DEFS.magmaBoss.path,'assets/audio/floor03-ignion-suno-v1.mp3');
assert.ok(FILE_BGM_NAMES.includes('magmaExplore')&&FILE_BGM_NAMES.includes('magmaBoss'));
const storm={inside:true,status:'active',floor:4,...STORM_FLOOR.spawn,snapshot:{enemies:[],bossEncounter:{phase:'waiting',at:0}}} as unknown as AdventureState;
assert.equal(adventureBgm(storm),'stormExplore');
Object.assign(storm,STORM_FLOOR.bossPad);
assert.equal(adventureBgm(storm),'stormExplore','waiting at the thunderbird panel keeps the exploration theme');
storm.snapshot.bossEncounter!.phase='opening';
assert.equal(adventureBgm(storm),'stormBoss');
storm.snapshot.bossEncounter!.phase='battle';
assert.equal(adventureBgm(storm),'stormBoss');
Object.assign(storm,STORM_FLOOR.spawn);
assert.equal(adventureBgm(storm),'stormExplore','the storm boss music is limited to the local arena');
Object.assign(storm,STORM_FLOOR.bossPad);
storm.snapshot.bossEncounter!.phase='cleared';
assert.equal(adventureBgm(storm),'stormExplore','clearing the thunderbird restores the exploration theme');
storm.inside=false;
assert.equal(adventureBgm(storm),'title','returning from floor four restores the title theme');
assert.equal(BGM_DEFS.stormExplore.path,'assets/audio/floor04-skybridge-suno-v1.mp3');
assert.equal(BGM_DEFS.stormBoss.path,'assets/audio/floor04-volgar-suno-v1.mp3');
assert.ok(FILE_BGM_NAMES.includes('stormExplore')&&FILE_BGM_NAMES.includes('stormBoss'));
const dark={inside:true,status:'active',floor:5,...DARK_FLOOR.spawn,snapshot:{enemies:[],bossEncounter:{phase:'waiting',at:0}}} as unknown as AdventureState;
assert.equal(adventureBgm(dark),'darkExplore');
Object.assign(dark,DARK_FLOOR.bossPad);
assert.equal(adventureBgm(dark),'darkExplore');
dark.snapshot.bossEncounter!.phase='opening';
assert.equal(adventureBgm(dark),'darkBoss');
dark.snapshot.bossEncounter!.phase='battle';
assert.equal(adventureBgm(dark),'darkBoss');
Object.assign(dark,DARK_FLOOR.spawn);
assert.equal(adventureBgm(dark),'darkExplore','a battle elsewhere does not change the floor theme');
dark.snapshot.bossEncounter!.phase='cleared';
Object.assign(dark,DARK_FLOOR.bossPad);
assert.equal(adventureBgm(dark),'darkExplore');
dark.inside=false;
assert.equal(adventureBgm(dark),'title','returning from floor five restores the title theme');
assert.equal(BGM_DEFS.darkExplore.path,'assets/audio/floor05-mausoleum-suno-v1.mp3');
assert.equal(BGM_DEFS.darkBoss.path,'assets/audio/floor05-dark-lord-suno-v1.mp3');
assert.ok(FILE_BGM_NAMES.includes('darkExplore')&&FILE_BGM_NAMES.includes('darkBoss'));
for(const [floor,explore,boss,fieldTrack,bossTrack] of [
  [6,'sakuraExplore','sakuraBoss','sakura','oboro'],
  [7,'windExplore','windBoss','wind','verga'],
  [8,'lightExplore','lightBoss','light','luxia'],
  [9,'waterExplore','waterBoss','water','nereus'],
  [10,'twinExplore','twinBoss','twin','ignivel'],
  [11,'sporeExplore','sporeBoss','spore','miseria'],
  [12,'sandExplore','sandBoss','sand','kairos'],
  [13,'wreckExplore','wreckBoss','wreck','morgan'],
  [14,'gearExplore','gearBoss','gear','gerhardt'],
  [15,'tempestExplore','tempestBoss','tempest','twins'],
  [16,'rootExplore','rootBoss','root','elda'],
  [17,'roseExplore','roseBoss','rose','valeris'],
  [18,'mirrorExplore','mirrorBoss','mirror','rifrea'],
  [19,'riftExplore','riftBoss','rift','void'],
  [20,'scalesExplore','scalesBoss','scales','justia'],
  [21,'steamExplore','steamBoss','steam','salamandra'],
  [22,'auroraExplore','auroraBoss','aurora','skoll'],
  [23,'torrentExplore','torrentBoss','torrent','raiju'],
  [24,'cinderExplore','cinderBoss','cinder','garuda'],
  [25,'chimeExplore','chimeBoss','chime','seraph'],
  [26,'abyssExplore','abyssBoss','abyss','kraken'],
  [27,'solarExplore','solarBoss','solar','sol'],
  [28,'blizzardExplore','blizzardBoss','blizzard','hresvelgr'],
  [29,'umbraExplore','umbraBoss','umbra','vlad'],
  [30,'prismExplore','prismBoss','prism','iris']
] as const){
 const plan=floor===6?SAKURA_FLOOR:elementalFloor(floor);
 const encounter={phase:'waiting',at:0};
 const player={inside:true,status:'active',floor,...plan.spawn,snapshot:{enemies:[],bossEncounter:encounter}} as unknown as AdventureState;
 assert.equal(adventureBgm(player),explore,`F${floor} arrival`);
 Object.assign(player,plan.bossPad);
 assert.equal(adventureBgm(player),explore,'waiting on the panel');
 for(const phase of ['opening','battle']){
  encounter.phase=phase;
  assert.equal(adventureBgm(player),boss,'boss intro and battle use one track');
  Object.assign(player,plan.spawn);
  assert.equal(adventureBgm(player),explore,'a fight elsewhere on the floor is silent here');
  Object.assign(player,plan.bossPad);
 }
 encounter.phase='cleared';
 assert.equal(adventureBgm(player),explore,'the field music resumes after victory');
 player.inside=false;
 assert.equal(adventureBgm(player),'title','return to town');
 const prefix='assets/audio/floor'+String(floor).padStart(2,'0')+'-';
 const suffix=floor<=8?'-suno-v1.mp3':'-v1.mp3';
 assert.equal(BGM_DEFS[explore].path,prefix+fieldTrack+suffix);
 assert.equal(BGM_DEFS[boss].path,prefix+bossTrack+suffix);
 for(const name of [explore,boss]){
  assert.ok(FLOOR_BGM_NAMES.includes(name)&&FILE_BGM_NAMES.includes(name));
  assert.equal(BGM_DEFS[name].loop,true);
 }
}
const tracks=['boss','floor01',...FLOOR_BGM_NAMES] as const;
assert.equal(new Set(tracks.map(name=>BGM_DEFS[name].key)).size,60,'60 distinct floor cache entries');
assert.equal(new Set(tracks.map(name=>BGM_DEFS[name].path)).size,60,'60 distinct floor tracks');
assert.equal(tracks.length,60,'floor tracks are registered only once');
const recordings=new Set<string>();
for(const name of tracks){
 const asset=fs.readFileSync('public/'+BGM_DEFS[name].path);
 const digest=createHash('sha256').update(asset).digest('hex');
 assert.ok(!recordings.has(digest),name+' must not repackage a previous floor recording');
 recordings.add(digest);
 assert.ok(asset.length>1_000_000,`${name} selected audio is packaged`);
 assert.ok(asset.subarray(0,3).toString()==='ID3'||asset[0]===0xff,`${name} MP3 header`);
}
console.log('PASS: town and floors 1–30 music routing, local boss phases, clear and return music; packaged MP3. No audio played.');
