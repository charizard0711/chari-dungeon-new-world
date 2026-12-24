import {mapMessages} from './mapMessages';
import {bossStage} from './adventure/stage';
import {GAME_W,GAME_H,MAP_X,MAP_Y,MAP_W,MAP_H} from '../layout';
import {translate as tr} from '../i18n';
import {createRamilCast} from './adventure/ramilCast';
import {playGuide} from './prologue';
import {aqua} from './aquabelle';
import {townInteractions} from './townInteractions';
import type {Dir} from '../types';

const pct=(x:number,w:number)=>100*x/w+'%';
const tourKey=(cid:string)=>'zero:ramil-tour:'+cid;
export function tourProgress(cid:string,n?:number){
 try{
  if(n===-1)localStorage.removeItem(tourKey(cid));
  else if(n!==undefined)localStorage.setItem(tourKey(cid),String(n));
  return localStorage.getItem(tourKey(cid));
 }catch{return null}
}

export function mountDossier(gs:any){
 const panel=document.createElement('aside');
 panel.className='enemy-dossier';panel.hidden=true;
 panel.innerHTML='<button type="button">×</button><small></small><b></b><i><em></em></i><span></span><div></div>';
 Object.assign(panel.style,{left:pct(MAP_X+MAP_W-12,GAME_W),top:pct(MAP_Y+14,GAME_H)});
 gs.game.canvas.parentElement.append(panel);
 let id:string|undefined,canSee=()=>true;
 function close(){id=undefined;panel.hidden=true}
 const button=panel.querySelector('button')!;
 panel.addEventListener('pointerdown',e=>e.stopPropagation());
 button.onclick=close;button.setAttribute('aria-label',tr('閉じる'));
 const put=(s:string,v:string)=>{const e=panel.querySelector(s)!;if(e.textContent!==v)e.textContent=v};
 function update(){
  if(!id)return;
  const e=gs.packet.adventure?.snapshot.enemies.find((m:any)=>m.id===id);
  if(!e||e.hp<=0||!canSee()){close();return}
  panel.hidden=gs.busy||gs.hud?.overlayMode!=='none';
  if(panel.hidden)return;
  put('small',e.boss?'◆ BOSS':e.elite?'◆ ELITE':'◇ MONSTER');
  put('b',tr(e.name));put('span','HP  '+e.hp+' / '+e.max);
  panel.querySelector('em')!.style.width=100*Math.min(1,e.hp/Math.max(1,e.max))+'%';
  const rate=(ms:number)=>ms>0?(1000/ms).toFixed(1)+'/s':'—';
  put('div',tr('攻撃')+'  '+(e.atk??'—')+'　 '+tr('防御')+'  '+(e.def??'—')+(e.attackIntervalMs||e.moveIntervalMs?'\n'+tr('攻速')+'  '+rate(e.attackIntervalMs)+'　 '+tr('移動')+'  '+rate(e.moveIntervalMs):''));
 }
 gs.events.on('postupdate',update);
 gs.events.once('shutdown',()=>{gs.events.off('postupdate',update);panel.remove()});
 return {select(key:string,visible=()=>true){id=key;canSee=visible;update()},close};
}

// Follow the player's actual trail. A local guide never occupies a server tile.
export function mountGuide(gs:any,training:boolean){
 const cid=gs.packet.active.id;
 const saved=tourProgress(cid);
 if(!training&&(saved===null||saved==='2'))return;
 let stage=saved==='1'?1:0,spoken=-1,disposed=false;
 const label=gs.add.text(0,0,'ラミル',{fontFamily:'Meiryo',fontSize:'14px',fontStyle:'bold',resolution:2,color:'#84ffe7',stroke:'#061020',strokeThickness:4}).setOrigin(.5,0).setVisible(false).setDepth(91);
 let cast:Awaited<ReturnType<typeof createRamilCast>>|undefined;
 function release(c:NonNullable<typeof cast>){c.ramil.destroy();c.onyx.destroy();c.scarlet.destroy()}
 void createRamilCast(gs).then(c=>{if(disposed)release(c);else cast=c}).catch(e=>{if(!disposed)console.warn('Ramil',e)});
 const panel=document.createElement('section'),voice=new window.Audio();
 const pin=gs.add.graphics().setDepth(87);
 panel.className='escort-guide';panel.hidden=true;
 panel.innerHTML='<b></b><span></span><button type="button"></button>';
 Object.assign(panel.style,{left:pct(MAP_X+MAP_W/2,GAME_W),top:pct(MAP_Y+MAP_H-12,GAME_H),maxWidth:pct(MAP_W-18,GAME_W)});
 if(!training)gs.game.canvas.parentElement.append(panel);
 panel.addEventListener('pointerdown',e=>e.stopPropagation());
 panel.querySelector('button')!.onclick=()=>{tourProgress(cid,-1);destroy()};
 const merchant=townInteractions(gs.packet.village).find(s=>s.id==='merchant')!;
 const trail:{x:number;y:number}[]=[];
 let x=0,y=0,dir:Dir='up',phase=0,prev='',last=0;
 function update(){
  if(disposed||gs.busy||!gs.player)return;
  const now=gs.time.now,dt=Math.min(60,now-last);last=now;
  const p=gs.player,cell=p.x+','+p.y;
  if(!prev||Math.abs(p.x-x)+Math.abs(p.y-y)>7){
   const pos=[[-2,0],[2,0],[-1,0],[1,0],[0,1],[0,-1]].find(([a,b])=>!gs.blocked(p.x+a,p.y+b)&&(!a||!gs.blocked(p.x+Math.sign(a),p.y))&&!gs.enemyAt(p.x+a,p.y+b));
   x=p.x+(pos?.[0]??0);y=p.y+(pos?.[1]??1);trail.length=0;
   dir=x<p.x?'right':x>p.x?'left':y>p.y?'up':'down';
  }
  if(!trail.length||prev!==cell){trail.push({x:p.x,y:p.y});prev=cell}
  const target=trail[0],dx=target.x-x,dy=target.y-y,dist=Math.hypot(dx,dy);
  const step=trail.length>1?Math.min(dist,dt*.006*(trail.length>3?1.7:1)):0;
  if(step>0){
   x+=dx*step/dist;y+=dy*step/dist;phase=(phase+step*.6)%1;
   dir=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';
  }
  if(trail.length>1&&dist<=step+.001)trail.shift();
  const px=(x+.5)*48,py=(y+.91)*48;
  const covered=Math.abs(x-p.x)+Math.abs(y-p.y)<.6;
  cast?.ramil.pose(px,py,dir,step?'walk':'idle',phase,now/1000,covered?.35:1);
  label.setVisible(!!cast&&!covered).setPosition(px,py+2);
  if(training)return;
  const shop=merchant;
  const board={x:aqua?13:3,y:9};
  const near=(a:typeof board)=>Math.abs(a.x-p.x)+Math.abs(a.y-p.y)<=3;
  if(stage===0&&near(shop)){stage=1;tourProgress(cid,1)}
  const atDoor=near(board)&&stage===1;
  const line=stage===0?8:atDoor?10:9;
  const dest=stage===0?shop:board;
  const hint=stage===0?'商人ミラのところへ行こう':atDoor?'「冒険を始める」で第1層へ':'回復薬はここで買えます。次は冒険の入口へ';
  const deltaX=dest.x-p.x,deltaY=dest.y-p.y;
  const arrow=['→','↘','↓','↙','←','↖','↑','↗'][(8+Math.round(Math.atan2(deltaY,deltaX)*4/Math.PI))%8];
  panel.hidden=gs.hud?.overlayMode!=='none'||!!document.querySelector('.adventure-board:not([hidden])');
  if(!panel.hidden&&line>spoken){spoken=line;playGuide(gs,voice,line)}
  const text=tr(hint)+'　'+arrow+' '+(Math.abs(deltaX)+Math.abs(deltaY));
  if(panel.querySelector('span')!.textContent!==text){
   panel.querySelector('span')!.textContent=text;panel.querySelector('b')!.textContent=tr('ラミル');
   panel.querySelector('button')!.textContent=tr('スキップ');
  }
  const tx=(dest.x+.5)*48,ty=dest.y*48-58+5*Math.sin(now*.005);
  pin.clear().fillStyle(0xffdc79).fillTriangle(tx-10,ty,tx+10,ty,tx,ty+12);
  pin.lineStyle(2,0xffdc79,.86).strokeEllipse(tx,(dest.y+.92)*48,85,24);
 }
 function destroy(){
  if(disposed)return;disposed=true;gs.events.off('postupdate',update);
  if(cast)release(cast);label.destroy();pin.destroy();panel.remove();voice.pause();
 }
 gs.events.on('postupdate',update);gs.events.once('shutdown',destroy);
}

// The room owns Ramil's position and healing in the actual dungeon.
// Only add local hints for the adventurer's first guided expedition.
export function mountFloorHints(gs:any){
 const cid=gs.packet.active.id;
 if(tourProgress(cid)===null)return;
 tourProgress(cid,2);gs.ramilTour=true;
 const messages=mapMessages(gs);
 const seen=new Set<string>();
 let next=0;
 function update(){
  const a=gs.packet.adventure,s=a?.snapshot;
  if(!s||gs.busy||gs.hud?.overlayMode!=='none')return;
  if(s.bossEncounter?.phase==='cleared'||s.ramil?.done){
   tourProgress(cid,-1);gs.ramilTour=false;gs.events.off('postupdate',update);return;
  }
  if(s.bossEncounter?.phase!=='waiting'||a.railTrip||!s.ramil||gs.time.now<next)return;
  const {x,y}=gs.player;
  const area=(l:number,r:number,t:number,b:number)=>x>=l&&x<=r&&y>=t&&y<=b;
  if(bossStage(a))return;
  const hint=
   area(44,55,70,79)?'ここは安全地帯です。右の門を抜けて、物資庫へ行きましょう。':

   area(43,58,42,55)?'泉でひと休みしましょう。この先は石守の間です。':
   area(16,31,4,19)?s.keys?.includes('amber')?'中央の金色の魔法陣から、守護者のもとへ！':'石守の攻撃に気をつけて。赤いマスから離れましょう！':'';
  if(hint&&!seen.has(hint)){
   seen.add(hint);next=gs.time.now+6000;
   messages.show('travel',hint,'#acfbea',5200);
  }
 }
 gs.events.on('postupdate',update);
 gs.events.once('shutdown',()=>{gs.ramilTour=false;gs.events.off('postupdate',update)});
}

