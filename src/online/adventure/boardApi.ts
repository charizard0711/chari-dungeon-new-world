import {online} from '../api';
import {boundedRequest} from '../requestTiming';

export type RecruitGoal='explore'|'treasure'|'boss';
export interface BoardListing {
 id:string;
 name:string;
 goal:RecruitGoal;
 floor:number;
 remaining:number;
 locked:boolean;
}
export interface OwnAdventure {
 id:string;
 name:string;
 maxFloor:number;
 parked:boolean;
 goal:RecruitGoal|null;
 recruitName?:string|null;
 floor:number|null;
 remaining:number;
 available:number;
 recruiting:boolean;
 completed?:boolean;
 zeroCleared?:boolean;
 locked:boolean;
}
export interface BoardGuest {
 id:string;
 name:string;
 floor:number;
 maxFloor:number;
}
export interface AdventureBoardState {
 own:OwnAdventure|null;
 guest:BoardGuest|null;
 listings:BoardListing[];
}
export async function loadAdventureBoard():Promise<AdventureBoardState>{
 if(!online)throw Error('オンラインに接続できません。');
 const client=online;
 const {data,error}=await boundedRequest(signal=>client.rpc('online_adventure_board').abortSignal(signal),2400);
 if(error)throw Error(error.message);
 return data as AdventureBoardState;
}
