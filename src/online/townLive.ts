import {online} from './api';
import {boundedRequest,recordRequest} from './requestTiming';
import type {OnlineCharacter,WorldState} from './worldApi';

type TownLive = Pick<WorldState,'players'|'messages'|'trainingHits'|'drops'|'npcs'> & {
 characterId: string;
 deferred?: boolean;
 spiritSkillStepsRemaining?: OnlineCharacter['spiritSkillStepsRemaining'];
 progress?: Pick<OnlineCharacter,'id'|'hp'|'skillStepsRemaining'|'timeStopTurns'|'spiritSkillStepsRemaining'>;
 walkBatch?:WorldState['walkBatch'];
 townHeal?:number;
};

/** Undefined means the server has not deployed the lightweight endpoint yet. */
export async function townLive(afterMessage:number,afterHit:number,steps?:{x:number;y:number}[]):Promise<TownLive|undefined>{
 if(!online)throw Error('オンラインに接続できません。');
 const client=online,start=performance.now();
 const rpc=steps?'online_town_walk':'online_town_live';
 try{
  const {data,error}=await boundedRequest(signal=>client.rpc(rpc,{
   after_message:afterMessage,after_hit:afterHit,...(steps?{payload:{steps}}:{})
  }).abortSignal(signal),2000);
  if(error?.code==='PGRST202'||error?.code==='42883')return;
  if(error)throw Error(error.message);
  if(!data.deferred)recordRequest(rpc,performance.now()-start,'ok');
  return data;
 }catch(error){
  recordRequest(rpc,performance.now()-start,(error as Error).name==='RequestTimeout'?'timeout':'error');
  throw error;
 }
}

export function mergeTownLive(state:WorldState,live:TownLive):WorldState|undefined{
 if(live.deferred||state.active?.id!==live.characterId)return;
 const spiritSkillStepsRemaining=live.progress?.spiritSkillStepsRemaining??live.spiritSkillStepsRemaining??state.active.spiritSkillStepsRemaining;
 const active=live.progress||spiritSkillStepsRemaining!==state.active.spiritSkillStepsRemaining
  ?{...state.active,...live.progress,spiritSkillStepsRemaining}:state.active;
 return {...state,players:live.players,drops:live.drops,npcs:live.npcs,
  active,
  walkBatch:live.walkBatch,townHeal:live.townHeal??state.townHeal,
  messages:live.messages.length?[...state.messages,...live.messages].slice(-100):state.messages,
  trainingHits:live.trainingHits?.length?[...(state.trainingHits??[]),...live.trainingHits].slice(-100):state.trainingHits
 };
}
