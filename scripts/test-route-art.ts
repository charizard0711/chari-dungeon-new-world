import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MAGMA_FLOOR} from '../src/online/adventure/magmaLayout';
import {STORM_FLOOR} from '../src/online/adventure/stormLayout';
import {DARK_FLOOR} from '../src/online/adventure/darkLayout';
import {SAKURA_FLOOR} from '../src/online/adventure/sakuraLayout';
import {ELEMENTAL_FLOORS} from '../src/online/adventure/elementalLayout';
import {planRouteArt,type RoutePlan} from '../src/online/adventure/routeLayout';
import {routeFinish,routeWallColor,routeFloorMaterial} from '../src/online/adventure/routeMaterials';
import {preloadRouteScenery} from '../src/online/adventure/routeScenery';

const plans:RoutePlan[]=[MAGMA_FLOOR,STORM_FLOOR,DARK_FLOOR,SAKURA_FLOOR,...ELEMENTAL_FLOORS];
assert.equal(plans.length,99);
const files=new Set<string>();
function checkAsset(key:string,path:string,options?:{frameWidth:number;frameHeight:number}){
 if(files.has(path))return;
 const buffer=readFileSync('public/'+path);
 assert.equal(buffer.toString('ascii',8,12),'WEBP',path);
 if(options){
  const extended=buffer.toString('ascii',12,16)==='VP8X';
  const width=extended?buffer.readUIntLE(24,3)+1:buffer.readUInt16LE(26);
  const height=extended?buffer.readUIntLE(27,3)+1:buffer.readUInt16LE(28);
  assert.equal(width%options.frameWidth,0,path);
  assert.equal(height%options.frameHeight,0,path);
  const frames=(width/options.frameWidth)*(height/options.frameHeight);
  assert.equal(frames,key==='route-stones'?384:key==='route-plinths'?16:4,path);
 }
 files.add(path);
}
const mockScene={
 textures:{exists:()=>false},load:{image:checkAsset,spritesheet:checkAsset},
};
let count=0;
for(const [i,p] of plans.entries()){
 const id=i+3;
 preloadRouteScenery(mockScene as unknown as Parameters<typeof preloadRouteScenery>[0],id);
 assert.match(routeWallColor(id),/^#[a-f0-9]{6}$/);
 assert.ok(routeFinish(id).every(k=>k>=0&&k<16&&Number.isInteger(k)));
 const items=planRouteArt(id,p);
 const prefix=id+'F ';
 assert.ok(items.some(a=>a.kind==='landmark'),prefix+'landmark');
 assert.ok(items.some(a=>a.kind==='lamp'),prefix+'lamp');
 assert.ok(items.some(a=>a.kind==='mosaic'),prefix+'mosaic');
 assert.ok(items.some(a=>a.kind==='garden'),prefix+'foliage');
 assert.ok(items.length<=62,prefix+'bounded update work');
 assert.deepEqual(items,planRouteArt(id,p),prefix+'repeatable during reconnection');
 for(const {kind,x,y,anchor} of items){
  assert.ok(y<p.spawn.y-(id===3?10:7)&&y>p.gate.y+1,prefix+'no encroachment on court or gate');
  if(kind==='mosaic'){
   for(let j=y-1;j<=y+1;j++)for(let k=x-1;k<=x+1;k++)
    assert.ok('.VP'.includes(p.rows[j][k]),prefix+'seal on permanent paving');
  }else{
   assert.ok('#M'.includes(p.rows[y][x]),prefix+'nonwalkable footprint');
   assert.equal(Math.abs(anchor.x-x)+Math.abs(anchor.y-y),1,prefix+'adjoining vision cell');
   assert.ok('.V'.includes(p.rows[anchor.y][anchor.x]),prefix+'visible from solid ground');
   assert.ok(!p.props.some(a=>a.x===x&&a.y===y),prefix+'no covered props');
   if(kind==='landmark'){
    const center=2*x-anchor.x;
    for(let j=y-2;j<=y;j++)for(let k=center-1;k<=center+1;k++)
     assert.ok('#M'.includes(p.rows[j][k]),prefix+'monument canopy stays off playable ground');
   }
  }
  count++;
 }
}
assert.equal([...files].filter(f=>f.includes('/landmark')).length,99);
assert.equal([...files].filter(f=>f.includes('/vista')).length,20);
assert.equal(routeFloorMaterial(20,31,88,35,false),14);
assert.equal(routeFloorMaterial(20,40,88,35,true),14);
assert.equal(routeFloorMaterial(20,40,51,35,false),12);
console.log('PASS 3F–100F and Zero:',files.size,'assets,',count,'placement, visibility and overlap checks.');
