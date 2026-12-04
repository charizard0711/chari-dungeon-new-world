import type Phaser from 'phaser';
import {stationAt} from './stations';
import {streamTerrain,TERRAIN_CHUNK} from './terrainChunks';
import {ADVENTURE_CONFIG as C,mazePortalOpening,mazeStageGround} from './layout';
import {NEXT_CHAMBER,nextChamberGround} from './snowLayout';
import {createMasonryPainter,createWallGrid,WALL_MATERIAL_KEY} from './wallMasonry';

const TILE = 48;
type WallArea = 'maze' | 'arena' | 'next-chamber';

export function masonryLayout(area: WallArea) {
  if (area === 'next-chamber') {
    return {...NEXT_CHAMBER,ground:nextChamberGround};
  }
  return {
    width:C.width,height:C.height,
    ground:(x:number,y:number)=>mazeStageGround(area==='arena',x,y),
    exclude:(x:number,y:number)=>!!stationAt(x,y)||mazePortalOpening(x,y),
    fountain:area==='maze'?C.fountain:undefined,
  };
}

function planWalls(area: WallArea) {
  const layout = masonryLayout(area);
  const {width,height,ground} = layout;
  const wall = createWallGrid(layout);
  const chunks = new Set<string>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!wall(x, y) && !(ground(x, y) && (wall(x, y - 1) || wall(x, y + 1) || wall(x - 1, y) || wall(x + 1, y)))) continue;
      chunks.add(`${Math.floor(x / TERRAIN_CHUNK) * TERRAIN_CHUNK},${Math.floor(y / TERRAIN_CHUNK) * TERRAIN_CHUNK}`);
    }
  }
  return {...layout,wall,chunks};
}

const layouts = new Map<WallArea,ReturnType<typeof planWalls>>();

/** Static terrain below the actor layer. The raised cap stays within its blocked footprint. */
export function drawContinuousWalls(scene: Phaser.Scene, area: WallArea) {
  let layout = layouts.get(area);
  if (!layout) {
    layout = planWalls(area);
    layouts.set(area, layout);
  }
  const {width,height,ground,wall,chunks,fountain} = layout;
  const atlas = scene.textures.get(WALL_MATERIAL_KEY).getSourceImage() as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TERRAIN_CHUNK * TILE;
  const ctx = canvas.getContext('2d')!;
  const paint = createMasonryPainter(ctx, atlas, wall, ground, fountain);

  streamTerrain(scene, width, height, (cx, cy) => {
    if (!chunks.has(`${cx},${cy}`)) return {destroy() {}};
    const key = 'maze-masonry-' + area + '-' + cx + '-' + cy;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    paint(cx, cy, TERRAIN_CHUNK, TERRAIN_CHUNK);
    const chunk = document.createElement('canvas');
    chunk.width = canvas.width;
    chunk.height = canvas.height;
    const chunkContext = chunk.getContext('2d')!;
    chunkContext.drawImage(canvas, 0, 0);
    if (area === 'arena') {
      chunkContext.globalCompositeOperation = 'source-atop';
      chunkContext.fillStyle = 'rgba(85,60,84,.44)';
      chunkContext.fillRect(0, 0, chunk.width, chunk.height);
    }
    scene.textures.addCanvas(key, chunk);
    const image = scene.add.image(cx * TILE, cy * TILE, key).setOrigin(0).setDepth(-4);
    return {destroy() {image.destroy();scene.textures.remove(key);chunk.width = chunk.height = 1;}};
  });
  scene.events.once('shutdown', () => {canvas.width = canvas.height = 1;});
}
