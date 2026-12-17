import {motionDecoder} from './motionStream';
import type {SupabaseClient} from '@supabase/supabase-js';

const url=(import.meta as any).env.VITE_ZERO_GAME_WS as string|undefined;
export const dedicated=!!url;
type Reply={data:any;error?:{message:string;code?:string}};
type Pending={resolve:(value:Reply)=>void;reject:(error:Error)=>void};
export function gameClient(authClient:SupabaseClient){
 if(!url)return authClient;
 const endpoint=new URL(url);
 if(endpoint.protocol!=='wss:'&&!(endpoint.protocol==='ws:'&&['127.0.0.1','localhost'].includes(endpoint.hostname)&&['127.0.0.1','localhost'].includes(location.hostname)))throw Error('安全なゲーム接続を設定してください。');
 let socket:WebSocket|undefined,connecting:Promise<WebSocket>|undefined,seq=0,version=0;
 let activeToken:string|undefined;
 const pending=new Map<number,Pending>();
 const lost=()=>Error('Network: ゲームサーバーとの接続が切れました。');
 function reset(){
  version++;activeToken=undefined;
  const prev=socket;socket=undefined;connecting=undefined;prev?.close();
  for(const job of pending.values())job.reject(lost());
  pending.clear();
 }
 authClient.auth.onAuthStateChange((event,session)=>{
  if(event==='SIGNED_OUT'||(activeToken&&(event==='TOKEN_REFRESHED'||event==='SIGNED_IN')&&session?.access_token!==activeToken))reset();
 });
 function connect(){
  if(connecting)return connecting;
  const generation=version;
  connecting=(async()=>{
   const {data}=await authClient.auth.getSession();
   if(!data.session||generation!==version)throw lost();
   const token=activeToken=data.session.access_token;
   return new Promise<WebSocket>((resolve,reject)=>{
    const decode=motionDecoder();
    const ws=socket=new WebSocket(endpoint);
    const timer=setTimeout(()=>ws.close(),9000);
    ws.onopen=()=>ws.send(JSON.stringify({token,motion:1}));
    ws.onmessage=e=>{
     if(socket!==ws)return;
     let msg;
     try{msg=decode(JSON.parse(e.data))}catch{ws.close();return}
     if(msg.ready){clearTimeout(timer);resolve(ws);return}
     pending.get(msg.id)?.resolve(msg);
    };
    ws.onclose=()=>{clearTimeout(timer);reject(lost());if(socket===ws)reset()};
   });
  })().catch(e=>{if(generation===version)reset();throw e});
  return connecting;
 }
 async function request(name:string,args:unknown,signal?:AbortSignal){
  const ws=await connect();
  if(signal?.aborted||socket!==ws||ws.readyState!==WebSocket.OPEN)throw lost();
  const id=++seq;
  return new Promise<Reply>((resolve,reject)=>{
   const abort=()=>{clear();reject(lost())};
   const timeout=setTimeout(abort,12000);
   const clear=()=>{clearTimeout(timeout);pending.delete(id);signal?.removeEventListener('abort',abort)};
   signal?.addEventListener('abort',abort,{once:true});
   pending.set(id,{resolve:r=>{clear();resolve(r)},reject:e=>{clear();reject(e)}});
   try{ws.send(JSON.stringify({id,name,args}))}catch{abort()}
  });
 }
 // Preserve the two request forms used by the game. Never replay writes on another backend.
 function rpc(name:string,args={}){
  let result:Promise<Reply>|undefined;
  return {
   abortSignal:(signal:AbortSignal)=>result??=request(name,args,signal),
   then:(ok:(r:Reply)=>unknown,fail:(e:Error)=>unknown)=>(result??=request(name,args)).then(ok,fail)
  };
 }
 return new Proxy(authClient,{get(target,key){return key==='rpc'?rpc:Reflect.get(target,key,target)}});
}
