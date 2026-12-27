import type {Technique} from './sixFx.js';
export function finale(c:CanvasRenderingContext2D,row:Technique&{finisher:boolean;name:string},dir:string,
 t:number,width:number,height:number,stamp:(id:number,hue:number)=>HTMLCanvasElement):void;
