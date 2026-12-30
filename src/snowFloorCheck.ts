import './main';
import {installOnlineScenes} from './online/townScene';
import {SNOW_FLOOR as snow} from './online/adventure/snowLayout';

if((import.meta as ImportMeta & {env:{DEV:boolean}}).env.DEV&&new URLSearchParams(location.search).get('mute')==='1'){
 const adventure={
  id:'preview-snow-floor',name:'白嶺の氷鐘堂',creator:true,status:'active',inside:true,floor:2,...snow.spawn,railUnlocked:true,
  railGates:{entry:false,boss:false},railTrip:null,members:[],
  snapshot:{version:1,enemies:structuredClone(snow.enemies),keys:[],opened:[],discovered:['depth2'],tick:0,seq:0,telegraphs:[],events:[],stairs:false,trapDisabled:false,messages:[],
   goldChests:['snow_chest_6'],effectPanels:snow.effectPanels,snowGateOpen:false,bridge:{phase:'down',at:0},bossEncounter:{phase:'waiting',at:0},iceWalls:[]}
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
  ['山小屋',26,94],['雪松',26,69],['雪玉',58,69],['氷壁',70,69],['風見の峠',106,69],['鏡氷の湖',65,44],['炉跡',106,46],
  ['氷蔵',65,18],['北の鐘楼',26,43],['氷鐘堂',26,18],
  ['入口駅',31,95],['裏口駅',45,11]
 ] as const)button(name,()=>{
  const s=state().adventure.snapshot;
  if(name==='雪玉'||name==='氷壁'){
   s.wallBroken=false;delete s.wallAt;delete s.snowball;
   if(name==='氷壁')s.snowball={x:71,y:69,fromX:67,fromY:69,distance:12,at:Date.now()-500};
  }
  relocate(x,y);
 });
 button('雪原の敵が動く',()=>{
  relocate(65,44);
  for(let i=1;i<=4;i++)setTimeout(()=>{
   const s=state().adventure.snapshot;
   s.enemies=s.enemies.map((e:any)=>e.x>=50&&e.x<63&&e.y>=44&&e.y<55?{...e,
    x:e.x+(i%2?1:-1),dir:i%2?'right':'left'}:e);
   town.adventureView?.sync();
  },650+i*470);
 });
 button('転がす',()=>{
  const s=state().adventure.snapshot,x=s.snowball?.x??59;
  if(x<71)s.snowball={x:x+4,y:69,fromX:x,fromY:69,distance:x-55,at:Date.now()};
  else {s.wallBroken=true;s.wallAt=Date.now();delete s.snowball}
 });
 button('凍結',()=>{state().adventure.snapshot.cold={qa:{until:Date.now()+1500,count:0}}});
 button('氷鐘',()=>{
  const s=state().adventure.snapshot,now=Date.now();
  s.enemies=[...snow.enemies,{...snow.boss},...snow.bossSquad];
  s.bossEncounter={phase:'battle',at:now};
  s.telegraphs=[{source:snow.boss.id,id:'ring-'+now,kind:'requiem',tiles:[],pattern:2,castAt:now,resolvesAt:now+3000,durationMs:3000,name:'フロスト・レクイエム',damage:0,remaining:3}];
  relocate(26,17);
  setTimeout(()=>{s.telegraphs=[];town.adventureView?.sync()},3000);
 });
 button('ボス登場',()=>{
  const {snapshot}=state().adventure;
  snapshot.bossEncounter={phase:'opening',at:Date.now()};
  snapshot.enemies=snapshot.enemies.filter((e:any)=>e.id!==snow.boss.id&&!e.retainer);
  relocate(26,18);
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
  relocate(29,14);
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
  const cells=pattern===0?Array.from({length:6},(_,i)=>({x:26,y:15+i})):
   pattern===1?Array.from({length:9},(_,i)=>({x:25+i%3,y:16+Math.floor(i/3)})):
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
