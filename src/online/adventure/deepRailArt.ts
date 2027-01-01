import type Phaser from 'phaser';
import {stationTheme,waystationKey} from './waystationTheme';

// Each floor packs the four directions and both stations' covered siding together.
// The atlas uses twice the displayed dimensions with transparent gutters.
const frames = [
  ['north', 368, 4, 180, 360],
  ['east', 4, 4, 360, 180],
  ['south', 552, 4, 180, 360],
  ['west', 4, 188, 360, 180],
  ['depot', 4, 372, 452, 276],
] as const;

export function preloadDeepRailArt(scene: Phaser.Scene, floor: number) {
  const train=stationTheme(floor).train;
  if(!scene.textures.exists(waystationKey(train)))scene.load.image(waystationKey(train),'assets/online/waystations/'+train+'.webp');
  scene.load.image('deep-rail-' + floor, 'assets/online/deep-rail-v1/floor-' + (floor>30?11+(floor-31)%20:floor) + '.webp');
}

export function prepareExpress(scene: Phaser.Scene,floor:number) {
  if(floor<3||floor>101||floor===6)return;
  const key=waystationKey(stationTheme(floor).train);
  if(!scene.textures.exists(key))return;
  const sheet=scene.textures.get(key);
  if(!sheet.has('north')){
    for(const [name,x,y,w,h] of frames)if(name!=='depot')sheet.add(name,0,x,y,w,h);
  }
  return key;
}

export function prepareDeepRailArt(scene: Phaser.Scene, floor: number): string | undefined {
  if (floor < 3 || floor > 101) return;
  const key = 'deep-rail-' + floor;
  if (!scene.textures.exists(key)) return;
  const sheet = scene.textures.get(key);
  if (!sheet.has('north')) {
    for (const [name, x, y, width, height] of frames) sheet.add(name, 0, x, y, width, height);
  }
  return key;
}
