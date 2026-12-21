import type {MoonLook} from './look';
import type {Dir} from '../../types';
export type Motion = 'idle'|'walk'|'attack'|'skill'|'fall'|'rise'|'sit'|'chant';
export interface Outfit {gauntlet?:HTMLCanvasElement|null;mantleGrade?:string;auraColor?:import('../celestialAura').CelestialAuraColor;hood:boolean;weapon:MoonLook['weapon']}
export interface Pose {head:[number,number];angle:number;offAngle:number;hand:[number,number];offHand:[number,number];length:number;cel:number}
export function outfit(look:MoonLook,portraitOnly?:boolean):Promise<Outfit>;
export function renderActor(c:CanvasRenderingContext2D,x:number,y:number,size:number,suit:Outfit,dir:Dir,action:Motion,phase:number,ms:number,fx?:boolean,charged?:boolean):Pose;
export function frame(suit:Outfit,dir:Exclude<Dir,'left'>,action:Motion,phase:number):Pose;
export function clearPaint():void;
