import {snowBlocked} from './snowLayout';
import {deepRailGateBlocked} from './railRoute';
import {magmaBlocked} from './magmaLayout';
import {stormBlocked} from './stormLayout';
import {darkBlocked} from './darkLayout';
import {elementalBlocked,isElementalFloor} from './elementalLayout';
import {sakuraBlocked} from './sakuraLayout';
import type {AdventureSnapshot} from './types';
import {inStage} from './stage';
import {insideRect,MAZE_LAMPS} from './scenery';
import {bossChestBlocks,fixedChestBlocks} from './chests';
import {MAP_A,MAP_A_AREAS,MAP_A_PROPS,MAP_A_GATES,MAP_A_ENEMIES} from './mapAConfig';
export interface AdventureArea{id:string;name:string;label?:string;x:number;y:number;w:number;h:number;sx:number;sy:number;color:number;}
export const ADVENTURE_W=MAP_A.width,ADVENTURE_H=MAP_A.height;
export const ADVENTURE_AREAS:AdventureArea[]=MAP_A_AREAS;
export const ADVENTURE_GATES=MAP_A_GATES,ADVENTURE_PROPS=MAP_A_PROPS,ADVENTURE_MONSTERS=MAP_A_ENEMIES;
export const ADVENTURE_TRAPS:{x:number;y:number}[]=[];
export const ADVENTURE_CONFIG={...MAP_A,version:5,traps:ADVENTURE_TRAPS};
export const mazeStageGround=(arena:boolean,x:number,y:number)=>inStage(arena,x,y)&&MAP_A.rows[y]?.[x]==='.';
export const mazePortalOpening=(x:number,y:number)=>{
 const {rear}=MAP_A.boss;
 return x>=rear.x&&x<rear.x+rear.w&&(y===rear.y||y===rear.y+1);
};
/** North platform extends the world without relocating saved dungeon coordinates. */
export function northStationFloor(x:number,y:number){const s=MAP_A.railway.stations.find(s=>s.id==='boss')!;return y<0&&((x>s.x&&x<s.trackX&&y>s.y&&y<s.y+s.h-1)||(x>=54&&x<=55&&y===-1));}
type CollisionState={
 railGates?:Record<string,boolean>;
 keys?:string[];
 floor?:number;
 stairs?:boolean;
 bridge?:AdventureSnapshot['bridge']|{phase:string;rock?:{x:number;y:number}};
 brokenFloors?:{x:number;y:number}[];
 bossEncounter?:{phase:string};
 snowGateOpen?:boolean;
 wallBroken?:boolean;
 snowball?:AdventureSnapshot['snowball'];
 magmaGateOpen?:boolean;
 stormGateOpen?:boolean;
 darkGateOpen?:boolean;
 sakuraGateOpen?:boolean;
 elementGateOpen?:boolean;
 elementAlt?:boolean;
 iceWalls?:AdventureSnapshot['iceWalls'];
 bossChest?:AdventureSnapshot['bossChest'];
};

export const entrySafe=(x:number,y:number)=>x>=39&&x<=55&&y>=70;
export const bridgeRock=(s?:CollisionState)=>s?.bridge?.rock??{x:72,y:67};
export function adventureBlocked(x:number,y:number,state?:CollisionState,opened?:readonly string[]){
 if(bossChestBlocks(state?.bossChest,x,y))return true;
 if(state?.floor!==2&&state?.brokenFloors?.some(p=>p.x===x&&p.y===y))return true;
 if(state?.floor===2)return snowBlocked(x,y,state,opened);
 if(state?.floor===6)return sakuraBlocked(x,y,state,opened);
 if(state?.floor&&state.floor>=3&&deepRailGateBlocked(state.floor,x,y,state.railGates))return true;
 if(isElementalFloor(state?.floor))return elementalBlocked(state.floor,x,y,state,opened);
 if(state?.floor===3)return magmaBlocked(x,y,state,opened);
 if(state?.floor===4)return stormBlocked(x,y,state,opened);
 if(state?.floor===5)return darkBlocked(x,y,state,opened);
 const rock=bridgeRock(state);if(rock.x===x&&rock.y===y)return true;
 if((y===72&&(x===45||x===46))||(y===73&&(x===53||x===54)))return true;
 if(MAZE_LAMPS.some(tile=>tile.x===x&&tile.y===y))return true;
 if(MAP_A.rows[y]?.[x]!=='.'&&!northStationFloor(x,y))return true;
 if(ADVENTURE_PROPS.some(p=>p.x===x&&p.y===y&&
  (p.kind!=='chest'||fixedChestBlocks(p.id,opened))&&
  (p.id!=='stairs'||state?.stairs)&&!(p.kind==='rail'&&state?.railGates?.[p.id==='rail_entry'?'entry':'boss'])))return true;
 if(insideRect(x,y,MAP_A.cooperative.bridge)&&state?.bridge?.phase!=='up')return true;
 if((insideRect(x,y,MAP_A.boss.exit)||insideRect(x,y,MAP_A.boss.rear))&&['opening','battle','returning'].includes(state?.bossEncounter?.phase??''))return true;
 return ADVENTURE_GATES.some(g=>!(g.key==='both'?(state?.keys??[]).includes('amber')&&(state?.keys??[]).includes('violet'):(state?.keys??[]).includes(g.key))&&insideRect(x,y,g));
}
export const adventureAreaAt=(x:number,y:number)=>ADVENTURE_AREAS.find(a=>insideRect(x,y,a));
