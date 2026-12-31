import {floorBadge} from './adventure/floorLabels';
import type Phaser from 'phaser';
import { darkLordVeiled } from './adventure/darkLordArt';
import { explored, mapFloorColor, mapStationHidden, markPreviewMap } from './adventure/exploration';
import { railNow } from './adventure/railway';
import type { WorldPlayer, WorldState } from './worldApi';

const panel = { x: 1044, y: 47, w: 228, h: 129 };
const field = { x: panel.x + 9, y: panel.y + 23, w: panel.w - 18, h: 84 };
const middle = { x: field.w / 2, y: field.h / 2 };
const legendHeight = 18;
const density = 2;
const textureKey = 'online-mini-map';
const gold = '#ffda85';
const cyan = '#e7b1fa';
const orange = '#ffab70';
const fills = ['#dfc69a', '#785c92', '#945b68'];
const midbossTones = new Set(['#af87dc', '#ba85d7', '#a875cf']);
const bossTones = new Set(['#ce665f', '#c85d64']);
const directions = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

type MiniMapWorld = {
  packet: WorldState;
  worldKind: string;
  inInn: boolean;
  player: Pick<WorldPlayer, 'x' | 'y' | 'dir'>;
  blocked(x: number, y: number): boolean;
};

function drawTerrain(ctx: CanvasRenderingContext2D, world: MiniMapWorld, cell: number) {
  const { player, packet } = world;
  const adventure = packet.adventure?.inside ? packet.adventure : undefined;
  const floor = adventure?.floor ?? 1;
  const halfCols = Math.ceil(middle.x / cell + .5);
  const halfRows = Math.ceil(middle.y / cell + .5);
  const left = player.x - halfCols;
  const top = player.y - halfRows;
  const columns = halfCols * 2 + 1;
  const rows = halfRows * 2 + 1;
  const tiles = new Uint8Array(columns * rows);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const wx = left + x, wy = top + y;
      if (adventure && adventure.id!=='sanctuary' && !explored(adventure.exploration, wx, wy, floor)) continue;
      if (world.blocked(wx, wy)) continue;
      const tone = adventure?.id==='sanctuary'?'':adventure ? mapFloorColor(wx, wy, floor) : '';
      tiles[y * columns + x] = bossTones.has(tone) ? 3 : midbossTones.has(tone) ? 2 : 1;
    }
  }

  const paths = fills.map(() => new Path2D());
  const outline = new Path2D();
  const seams = new Path2D();
  const line = (path: Path2D, x: number, y: number, endX: number, endY: number) => {
    path.moveTo(x, y);
    path.lineTo(endX, endY);
  };
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < columns - 1; x++) {
      const index = y * columns + x;
      const kind = tiles[index];
      if (!kind) continue;
      const sx = middle.x + (x - halfCols - .5) * cell;
      const sy = middle.y + (y - halfRows - .5) * cell;
      const ex = sx + cell, ey = sy + cell;
      paths[kind - 1].rect(sx, sy, cell, cell);
      if (!tiles[index - 1]) line(outline, sx, sy, sx, ey);
      if (!tiles[index - columns]) line(outline, sx, sy, ex, sy);
      line(tiles[index + 1] ? seams : outline, ex, sy, ex, ey);
      line(tiles[index + columns] ? seams : outline, sx, ey, ex, ey);
    }
  }

  const background = ctx.createRadialGradient(middle.x, middle.y, 0, middle.x, middle.y, middle.x);
  background.addColorStop(0, '#1d1a19');
  background.addColorStop(1, '#0d0b0b');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, field.w, field.h);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0b1119c0';
  ctx.stroke(outline);
  paths.forEach((path, index) => {
    ctx.fillStyle = fills[index];
    ctx.fill(path);
  });
  ctx.lineWidth = .5;
  ctx.strokeStyle = '#76501b49';
  ctx.stroke(seams);
  ctx.lineWidth = .8;
  ctx.strokeStyle = '#c4c3c498';
  ctx.stroke(outline);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#7b90945c';
  ctx.strokeRect(.5, .5, field.w - 1, field.h - 1);
}

function marker(ctx: CanvasRenderingContext2D, x: number, y: number, shape: 'self' | 'ally' | 'pin', color: string, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  if (shape === 'self') {
    ctx.moveTo(6, 0); ctx.lineTo(-4, -4.5); ctx.lineTo(-2.5, 0); ctx.lineTo(-4, 4.5);
  } else if (shape === 'ally') {
    ctx.moveTo(0, -3.6); ctx.lineTo(3.6, 0); ctx.lineTo(0, 3.6); ctx.lineTo(-3.6, 0);
  } else {
    ctx.moveTo(-2, 4.5); ctx.lineTo(-2, -4.5); ctx.lineTo(4.5, -3.5); ctx.lineTo(-1, -.5);
    ctx.lineTo(-1, 4.5);
  }
  ctx.closePath();
  ctx.strokeStyle = '#172027';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export function mountMiniMap(scene: Phaser.Scene, openMap: () => void) {
  const texture = scene.textures.createCanvas(textureKey, field.w * density, (field.h + legendHeight) * density)!;
  scene.add.image(field.x, field.y, textureKey).setOrigin(0).setScale(1 / density).setName('mini-map');
  scene.events.once('shutdown', () => scene.textures.remove(textureKey));
  const ctx = texture.context;
  ctx.scale(density, density);
  const terrain = document.createElement('canvas');
  terrain.width = field.w * density;
  terrain.height = field.h * density;
  const terrainCtx = terrain.getContext('2d')!;
  terrainCtx.scale(density, density);

  const chrome = scene.add.graphics();
  const expandX = panel.x + panel.w - 26;
  const expandY = panel.y + 4;
  chrome.lineStyle(1, 0xa9b9c4, .55).strokeRoundedRect(expandX, expandY, 17, 15, 3);
  chrome.lineStyle(1, 0xc9d6db, .95).strokePoints([
    { x: expandX + 5, y: expandY + 7 }, { x: expandX + 5, y: expandY + 4 }, { x: expandX + 8, y: expandY + 4 },
  ]).strokePoints([
    { x: expandX + 9, y: expandY + 11 }, { x: expandX + 12, y: expandY + 11 }, { x: expandX + 12, y: expandY + 8 },
  ]);
  const floorPill = scene.add.graphics();
  floorPill.fillStyle(0xb49b60, .12).fillRoundedRect(expandX - 29, expandY, 24, 15, 3);
  floorPill.lineStyle(1, 0x9d885d, .65).strokeRoundedRect(expandX - 29, expandY, 24, 15, 3);
  floorPill.setVisible(false);
  const floorLabel = scene.add.text(expandX - 17, expandY + 7.5, '', { fontFamily: 'Meiryo', fontSize: '10px', color: '#efdebe' }).setOrigin(.5);

  let zoom = 1;
  let nextDraw = 0;
  let terrainKey = '';
  let markersKey = '';
  scene.add.zone(panel.x, panel.y, panel.w, panel.h).setName('mini-map-controls').setOrigin(0)
    .setInteractive({ useHandCursor: true })
    .on('pointerdown', openMap)
    .on('wheel', (_pointer: Phaser.Input.Pointer, _dx: number, dy: number) => {
      zoom = Math.max(.75, Math.min(3, zoom * (dy < 0 ? 1.2 : 1 / 1.2)));
      nextDraw = 0;
    });

  return {
    update(time: number, world: MiniMapWorld) {
      if (time < nextDraw) return;
      nextDraw = time + 200;
      markPreviewMap(world);
      const { player, packet } = world;
      const adventure = packet.adventure?.inside ? packet.adventure : undefined;
      const floor = adventure?.floor ?? 1;
      const snapshot = adventure?.snapshot;
      const selfId = packet.active?.id;
      const cell = 5 * zoom;
      const nextTerrain = JSON.stringify([
        world.worldKind, world.inInn, player.x, player.y, zoom,
        adventure?.id, adventure?.floor, adventure?.exploration?.revision,
        adventure?.railGates, snapshot?.keys, snapshot?.stairs, snapshot?.bridge?.phase,
        snapshot?.brokenFloors, snapshot?.bossEncounter?.phase, snapshot?.iceWalls,
        snapshot?.snowGateOpen, snapshot?.wallBroken, snapshot?.snowball, snapshot?.magmaGateOpen, snapshot?.stormGateOpen, snapshot?.darkGateOpen,
        snapshot?.bossChest, snapshot?.personalChests?.[selfId ?? ''],
        snapshot?.darkKingVeil && [snapshot.darkKingVeil.fromX, snapshot.darkKingVeil.fromY, darkLordVeiled(snapshot, railNow(world))],
      ]);
      const terrainChanged = terrainKey !== nextTerrain;
      if (terrainChanged) {
        terrainKey = nextTerrain;
        drawTerrain(terrainCtx, world, cell);
        floorPill.setVisible(!!adventure && adventure.id!=='sanctuary');
        floorLabel.setText(adventure?.id==='sanctuary'?'':adventure ? floorBadge(floor) : '');
      }

      const inView = ({ x, y }: { x: number; y: number }) => (
        Math.abs(x - player.x) * cell < middle.x - 6 && Math.abs(y - player.y) * cell < middle.y - 6 &&
        (!adventure || adventure.id==='sanctuary' || explored(adventure.exploration, x, y, floor))
      );
      const allies = packet.players.filter(ally => ally.character_id !== selfId && inView(ally));
      const pins = adventure ? (packet.mapPins ?? []).filter(pin => pin.floor === floor && inView(pin)) : [];
      const showSelf = !adventure || !mapStationHidden(player.x, player.y, floor);
      const nextMarkers = JSON.stringify([showSelf, player.dir, allies.map(({ x, y }) => [x, y]), pins.map(({ x, y, scope }) => [x, y, scope])]);
      if (!terrainChanged && markersKey === nextMarkers) return;
      markersKey = nextMarkers;

      ctx.clearRect(0, 0, field.w, field.h + legendHeight);
      ctx.drawImage(terrain, 0, 0, field.w, field.h);
      if (showSelf) {
        ctx.beginPath();
        ctx.arc(middle.x, middle.y, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = '#f0c77228';
        ctx.fill();
        ctx.strokeStyle = '#ffd78088';
        ctx.lineWidth = .8;
        ctx.stroke();
      }
      for (const { x, y } of allies) marker(ctx, middle.x + (x - player.x) * cell, middle.y + (y - player.y) * cell, 'ally', cyan);
      for (const { x, y, scope } of pins) marker(ctx, middle.x + (x - player.x) * cell, middle.y + (y - player.y) * cell, 'pin', scope === 'room' ? orange : '#c58bff');
      if (showSelf) marker(ctx, middle.x, middle.y, 'self', gold, directions[player.dir]);

      ctx.fillStyle = '#0d0b0bdd';
      ctx.fillRect(field.w - 22, 4, 18, 13);
      ctx.font = '9px Meiryo, sans-serif';
      ctx.fillStyle = '#e1e8e9';
      ctx.fillText('↑ N', field.w - 20, 14);
      const legendY = field.h + 10;
      marker(ctx, 9, legendY, 'self', gold);
      marker(ctx, 58, legendY, 'ally', cyan);
      marker(ctx, 107, legendY, 'pin', orange);
      ctx.fillStyle = '#b9c6ce';
      ctx.fillText('自分', 19, legendY + 3);
      ctx.fillText('味方', 68, legendY + 3);
      ctx.fillText('共有ピン', 117, legendY + 3);
      texture.refresh();
    },
  };
}
