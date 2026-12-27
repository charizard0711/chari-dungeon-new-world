import type Phaser from 'phaser';
import type {AdventureSnapshot} from './adventure/types';
export function preloadArsenal():Promise<unknown>;
export function renderArsenal(scene:Phaser.Scene,snapshot:AdventureSnapshot,now:number,visible:(x:number,y:number)=>boolean):void;
