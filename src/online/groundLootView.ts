import type Phaser from 'phaser';
import { requestEquipmentArt } from '../lazyEquipmentArt';
import { baseEquipmentKey } from '../equipmentVariants';
import { spiritEggElement } from './spiritEggs';
import { inStage } from './adventure/stage';
import { groundDropAvailable, groundLootPose } from './groundLoot';
import { drawSmallGlints } from './smallGlints';
import { TOWN_TILE } from './townLayout';
import type { GroundItem } from './worldApi';

const EMPTY_DROPS: readonly GroundItem[] = [];
const BUFFER = TOWN_TILE * 2;
const ANIMATION_MARGIN = 24;

interface DropDisplay {
  item: GroundItem;
  icon: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Ellipse;
  glints: Phaser.GameObjects.Graphics;
  phase: number;
  size: number;
  starred: boolean;
  texture: string;
}

export function mountGroundLootView(
  scene: Phaser.Scene,
  textureFor: (item: GroundItem) => string,
  onSelect: (item: GroundItem, pointer: Phaser.Input.Pointer, event: Phaser.Types.Input.EventData) => void,
) {
  const displays = new Map<string, DropDisplay>();
  let previousDrops: readonly GroundItem[] | undefined;
  let previousStage: boolean | undefined;
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  let refreshTextures = false;

  function updateTexture(display: DropDisplay) {
    const texture = textureFor(display.item);
    display.texture = texture;
    requestEquipmentArt(texture);
    const loaded = scene.textures.exists(texture) ? texture : 'ui_nav_inventory';
    if (display.icon.texture.key !== loaded) {
      display.icon.setTexture(loaded).setDisplaySize(display.size, display.size);
    }
  }

  function add(item: GroundItem, time: number) {
    const phase = [...item.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0) % 6283 / 1000;
    const egg = spiritEggElement(item.kind) !== undefined;
    const size = egg ? 36 : 30;
    const pose = groundLootPose(item.x, item.y, time, phase);
    const glow = scene.add.ellipse(pose.x, (item.y + .5) * TOWN_TILE + 4, size, 9, egg ? 0xe7a6ff : 0x9de1c0, .16)
      .setDepth(item.y + .4);
    const icon = scene.add.image(pose.x, pose.y, 'ui_nav_inventory').setDisplaySize(size, size)
      .setDepth(item.y + .5).setName('online-ground-drop').setData('dropId', item.id).setInteractive({useHandCursor:true});
    const glints = scene.add.graphics().setDepth(item.y + .6);
    const display: DropDisplay = {item, icon, glow, glints, phase, size, starred: egg || item.kind.startsWith('star_'), texture: ''};
    icon.on('pointerdown', (pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      onSelect(display.item, pointer, event);
    });
    displays.set(item.id, display);
    updateTexture(display);
  }

  function remove(id: string, display: DropDisplay) {
    display.icon.destroy();
    display.glow.destroy();
    display.glints.destroy();
    displays.delete(id);
  }

  function artReady(key: string) {
    for (const display of displays.values()) {
      const {kind} = display.item;
      const base = baseEquipmentKey(kind);
      if (key === display.texture || key === kind || key === base ||
          key === 'icon_' + kind || key === 'icon_' + base) {
        refreshTextures = true;
        break;
      }
    }
  }

  scene.textures.on('addtexture', artReady);
  return {
    update(time: number, serverNow: number, drops = EMPTY_DROPS, stage?: boolean) {
      const view = scene.cameras.main.worldView;
      if (!view.width || !view.height) return;
      const minX = Math.floor((view.left - BUFFER) / TOWN_TILE);
      const maxX = Math.floor((view.right + BUFFER) / TOWN_TILE);
      const minY = Math.floor((view.top - BUFFER) / TOWN_TILE);
      const maxY = Math.floor((view.bottom + BUFFER) / TOWN_TILE);
      if (drops !== previousDrops || stage !== previousStage ||
          minX !== left || maxX !== right || minY !== top || maxY !== bottom) {
        previousDrops = drops;
        previousStage = stage;
        left = minX; right = maxX; top = minY; bottom = maxY;
        const nearby = new Set<string>();
        for (const item of drops) {
          if (item.x < left || item.x > right || item.y < top || item.y > bottom ||
              (stage !== undefined && !inStage(stage, item.x, item.y)) ||
              !groundDropAvailable(item, serverNow)) continue;
          nearby.add(item.id);
          const existing = displays.get(item.id);
          if (existing && existing.item.x === item.x && existing.item.y === item.y && existing.item.kind === item.kind) {
            existing.item = item;
          } else {
            if (existing) remove(item.id, existing);
            add(item, time);
          }
        }
        for (const [id, display] of displays) {
          if (!nearby.has(id)) remove(id, display);
        }
      }
      const updateArt = refreshTextures;
      refreshTextures = false;
      for (const display of displays.values()) {
        if (!groundDropAvailable(display.item, serverNow)) {
          remove(display.item.id, display);
          continue;
        }
        if (updateArt) updateTexture(display);
        const {x,y} = display.item;
        const cx = (x + .5) * TOWN_TILE, cy = (y + .5) * TOWN_TILE;
        const visible = cx >= view.left - ANIMATION_MARGIN && cx <= view.right + ANIMATION_MARGIN &&
          cy >= view.top - ANIMATION_MARGIN && cy <= view.bottom + ANIMATION_MARGIN;
        if (display.icon.visible !== visible) {
          display.icon.setVisible(visible);
          display.glow.setVisible(visible);
          display.glints.setVisible(visible);
        }
        if (!visible) continue;
        const pose = groundLootPose(x, y, time, display.phase);
        display.icon.setPosition(pose.x, pose.y).setAngle(pose.angle);
        display.glow.setAlpha(.16 + pose.pulse * .06).setScale(.9 + pose.pulse * .08);
        display.glints.clear();
        drawSmallGlints(display.glints, pose.x, pose.y, time, display.phase, display.starred ? 8 : 3, 17,
          display.starred ? .75 : .45, display.starred ? 0xffe6a0 : 0xd4f1e4);
      }
    },
    destroy() {
      scene.textures.off('addtexture', artReady);
      for (const [id, display] of displays) remove(id, display);
      previousDrops = undefined;
    },
  };
}
