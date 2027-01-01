import {preloadCardinalMobs} from './adventure/mobCardinalArt';
import {preloadWaystation} from './adventure/waystationArt';
import {preloadArcBurst} from './adventure/arcBurst';
import {preloadRamilEffects} from './adventure/ramilAudio';
import {preloadRamilVoices} from './adventure/ramilVoices';
import catalog from './furnishings.json';
import {fixedDecor} from './houseDecor';
import type Phaser from 'phaser';
import {preloadBossCinematic, preloadBossStairsArt, preloadFracturedFloor} from './adventure/bossCinematic';
import {preloadBossDefeat,preloadBossDefeatSound} from './adventure/bossDefeat';
import {preloadCoveredSiding} from './adventure/coveredSiding';
import {preloadDeepRailArt} from './adventure/deepRailArt';
import {preloadDarkArt} from './adventure/darkArt';
import {preloadDarkCombat} from './adventure/darkCombat';
import {preloadElementalArt} from './adventure/elementalArt';
import {preloadElementalMotion} from './adventure/elementalMotion';
import {ELEMENTAL_FLOORS,isElementalFloor} from './adventure/elementalLayout';
import {preloadSakuraArt} from './adventure/sakuraArt';
import {preloadSakuraMotion} from './adventure/sakuraMotion';
import {preloadEffectPanels} from './adventure/effectPanels';
import {preloadMagmaArt} from './adventure/magmaArt';
import {preloadMagmaCombat} from './adventure/magmaCombat';
import {RAIL_AUDIO} from './adventure/railAudio';
import {preloadSnowArt} from './adventure/snowArt';
import {bossStage} from './adventure/stage';
import {SIDE_EVENT_ASSETS} from './adventure/sideEventArt';
import {SURVEYOR_FRAME_SIZE, SURVEYOR_TEXTURE} from './adventure/surveyor';
import {preloadStormArt} from './adventure/stormArt';
import {preloadStormCombat} from './adventure/stormCombat';
import {preloadBossStartPanel, preloadFloorMechanisms} from './adventure/triggerPanels';
import {preloadVesperArenaArt} from './adventure/vesperArenaArt';
import {preloadVesper, preloadVesperMotion} from './adventure/vesperArt';
import {WALL_MATERIAL_KEY, WALL_MATERIAL_PATH} from './adventure/wallMasonry';
import {preloadGarden} from './gardenRenderer';
import {preloadInn} from './inn';
import type {WorldState} from './worldApi';

type AssetGroup = {
  preload: (scene: Phaser.Scene) => void;
  generated?: readonly string[];
};

const town: AssetGroup = {
  preload(scene) {
    preloadGarden(scene);
    for (const direction of ['north', 'east', 'south', 'west']) {
      scene.load.spritesheet('housing_' + direction, `assets/online/housing-v1/${direction}.webp`,
        {frameWidth: 512, frameHeight: 512});
    }
    scene.load.image('housing_booth', 'assets/online/moonlit-npcs/housing_booth.webp');
    scene.load.image('online_warehouse_open', 'assets/online/warehouse-v1/warehouse.webp');
    scene.load.image('online_gacha_machine', 'assets/online/gacha-v3.png');
    scene.load.spritesheet('online_town_props', 'assets/online/town-props-v2.png', {frameWidth: 512, frameHeight: 512});
    scene.load.image('online_training_barrel', 'assets/online/training-barrel-v1.png');
    scene.load.image('online_town_fountain', 'assets/terrain/objects/healing-fountain-pixel.png');
  },
  generated: [
    'shopkeeper-idle-estate', 'shopkeeper-idle-barber',
    'shopkeeper-idle-lottery', 'shopkeeper-idle-housing_booth',
  ],
};

const house: AssetGroup = {
  preload(scene) {
    for (const key of [...fixedDecor,...catalog.map(f=>f.key)]) {
      scene.load.image('home-'+key, 'assets/online/housing-v3/'+key+'.webp');
    }
  },
};

const rooms: Record<number,AssetGroup> = Object.fromEntries([1,5,9].map(tier=>[tier,{
  preload(scene: Phaser.Scene) { scene.load.image('room-'+tier, 'assets/online/housing-v3/room-'+tier+'.webp'); }
}]));
const dungeon: AssetGroup = {
  preload(scene) {
    // All five floors render boss stairs from the same texture.
    preloadBossStairsArt(scene);
    preloadBossStartPanel(scene);
    scene.load.image(WALL_MATERIAL_KEY, WALL_MATERIAL_PATH);
    preloadEffectPanels(scene);
    for (const [key,path] of Object.entries(SIDE_EVENT_ASSETS)) scene.load.image(key,path);
    scene.load.spritesheet('adventure_detail_v2', 'assets/online/adventure-v2/props.webp', {frameWidth: 256, frameHeight: 256});
    for (const key of ['common', 'common-open', 'rare', 'rare-open']) {
      scene.load.image(`online_chest_${key}`, `assets/online/maze-v1/${key}.png`);
    }
    scene.load.image('online_chest_diamond', 'assets/treasury/diamond-chest.png');
    scene.load.image('online_chest_diamond_open', 'assets/treasury/diamond-chest-open.png');
  },
  generated: ['speed_panel'],
};

const railway: AssetGroup = {
  preload(scene) {
    for (const [name, path] of Object.entries(RAIL_AUDIO)) scene.load.audio('rail_' + name, path);
    scene.load.image('rail_gate_v5', 'assets/online/gate-v5/gates.png');
    scene.load.image('maze_rail_directions', 'assets/online/railway-v2/tram-directions.png');
    scene.load.image('maze_rail_atlas', 'assets/online/railway-v1/station-tram.png');
  },
  generated: ['maze_rail_gate', 'maze_rail_tram'],
};

const summerRail: AssetGroup = {
  preload(scene) {
    preloadCoveredSiding(scene, false);
    scene.load.image('station_modules_v4', 'assets/online/railway-v4/modules.png');
  },
  generated: Array.from({length: 6}, (_, frame) => 'rail-connected-' + frame),
};

const winterRail: AssetGroup = {
  preload: scene => preloadCoveredSiding(scene, true),
  generated: Array.from({length: 6}, (_, frame) => 'snow-rail-connected-' + frame),
};

const maze: AssetGroup = {
  preload(scene) {
    scene.load.spritesheet(SURVEYOR_TEXTURE, 'assets/online/dungeon-surveyor-v1.webp',
      {frameWidth: SURVEYOR_FRAME_SIZE, frameHeight: SURVEYOR_FRAME_SIZE});
    for (const name of ['a', 'b', 'c', 'd']) {
      scene.load.spritesheet('adventure_mobs_' + name, `assets/online/exploration-v3/mobs-${name}.webp`,
        {frameWidth: 192, frameHeight: 192});
    }
    scene.load.spritesheet('adventure_bridges_v3', 'assets/online/exploration-v3/bridges.webp', {frameWidth: 512, frameHeight: 512});
    scene.load.spritesheet('adventure_arch_v2', 'assets/online/adventure-v2/architecture.webp', {frameWidth: 256, frameHeight: 256});
    preloadCardinalMobs(scene,1);
    scene.load.spritesheet('adventure_guardians_v2', 'assets/online/adventure-v2/guardians.webp', {frameWidth: 256, frameHeight: 256});
    scene.load.spritesheet('entry-fire','assets/online/sanctuary-v1/fire.webp',{frameWidth:144,frameHeight:192});
    scene.load.spritesheet('entry-camp','assets/online/sanctuary-v1/camp.webp',{frameWidth:256,frameHeight:256});
    scene.load.image('entry-bench','assets/online/town-garden-v2/bench.webp');
    scene.load.image('crystal-pillar','assets/online/sanctuary-v1/pillar.webp');
    for(const unit of ['guard','moss'])scene.load.spritesheet(unit+'-strike','assets/online/sanctuary-v1/'+unit+'.webp',{frameWidth:256,frameHeight:256});
    scene.load.image('store-rock-shape','assets/online/snow-encounter-v2/ice-rock.png');
    scene.load.image('adventure_web', 'assets/online/web-v1/web.png');
    scene.load.image('spirit_ravine','assets/online/maze-v1/spirit-ravine.webp');
    scene.load.spritesheet('ravine_slate','assets/online/maze-v1/ravine-slate.webp',{frameWidth:96,frameHeight:96});
    scene.load.spritesheet('maze_floor', 'assets/online/maze-v1/floors.webp', {frameWidth: 128, frameHeight: 128});
    for (const kind of ['healing', 'silver', 'gold']) {
      scene.load.image('maze_fountain_' + kind, `assets/terrain/objects/${kind}-fountain-pixel.png`);
    }
    if(!scene.game.config.audio.noAudio && !scene.cache.audio.exists('veil_cross'))
      scene.load.audio('veil_cross','assets/online/sanctuary-v1/veil-cross.wav');
    scene.load.audio('maze_motor', 'assets/online/se-v1/maze/motor.wav');
    scene.load.image('scarlet-phoenix','assets/online/sanctuary-v1/phoenix.webp');
    preloadRamilEffects(scene);
    preloadRamilVoices(scene);
    preloadVesper(scene);
    preloadFracturedFloor(scene);
  },
  generated: ['crystal_pit'],
};

const arena: AssetGroup = {
  preload(scene) {
    preloadVesperArenaArt(scene);
    preloadVesperMotion(scene);
    preloadBossCinematic(scene);
  },
};

// The bridge atlas ('snow_props') belongs to both early floors.
const bridge: AssetGroup = {preload: preloadFloorMechanisms};
const defeat: AssetGroup = {preload: scene=>preloadBossDefeat(scene)};
const winterDefeat: AssetGroup = {preload: scene=>preloadBossDefeat(scene,true)};
const snow: AssetGroup = {
  preload: preloadSnowArt,
  generated: ['snow-hearth-flames', 'snow-structure-glow', 'snow-structure-grate'],
};

const magma: AssetGroup = {
  preload(scene) {
    preloadDeepRailArt(scene,3);
    preloadMagmaArt(scene);
    preloadMagmaCombat(scene);
    preloadArcBurst(scene,3);
    preloadWaystation(scene,3);
  },
  generated: ['magma_valve_hit'],
};

const storm: AssetGroup = {
  preload(scene) {
    preloadDeepRailArt(scene,4);
    preloadStormArt(scene);
    preloadStormCombat(scene);
    preloadArcBurst(scene,4);
    preloadWaystation(scene,4);
  },
  generated: ['storm_relay_hit'],
};

const dark: AssetGroup = {
  preload(scene) {
    preloadDeepRailArt(scene,5);
    preloadDarkArt(scene);
    preloadDarkCombat(scene);
    preloadArcBurst(scene,5);
    preloadWaystation(scene,5);
  },
  generated: ['dark_prop_hit', 'dark-rift-glow'],
};

const elemental = ELEMENTAL_FLOORS.map(({floor}):AssetGroup=>({
  preload(scene) {
    preloadDeepRailArt(scene,floor);
    preloadElementalArt(scene,floor);
    preloadElementalMotion(scene,floor);
    preloadArcBurst(scene,floor);
    preloadWaystation(scene,floor);
    preloadBossDefeatSound(scene);
  },
}));
const sakura: AssetGroup = {
  preload(scene) {
    preloadSakuraArt(scene);
    preloadSakuraMotion(scene);
    preloadArcBurst(scene,6);
    preloadWaystation(scene,6);
    preloadBossDefeatSound(scene);
  },
};

const inn: AssetGroup = {preload: preloadInn};

import {preloadSanctuary} from './firstSteps';
const sanctuary:AssetGroup={preload:preloadSanctuary};
function groupsFor(state: WorldState): readonly AssetGroup[] {
  if(state.adventure?.id==='sanctuary')return [sanctuary];
  if (state.house) return state.house.id === 'adventurers-inn' ? [inn] : [house,rooms[state.house.tier]??rooms[1]];
  if (!state.adventure?.inside) return [town];
  if(isElementalFloor(state.adventure.floor))return [dungeon, railway, summerRail, elemental[state.adventure.floor-7]];
  switch (state.adventure.floor) {
    case 2: return [dungeon, railway, winterRail, bridge, winterDefeat, snow];
    case 3: return [dungeon, railway, summerRail, magma];
    case 4: return [dungeon, railway, summerRail, storm];
    case 5: return [dungeon, railway, summerRail, dark];
    case 6: return [dungeon, sakura];
    default: return bossStage(state.adventure)
      ? [dungeon, bridge, maze, defeat, arena]
      : [dungeon, railway, summerRail, bridge, maze];
  }
}

export class MapAssetCache {
  private readonly groups = new Map<AssetGroup, {textures: Set<string>; audio: Set<string>}>();

  preload(scene: Phaser.Scene, state: WorldState) {
    const next = groupsFor(state);
    this.release(scene, next);
    for (const group of next) {
      let assets = this.groups.get(group);
      if (!assets) {
        assets = {textures: new Set(group.generated), audio: new Set()};
        this.groups.set(group, assets);
      }
      const record = (key: string, type: string) => {
        if (type === 'image' || type === 'spritesheet') assets.textures.add(key);
        if (type === 'audio') assets.audio.add(key);
      };
      // These requests belong to this group. Shared HUD assets, effects and BGM use their own lifetimes.
      scene.load.on('addfile', record);
      try {
        group.preload(scene);
      } finally {
        scene.load.off('addfile', record);
      }
    }
  }

  release(scene: Phaser.Scene, keep: readonly AssetGroup[] = []) {
    for (const [group, assets] of this.groups) {
      if (keep.includes(group)) continue;
      for (const key of assets.textures) if (scene.textures.exists(key)) scene.textures.remove(key);
      for (const key of assets.audio) scene.cache.audio.remove(key);
      this.groups.delete(group);
    }
  }
}
