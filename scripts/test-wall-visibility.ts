import {terraceLayout} from '../src/online/adventure/continuousWalls';
import {SAKURA_FLOOR} from '../src/online/adventure/sakuraLayout';
import {MAGMA_FLOOR,magmaWallSurface} from '../src/online/adventure/magmaLayout';
import {ELEMENTAL_FLOORS} from '../src/online/adventure/elementalLayout';
import {WALL_SURFACE_NEIGHBORS} from '../src/online/adventure/visibility';

import {masonryLayout} from '../src/online/adventure/continuousWalls';
import {createWallGrid} from '../src/online/adventure/wallMasonry';
import {ADVENTURE_CONFIG} from '../src/online/adventure/layout';
import {SNOW_FLOOR,snowTile,snowWallSurface} from '../src/online/adventure/snowLayout';
import {STORM_FLOOR,stormBlocked,stormTile,stormWallCorners} from '../src/online/adventure/stormLayout';
import {DARK_FLOOR,darkBlocked,darkTile,darkWallCorners} from '../src/online/adventure/darkLayout';
import assert from 'node:assert/strict';
import {partyCanSee,terrainVisibility}from '../src/online/adventure/visibility';
const ground=(x:number,y:number)=>x===4||x===5;
for(const px of [4,5]){
 const sources=[{x:px,y:6}],sight=(x:number,y:number)=>partyCanSee(x,y,sources,3,(x,y)=>!ground(x,y));
 const terrain=terrainVisibility(12,13,sight,ground);
 for(let y=3;y<=9;y++){assert(terrain(3,y),'left wall follows the visible corridor');assert(terrain(6,y),'right wall follows the visible corridor');}
 for(let y=0;y<13;y++)for(let x=0;x<12;x++)if(ground(x,y))assert.equal(terrain(x,y),sight(x,y),'floor sight must never expand');
 assert(!terrain(2,6),'no propagation through wall thickness');assert(!sight(7,6),'enemy behind wall remains hidden');
}
// Adjacent hidden chamber is not disclosed by the decorative wall reveal.
const rooms=(x:number,y:number)=>x>=1&&x<=3&&y>=1&&y<=8||x>=5&&x<=8&&y>=1&&y<=8;
const sight=(x:number,y:number)=>partyCanSee(x,y,[{x:3,y:4}],3,(x,y)=>!rooms(x,y));
const terrain=terrainVisibility(10,10,sight,rooms);assert(terrain(4,4));assert(!terrain(5,4));assert(!terrain(6,4));
// A second ally still contributes their own floor and adjoining wall visibility.
const party=(x:number,y:number)=>partyCanSee(x,y,[{x:4,y:2},{x:5,y:9}],3,(x,y)=>!ground(x,y));
const shared=terrainVisibility(12,13,party,ground);assert(shared(3,11));assert(shared(6,11));
// Reproduce all four convex corners of the snow hearth from the room side.
// Only the touching walkable tile is in sight, with the viewport edge at the corner.
const h=SNOW_FLOOR.areas.find(area=>area.id==='hearth')!;
const snowGround=(x:number,y:number)=>snowTile(x,y)!=='#';
for(const dx of [-1,1])for(const dy of [-1,1]){
 // Whitepeak now has a bevel at the north end, inside the bounding rectangle.
 const y=dy<0?h.y:h.y+h.h-1;
 let x=dx<0?h.x:h.x+h.w-1;
 while(x>=h.x&&x<h.x+h.w&&!snowGround(x,y))x-=dx;
 assert(x>=h.x&&x<h.x+h.w,'the hearth rim has walkable tiles');
 const wx=x+dx,wy=y+dy;
 assert(snowWallSurface(wx,wy),'the diagonal rock is drawn at each room corner');
 const direct=(px:number,py:number)=>px===x&&py===y;
 const clipped=terrainVisibility(SNOW_FLOOR.width,SNOW_FLOOR.height,direct,snowGround,{x:wx,y:wy,r:wx,b:wy});
 assert(clipped(wx,wy),'the room corner stays visible at a viewport boundary');
 assert(!clipped(wx+dx,wy+dy),'the reveal stops at the surface');
 assert(!clipped(x-dx,y-dy),'the corner reveal does not expose additional floor');
}
assert(!snowWallSurface(0,0),'solid off-map rock is not drawn');
console.log('PASS snow-room corners, symmetric corridor walls, unchanged floor/entity sight, no wall propagation, shared ally sight');

const arena = masonryLayout('arena'), arenaWall = createWallGrid(arena);
const maze = masonryLayout('maze'), mazeWall = createWallGrid(maze);
const {boss} = ADVENTURE_CONFIG;
const east = boss.x+boss.w;
for(let y=boss.y-1;y<=boss.y+boss.h;y++){
 assert(arenaWall(east,y),`the east arena edge is drawn at ${east},${y}`);
}
for(const [x,y] of [[53,3],[56,3],]){
 assert(mazeWall(x,y),'the inactive boss floor no longer leaves a gap at the portal');
 assert(arena.ground(x,y)&&!arenaWall(x,y),'the same tile stays clear inside the arena');
}
for(let y=boss.exit.y;y<boss.exit.y+boss.exit.h;y++)assert(arenaWall(boss.x-1,y),'west side sealed');
for(const [x,y] of [[boss.rear.x,boss.rear.y],[boss.rear.x,boss.rear.y+1]]){
 assert(!arenaWall(x,y)&&!mazeWall(x,y),'both portals stay open in the wall mesh');
}
const chamber=masonryLayout('next-chamber'), chamberWall=createWallGrid(chamber);
const floorLayouts = [
 [maze,mazeWall],[arena,arenaWall],[chamber,chamberWall],
 [{width:SNOW_FLOOR.width,height:SNOW_FLOOR.height,ground:snowGround},snowWallSurface],
] as const;
let checked=0;
for(const [layout,wall] of floorLayouts){
 const {width,height,ground}=layout;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  if(!wall(x,y))continue;
  assert(!ground(x,y),'masonry never covers the walkable tile');
  const bounds={x,y,r:x,b:y};
  for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]){
   const fx=x+dx,fy=y+dy;
   if(!ground(fx,fy))continue;
   const visible=terrainVisibility(width,height,(px,py)=>px===fx&&py===fy,ground,bounds);
   assert(visible(x,y),`visible ground reveals an adjoining wall at ${x},${y}`);
   checked++;
  }
 }
}
for(const x of [0,chamber.width-1])for(const y of [0,chamber.height-1])assert(chamberWall(x,y));
console.log(`PASS ${checked} wall-to-floor connections across the maze, arena, snow floor and next chamber`);

const stoneCorners=[[-1,-1],[1,-1],[-1,1],[1,1]] as const;
for(const [floor,tile,corners,blocked] of [
 [STORM_FLOOR,stormTile,stormWallCorners,stormBlocked],
 [DARK_FLOOR,darkTile,darkWallCorners,darkBlocked],
] as const){
 let fitted=0;
 const ground=(x:number,y:number)=>tile(x,y)!=='#'&&!corners(x,y);
 for(let y=0;y<floor.height;y++)for(let x=0;x<floor.width;x++){
  const mask=corners(x,y);
  if(!mask)continue;
  assert.equal(tile(x,y),'M');
  assert(blocked(x,y),'a wall corner never changes movement through the abyss');
  for(const [i,[dx,dy]] of stoneCorners.entries()){
   if(!(mask&(1<<i)))continue;
   assert.equal(tile(x+dx,y),'#');
   assert.equal(tile(x,y+dy),'#');
   const sight=(px:number,py:number)=>px===x+dx&&py===y+dy;
   const visible=terrainVisibility(floor.width,floor.height,sight,ground,{x:x-2,y:y-2,r:x+2,b:y+2});
   assert(visible(x,y),'a stone join stays visible across a diagonal wall seam');
   assert(!visible(x-dx,y-dy),'the join never reveals the next layer of the floor');
   fitted++;
  }
 }
 assert(fitted>15,'both expanded floors cover the diagonal step pattern');
}
console.log('PASS abyss wall seams stay visible without moving the collision boundary');

let joins=0;
for(const plan of [MAGMA_FLOOR,STORM_FLOOR,DARK_FLOOR,SAKURA_FLOOR,...ELEMENTAL_FLOORS]){
 const layout=terraceLayout(plan);
 const wall=plan===MAGMA_FLOOR?magmaWallSurface:createWallGrid(layout);
 let count=0;
 for(let y=0;y<plan.height;y++)for(let x=0;x<plan.width;x++){
  const tile=plan.rows[y][x];
  if(layout.ground(x,y)||tile==='T')assert(!wall(x,y),'never cover rails, bridges or walkable cells');
  if(plan===MAGMA_FLOOR?tile!=='#':tile!=='#'&&tile!=='M')continue;
  if(!WALL_SURFACE_NEIGHBORS.some(([dx,dy])=>layout.ground(x+dx,y+dy)))continue;
  assert(wall(x,y),'missing perimeter at '+x+','+y);
  count++;
 }
 assert(count>0);
 joins+=count;
}
console.log('PASS',joins,'perimeter tiles including diagonal turns, 3F–100F + Zero');

// A hidden side passage is not a stone corner. A true solid turn still joins.
const seen=(x:number,y:number)=>x===2&&y===2;
const passage=(x:number,y:number)=>seen(x,y)||x===3&&y===2;
const bend=terrainVisibility(6,6,seen,passage,undefined,true);
assert(bend(1,1)&&bend(2,1)&&bend(1,2));
assert(!bend(3,1)&&!bend(3,2),'do not expose a detached cap or a hidden passage');
