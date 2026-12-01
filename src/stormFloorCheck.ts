import './main';
import {installOnlineScenes} from './online/townScene';
import {STORM_FLOOR as floor,stormTile} from './online/adventure/stormLayout';
import type {AdventureSnapshot} from './online/adventure/types';

const options=new URLSearchParams(location.search);
if((import.meta as ImportMeta&{env:{DEV:boolean}}).env.DEV&&options.get('mute')==='1'){
 const char={id:'qa',slot:1,name:'冒険者',gender:'male',level:24,hp:105,gold:2000,inventory:{potion:8,warp:2},
  gear:{weapon:true,weapon_key:'w_iron_dagger',armor:true,armor_key:'leather'},equipment:{weapon:['w_iron_dagger'],armor:['leather'],shield:[]}};
 const state:any={serverTime:Date.now(),clockReceivedAt:performance.now(),active:char,characters:[char],players:[],messages:[],drops:[]};
 let town:any,timer:ReturnType<typeof setTimeout>|undefined;
 const navigation=document.createElement('nav');
 navigation.setAttribute('aria-label','雷雲の天空楼プレビュー');
 navigation.style.cssText='position:fixed;top:0;left:0;z-index:999999;display:flex;gap:4px;max-width:100vw;overflow:auto;padding:5px;background:#16132a;color:#f3edff;white-space:nowrap';
 if(options.has('clean'))navigation.style.display='none';
 document.body.append(navigation);

 function position(x:number,y:number,phase='waiting',opened=false,relayDemo=false){
  clearTimeout(timer);
  const now=Date.now(),cleared=phase==='cleared';
  const enemies=structuredClone(floor.enemies).filter(enemy=>!opened||!enemy.elite);
  if(phase==='battle'||cleared)enemies.push({...floor.boss,hp:cleared?0:floor.boss.hp});
  const snapshot={
   version:1,enemies,keys:[],opened:[],discovered:['depth4'],tick:0,seq:0,telegraphs:[],events:[],
   stairs:cleared,trapDisabled:false,messages:[],stormGateOpen:opened,stormMidbossDown:opened||relayDemo,
   stormRelays:relayDemo?{[floor.relays[0].id]:now+35000}:{},stormRelaysSynchronized:opened,
   effectPanels:floor.effectPanels,bossEncounter:{phase,at:phase==='cleared'?now-100:now},
  };
  Object.assign(state,{serverTime:now,clockReceivedAt:performance.now(),
   players:[{character_id:'qa',name:char.name,gender:'male',x,y,dir:'up',armor:'leather',weapon:'w_iron_dagger'}],
   adventure:{id:'storm-preview',name:'雷雲の天空楼',creator:true,status:cleared?'cleared':'active',
    inside:true,floor:4,x,y,members:[],snapshot},
  });
  if(town?.sys?.isActive())town.scene.restart({state,preview:true});
 }

 function button(title:string,click:()=>void){
  const button=document.createElement('button');
  button.type='button';button.textContent=title;button.onclick=click;
  button.style.cssText='padding:6px 11px;color:#f2e9ff;background:#27243e;border:1px solid #9ca2e3;border-radius:4px';
  navigation.append(button);
 }

 button('入口',()=>position(floor.spawn.x,floor.spawn.y));
 button('空中橋',()=>position(35,38));
 button('中ボス',()=>position(19,28));
 button('西の導雷器',()=>position(floor.relays[0].x+1,floor.relays[0].y,'waiting',false,true));
 button('東の導雷器',()=>position(floor.relays[1].x-1,floor.relays[1].y,'waiting',false,true));
 button('雷冠の大門',()=>position(floor.gate.x+1,floor.gate.y+3,'waiting',true));
 button('雷冠鳥登場',()=>{
  const pad=floor.bossPad;
  position(pad.x,pad.y,'opening',true);
  timer=setTimeout(()=>{
   const snapshot=town.packet.adventure.snapshot as AdventureSnapshot;
   snapshot.bossEncounter={phase:'battle',at:Date.now()};
   snapshot.enemies=[...snapshot.enemies,{...floor.boss,dir:'down'}];
   town.adventureView?.sync();
  },2800);
 });

 const attacks=['分岐する雷撃','雷輪の連鎖','狙い澄ました落雷'];
 function cast(pattern:number){
  const {boss,arena}=floor,tx=boss.x,ty=boss.y+4;
  position(tx,ty,'battle',true);
  const tiles:AdventureSnapshot['telegraphs'][number]['tiles']=[];
  for(let y=arena.y;y<arena.y+arena.h;y++)for(let x=arena.x;x<arena.x+arena.w;x++){
   if(['#','M'].includes(stormTile(x,y))||(x===boss.x&&y===boss.y))continue;
   const forward=y-boss.y,side=Math.abs(x-boss.x),radius=Math.max(Math.abs(forward),side);
   const hit=pattern===0?forward>=1&&forward<=12&&(side===0||forward>=3&&side===Math.min(4,Math.floor((forward-1)/2))):
    pattern===1?[2,4,6].includes(radius)||radius===8&&(x+y)%2===(boss.x+boss.y)%2:Math.abs(x-tx)+Math.abs(y-ty)<=2;
   if(hit)tiles.push({x,y});
  }
  timer=setTimeout(()=>{
   const snapshot=town.packet.adventure.snapshot as AdventureSnapshot;
   const now=Date.now(),duration=[1350,1550,1750][pattern];
   snapshot.telegraphs=[{id:'storm-preview-'+now,source:boss.id,kind:pattern===0?'lightning':'storm',pattern,dir:'down',
    originX:boss.x,originY:boss.y,tiles,damage:0,remaining:2,name:attacks[pattern],castAt:now,resolvesAt:now+duration}];
   town.adventureView?.sync();
   timer=setTimeout(()=>{snapshot.telegraphs=[];town.adventureView?.sync();},duration+70);
  },600);
 }
 attacks.forEach((attack,pattern)=>button(attack,()=>cast(pattern)));
 button('討伐後',()=>position(floor.boss.x,floor.boss.y+1,'cleared',true));
 position(floor.spawn.x,floor.spawn.y);
 const ready=setInterval(()=>{
  const game=(window as any).__game,host=game?.scene?.keys?.TitleScene;
  if(!host?.sys?.isActive())return;
  clearInterval(ready);
  installOnlineScenes(host,()=>{});
  host.scene.start('OnlineTownScene',{state,preview:true});
  town=game.scene.keys.OnlineTownScene;
 },80);
}
