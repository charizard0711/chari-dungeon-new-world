import {SNOW_FLOOR,snowTile,snowWallSurface} from '../src/online/adventure/snowLayout';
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
 const x=dx<0?h.x:h.x+h.w-1,y=dy<0?h.y:h.y+h.h-1;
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
