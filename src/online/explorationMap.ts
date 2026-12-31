import {floorName} from './adventure/floorLabels';
import {townName} from './townMode';
import {aqua} from './aquabelle';
import { adventureMapSize, explored, mapFloorColor, mapStationHidden } from './adventure/exploration';
import { adventureBlocked } from './adventure/layout';
import { HOUSES, houseBlocked } from './housingCatalog';
import { TOWN_COLUMNS, TOWN_MIN_X, TOWN_MIN_Y, TOWN_ROWS, townBlocked } from './townLayout';
import {TOWN_SOUTH} from './villageShops';
import type { WorldPlayer, WorldState } from './worldApi';

type Point = { x: number; y: number };
type Bounds = { left: number; top: number; right: number; bottom: number };
type PlayerPosition = Point & { dir: WorldPlayer['dir'] };
type Marker = Point & { name: string; dir?: WorldPlayer['dir']; kind: 'self' | 'ally' | 'pin' };

const textureCell = 10;
const mapSymbols = { self: '▲', ally: '●', boss: '◆', mini: '◇', pin: '⚑' };
const colors = { self: '#ffdc86', ally: '#a2e4ee', pin: '#ffb375' };
const paints = [
  { fill: '', edge: '' },
  { fill: '#55534c', edge: '#968c75' },
  { fill: '#282f34', edge: '#465259' },
  { fill: '#704049', edge: '#d17880' },
  { fill: '#55436d', edge: '#af90d0' },
];
const bossTones = new Set(['#ce665f', '#c85d64']);
const miniTones = new Set(['#af87dc', '#ba85d7', '#a875cf']);
const rotation = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function terrainFor(packet: WorldState) {
  const { house } = packet;
  const adventure = packet.adventure?.inside ? packet.adventure : undefined;
  const floor = adventure?.floor ?? 0;
  const size = adventure ? adventureMapSize(floor) : aqua ? {w:25,h:TOWN_SOUTH-7} : { w: TOWN_COLUMNS, h: TOWN_ROWS };
  const width = house?.width ?? size.w;
  const height = house?.height ?? size.h;
  const origin = { x: house || adventure ? 0 : aqua ? 0 : TOWN_MIN_X, y: house || adventure ? 0 : aqua ? 8 : TOWN_MIN_Y };
  const scene = house ? `house:${house.id}` : adventure ? `adventure:${adventure.id}:${floor}` : 'town';
  const caption = house ? house.name || `${house.ownerName}の家` : adventure ? `${floorName(floor)} · 探索マップ` : townName();
  const snapshot = adventure?.snapshot;
  const collision = snapshot && {
    floor, railGates: adventure.railGates, keys: snapshot.keys, stairs: snapshot.stairs,
    bridge: snapshot.bridge && { phase: snapshot.bridge.phase }, brokenFloors: snapshot.brokenFloors,
    bossEncounter: snapshot.bossEncounter && { phase: snapshot.bossEncounter.phase },
    snowball: snapshot.snowball, wallBroken: snapshot.wallBroken, snowGateOpen: snapshot.snowGateOpen, iceWalls: snapshot.iceWalls, magmaGateOpen: snapshot.magmaGateOpen,
    stormGateOpen: snapshot.stormGateOpen, darkGateOpen: snapshot.darkGateOpen, sakuraGateOpen: snapshot.sakuraGateOpen,
    elementAlt: snapshot.elementAlt, elementGateOpen: snapshot.elementGateOpen, bossChest: snapshot.bossChest
  };
  const ownedHouses = !house && !adventure ? packet.houses?.filter(entry => entry.mine).map(entry => entry.id).sort() : undefined;
  const key = JSON.stringify([scene, caption, width, height, house?.tier, ownedHouses, adventure?.exploration?.tiles, collision]);
  return { key, scene, caption, floor, width, height, origin, house, ownedHouses, adventure, collision };
}

type Terrain = ReturnType<typeof terrainFor>;

function paintTerrain(canvas: HTMLCanvasElement, data: Terrain): Bounds | undefined {
  const { width, height, origin, house, adventure, floor, collision, ownedHouses } = data;
  canvas.width = width * textureCell;
  canvas.height = height * textureCell;
  const ctx = canvas.getContext('2d')!;
  const tiles = new Uint8Array(width * height);
  let bounds: Bounds | undefined;
  const getTile = (x: number, y: number) => x < 0 || y < 0 || x >= width || y >= height ? 0 : tiles[y * width + x];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const wx = x + origin.x;
      const wy = y + origin.y;
      if (adventure && !explored(adventure.exploration, wx, wy, floor)) continue;
      const blocked = house ? houseBlocked(wx, wy, house) : adventure ? adventureBlocked(wx, wy, collision) : townBlocked(wx, wy);
      const tone = adventure && !blocked ? mapFloorColor(wx, wy, floor) : '';
      const type = blocked ? 2 : bossTones.has(tone) ? 3 : miniTones.has(tone) ? 4 : 1;
      tiles[y * width + x] = type;
      bounds = extendBounds(bounds, wx, wy);
      const px = x * textureCell;
      const py = y * textureCell;
      ctx.fillStyle = paints[type].fill;
      ctx.fillRect(px, py, textureCell, textureCell);
      ctx.fillStyle = (x + y) % 2 ? '#e7e4d909' : '#060a0c14';
      ctx.fillRect(px + 1, py + 1, textureCell - 1, textureCell - 1);
    }
  }

  const edges = paints.map(() => new Path2D());
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const type = getTile(x, y);
      if (!type) continue;
      const path = edges[type];
      const left = x * textureCell + .5;
      const right = left + textureCell - 1;
      const top = y * textureCell + .5;
      const bottom = top + textureCell - 1;
      if (getTile(x, y - 1) !== type) { path.moveTo(left, top); path.lineTo(right, top); }
      if (getTile(x - 1, y) !== type) { path.moveTo(left, top); path.lineTo(left, bottom); }
      if (getTile(x + 1, y) !== type) { path.moveTo(right, top); path.lineTo(right, bottom); }
      if (getTile(x, y + 1) !== type) { path.moveTo(left, bottom); path.lineTo(right, bottom); }
    }
  }
  for (let type = 1; type < paints.length; type++) {
    ctx.strokeStyle = paints[type].edge;
    ctx.stroke(edges[type]);
  }
  if (!aqua && !house && !adventure) for (const entry of HOUSES) {
    ctx.fillStyle = ownedHouses?.includes(entry.id) ? '#d1ac62' : '#8c6955';
    ctx.fillRect((entry.x - origin.x) * textureCell, (entry.y - origin.y) * textureCell, entry.w * textureCell, entry.h * textureCell);
  }
  return bounds;
}

function extendBounds(bounds: Bounds | undefined, x: number, y: number): Bounds {
  return bounds ? { left: Math.min(bounds.left, x), top: Math.min(bounds.top, y), right: Math.max(bounds.right, x + 1), bottom: Math.max(bounds.bottom, y + 1) }
    : { left: x, top: y, right: x + 1, bottom: y + 1 };
}

function drawMarker(ctx: CanvasRenderingContext2D, marker: Marker, x: number, y: number) {
  const color = colors[marker.kind];
  ctx.save();
  ctx.translate(x, y);
  if (marker.kind === 'self') {
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#ffdc8625';
    ctx.strokeStyle = '#ffdc8680';
    ctx.fill(); ctx.stroke();
    ctx.rotate(rotation[marker.dir ?? 'up']);
  }
  ctx.beginPath();
  if (marker.kind === 'self') {
    ctx.moveTo(0, -10); ctx.lineTo(8, 7); ctx.lineTo(0, 4); ctx.lineTo(-8, 7); ctx.closePath();
  } else if (marker.kind === 'ally') {
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
  } else {
    ctx.moveTo(-3, 7); ctx.lineTo(-3, -8); ctx.lineTo(8, -5); ctx.lineTo(-3, -1); ctx.closePath();
  }
  ctx.fillStyle = color;
  ctx.strokeStyle = '#091216';
  ctx.lineWidth = 2;
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawLabel(ctx: CanvasRenderingContext2D, text: string, color: string, p: Point, width: number, height: number, used: Bounds[]) {
  ctx.font = '600 13px "Yu Gothic UI", Meiryo, sans-serif';
  let label = text;
  while (label.length > 1 && ctx.measureText(label).width > 122) label = `${label.replace(/…$/, '').slice(0, -1)}…`;
  const w = ctx.measureText(label).width + 14;
  const h = 21;
  const left = clamp(p.x - w / 2, 4, width - w - 4);
  const spots = [
    { left, top: p.y + 16 }, { left, top: p.y - 16 - h },
    { left: p.x + 17, top: p.y - h / 2 }, { left: p.x - 17 - w, top: p.y - h / 2 },
  ];
  const place = spots.find(spot => {
    const right = spot.left + w;
    const bottom = spot.top + h;
    return spot.left >= 3 && spot.top >= 3 && right <= width - 3 && bottom <= height - 3 &&
      !used.some(box => spot.left - 2 < box.right && right + 2 > box.left && spot.top - 2 < box.bottom && bottom + 2 > box.top);
  });
  if (!place) return;
  used.push({ ...place, right: place.left + w, bottom: place.top + h });
  ctx.beginPath();
  ctx.roundRect(place.left, place.top, w, h, 4);
  ctx.fillStyle = '#101a20';
  ctx.strokeStyle = `${color}80`;
  ctx.lineWidth = 1;
  ctx.fill(); ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(label, place.left + 7, place.top + h / 2);
}

export function mountExplorationMap(body: HTMLElement, options: {
  mobile: boolean; sharePin: (point: Point) => void; setHint: (text: string) => void;
}) {
  const viewport = document.createElement('div');
  viewport.className = 'town-map-viewport';
  const canvas = document.createElement('canvas');
  canvas.className = 'town-party-map';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '探索済みの地形と味方の位置');
  const caption = document.createElement('span');
  caption.className = 'town-map-caption';
  viewport.append(canvas, caption);
  const controls = document.createElement('div');
  controls.className = 'town-map-controls';
  controls.setAttribute('aria-label', '地図の操作');
  const legend = document.createElement('div');
  legend.className = 'town-map-legend';
  legend.setAttribute('aria-label', '地図の凡例');
  const legendItems = [ ['self', '自分'], ['ally', '味方'], ['boss', 'ボス部屋'], ['mini', '中ボス部屋'], ['pin', '部屋ピン'] ] as const;
  for (const [key, text] of legendItems) {
    const item = document.createElement('span');
    item.dataset.mapKey = key;
    const symbol = document.createElement('b');
    symbol.setAttribute('aria-hidden', 'true');
    symbol.textContent = mapSymbols[key];
    item.append(symbol, text);
    legend.append(item);
  }
  body.className = 'town-map-body';
  body.replaceChildren(viewport, controls, legend);

  const ctx = canvas.getContext('2d')!;
  const terrain = document.createElement('canvas');
  let data: Terrain | undefined;
  let cachedKey = '';
  let markersKey = '';
  let terrainBounds: Bounds | undefined;
  let player: PlayerPosition | undefined;
  let markers: Marker[] = [];
  let view = { x: 0, y: 0, zoom: 0 };
  let showAll = false;
  let placingPin = false;
  let frame = 0;
  const pointers = new Map<number, Point>();
  let gestureMoved = false;
  let dragOrigin: Point | undefined;

  const focusZoom = () => clamp(Math.min(canvas.clientWidth / 28, canvas.clientHeight / 22), 7, 17);
  const hint = () => options.setHint(data?.adventure
    ? options.mobile ? '指で移動・ピンチで拡大縮小 · 駅は地図に表示されません。' : 'ドラッグで移動 · ホイールで拡大縮小 · 右クリックで部屋ピンを共有。'
    : options.mobile ? '指で移動・ピンチで拡大縮小。' : 'ドラッグで移動 · ホイールで拡大縮小。');

  function button(key: string, text: string, label: string, action: () => void) {
    const el = document.createElement('button');
    el.type = 'button';
    el.dataset.mapControl = key;
    el.textContent = text;
    el.setAttribute('aria-label', label);
    el.addEventListener('click', action);
    controls.append(el);
    return el;
  }

  button('self', '◎ 現在地', '現在地', () => { centerPlayer(); hint(); queueDraw(); });
  const allButton = button('all', '全体', '地図全体', () => { showAll = true; fitMap(); queueDraw(); });
  button('out', '−', '地図を縮小', () => zoomAt(1 / 1.25));
  button('in', '＋', '地図を拡大', () => zoomAt(1.25));
  const pinButton = button('pin', '⚑ ピン', '部屋ピン', () => {
    placingPin = !placingPin;
    if (placingPin) options.setHint('地図をタップして、部屋ピンを共有する場所を選びます。');
    else hint();
    queueDraw();
  });

  function centerPlayer() {
    if (!player) return;
    showAll = false;
    view = { x: player.x + .5, y: player.y + .5, zoom: focusZoom() };
  }

  function fitMap() {
    if (!data || !canvas.clientWidth || !canvas.clientHeight) return;
    let bounds = terrainBounds;
    for (const marker of markers) bounds = extendBounds(bounds, marker.x, marker.y);
    if (!bounds && player) bounds = extendBounds(bounds, player.x, player.y);
    if (!bounds) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const top = 54;
    const bottom = 37;
    const zoom = clamp(Math.min((width - 60) / (bounds.right - bounds.left), (height - top - bottom) / (bounds.bottom - bounds.top)), .75, focusZoom());
    view = {
      x: (bounds.left + bounds.right) / 2,
      y: (bounds.top + bounds.bottom) / 2 - (top - bottom) / (2 * zoom),
      zoom,
    };
  }

  function constrain() {
    if (!data) return;
    view.x = clamp(view.x, data.origin.x - 3, data.origin.x + data.width + 3);
    view.y = clamp(view.y, data.origin.y - 3, data.origin.y + data.height + 3);
  }

  function zoomAt(factor: number, previous?: Point, next = previous) {
    const old = view.zoom;
    if (!old) return;
    const zoom = clamp(old * factor, .75, 30);
    if (previous && next) {
      const halfWidth = canvas.clientWidth / 2;
      const halfHeight = canvas.clientHeight / 2;
      view.x += (previous.x - halfWidth) / old - (next.x - halfWidth) / zoom;
      view.y += (previous.y - halfHeight) / old - (next.y - halfHeight) / zoom;
    }
    view.zoom = zoom;
    showAll = false;
    constrain();
    queueDraw();
  }

  function queueDraw() {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); });
  }

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!data || !width || !height) return;
    if (data.key !== cachedKey) {
      terrainBounds = paintTerrain(terrain, data);
      cachedKey = data.key;
    }
    if (showAll) fitMap();
    else if (!view.zoom) centerPlayer();
    if (!view.zoom) return;

    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const { zoom } = view;
    const left = width / 2 - view.x * zoom;
    const top = height / 2 - view.y * zoom;
    const lineStep = zoom * Math.max(2, Math.ceil(30 / zoom));
    ctx.beginPath();
    ctx.strokeStyle = '#bac5c514';
    ctx.lineWidth = 1;
    for (let x = left % lineStep; x < width; x += lineStep) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    for (let y = top % lineStep; y < height; y += lineStep) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
    ctx.stroke();
    ctx.imageSmoothingEnabled = zoom < textureCell;
    ctx.drawImage(terrain, left + data.origin.x * zoom, top + data.origin.y * zoom, data.width * zoom, data.height * zoom);

    const visible = markers.map(marker => ({ marker, x: left + (marker.x + .5) * zoom, y: top + (marker.y + .5) * zoom }))
      .filter(point => point.x >= 0 && point.x <= width && point.y >= 0 && point.y <= height);
    const used = visible.map(({ x, y }) => ({ left: x - 9, top: y - 9, right: x + 9, bottom: y + 9 }));
    const canvasBox = canvas.getBoundingClientRect();
    for (const el of options.mobile ? [caption] : [caption, controls]) {
      const r = el.getBoundingClientRect();
      const sx = width / canvasBox.width;
      const sy = height / canvasBox.height;
      used.push({ left: (r.left - canvasBox.left) * sx, top: (r.top - canvasBox.top) * sy, right: (r.right - canvasBox.left) * sx, bottom: (r.bottom - canvasBox.top) * sy });
    }
    for (const { marker, x, y } of visible) drawMarker(ctx, marker, x, y);
    for (const { marker, x, y } of visible) drawLabel(ctx, marker.name, colors[marker.kind], { x, y }, width, height, used);
    allButton.setAttribute('aria-pressed', String(showAll));
    pinButton.setAttribute('aria-pressed', String(placingPin));
    viewport.classList.toggle('placing-pin', placingPin);
  }

  function localPoint(event: MouseEvent): Point {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * canvas.clientWidth / rect.width, y: (event.clientY - rect.top) * canvas.clientHeight / rect.height };
  }

  function placePin(p: Point) {
    if (!data?.adventure || !view.zoom) return;
    const x = Math.floor(view.x + (p.x - canvas.clientWidth / 2) / view.zoom);
    const y = Math.floor(view.y + (p.y - canvas.clientHeight / 2) / view.zoom);
    if (x < 0 || y < 0 || x >= data.width || y >= data.height || mapStationHidden(x, y, data.floor)) {
      options.setHint('地図に表示できる場所を選んでください。');
      return;
    }
    placingPin = false;
    queueDraw();
    options.sharePin({ x, y });
  }

  function clearPointers() {
    for (const id of pointers.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    pointers.clear();
    dragOrigin = undefined;
    gestureMoved = false;
  }

  canvas.addEventListener('contextmenu', event => { event.preventDefault(); placePin(localPoint(event)); });
  canvas.addEventListener('wheel', event => {
    if (!event.deltaY) return;
    event.preventDefault();
    zoomAt(event.deltaY < 0 ? 1.18 : 1 / 1.18, localPoint(event));
  }, { passive: false });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    const p = localPoint(event);
    if (!pointers.size) { dragOrigin = p; gestureMoved = false; }
    else gestureMoved = true;
    pointers.set(event.pointerId, p);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    const from = pointers.get(event.pointerId);
    if (!from || !dragOrigin || !view.zoom) return;
    const to = localPoint(event);
    if (!gestureMoved && Math.hypot(to.x - dragOrigin.x, to.y - dragOrigin.y) < 4) return;
    pointers.set(event.pointerId, to);
    gestureMoved = true;
    const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const mid = (p: Point) => ({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 });
      const factor = Math.hypot(to.x - other.x, to.y - other.y) / Math.max(1, Math.hypot(from.x - other.x, from.y - other.y));
      zoomAt(factor, mid(from), mid(to));
    } else {
      showAll = false;
      view.x -= (to.x - from.x) / view.zoom;
      view.y -= (to.y - from.y) / view.zoom;
      constrain();
      queueDraw();
    }
  });
  function endPointer(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return;
    if (!pointers.size) {
      if (placingPin && !gestureMoved && event.type === 'pointerup') placePin(localPoint(event));
      dragOrigin = undefined;
    }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('lostpointercapture', endPointer);
  const resize = new ResizeObserver(queueDraw);
  resize.observe(canvas);

  return {
    update(packet: WorldState, position: PlayerPosition) {
      const next = terrainFor(packet);
      const changedScene = next.scene !== data?.scene;
      const changedTerrain = next.key !== data?.key;
      data = next;
      player = position;
      if (changedScene) {
        clearPointers();
        centerPlayer();
        placingPin = false;
        caption.textContent = data.caption;
        pinButton.hidden = !options.mobile || !data.adventure;
        for (const item of legend.querySelectorAll<HTMLElement>('[data-map-key]')) {
          item.hidden = !data.adventure && ['pin', 'boss', 'mini'].includes(item.dataset.mapKey ?? '');
        }
        hint();
      }
      const visibleOnMap = (p: Point) => !next.adventure || !mapStationHidden(p.x, p.y, next.floor);
      const self: Marker[] = visibleOnMap(position) ? [{ x: position.x, y: position.y, dir: position.dir, name: '自分', kind: 'self' }] : [];
      const allies: Marker[] = packet.players.filter(p => p.character_id !== packet.active?.id && visibleOnMap(p))
        .map(p => ({ x: p.x, y: p.y, name: p.name, kind: 'ally' }));
      const pins: Marker[] = next.adventure ? (packet.mapPins ?? []).filter(pin => pin.scope === 'room' && pin.floor === next.floor && visibleOnMap(pin))
        .map(pin => ({ x: pin.x, y: pin.y, name: '部屋ピン', kind: 'pin' })) : [];
      const newMarkers = [...self, ...allies, ...pins];
      const signature = JSON.stringify(newMarkers);
      if (signature !== markersKey || changedTerrain) {
        markers = newMarkers;
        markersKey = signature;
        queueDraw();
      }
    },
    destroy() {
      resize.disconnect();
      cancelAnimationFrame(frame);
      clearPointers();
      terrain.width = 0;
      terrain.height = 0;
    },
  };
}
