import './main';
import {installOnlineScenes} from './online/townScene';
import {MAGMA_FLOOR as floor} from './online/adventure/magmaLayout';
import type {AdventureSnapshot} from './online/adventure/types';

const options = new URLSearchParams(location.search);
if((import.meta as ImportMeta & {env:{DEV:boolean}}).env.DEV && options.get('mute')==='1'){
 const focusVent=options.get('focus')==='vent';
 const char={id:'qa',slot:1,name:'冒険者',gender:'male',level:18,hp:105,gold:2000,inventory:{potion:8,warp:2},
  gear:{weapon:true,weapon_key:'w_iron_dagger',armor:true,armor_key:'leather'},equipment:{weapon:['w_iron_dagger'],armor:['leather'],shield:[]}};
 const state:any={serverTime:Date.now(),clockReceivedAt:performance.now(),active:char,characters:[char],players:[],
  messages:[],drops:[],adventure:{}};
 let town:any, pendingAttacks:ReturnType<typeof setTimeout> | undefined;
 const nav=document.createElement('nav');
 nav.setAttribute('aria-label','熔冠の火炉迷宮プレビュー');
 nav.style.cssText='position:fixed;top:0;left:0;z-index:999999;display:flex;gap:4px;max-width:100vw;overflow:auto;padding:4px;background:#1f1813;color:#fff3de;white-space:nowrap';
 nav.hidden=options.has('clean');if(nav.hidden)nav.style.display='none';
 document.body.append(nav);

 function position(x:number,y:number,phase='waiting',gate=false){
  clearTimeout(pendingAttacks);
  const now=Date.now(),cleared=phase==='cleared';
  const enemies=structuredClone(floor.enemies).filter(e=>!gate||!e.elite);
  if(phase==='battle'||cleared)enemies.push({...floor.boss,hp:cleared?0:floor.boss.hp});
  const snapshot={version:1,enemies,keys:[],opened:[],discovered:['depth3'],tick:0,seq:0,telegraphs:[],events:[],
   stairs:cleared,trapDisabled:false,messages:[],magmaGateOpen:gate,magmaMidbossDown:gate,
   effectPanels:floor.effectPanels,bossEncounter:{phase,at:phase==='cleared'?now-100:now}};
  Object.assign(state,{serverTime:now,clockReceivedAt:performance.now(),
   players:[{character_id:'qa',name:char.name,gender:'male',x,y,dir:'up',armor:'leather',weapon:'w_iron_dagger'}],
   adventure:{id:'magma-preview',name:'熔冠の火炉迷宮',creator:true,status:cleared?'cleared':'active',
    inside:true,floor:3,x,y,members:[],snapshot}});
  if(town?.sys?.isActive()) town.scene.restart({state,preview:true});
 }

 function button(name:string,onClick:()=>void){
  const b=document.createElement('button');
  b.textContent=name;b.onclick=onClick;
  b.style.cssText='padding:6px 10px;color:#fff1d3;background:#30231e;border:1px solid #c49a62;border-radius:4px';
  nav.append(b);
 }

 button('入口',()=>position(floor.spawn.x,floor.spawn.y));
 button('西の迷路',()=>position(13,39));
 button('中ボス',()=>position(18,30));
 button('西の弁',()=>position(21,19));
 button('東の弁',()=>position(44,19));
 button('閉じた圧力錠',()=>position(33,18));
 button('竜の門',()=>position(33,18,'waiting',true));
 button('ドラゴン登場',()=>{
  position(floor.boss.x,floor.boss.y+2,'opening',true);
  pendingAttacks=setTimeout(()=>position(33,11,'battle',true),2750);
 });
 function fire(pattern:number){
  position(33,11,'battle',true);
  const now=Date.now()+900,source=floor.boss;
  const tiles=pattern===0?Array.from({length:6},(_,i)=>Array.from({length:1+Math.floor(i/2)*2},(_,j)=>({x:source.x+j-Math.floor(i/2),y:source.y+i+1}))).flat():
   pattern===1?Array.from({length:6},(_,i)=>[{x:33,y:7+i},{x:27+i,y:10},{x:34+i,y:10}]).flat():
    [{x:30,y:7},{x:36,y:8},{x:33,y:9},{x:32,y:11},{x:35,y:12},{x:29,y:10},{x:37,y:11}];
  pendingAttacks=setTimeout(()=>{
   const snapshot=town.packet.adventure.snapshot as AdventureSnapshot;
   snapshot.telegraphs=[{id:'preview-'+now,source:source.id,kind:'fire',pattern,dir:'down',originX:source.x,originY:source.y,
    tiles,damage:0,remaining:2,name:['火炎放射','熔岩衝撃波','熔星落とし'][pattern],castAt:now,resolvesAt:now+1800}];
   town.adventureView?.sync();
   pendingAttacks=setTimeout(()=>{snapshot.telegraphs=[];town.adventureView?.sync();},1850);
  },900);
 }
 button('火炎放射',()=>fire(0));button('熔岩衝撃波',()=>fire(1));button('熔星落とし',()=>fire(2));
 button('討伐後',()=>position(33,9,'cleared',true));

 if(focusVent)position(37,32);
 else position(floor.spawn.x,floor.spawn.y);
 const timer=setInterval(()=>{
  const game=(window as any).__game,host=game?.scene?.keys?.TitleScene;
  if(!host?.sys?.isActive())return;
  clearInterval(timer);
  installOnlineScenes(host,()=>{});
  town=game.scene.keys.OnlineTownScene;
  if(focusVent)town.events.once('create',()=>{
   const camera=town.cameras.main;
   town.cameraFollow?.stop();
   camera.removeBounds();
   const frameVent=()=>camera.setZoom(camera.width<470?1.3:1.55).centerOn(38*48,34.55*48);
   frameVent();
   town.events.on('postupdate',frameVent);
   town.events.once('shutdown',()=>town.events.off('postupdate',frameVent));
  });
  host.scene.start('OnlineTownScene',{state,preview:true});
 },80);
}
