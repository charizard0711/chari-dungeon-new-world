import type {WorldState} from './worldApi';
import {SessionBag} from './sessionBag';
import {online} from './api';
import {boundedRequest,recordRequest} from './requestTiming';

export function createSessionPoll(){
 let cache=new SessionBag(),supported=true,roomMetadata=true;
 return async(current:WorldState,town:boolean,direction?:string,retry=false)=>{
  if(!supported||!online)return;
  const attack=direction!==undefined;
  const client=online,started=performance.now(),action=attack?'attack':town?'online_town_metadata':'poll';
  // A delayed poll and a new attack can overlap. Match each response to its own baseline.
  const request=cache.fork();
  try{
   const metadata=!attack&&!town&&roomMetadata;
   const {data,error}=await boundedRequest(signal=>(metadata?client.rpc(retry?'online_room_metadata_retry':'online_room_metadata',{known:request.token}):client.rpc(
    attack?'online_session_attack':'online_session_poll',
    attack?{known:request.token,direction}:{known:request.token,town_only:town}
   )).abortSignal(signal),attack?8000:2200);
   if(metadata&&error?.code==='PGRST202'){roomMetadata=false;return;}
   // Only a missing endpoint can safely fall back before a write.
   if(error?.code==='PGRST202'||(!attack&&error?.code==='42883')){supported=false;return;}
   if(error)throw Error(error.message);
   const received=performance.now();
   if(metadata&&data?.combatOnly){
    recordRequest(action,received-started,'deferred');
    throw Object.assign(new Error(''),{name:'DeferredPoll',pulse:{...data.combatOnly,
     clockReceivedAt:received,clockLatencyMs:Math.min(250,(received-started)/2)}});
   }
   if(!attack&&data?.pollDeferred){
    recordRequest(action,received-started,'deferred');
    const deferred=new Error('');deferred.name='DeferredPoll';throw deferred;
   }
   const restored=data&&!data.worldChanged&&request.restore(data,current);
   if(!restored){
    cache=new SessionBag();
    if(attack)throw Error('攻撃後の状態を再確認しています。');
    return;
   }
   cache=request;
   recordRequest(action,received-started,'ok');
   return {...restored,clockReceivedAt:received,clockLatencyMs:Math.min(250,(received-started)/2)};
  }catch(error){
   const name=(error as Error).name;
   if(name!=='DeferredPoll')recordRequest(action,performance.now()-started,name==='RequestTimeout'?'timeout':'error');
   throw error;
  }
 };
}