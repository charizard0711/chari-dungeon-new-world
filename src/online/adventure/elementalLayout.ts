import {withExpedition} from './expeditions';
import {entryCourtBlocked} from './entryCourt';
import {withVault} from './arcAnnex';
import arcMaps from './arcMaps.json';
import steam from './floor21-steam.json';
import aurora from './floor22-aurora.json';
import torrent from './floor23-torrent.json';
import cinder from './floor24-cinder.json';
import chime from './floor25-chime.json';
import abyss from './floor26-abyss.json';
import solar from './floor27-solar.json';
import blizzard from './floor28-blizzard.json';
import umbra from './floor29-umbra.json';
import prism from './floor30-prism.json';
import wind from './floor7-wind.json';
import light from './floor8-light.json';
import water from './floor9-water.json';
import twin from './floor10-twin.json';
import spore from './floor11-spore.json';
import sand from './floor12-sand.json';
import wreck from './floor13-wreck.json';
import gear from './floor14-gear.json';
import tempest from './floor15-tempest.json';
import root from './floor16-root.json';
import rose from './floor17-rose.json';
import mirror from './floor18-mirror.json';
import rift from './floor19-rift.json';
import scales from './floor20-scales.json';
import {buildAbyssWallCorners} from './abyssWallCorners';
import {fixedChestBlocks} from './chests';

export const ELEMENTAL_FLOORS=[
 withExpedition(withVault(wind,7),7),
 withExpedition(withVault(light,8),8),
 withExpedition(withVault(water,9),9),
 withExpedition(withVault(twin,10),10),
 withExpedition(withVault(spore,11),11),
 withExpedition(withVault(sand,12),12),
 withExpedition(withVault(wreck,13),13),
 withExpedition(withVault(gear,14),14),
 withExpedition(withVault(tempest,15),15),
 withExpedition(withVault(root,16),16),
 withExpedition(withVault(rose,17),17),
 withExpedition(withVault(mirror,18),18),
 withExpedition(withVault(rift,19),19),
 withExpedition(withVault(scales,20),20),
 withExpedition(withVault(steam,21),21),
 withExpedition(withVault(aurora,22),22),
 withExpedition(withVault(torrent,23),23),
 withExpedition(withVault(cinder,24),24),
 withExpedition(withVault(chime,25),25),
 withExpedition(withVault(abyss,26),26),
 withExpedition(withVault(solar,27),27),
 withExpedition(withVault(blizzard,28),28),
 withExpedition(withVault(umbra,29),29),
 withExpedition(withVault(prism,30),30),
 ...arcMaps.map(p=>withExpedition(p,p.floor))] as const;
export const isElementalFloor=(n?:number):n is 7|8|9|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99|100|101=>
 n!==undefined&&Number.isInteger(n)&&n>=7&&n<7+ELEMENTAL_FLOORS.length;
export function elementalFloor(n:number){
 const plan=ELEMENTAL_FLOORS[n-7];
 if(!plan)throw new Error('Unknown elemental floor '+n);
 return plan;
}
type State={elementGateOpen?:boolean;elementAlt?:boolean;bossEncounter?:{phase:string};stairs?:boolean};
const props=ELEMENTAL_FLOORS.map(plan=>new Map(plan.props.map(p=>[p.y*plan.width+p.x,p])));
export const elementalTile=(n:number,x:number,y:number)=>elementalFloor(n).rows[y]?.[x]??'#';
// Build only the active map's masks when first drawn; boot and town should not scan inactive floors.
const cornerMasks: Array<ReturnType<typeof buildAbyssWallCorners>>=[];
export function elementalWallCorners(n:number,x:number,y:number){
 if(!cornerMasks[n-7]){
  const plan=elementalFloor(n);
  cornerMasks[n-7]=buildAbyssWallCorners(plan.width,plan.height,(a,b)=>plan.rows[b]?.[a]??'#');
 }
 return cornerMasks[n-7](x,y);
}
export const inElementalArena=(n:number,x:number,y:number)=>{
 const r=elementalFloor(n).arena;
 return x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h;
};
export function elementalGateClosed(_n:number,s?:State){
 const p=s?.bossEncounter?.phase;
 return !s?.elementGateOpen||p==='opening'||p==='battle';
}
export function elementalBarrier(n:number,x:number,y:number,s?:State){
 const v=elementalTile(n,x,y);
 return v==='#'||v==='R'&&elementalGateClosed(n,s);
}
export function elementalBlocked(n:number,x:number,y:number,s?:State,opened?:readonly string[]){
 if(entryCourtBlocked(n,x,y))return true;
 const tile=elementalTile(n,x,y);
 if(tile==='M'||tile==='T'||elementalBarrier(n,x,y,s))return true;
 if(tile==='X'||tile==='Y')return (tile==='Y')===!!s?.elementAlt;
 const prop=props[n-7].get(y*elementalFloor(n).width+x);
 if(!prop)return false;
 if(prop.kind==='chest')return fixedChestBlocks(prop.id,opened);
 return prop.kind==='portal'||prop.kind==='stairs'&&!!s?.stairs;
}
