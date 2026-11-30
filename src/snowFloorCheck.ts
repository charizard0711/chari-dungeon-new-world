import './main';
import {installOnlineScenes} from './online/townScene';
import {SNOW_FLOOR as snow} from './online/adventure/snowLayout';

if((import.meta as ImportMeta & {env:{DEV:boolean}}).env.DEV&&new URLSearchParams(location.search).get('mute')==='1'){
 const adventure={
  id:'preview-snow-floor',name:'白嶺の氷鐘堂',creator:true,status:'active',inside:true,floor:2,...snow.spawn,railUnlocked:true,
  railGates:{entry:false,boss:false},railTrip:null,members:[],
  snapshot:{version:1,enemies:structuredClone(snow.enemies),keys:[],opened:[],discovered:['depth2'],tick:0,seq:0,telegraphs:[],events:[],stairs:false,trapDisabled:false,messages:[],
   goldChests:['snow_chest_6'],effectPanels:snow.effectPanels,snowGateOpen:true,bridge:{phase:'down',at:0},bossEncounter:{phase:'waiting',at:0},iceWalls:[]}
 };
 const character={id:'qa',slot:1,name:'冒険者',gender:'male',level:8,hp:105,gold:2000,inventory:{potion:4,warp:2},gear:{weapon:true,weapon_key:'w_iron_dagger',armor:true,armor_key:'leather'},equipment:{weapon:['w_iron_dagger'],armor:['leather'],shield:[]}};
 const actor={character_id:'qa',name:character.name,gender:'male',...snow.spawn,dir:'down',armor:'leather',weapon:'w_iron_dagger'};
 const world={serverTime:Date.now(),clockReceivedAt:performance.now(),characters:[character],active:character,players:[actor],messages:[],drops:[],adventure};
 const bar=document.createElement('nav');
 bar.setAttribute('aria-label','第2層プレビュー');
 bar.style.cssText='position:fixed;left:0;top:0;z-index:999999;display:flex;gap:4px;max-width:100vw;overflow:auto;padding:4px;background:#0d1d2c;color:white;white-space:nowrap';
 bar.hidden=new URLSearchParams(location.search).has('clean');
 if(bar.hidden)bar.style.display='none';
 document.body.append(bar);
 let town:any;
 const button=(label:string,act:()=>void)=>{
  const b=document.createElement('button');
  b.textContent=label;
  b.style.cssText='padding:5px 9px;color:#e1f8ff;background:#192d40;border:1px solid #6d8da3;border-radius:4px';
  b.onclick=act;
  bar.append(b);
 };
 function state(){return town?.packet??world;}
 function relocate(x:number,y:number){
  const p=state();
  Object.assign(p.adventure,{x,y,railTrip:null});
  Object.assign(p.players[0],{x,y,railTrip:undefined});
  town?.scene.restart({state:p,preview:true});
 }
 for(const [name,x,y] of [
  ['暖炉',35,67],['雪松',30,49],['風見の峠',10,47],['鏡氷の湖',54,49],['炉跡',14,32],
  ['氷蔵',59,29],['検問所',35,34],['氷鐘堂',35,18],
  ['入口駅',39,74],['裏口駅',44,7]
 ] as const)button(name,()=>relocate(x,y));
 button('雪原の敵が動く',()=>{
  relocate(54,49);
  for(let i=1;i<=4;i++)setTimeout(()=>{
   const s=state().adventure.snapshot;
   s.enemies=s.enemies.map((e:any)=>e.x>=50&&e.x<63&&e.y>=44&&e.y<55?{...e,
    x:e.x+(i%2?1:-1),dir:i%2?'right':'left'}:e);
   town.adventureView?.sync();
  },650+i*470);
 });
 button('橋の昇降',()=>{
  const {snapshot}=state().adventure;
  snapshot.bridge={phase:snapshot.bridge.phase==='up'?'down':'up',at:Date.now()};
 });
 button('ボス登場',()=>{
  const {snapshot}=state().adventure;
  snapshot.bossEncounter={phase:'opening',at:Date.now()};
  snapshot.enemies=snapshot.enemies.filter((e:any)=>e.id!==snow.boss.id&&!e.retainer);
  relocate(35,18);
  setTimeout(()=>{
   const live=state().adventure.snapshot;
   live.bossEncounter={phase:'battle',at:Date.now()};
   live.enemies=[...live.enemies,{...snow.boss},...structuredClone(snow.bossSquad)];town.adventureView?.sync();
  },2400);
 });
 button('回復役の詠唱',()=>{
  const p=state(),a=p.adventure,s=a.snapshot,now=Date.now();
  const mage=snow.bossSquad.find(e=>e.healer)!;
  const boss={...snow.boss,hp:270};
  s.enemies=[...snow.enemies,boss,...structuredClone(snow.bossSquad)];
  s.bossEncounter={phase:'battle',at:now};p.serverTime=now;p.clockReceivedAt=performance.now();
  delete s.snowHealing;
  relocate(38,12);
  setTimeout(()=>{
   const startedAt=Date.now();
   s.snowHealing={x:mage.x,y:mage.y,startedAt,endsAt:startedAt+1150};
   setTimeout(()=>{
    delete s.snowHealing;
    boss.hp=295;
    s.snowHealed={x:boss.x,y:boss.y,at:Date.now(),amount:25};
    town.adventureView?.sync();
   },1150);
  },650);
 });
 let pattern=0;
 button('ボスの範囲攻撃',()=>{
  const p=state(),s=p.adventure.snapshot,now=Date.now();
  if(!s.enemies.some((e:any)=>e.id===snow.boss.id))s.enemies.push({...snow.boss});
  s.bossEncounter={phase:'battle',at:now};
  p.serverTime=now;p.clockReceivedAt=performance.now();
  const cells=pattern===0?Array.from({length:6},(_,i)=>({x:35,y:16+i})):
   pattern===1?Array.from({length:9},(_,i)=>({x:34+i%3,y:17+Math.floor(i/3)})):
    snow.wallTiles;
  s.telegraphs=[{source:snow.boss.id,id:'demo-'+now,tiles:cells,pattern,castAt:now,resolvesAt:now+1500,name:'氷鐘の衝撃',damage:0,remaining:2}];
  pattern=(pattern+1)%3;
  town.adventureView?.sync();
  setTimeout(()=>{s.telegraphs=[];town.adventureView?.sync();},1550);
 });
 button('列車に乗る',()=>{
  const p=state(),a=p.adventure,reverse=a.y<35;
  p.serverTime=Date.now();p.clockReceivedAt=performance.now();
  a.railTrip={started:p.serverTime,duration:snow.railway.duration,reverse};p.players[0].railTrip=a.railTrip;
  town.drawPlayers();
 });
 const timer=setInterval(()=>{
  const game=(window as any).__game,host=game?.scene?.keys?.TitleScene;
  if(!host?.sys?.isActive())return;
  clearInterval(timer);
  installOnlineScenes(host,()=>{});
  host.scene.start('OnlineTownScene',{state:world,preview:true});
  town=game.scene.keys.OnlineTownScene;
 },80);
}
