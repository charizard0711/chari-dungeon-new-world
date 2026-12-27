import type {SixSkill} from './weaponSix';
import type {WorldPlayer} from './worldApi';

type Dir=WorldPlayer['dir'];
export type Technique=SixSkill & {type:string;variant:boolean};
export function sprite(images:HTMLImageElement[],id:number,h:number):HTMLCanvasElement;
export function perform(row:Technique,dir:Dir,ms:number):{phase:number;facing:Dir;lunge:number;height:number};
export function contact(row:Technique):number;
export function paintSix(c:CanvasRenderingContext2D,images:HTMLImageElement[],row:Technique,dir:Dir,ms:number,
 reach:number,tiles:{x:number;y:number}[],handX:number,handY:number):void;
