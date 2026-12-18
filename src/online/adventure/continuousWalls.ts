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

type Layout = Parameters<typeof createWallGrid>[0] & {fountain?:{x:number;y:number}};
function planWalls(layout: Layout) {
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
    layout = planWalls(masonryLayout(area));
    layouts.set(area, layout);
  }
  paintWalls(scene,area,layout,area==='arena'?'rgba(85,60,84,.44)':undefined);
}

// Match the local stone to the stage while retaining the bevels and joins of 1F.
const stoneColors = [
 '#665d9f','#613d74','#996071','#468885','#c6a160','#3879a9','#875d77',
 '#337a68','#bd8545','#40786b','#995f38','#4c7891','#537543','#ae577c',
 '#5992bd','#673997','#836599','#547988','#427cac','#355c9c','#ac4a34',
 '#998257','#38558b','#b07139','#518ece','#543283','#7a68ad',
];

export function terraceLayout(plan:{width:number;height:number;rows:readonly string[]}) {
  const {width,height,rows}=plan;
  // Keep railway, water, gates and switchable bridges in their own layers.
  const ground=(x:number,y:number)=>{
    const tile=rows[y]?.[x];
    return !!tile && tile!=='#' && tile!=='M' && tile!=='T';
  };
  return {width,height,ground,exclude:(x:number,y:number)=>rows[y]?.[x]==='T'};
}

export function drawTerraceWalls(scene:Phaser.Scene,floor:number,plan:Parameters<typeof terraceLayout>[0]){
  const layout=planWalls(terraceLayout(plan));
  paintWalls(scene,'terrace-'+floor,layout,stoneColors[floor-4]+'c0');
  return {wall:layout.wall,ground:layout.ground};
}

function paintWalls(scene: Phaser.Scene,area:string,layout:ReturnType<typeof planWalls>,tint?:string){
  const {width,height,ground,wall,chunks,fountain} = layout;
  const atlas = scene.textures.get(WALL_MATERIAL_KEY).getSourceImage() as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TERRAIN_CHUNK * TILE;
  const ctx = canvas.getContext('2d')!;
  const runes=area==='maze'||area==='arena';
  const paint = createMasonryPainter(ctx, atlas, wall, ground, fountain, runes?'#355265':tint,runes);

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
    if (area==='arena' && tint) {
      chunkContext.globalCompositeOperation = 'source-atop';
      chunkContext.fillStyle = tint;
      chunkContext.fillRect(0, 0, chunk.width, chunk.height);
    }
    scene.textures.addCanvas(key, chunk);
    const image = scene.add.image(cx * TILE, cy * TILE, key).setOrigin(0).setDepth(-4);
    return {destroy() {image.destroy();scene.textures.remove(key);chunk.width = chunk.height = 1;}};
  });
  scene.events.once('shutdown', () => {canvas.width = canvas.height = 1;});
}
