import '/src/main';
import {entryCourt} from '/src/online/adventure/entryCourt';
import {installOnlineScenes} from '/src/online/townScene';
import {MAGMA_FLOOR} from '/src/online/adventure/magmaLayout';
import type {AdventureSnapshot} from '/src/online/adventure/types';

import {STORM_FLOOR as storm} from '/src/online/adventure/stormLayout';
import {DARK_FLOOR as dark} from '/src/online/adventure/darkLayout';
import {SAKURA_FLOOR as sakura} from '/src/online/adventure/sakuraLayout';
import vaults from '/src/online/adventure/arcAnnex.json';
import {ELEMENTAL_FLOORS} from '/src/online/adventure/elementalLayout';
import hits from './hits.json';
import waves from '../zero/waves.json';
import {openZeroStairs} from '../../src/online/adventure/zeroStairs';
import techniques from './techniques.json';
const plans=[MAGMA_FLOOR,storm,dark,sakura,...ELEMENTAL_FLOORS]
const options = new URLSearchParams(location.search);
if((import.meta as ImportMeta & {env:{DEV:boolean}}).env.DEV && options.get('mute')==='1'){
 const id=options.get('f')==='0'?101:Number(options.get('f'))||100
 const floor:any=plans[id-3]
 const title=(p:any,i:number)=>p.name??['熔冠の火炉迷宮','雷雲の天空楼','黒蝕の王廟'][i]
 const select=document.createElement('select')
 const char={id:'qa',slot:1,name:'冒険者',gender:'male',level:18,hp:105,gold:2000,inventory:{potion:8,warp:2},
  gear:{weapon:true,weapon_key:'w_iron_dagger',armor:true,armor_key:'leather'},equipment:{weapon:['w_iron_dagger'],armor:['leather'],shield:[]}};
 const state:any={serverTime:Date.now(),clockReceivedAt:performance.now(),active:char,characters:[char],players:[],
  messages:[],drops:[],adventure:{}};
 let town:any, pendingAttacks:ReturnType<typeof setTimeout> | undefined;
 const nav=document.createElement('nav');
 nav.setAttribute('aria-label','階層プレビュー');
 nav.style.cssText='position:fixed;top:0;left:0;z-index:999999;display:flex;gap:4px;max-width:100vw;overflow:auto;padding:4px;background:#1f1813;color:#fff3de;white-space:nowrap';
 nav.hidden=options.has('clean');if(nav.hidden)nav.style.display='none';
 document.body.append(nav)
 plans.forEach((p,i)=>select.add(new Option((i===98?'零層 ':(i+3)+'F ')+title(p,i),String(i+3))))
 select.value=String(id)
 select.style.cssText='background:#191d28;color:#ffe1ae;padding:5px'
 select.onchange=()=>{options.set('f',select.value);location.search=options.toString()}
 nav.append(select)

 function position(x:number,y:number,phase='waiting',gate=false){
  clearTimeout(pendingAttacks);
  const now=Date.now(),cleared=phase==='cleared';
  const enemies=structuredClone(floor.enemies).filter(e=>!gate||!e.elite);
  if(phase==='battle' && floor.minions)enemies.push(...structuredClone(floor.minions));
  if(phase==='battle'||cleared)enemies.push({...floor.boss,hp:cleared?0:floor.boss.hp});
  const snapshot={version:1,enemies,keys:[],opened:[],discovered:floor.areas.map(a=>a.id),tick:0,seq:0,telegraphs:[],events:[],
   stairs:cleared,trapDisabled:false,messages:[],stormGateOpen:gate,darkGateOpen:gate,sakuraGateOpen:gate,elementGateOpen:gate,magmaGateOpen:gate,magmaMidbossDown:gate,
   effectPanels:floor.effectPanels,bossEncounter:{phase,at:phase==='cleared'?now-100:now}};
  Object.assign(state,{serverTime:now,clockReceivedAt:performance.now(),
   players:[{character_id:'qa',name:char.name,gender:'male',x,y,dir:'up',armor:'leather',weapon:'w_iron_dagger'}],
   adventure:{id:'magma-preview',name:title(floor,id-3),creator:true,status:cleared?'cleared':'active',
    inside:true,floor:id,x,y,members:[],snapshot}});
  if(town?.sys?.isActive()) town.scene.restart({state,preview:true});
 }

 function button(name:string,onClick:()=>void){
  const b=document.createElement('button');
  b.textContent=name;b.onclick=onClick;
  b.style.cssText='padding:6px 10px;color:#fff1d3;background:#30231e;border:1px solid #c49a62;border-radius:4px';
  nav.append(b);
 }


 const cache=floor.props.find((p:any)=>p.id==='waycache_'+id)
 const landing=entryCourt(id)!
 const boss=floor.boss,spot=(floor.crests??floor.relays??floor.seals??floor.valves)[0]
 function present(mode:string){
  if(mode==='start'||(mode==='station'&&!floor.railway))return position(floor.spawn.x,floor.spawn.y)
  if(mode==='cache'&&cache){
   const {x,y}=cache
   const near=(p:any)=>p.x===x&&p.y===y+2
   const clear=floor.rows[y+2]?.[x]==='.'&&!floor.enemies.some(near)&&!floor.props.some(near)
   return position(x,y+(clear?2:1))
  }
  if(mode==='station'&&floor.railway){const s=floor.railway.stations[0];return position(s.gateX,s.gateY-1)}
  if(mode==='bench')return position(landing.bench.x,landing.bench.y+1)
  if(mode==='arch')return position(landing.exit.x,landing.exit.y+1)
  if(mode==='route')return position(spot.x,spot.y+1)
  if(mode==='intro')return position(boss.x,boss.y+2,'opening',true)
  if(mode==='end')return position(boss.x,boss.y+2,'cleared',true)
  position(boss.x,boss.y+2,'battle',true)
 }
 function attack(){
  clearTimeout(pendingAttacks)
  const snapshot=town.packet.adventure.snapshot
  if(snapshot.bossEncounter.phase!=='battle'){present('boss');pendingAttacks=setTimeout(attack,900);return}
  const durationMs=[1350,1350,1550,1210][id-3]??(id===30?1730:1720)
  const castAt=Date.now(),resolvesAt=castAt+durationMs
  const tiles=hits[id]
  snapshot.telegraphs=[{id:'sample'+castAt,castAt,resolvesAt,durationMs,tiles,source:boss.id,kind:floor.prefix??['fire','storm','dark','sakura'][id-3],pattern:0,element:floor.element,dir:'down',originX:boss.x,originY:boss.y,damage:0,name:floor.skill??techniques[id-3],remaining:2}]
  if(id===101){
   const first=snapshot.telegraphs[0]
   snapshot.telegraphs=waves.map((tiles,i)=>({...first,tiles,id:first.id+':'+i,targetX:35,targetY:10,
     durationMs:durationMs+620*i,resolvesAt:resolvesAt+620*i,remaining:Math.ceil((durationMs+620*i)/1000)}))
  }
  town.adventureView.sync()
  function resolveNext(){
   snapshot.telegraphs.shift()
   town.adventureView?.sync()
   if(snapshot.telegraphs.length)pendingAttacks=setTimeout(resolveNext,620)
  }
  pendingAttacks=setTimeout(resolveNext,durationMs+100)
 }
 for(const [label,mode] of [['入口','start'],['駅','station'],['出発','arch'],['寄り道','cache'],['道中','route'],['登場','intro'],['ボス','boss'],['撃破','end']]){
  if(mode==='station'&&!floor.railway)continue
  button(label,()=>{options.set('mode',mode);history.replaceState(null,'',location.pathname+'?'+options.toString());present(mode)})
 }
 const vault=vaults[id-4]
 if(vault)button('宝物庫',()=>position(vault.entry.x,vault.entry.y))
 button('技を試す',attack)
 button('全体図',()=>location.assign('/design/arc50/guide.html?mute=1&noAudio=1#'+id))
 button('ボスの絵',()=>location.assign('/design/acting/index.html?mute=1&noAudio=1&f='+id))
 if(id===101)button('時の輪',()=>position(35,54))
 if(id===100)button('階段の選択',()=>openZeroStairs(choice=>{
  if(choice==='zero'){options.set('f','0');options.set('mode','start');location.search=options.toString()}
  if(choice==='town')present('end')
 }))
 present(options.get('mode')??'boss')
 // Leave enough space above the monster to inspect its crown and wings.
 const timer=setInterval(()=>{
  const game=(window as any).__game,host=game?.scene?.keys?.TitleScene;
  if(!host?.sys?.isActive())return
  clearInterval(timer)
  installOnlineScenes(host,()=>{})
  town=game.scene.keys.OnlineTownScene
  town.events.on('create',()=>{
   if(!['battle','opening','cleared'].includes(state.adventure.snapshot.bossEncounter.phase))return
   town.cameraFollow?.stop()
   const cam=town.cameras.main
   const frame=()=>cam.setZoom(.9).centerOn((boss.x+.5)*48,(boss.y+.5)*48)
   frame();town.events.on('postupdate',frame)
   town.events.once('shutdown',()=>town.events.off('postupdate',frame))
  })
  host.scene.start('OnlineTownScene',{state,preview:true})
 },80)
}
