export interface RequestTiming{action:string;ms:number;status:'ok'|'error'|'timeout'|'deferred';at:number;}
const recent:RequestTiming[]=[];
/** Only operational metadata; never log payloads, accounts, chat or tokens. */
export function recordRequest(action:string,ms:number,status:RequestTiming['status']){recent.push({action,ms:Math.round(ms),status,at:Date.now()});if(recent.length>100)recent.shift();}
export function recentRequestTimings(){return recent.map(row=>({...row}));}
export async function boundedRequest<T>(run:(signal:AbortSignal)=>PromiseLike<T>,timeoutMs=8000):Promise<T>{
 const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([Promise.resolve().then(()=>run(controller.signal)),new Promise<never>((_,reject)=>{timer=setTimeout(()=>{controller.abort();const error=new Error('通信が遅れています。状態を再確認します。');error.name='RequestTimeout';reject(error);},timeoutMs);})]);}
 finally{if(timer)clearTimeout(timer);}
}

/** Same-room peers see the same UUID ordering even if packet order differs. */
export function firstMetadataOffset(roster:readonly {id:string}[]|undefined,id:string|undefined,random=Math.random()){
 const ids=(roster??[]).map(p=>p.id).sort();
 const slot=id?ids.indexOf(id):-1;
 return slot<0?Math.floor(random*800):slot*250+Math.floor(random*80);
}

export function backgroundRetryDelay(failures:number,baseMs:number,maxMs:number){
 return Math.min(maxMs,baseMs*2**Math.min(failures,8));
}

// Stagger observers after a nonblocking room lock miss. Never retry mutations here.
export function deferredReadDelay(kind:'poll'|'combat',attempt:number,random=Math.random()){
 // First metadata miss already delivered combat. One short jittered retry,
 // then back off. The scene cancels retries when an action takes priority.
 if(kind==='poll'&&attempt===1)return 80+Math.round(random*100);
 const base=kind==='combat'?160:420;
 const cap=kind==='combat'?800:3000;
 return Math.min(cap,Math.round((base+random*base*.75)*2**Math.min(3,Math.max(0,attempt-(kind==='combat'?1:2)))));
}
