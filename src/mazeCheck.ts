import panelConfig from './online/adventure/panelConfig.json';
import {showLoading,finishLoading} from './loadingScreen';
import './main';
import {installOnlineScenes}from './online/townScene';
import {ADVENTURE_CONFIG as C,adventureBlocked}from './online/adventure/layout';
if((import.meta as any).env.DEV){
 const state:any={serverTime:Date.now(),clockReceivedAt:performance.now(),characters:[],active:{id:'qa',slot:1,name:'無音テスト',gender:'male',hp:100,gold:2000,inventory:{potion:3,warp:3,invis:3},gear:{weapon:true,weapon_key:'w_iron_dagger',armor:true,armor_key:'leather'},equipment:{weapon:['w_iron_dagger'],armor:['leather'],shield:[],boots:['boots_leather','boots_aqua']}},players:[{character_id:'qa',name:'無音テスト',gender:'male',x:49,y:77,dir:'up',armor:'leather',weapon:'w_iron_dagger'}],messages:[],drops:[],superAccount:false,adventure:{id:'qa-room',name:'新迷宮QA',creator:true,status:'active',inside:true,floor:1,x:49,y:77,members:[],snapshot:{version:5,effectPanels:panelConfig,panelBuffs:{},panelParalysis:{},panelShocks:{},panelHealUsed:{},enemies:C.enemies.map(e=>({...e,hp:e.boss?0:e.hp})),keys:['amber'],opened:[],discovered:['entry'],tick:0,telegraphs:[],events:[],seq:0,stairs:false,trapDisabled:true,messages:[],goldChests:['maze_chest_9','maze_chest_20'],fountainKind:'gold',fountainBuffs:{qa:1.5},bossEncounter:{phase:'waiting',at:Date.now(),padCount:2},bridge:{phase:'down',at:0}}}};state.characters=[state.active];
 const routeMode=new URLSearchParams(location.search).has('route');
 if(routeMode)state.adventure.snapshot.keys=[];
 const bar=document.createElement('div');bar.style.cssText='position:fixed;top:0;left:0;z-index:999999;background:#152330;padding:5px;color:white';document.body.append(bar);if(new URLSearchParams(location.search).has('clean'))bar.hidden=true;let town:any;
 if(routeMode){
  bar.style.cssText='position:fixed;bottom:0;left:0;width:100%;display:flex;flex-wrap:wrap;justify-content:center;gap:4px;z-index:999999;background:#081625eb;padding:6px;color:#bed0df;font:13px system-ui;align-items:center';
  bar.textContent='移動　WASD / 矢印';
 }
 for(const [name,x,y]of [['入口',49,77],['精霊の渓谷',61,77],['物資庫',77,66],['調査員',75,69],['昇降橋',82,66],['泉',49,49],['石守',24,16],['転送陣',25,13],['ボス',49,16],['入口駅',49,82],['列車前',51,101],['ボス裏口駅',56,-4],['裏口通路',54,1]]as const){const b=document.createElement('button');b.textContent=name;b.onclick=()=>{state.players[0].x=state.adventure.x=x;state.players[0].y=state.adventure.y=y;town?.scene.restart({state,preview:true});};bar.append(b);}
 if(routeMode){
  const key=document.createElement('button');
  key.textContent='石守を討伐';
  key.onclick=()=>{
   if(town?.packet?.adventure){
    state.adventure=town.packet.adventure;
    state.players=town.packet.players;
   }
   const s=state.adventure.snapshot,owned=s.keys.includes('amber');
   s.keys=owned?[]:['amber'];
   const guardian=s.enemies.find((e:any)=>e.id==='guardian');
   guardian.hp=owned?guardian.max:0;
   state.players[0].x=state.adventure.x=guardian.x;
   state.players[0].y=state.adventure.y=guardian.y+1;
   key.textContent=owned?'石守を討伐':'石守を復活';
   town?.scene.restart({state,preview:true});
  };
  bar.append(key);
  const hold=document.createElement('button');
  hold.textContent='仲間が橋を操作';
  let helper=false;
  hold.onclick=()=>{
   helper=!helper;
   hold.textContent=helper?'仲間を離す':'仲間が橋を操作';
  };
  bar.append(hold);
  // Offline QA has no server frames. Exercise the real enemy sprite queues
  // without applying combat damage to the map viewer.
  const deadlines=new Map<string,number>();
  setInterval(()=>{
   const a=town?.packet?.adventure,p=town?.player;
   if(!p||!a||!town.preview||!town.scene.isActive()||document.hidden)return;
   const s=a.snapshot,now=Date.now();
   let dirty=false;
   for(const e of s.enemies){
    if(e.hp<=0||e.boss||e.elite||(deadlines.get(e.id)??0)>now)continue;
    const dx=p.x-e.x,dy=p.y-e.y,d=Math.abs(dx)+Math.abs(dy);
    if(!d||d>9)continue;
    const dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');
    if(d===1){
     e.dir=dir;e.attackBeat=(e.attackBeat??0)+1;e.target='qa';
     deadlines.set(e.id,now+1050);dirty=true;continue;
    }
    const steps=[[Math.sign(dx),0],[0,Math.sign(dy)]];
    if(Math.abs(dx)<Math.abs(dy))steps.reverse();
    for(const [u,v] of steps){
     const x=e.x+u,y=e.y+v;
     const home=C.enemies.find(m=>m.id===e.id);
     if(home&&Math.max(Math.abs(home.x-x),Math.abs(home.y-y))>9)continue;
     if(!(u||v)||adventureBlocked(x,y,s)||s.enemies.some((other:any)=>other.hp>0&&other.x===x&&other.y===y))continue;
     e.x=x;e.y=y;e.dir=u?(u>0?'right':'left'):(v>0?'down':'up');
     e.moveIntervalMs=e.key==='m_bat'?130:152;
     deadlines.set(e.id,now+e.moveIntervalMs);dirty=true;break;
    }
   }
   if(dirty)town.adventureView?.sync();
  },50);
  // Only this offline preview lacks the server's pressure plate tick.
  setInterval(()=>{
   const player=town?.player, snapshot=town?.packet?.adventure?.snapshot;
   if(!player||!snapshot?.bridge)return;
   if(snapshot.keys.includes('amber')&&snapshot.enemies.some((m:any)=>m.id==='guardian'&&m.hp<=0&&m.x===player.x&&m.y===player.y)&&['waiting','cleared'].includes(snapshot.bossEncounter.phase)){
    const packet=town.packet;
    packet.players[0].x=packet.adventure.x=C.boss.arrival.x;
    packet.players[0].y=packet.adventure.y=C.boss.arrival.y;
    town.scene.restart({state:packet,preview:true});
    return;
   }
   const {room,bridge,panel}=C.cooperative;
   const inside=(r:typeof room)=>player.x>=r.x&&player.x<r.x+r.w&&player.y>=r.y&&player.y<r.y+r.h;
   const b=snapshot.bridge,now=Date.now();
   if(inside(room)||inside(bridge))b.phase='up';
   else if(!helper&&(player.x!==panel.x||player.y!==panel.y))b.phase='down';
   else if(b.phase==='down'){b.phase='rising';b.at=now;}
   else if(b.phase==='rising'&&now-b.at>=1200)b.phase='up';
  },50);
  bar.addEventListener('click',()=>{const canvas=document.querySelector('canvas');if(canvas){canvas.tabIndex=-1;canvas.focus({preventScroll:true})}});

  const back=document.createElement('button');back.textContent='全体図';back.onclick=()=>location.assign('/floor-one-route-check.html?mute=1&noAudio=1');bar.append(back);
  for(const b of bar.querySelectorAll('button'))b.style.cssText='border:1px solid #58879a;border-radius:4px;color:white;background:#173348;padding:4px 9px;cursor:pointer';
 }
 const qa=routeMode?document.createElement('div'):bar;
 for(const [label,x,y,cx,cy]of [['入口駅全体',46,94,46.5,94],['到着駅全体',53,-7,51,-8]]as const){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{state.players[0].x=state.adventure.x=x;state.players[0].y=state.adventure.y=y;town?.scene.restart({state,preview:true});setTimeout(()=>{town?.cameraFollow?.stop();town?.cameras.main.setZoom(.4).centerOn(cx*48,cy*48);},400);};qa.append(b);}
 const railButton=document.createElement('button');railButton.textContent='改札解放';railButton.onclick=()=>{state.adventure.railUnlocked=true;};qa.append(railButton);const gateButton=document.createElement('button');gateButton.textContent='改札を開く';gateButton.onclick=()=>town?.interactAdventure(town.player.y>60?'rail_entry':'rail_boss');qa.append(gateButton);const rideButton=document.createElement('button');rideButton.textContent='列車に乗る';rideButton.onclick=()=>town?.interactAdventure(town.player.y>60?'rail_board_entry':'rail_board_boss');qa.append(rideButton);
 for(const phase of ['opening','battle','returning','waiting']){const b=document.createElement('button');b.textContent='ボス '+phase;b.onclick=()=>{state.adventure.snapshot.bossEncounter={phase,at:Date.now(),padCount:2};state.adventure.snapshot.enemies.find((e:any)=>e.boss).hp=phase==='battle'?480:0;};qa.append(b);}
 for(const part of ['HP 2/3','HP 1/3']){const b=document.createElement('button');b.textContent=part;b.onclick=()=>{const s=town.packet.adventure.snapshot,tiles=part==='HP 2/3'?[{x:49,y:11},{x:50,y:11},{x:51,y:11}]:[{x:48,y:12},{x:49,y:12},{x:50,y:12}];s.enemies.find((e:any)=>e.boss).hp=part==='HP 2/3'?320:160;s.bossEncounter={phase:'battle',at:Date.now(),smash:{at:Date.now(),duration:3800,x:50,y:10,tiles,applied:false}};setTimeout(()=>{s.brokenFloors=[...(s.brokenFloors??[]),...tiles];s.bossEncounter.smash.applied=true;town.packet.players[0].y++;town.packet.adventure.y++;town.syncPlayer();town.drawPlayers();},1800);};qa.append(b);}
 const panelButton=document.createElement('button');panelButton.textContent='効果パネル確認';panelButton.onclick=()=>{const s=town.packet.adventure.snapshot;s.effectPanels=[...panelConfig,{id:'boss_attack_up',kind:'attack_up',x:48,y:15},{id:'boss_defense_up',kind:'defense_up',x:50,y:15}];s.panelBuffs={qa:{attack_up:{source:'boss_attack_up',rate:1.2},defense_up:{source:'boss_defense_up',rate:1.2}}};s.panelParalysis={qa:1};s.panelShocks={qa:Date.now()};town.syncPlayer();town.events.emit('refresh');};qa.append(panelButton);

 const lightButton=document.createElement('button');lightButton.textContent='光 5ターン';lightButton.onclick=()=>{town.packet.adventure.snapshot.lightTurns={qa:5};};qa.append(lightButton);const coordinates=document.createElement('output');coordinates.setAttribute('aria-label','現在のマス');qa.append(coordinates);setInterval(()=>{if(town)coordinates.textContent=` 座標 ${town.player.x},${town.player.y} · ${town.sceneWorld} · 敵描画 ${town.children.list.filter((n:any)=>String(n.name).startsWith('adventure-enemy-')).length}`;},100);
 for(const label of ['読込68%','読込閉じる']){const b=document.createElement('button');b.textContent=label;b.onclick=()=>label==='読込68%'?showLoading(.68,'冒険の音を準備中…'):finishLoading();qa.append(b);}
 const weapons=document.createElement('select');weapons.setAttribute('aria-label','検証武器');for(const [label,key]of [['短剣','w_iron_dagger'],['銃','w_blackpowder_handgun'],['弓','w_bow_fire'],['大剣','w_hero_sword']]){const o=document.createElement('option');o.textContent=label;o.value=key;weapons.append(o);}weapons.onchange=()=>{state.active.gear.weapon_key=weapons.value;state.active.equipment.weapon=[weapons.value];state.players[0].weapon=weapons.value;town?.syncPlayer();town?.drawPlayers();};qa.append(weapons);
 for(const dir of ['up','down','left','right']){const button=document.createElement('button');button.textContent='攻撃 '+dir;button.onclick=()=>town?.showTrainingHit({character_id:'qa',dir,weapon_key:weapons.value,origin_x:town.player.x,origin_y:town.player.y,damage:0,hit_target:false,action_kind:'attack'});qa.append(button);}
 for(const dir of ['down','up']){const b=document.createElement('button');b.textContent='歩行 '+dir;b.onclick=()=>{const a=town?.actors.get('qa');if(a){a.dir=dir;a.movingUntil=town.time.now+15000;}};qa.append(b);}
 const combatPreview=document.createElement('button');combatPreview.textContent='崩落床・敵FX';combatPreview.onclick=()=>{const a=town.packet.adventure;a.x=49;a.y=16;town.packet.players[0].x=49;town.packet.players[0].y=16;a.snapshot.brokenFloors=[{x:48,y:17},{x:50,y:17},{x:52,y:17}];a.snapshot.bossEncounter={phase:'battle',at:Date.now(),padCount:1};a.snapshot.enemies=[{id:'preview-claw',key:'m_moss',name:'爪',x:47,y:16,hp:50,max:50,atk:1,target:'qa',attackBeat:0},{id:'preview-bite',key:'m_spider',name:'噛みつき',x:49,y:15,hp:50,max:50,atk:1,target:'qa',attackBeat:0},{id:'preview-smash',key:'m_guard',name:'打撃',x:51,y:16,hp:50,max:50,atk:1,target:'qa',attackBeat:0},{id:'preview-magic',key:'m_wisp',name:'魔法',x:49,y:18,hp:50,max:50,atk:1,target:'qa',attackBeat:0,rangedAttack:true}];town.scene.restart({state:town.packet,preview:true});};qa.append(combatPreview);
 const playerFxButton=document.createElement('button');playerFxButton.textContent='命中FXを再生';playerFxButton.onclick=()=>town?.showTrainingHit({id:999,character_id:'qa',dir:'right',weapon_key:weapons.value,origin_x:town.player.x,origin_y:town.player.y,damage:15,hit_target:true,hit_tiles:[{x:town.player.x+1,y:town.player.y}],action_kind:'attack'});qa.append(playerFxButton);
 const areaButton=document.createElement('button');areaButton.textContent='範囲攻撃FX';areaButton.onclick=()=>{const a=town.packet.adventure;town.packet.serverTime=Date.now();town.packet.clockReceivedAt=performance.now();a.snapshot.telegraphs=[{id:'qa-area-'+Date.now(),source:'qa',name:'魔力衝撃',castAt:Date.now(),resolvesAt:Date.now()+1200,damage:5,remaining:2,tiles:[{x:town.player.x,y:town.player.y},{x:town.player.x+1,y:town.player.y},{x:town.player.x-1,y:town.player.y},{x:town.player.x,y:town.player.y+1},{x:town.player.x,y:town.player.y-1}]}];town.adventureView.sync();setTimeout(()=>{town.packet.active.hp-=5;a.snapshot.telegraphs=[];town.syncPlayer();town.adventureView.sync();},1250);};qa.append(areaButton);
 const enemyFxButton=document.createElement('button');enemyFxButton.textContent='敵攻撃FXを再生';enemyFxButton.onclick=()=>{for(const e of town.packet.adventure.snapshot.enemies)e.attackBeat=(e.attackBeat??0)+1;town.adventureView?.sync();};qa.append(enemyFxButton);
 const timer=setInterval(()=>{const game=(window as any).__game,host=game?.scene?.keys?.TitleScene;if(host?.sys?.isActive()){clearInterval(timer);installOnlineScenes(host,()=>{});host.scene.start('OnlineTownScene',{state,preview:true});town=game.scene.keys.OnlineTownScene;if(new URLSearchParams(location.search).has('codexSample'))setTimeout(()=>{town.discovered=new Set(['m_jelly','m_bat','m_moss','m_spider','m_guard']);},500);}},100);
}

