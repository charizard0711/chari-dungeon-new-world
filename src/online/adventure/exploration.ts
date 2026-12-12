import {accent} from './deepThemes';
import {ADVENTURE_CONFIG as C,ADVENTURE_AREAS} from './layout';
import {SNOW_FLOOR} from './snowLayout';
import {MAGMA_FLOOR,magmaTile,inMagmaArena} from './magmaLayout';
import {STORM_FLOOR,stormTile,inStormArena} from './stormLayout';
import {DARK_FLOOR,darkTile,inDarkArena} from './darkLayout';
import {SAKURA_FLOOR,sakuraTile,inSakuraArena} from './sakuraLayout';
import {elementalFloor,elementalTile,isElementalFloor,inElementalArena} from './elementalLayout';
import {railStationAt,railTrackAt} from './railRoute';
import type {ExplorationMap} from './types';
export const adventureMapSize=(floor:number)=>isElementalFloor(floor)?{w:elementalFloor(floor).width,h:elementalFloor(floor).height}:floor===2?{w:SNOW_FLOOR.width,h:SNOW_FLOOR.height}:floor===3?{w:MAGMA_FLOOR.width,h:MAGMA_FLOOR.height}:floor===4?{w:STORM_FLOOR.width,h:STORM_FLOOR.height}:floor===5?{w:DARK_FLOOR.width,h:DARK_FLOOR.height}:floor===6?{w:SAKURA_FLOOR.width,h:SAKURA_FLOOR.height}:{w:C.width,h:C.height};
export const mapStationHidden=(x:number,y:number,floor=1)=>!!railStationAt(floor,x,y)||floor>=3&&railTrackAt(floor,x,y);
/** Hex bitset from the server: one bit per visited tile, shared only within this room/floor. */
const decoded=new Map<string,Uint8Array>();
export function explored(map:ExplorationMap|undefined,x:number,y:number,floor=1){const {w,h}=adventureMapSize(floor);if(x<0||y<0||x>=w||y>=h||mapStationHidden(x,y,floor))return false;const hex=map?.tiles??'';let bits=decoded.get(hex);if(!bits){bits=Uint8Array.from(hex.match(/../g)??[],b=>parseInt(b,16));decoded.set(hex,bits);if(decoded.size>8)decoded.delete(decoded.keys().next().value!);}const i=y*w+x;return !!(bits[i>>3]&(1<<(i&7)));}
export function mapFloorColor(x:number,y:number,floor=1){
 if(isElementalFloor(floor)){
  const tile=elementalTile(floor,x,y);
  if(inElementalArena(floor,x,y))return '#ce665f';
  if(tile==='M')return '#26354b';
  if(tile==='X'||tile==='Y')return '#fff1ba';
  if(floor>10)return '#'+accent(floor,x>35).toString(16).padStart(6,'0');
  return floor===7?'#62cfae':floor===8?'#f7cd77':floor===9?'#53c3e8':x<35?'#ed875a':'#7dbff2';
 }
 if(floor===6){const tile=sakuraTile(x,y);return inSakuraArena(x,y)?'#c76d83':tile==='B'?'#d7ac7e':tile==='W'?'#507b83':tile==='R'?'#d38e95':'#9d9e83';}
 if(floor===5){const tile=darkTile(x,y);return tile==='M'?'#34334b':inDarkArena(x,y)?'#ce665f':tile==='B'?'#af87dc':tile==='P'?'#a29bb0':'#8b879a';}
 if(floor===4){const tile=stormTile(x,y);return tile==='M'?'#343d59':inStormArena(x,y)?'#ce665f':tile==='B'?'#af87dc':tile==='P'?'#b4b4c8':'#8595b1';}
 if(floor===3){const tile=magmaTile(x,y);return tile==='M'?'#a74623':inMagmaArena(x,y)?'#ce665f':tile==='B'?'#ba85d7':tile==='V'?'#dab277':'#907f74';}const area=(floor===2?SNOW_FLOOR.areas:ADVENTURE_AREAS).find(a=>x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h);return area?.id==='boss'?'#c85d64':area&&['golem','spider','furnace'].includes(area.id)?'#a875cf':floor===2?'#819bb2':'#747a80';}
export function markPreviewMap(gs:any){if(!gs.preview||!gs.packet.adventure?.inside)return;const a=gs.packet.adventure,f=a.floor,{w,h}=adventureMapSize(f),bits=Uint8Array.from((a.exploration?.tiles??'').match(/../g)??[],(b:any)=>parseInt(b,16)),next=new Uint8Array(Math.ceil(w*h/8));next.set(bits.subarray(0,next.length));for(const p of gs.packet.players)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const x=p.x+dx,y=p.y+dy;if(x<0||y<0||x>=w||y>=h||mapStationHidden(x,y,f))continue;const i=y*w+x;next[i>>3]|=1<<(i&7);}const hex=Array.from(next,b=>b.toString(16).padStart(2,'0')).join('');if(hex!==a.exploration?.tiles)a.exploration={revision:(a.exploration?.revision??0)+1,tiles:hex};}
