import {online} from './api';
import {lobbyCharacters,world,type WorldState} from './worldApi';
import {sanctuaryState,isSanctuary} from './firstSteps';

const key='zero:running:v2';
export function clearReturn(){
 try{sessionStorage.removeItem(key)}catch{}
}
export function trackReturn(scene:Phaser.Scene,state:WorldState){
 if(!state.active)return;
 const id=state.active.id,training=isSanctuary(state);
 const save=()=>{
  try{sessionStorage.setItem(key,JSON.stringify({id,training,time:Date.now()}))}catch{}
 };
 save();
 const timer=setInterval(save,10000);
 window.addEventListener('pagehide',save);
 scene.events.once('shutdown',()=>{clearInterval(timer);window.removeEventListener('pagehide',save);clearReturn()});
}
export function resumeOnReload():Promise<WorldState|null>|undefined{
 if(!online||(performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)?.type!=='reload')return;
 try{
  const ticket=JSON.parse(sessionStorage.getItem(key)??'null');
  if(!ticket||typeof ticket.id!=='string'||!(Date.now()-ticket.time<180000))return;
  const client=online;
  return (async()=>{
   const {data}=await client.auth.getSession();
   if(!data.session||data.session.user.is_anonymous)return null;
   if(ticket.training){
    const roster=await lobbyCharacters();
    const hero=roster.characters.find(c=>c.id===ticket.id);
    if(!hero)return null;
    const reply=await client.rpc('online_sanctuary',{cid:hero.id,choice:'check'});
    if(reply.error)return null;
    if(reply.data===true)return sanctuaryState(hero);
   }
   // Poll preserves server coordinates, room, active effects and combat clocks. Never join over a different active session.
   for(let attempt=0;attempt<3;attempt++){
    try{
     const state=await world('poll');
     if(state.active?.id!==ticket.id)return null;
     return state.players.some(p=>p.character_id===ticket.id)?state:null;
    }catch{if(attempt<2)await new Promise(resolve=>setTimeout(resolve,300))}
   }
   return null;
  })().catch(()=>null);
 }catch{return}
}
