import {mountDefense} from './noxDefense';
import {translate as tr} from '../../i18n';
import {mapMessages} from '../mapMessages';
import {floorLines,ambushTime,dialogue} from './firstFloorLines';
import {inBossRoom} from './stage';
import {mountAmbush} from './ambush';

import {drawSeal} from './ramilStun';
import {mountRamilEffects} from './ramilAudio';
import {createRamilCast} from './ramilCast';
import {attacks,impact,healerStep,ramilPost,partyMarks,paths,rescue,rescueHit,walkPath} from './ramilBlocking';
import {mountVoices} from './ramilVoices';
import type {AdventureSnapshot} from './types';
import type {Dir} from '../../types';

const tau=Math.PI*2, sin=Math.sin,cos=Math.cos
const cap=(p:number)=>Math.max(0,Math.min(1,p))
const ease=(p:number)=>cap(p)**2*(3-2*cap(p))
const mix=(a:number,b:number,p:number)=>a+(b-a)*cap(p)

type Cast=Awaited<ReturnType<typeof createRamilCast>>;
const choreography=[1,2,3,4].map(attacks);
export function mountRamil(sc:any,arena=true){
 let positioned=false,recall=-1,foot=0,lastWarp=-1;
 let cast:Cast|undefined,disposed=false,t=0;
 function dispose(c:Cast){c.ramil.destroy();c.onyx.destroy();c.scarlet.destroy()}
 void createRamilCast(sc).then(c=>{if(disposed)dispose(c);else cast=c}).catch(e=>{if(!disposed)console.warn('Ramil',e)});
 const voice=mountVoices(sc),effects=mountRamilEffects(sc);
 const guide=floorLines(voice.say);
 let spot=ramilPost,stepGoal=spot;
 function occupiedTiles(){
  const cells=sc.packet.players.map(({x,y}:any)=>({x,y}));
  for(const actor of sc.actors.values()){
   cells.push({x:actor.anchor.x/48-.5,y:actor.anchor.y/48-.45});
   if(actor.stepTarget)cells.push(actor.stepTarget);
  }
  return cells;
 }
 const cam=sc.add.zone(0,0,1,1),camera=sc.cameras.main;
 let oldZoom:number|undefined;
 const staged=new Map<any,{dir:Dir;fall?:object}>();
 const release=(a:any)=>{
  const original=staged.get(a);
  if(!original)return;
  if(!a.body.scene||!a.anchor.scene){staged.delete(a);return}
  if(a.fall&&a.fall===original.fall){sc.finishActorFall(a);a.body.setData('awaitRevivalPose',false)}
  a.anchor.setPosition((a.x+.5)*48,(a.y+.45)*48);
  a.dir=original.dir;
  staged.delete(a);
 };
 function reset(){
  staged.forEach((_,a)=>release(a));
  if(oldZoom!==undefined){
   if(camera.scene)camera.setZoom(oldZoom);oldZoom=undefined;
   sc.cameraFollow?.focus();
  }
 }
 let rx=(spot.x+.5)*48,ry=(spot.y+1)*48,walked=0,dir:Dir='down',last=0;
 const front=sc.add.graphics().setDepth(1090),floor=sc.add.graphics().setDepth(1),veil=sc.add.graphics().setDepth(1200)
 const labels=new Map()
 // One story clan for both attackers. Its crest is never in the player catalog.
 const abyssClan=new Set(['onyx','scarlet']);

 const label=(id:string,value:string,x:number,y:number,color:string,size=16,alpha=1)=>{
  if(!labels.has(id))labels.set(id,sc.add.text(0,0,'',{fontFamily:'Meiryo,sans-serif',fontSize:size+'px',fontStyle:'bold',stroke:'#100917',strokeThickness:4,resolution:2}).setOrigin(.5).setDepth(1100))
  if(abyssClan.has(id)&&sc.textures.exists('abyss-eye')){
   const key=id+'-crest';
   if(!labels.has(key))labels.set(key,sc.add.image(0,0,'abyss-eye').setName(key).setDepth(1100).setDisplaySize(18,21));
   labels.get(key).setVisible(true).setPosition(x-35,y).setAlpha(alpha*(.88+.12*Math.cos(t*3.4)));
  }
  return labels.get(id).setVisible(true).setPosition(x,y).setText(value).setColor(color).setAlpha(alpha)
 }

 function line(g:any,x:number,y:number,X:number,Y:number,c:number,w:number,a:number){g.lineStyle(w,c,cap(a)).lineBetween(x,y,X,Y)}
 function star(x:number,y:number,r:number,c:number,a=1,n=4){
  const pts=Array.from({length:n*2},(_,i)=>{const u=i*Math.PI/n-1.57,d=r*(i%2?.38:1);return {x:x+cos(u)*d,y:y+sin(u)*d}})
  front.fillStyle(c,a).fillPoints(pts,true)
 }
 function flare(x:number,y:number,p:number,c:number){
  if(p<0||p>=1)return
  for(let i=0;i<14;i++){
   const q=i*2.4,d=(24+i%4*13)*Math.sqrt(p),X=x+cos(q)*d,Y=y+sin(q)*d
   line(front,X,Y,x+cos(q)*d*p,y+sin(q)*d*p,c,4,1-p)
   star(X,Y,7*(1-p),0xffffdf,1-p)
  }
  front.fillStyle(0xffffff,(1-p)**3).fillCircle(x,y,31)
 }
 function circle(x:number,y:number,r:number,c:number,a:number){
  if(a<=0)return
  floor.fillStyle(c,.13*a).fillEllipse(x,y,2*r,r)
  for(const z of [1,.9,.57])floor.lineStyle(2,c,a).strokeEllipse(x,y,2*r*z,r*z)
  for(let i=0;i<12;i++){
   const u=i*tau/12+t*1.55,v=u+tau/3,X=x+r*cos(u),Y=y+.5*r*sin(u)
   if(i%2===0)line(floor,X,Y,x+r*cos(v),y+.5*r*sin(v),c,1.6,.8*a)
   line(floor,X,Y,x+r*1.1*cos(u),y+.55*r*sin(u),0xffffff,2,.9*a)
   const p=(t*1.4+i*.39)%1
   line(floor,X,Y-p*96,X,Y-p*96-16,c,2,a*sin(p*3.14))
   if(i%3===0)star(X,Y,6,0xfffffe,a)
  }
 }
 const ambush=arena?mountAmbush(sc):undefined;
 const defense=mountDefense(sc,front,floor,label,effects,voice,ambush);
 let complete=-1;
 let pin:Phaser.GameObjects.Image|undefined;
 function update(now:number,visible=(x:number,y:number)=>true){
  if(!cast||disposed)return;
  front.clear();floor.clear();veil.clear();ambush?.hide();pin?.setVisible(false);
  labels.forEach(v=>v.setVisible(false));
  cast.ramil.hide();cast.onyx.hide();cast.scarlet.hide();
  const state:AdventureSnapshot=sc.packet.adventure.snapshot,b=state.bossEncounter;
  const escort=state.ramil&&'x' in state.ramil?state.ramil:undefined;
  const follow=escort&&inBossRoom(escort.x,escort.y)===arena&&b?.phase==='waiting'?escort:undefined;
  if(!b||!arena&&!follow||sc.packet.adventure.railTrip){defense.hide();reset();effects.stop();voice.stop();return}
  const dt=Math.min(.08,Math.max(0,(now-last)/1000));last=now;
  const party=b.captives??[];
  const finale=b.phase==='cleared'&&now<(b.untilMs??0)&&party.some(p=>p.id===sc.packet.active?.id);
  const n=b.nox;
  const post=n?now-n.stop:0;
  if(n&&arena&&n.settled&&n.party[sc.packet.active.id]&&post>=24000&&post<30500&&complete!==b.at){
   complete=b.at;
   const acquired=n.party[sc.packet.active.id].earned.pin;
   mapMessages(sc).show('gain',tr('第一章　奪われた光')+(acquired?'　✦ '+tr('ラミルの髪飾り'):''),'#f7de9f',5100);
  }
  if(n&&finale){
   if(now<n.start){
    if(oldZoom===undefined)oldZoom=camera.zoom;
    cam.setPosition(51*48,13*48);
    sc.cameraFollow?.focus(cam);
    camera.setZoom(Math.min(camera.width/760,camera.height/530,1.03));
   }else if(post<1950)reset();
   defense.update(n,now,cast,dt);
   if(post<1950){
    effects.update(now,undefined,undefined);
    return;
   }
   rx=(n.ramil.x+.5)*48;ry=(n.ramil.y+1)*48;
  }else defense.hide();
  const battle=b.phase==='battle';
  const heal=battle?b.heal:b.phase==='waiting'?escort?.heal:undefined;
  const extended=finale&&!n&&b.tutorial===true;
  t=n&&finale?(post<11100?25.05+(post-1950)*3.59/9150:28.64+(post-11100)*10.36/12900):finale?(extended?ambushTime(now-b.at):17+(now-b.at)/1000):now/1000;
  effects.update(now,heal?.at,finale?b.at:undefined,party.length,t);
  const at=(start:number,dur:number)=>ease((t-start)/dur);
  const between=(a:number,z:number)=>t>=a&&t<z;
  if(!finale){
   reset();
   if(b.phase==='cleared'||b.phase==='returning'){voice.stop();return}
   if(!sc.busy&&!sc.lessonView&&(escort||b.tutorial))guide(state,now,sc.player.x,sc.player.y,arena);
   const age=heal?(now-heal.at)/1000:Infinity;
   if(follow){
    // Interpolate only toward confirmed tiles. A delayed frame or recall must
    // never send the actor running across the walls of another room.
    const X=(follow.x+.5)*48,Y=(follow.y+1)*48;
    const warp=follow.warpAt??-1;
    if(!positioned||lastWarp!==warp||Math.abs(X-rx)+Math.abs(Y-ry)>100){
     rx=X;ry=Y;positioned=true;lastWarp=warp;
    }
    let step=0;
    if(follow.castAt===undefined){
     const horizontal=dir==='left'||dir==='right'?Math.abs(X-rx)>.1:Math.abs(Y-ry)<=.1;
     const delta=horizontal?X-rx:Y-ry;
     step=Math.sign(delta)*Math.min(dt*318,Math.abs(delta));
     if(step){
      dir=horizontal?step>0?'right':'left':step>0?'down':'up';
      if(horizontal)rx+=step;else ry+=step;
      walked+=Math.abs(step);
     }
    }
    const casting=follow.castAt!==undefined;
    const shown=visible(follow.x,follow.y);
    if(casting&&recall!==follow.castAt){
     recall=follow.castAt!;
     if(now-recall<600)effects.recall();
    }
    if(!shown){
     if(casting&&sc.packet.adventure.creator){
      const x=(sc.player.x+.5)*48,y=(sc.player.y+1)*48;
      circle(x,y,35,0x76e6ff,ease((now-recall)/500)*.75);
      label('cast','テレポート',x,y-91,'#a2faff',13);
     }
     voice.update(now);return;
    }
    if(step&&Math.floor(walked/75)>foot){foot=Math.floor(walked/75);effects.step(foot%2===1)}
    const progress=casting?cap((now-recall)/1100):0;
    const arrival=warp>0?(now-warp)/650:2;
    if(casting){
     circle(rx,ry,28+18*progress,0x76e6ff,ease(progress*4));
     flare(rx,ry-28,(progress-.72)/.28,0x98ffff);
     label('cast','テレポート',rx,ry-91,'#a2faff',13);
    }else if(arrival<1){
     circle(rx,ry,48,0x7befff,1-ease(arrival));
     flare(rx,ry-25,arrival,0xb8ffff);
    }
    const chant=casting||age>=0&&age<1.27;
    cast.ramil.pose(rx,ry,dir,chant?'chant':step?'walk':'idle',casting?progress:chant?age/1.27:walked,t,
     casting?1-ease((progress-.77)/.23):ease(arrival*4));
    if(arena){spot={x:follow.x,y:follow.y};stepGoal=spot}
   }else if(battle){
    if(!positioned||Math.abs(rx-(spot.x+.5)*48)+Math.abs(ry-(spot.y+1)*48)>96){
     rx=(spot.x+.5)*48;ry=(spot.y+1)*48;positioned=true;
    }
    const group=(b.participants??[]).map(id=>sc.actors.get(id)).filter(a=>a&&!a.fall);
    const boss=state.enemies.find(e=>e.id==='vesper');
    if(group.length&&boss){
     const x=group.reduce((s,a)=>s+a.anchor.x,0)/group.length/48;
     const y=group.reduce((s,a)=>s+a.anchor.y+26,0)/group.length/48;
     const u=x-boss.x-.5,v=y-boss.y-1,length=Math.hypot(u,v)||1;
     const gx=Math.max(43.5,Math.min(56.5,Math.round(x+2*u/length-.5)+.5));
     const gy=Math.max(8,Math.min(19,Math.round(y+2*v/length)));
     const cells=occupiedTiles();
     cells.push(...(state.brokenFloors??[]));
     const rain=state.telegraphs.find(w=>w.kind==='starRain');
     if(rain?.pit)cells.push(...rain.pit.filter(p=>Math.abs(p.x-spot.x)+Math.abs(p.y-spot.y)>1));
     for(const e of state.enemies)if(e.hp>0)cells.push({x:e.x,y:e.y});
     const blocked=(p:typeof spot)=>cells.some((c:typeof spot)=>Math.round(c.x)===p.x&&Math.round(c.y)===p.y);
     const atTile=rx===(spot.x+.5)*48&&ry===(spot.y+1)*48;
     if(atTile){
      stepGoal=age<1.27&&!blocked(spot)?spot:healerStep(spot,{x:gx-.5,y:gy-1},cells);
     }else if(blocked(stepGoal)&&!blocked(spot)){
      stepGoal=spot;
     }
     const dx=(stepGoal.x+.5)*48-rx,dy=(stepGoal.y+1)*48-ry;
     const horizontal=dx!==0,delta=horizontal?dx:dy;
     const step=Math.sign(delta)*Math.min(dt*(blocked(spot)?365:225),Math.abs(delta));
     if(step){
      dir=horizontal?step>0?'right':'left':step>0?'down':'up';
      if(horizontal)rx+=step;else ry+=step;
      walked+=Math.abs(step);
      if(Math.floor(walked/75)>foot){foot=Math.floor(walked/75);effects.step(foot%2===1)}
      if(Math.abs(step)===Math.abs(delta))spot=stepGoal;
     }else dir=Math.abs(u)>Math.abs(v)?u>0?'left':'right':v>0?'up':'down';
     cast.ramil.pose(rx,ry,dir,step?'walk':age<1.27?'chant':'idle',!step&&age<1.27?age/1.27:walked,t);
    }else cast.ramil.pose(rx,ry,dir,'idle',0,t);
   }else{
    spot=escort&&inBossRoom(escort.x,escort.y)?{x:escort.x,y:escort.y}:ramilPost;stepGoal=spot;
    rx=(spot.x+.5)*48;ry=(spot.y+1)*48;

    cast.ramil.pose(rx,ry,'down',age<1.27?'chant':'idle',age<1.27?age/1.27:0,t);
   }
   label('ramil','ラミル',rx,ry+9,'#84ffe7',14);
   voice.update(now);
   const target=heal&&sc.actors.get(heal.id);
   if(!heal||!target||age<0||age>2.22)return;
   const x=target.anchor.x,y=target.anchor.y+26,p=age-.84;
   const a=ease(age/.25)*(1-ease((age-1.2)/.95));
   const X=rx,Y=ry-59
   circle(rx,ry,44,0x4affe1,a)
   circle(x,y,52,0x69ffbd,a*ease((age-.44)/.46))
   for(let j=0;j<3;j++){
    for(let i=0;i<23;i++){
     const v=(p+.94)*1.14-i*.02-j*.09
     if(v<0||v>1)continue
     const u=mix(X,x,v)+sin(v*9+j*2)*9*sin(v*Math.PI),w=mix(Y,y-26,v)-54*sin(v*3.14)+j*5
     front.fillStyle(j===0?0xfeffee:0x51ffd0,(1-i/24)*a).fillCircle(u,w,5-i*.17)
    }
   }
   star(X,Y,14+sin(t*13)*6,0xe3fff0,a)
   if(p>=0){
    flare(x,y-26,p/.55,0x58ffb8)
    for(let i=0;i<13;i++){
     const u=i*2.4+t*2,X=x+cos(u)*39,Y=y-((p+i*.59)%1)*94
     line(front,X-4,Y,X+4,Y,0xadffca,3,a)
     line(front,X,Y-5,X,Y+5,0xadffca,3,a)
    }
    label('plus','＋'+heal.amount,x,y-91-23*p,'#6affb6',24,a)
   }

   return;
  }
  if(extended){
   for(const [key,delay] of dialogue)voice.say(key,b.at+delay,now);
  }
  else if(!n)voice.say('black',b.at+15360,now);
  if(oldZoom===undefined)oldZoom=camera.zoom;
  const pull=at(32.35,3.05);
  const look=extended?ease((now-b.at-2550)/700)*(1-ease((now-b.at-6200)/1100)):0;
  cam.setPosition((50.5+at(18,2)*.55-.55*pull)*48,(12.16+.24*at(19,2)-.61*at(25.2,1.8)-4.30*pull-4.5*look)*48);
  sc.cameraFollow?.focus(cam);
  camera.setZoom(Math.min(camera.width/510,camera.height/335,1.11+.19*at(19,2)+.25*at(25,2)-.16*pull));
  if(!n)voice.update(now);
  ambush?.fog(t);
  const count=Math.min(party.length,partyMarks.length);
  const strikes=impact;
  // Only the presentation anchors move. Never write staged positions back to the room.
  party.slice(0,count).forEach((player,i)=>{
   const [tx,ty]=partyMarks[i],a=sc.actors.get(player.id);
   if(!a)return;
   if(!staged.has(a))staged.set(a,{dir:a.dir});
   const original=staged.get(a)!;
   const startX=player.x+.5,startY=player.y+1;
   const gather=extended?tx+[2,1,3,2][i]:tx;
   const split=17+2.6*Math.abs(gather-startX)/(Math.abs(gather-startX)+Math.abs(ty-startY)||1);
   const path=walkPath(t,[[17,startX,startY],[split,gather,startY],[19.6,gather,ty],
    [20.95,gather,ty],[Math.min(22.1,strikes[i]-.45),tx,ty]],'up');
   const x=(n?startX:path.x)*48,y=(n?startY:path.y)*48;
   a.anchor.setPosition(x,y-26);
   a.attackUntil=0;a.dir=path.moving?path.dir:t<20?'up':'right';
   const age=n?post/1000-1.05:t-strikes[i];
   if(age<0){
    if(a.fall&&a.fall===original.fall){sc.finishActorFall(a);a.body.setData('awaitRevivalPose',false)}
   }else{
    if(!a.fall||a.fall===original.fall){
     original.fall=a.fall={kind:'death',at:sc.time.now-Math.min(680,age*1000),side:-1};
    }
    const seal=drawSeal(floor,front,x,y,age,i);
    label('stun'+i,tr('スタン'),seal.x,seal.y,'#ffdf75',16).setScale(seal.scale);
   }
  })

  const approach=n?walkPath(t,[[25.05,rx/48,ry/48],[25.85,51.5,ry/48],[27.34,...rescue] as [number,number,number]],'right'):walkPath(t,[[17,rx/48,ry/48],[18.32,51.5,ry/48],[19.9,51.5,16],
    [25.15,51.5,16],[27.34,...rescue] as [number,number,number]],'down');
  const hx=approach.x*48,hy=approach.y*48;
  if(t<30.83){
   const down=t>=rescueHit;
   const r=cast.ramil.pose(hx-6*at(rescueHit,.6),hy,down?'right':approach.moving?approach.dir:t<20?'down':'right',
    down?'fall':approach.moving?'walk':'idle',down?(t-rescueHit)/.68:approach.distance,t);
   if(between(28.63,28.74))r.setTintFill(0xffebc2);else r.clearTint();
   label('ramil','ラミル',hx-(down?22:0),hy+9,'#84ffe7',14,1-at(29.4,.6));
  }
  const blackX=54.5*48,blackY=11*48,redX=54.5*48,redY=14*48;
  for(const [x,y,c,start] of [[blackX,blackY,0xaf63ff,19.07],[redX,redY,0xff453c,19.52]]){
   const a=at(start,.62)*(1-at(start+2.08,1.19))
   if(!a)continue
   circle(x,y,65*at(start,.77),c,a)
   const b=a*(1-at(start+1.07,1.05))
   for(let j=0;j<23;j++){
    const X=x+sin(t*4+j*2.4)*47
    line(front,X,y,X,y-155-30*sin(t*8+j),c,4,.11*b)
   }
   flare(x,y-36,(t-start-.91)/.66,c)
  }

  const cues=choreography[count-1];
  for(const role of ['onyx','scarlet'] as const){
   const bow=role==='scarlet',start=bow?20.41:19.96;
   if(!between(start,bow?36.5:30.83))continue;
   const pos=n?walkPath(t,[[25.05,n[role].x+.5,n[role].y+1],[25.88,bow?54.5:50.5,n[role].y+1],[26.75,bow?54.5:50.5,12],...paths[role].filter(p=>p[0]>27)],'left'):walkPath(t,paths[role],'down');
   const attack=cues.find(c=>c.role===role&&between(c.contact-.36,c.contact+.34));
   const kneel=!bow&&t>=30.21;
   const sink=bow?at(35.58,.92):0,alpha=at(start,.52)*(1-sink);
   const x=pos.x*48,y=pos.y*48+sink*17-27*(1-at(start,.52));
   const facing:Dir=attack?.dir??(pos.moving?pos.dir:kneel?'down':sink?'up':!bow&&t>=24.76?'right':t<21?'down':'left');
   const phase=kneel?(t-30.21)/.54:attack?(t-attack.contact+.36)/.70:pos.distance+sink*120;
   cast[role].pose(x,y,facing,kneel?'sit':attack?'attack':pos.moving||sink?'walk':'idle',phase,t,alpha,sink);
   label(role,'？？？',x,y+9,'#ff3548',15,alpha*(bow?1-at(35,.46):1));
  }
  for(const c of cues){
   const x=c.target[0]*48,y=c.target[1]*48-32;
   if(c.role==='scarlet')ambush?.fire(c.x*48-24,y,x,t-c.contact,c.hit-c.contact);
   else if(between(c.hit-.09,c.hit+.16)){
    const p=cap((t-c.hit+.09)/.12);
    const X=c.x*48,Y=c.y*48-32;
    for(const w of [9,2])line(front,X,Y,mix(X,x,p),mix(Y,y,p),w===9?0x61eaff:0xffffff,w,(w===9?.28:1)*(1-at(c.hit,.16)));
   }
   if(c.index>=0||c.role==='onyx')flare(x,y,(t-c.hit)/.52,c.index<0?0xff7061:0xffc039);
  }
  if(between(30.83,38.7)){
   const go=at(34.15,3.38),sink=at(37.53,1.17);
   const x=mix(hx+9,50.5*48,at(34.15,.61)),y=mix(hy,6.45*48,at(34.76,2.77))+sink*16;
   const lift=at(30.83,1.32);
   cast.onyx.pose(x+13*(1-lift),y,go>0?t<34.76?'left':'up':'down',go>0?'walk':lift<.84?'sit':'idle',
    go>0?go*552+sink*104:1-lift,t,1-sink,sink,lift);
   label('onyx','？？？',x+13*(1-lift),y+9,'#ff3548',15,1-at(37,.5));
  }
  if(n&&between(31.75,38.7)&&sc.textures.exists('ramil_pin')){
   const drop=at(31.75,.95),fade=1-at(37.25,1.4);
   const x=hx+8+62*drop,y=hy-51+48*drop-25*sin(drop*Math.PI);
   pin??=(sc as Phaser.Scene).add.image(x,y,'ramil_pin').setDepth(1089).setDisplaySize(34,34);
   pin.setVisible(true).setPosition(x,y).setRotation(.53*drop).setAlpha(fade);
   star(x-9,y-6,5+2*sin(10*t),0xffffff,fade);
   floor.lineStyle(2,0x55efff,fade*.75).strokeEllipse(x,hy,42*drop,18*drop);
  }
  if(n&&post<3400){
   const p=1-cap((post-1950)/1450);
   veil.fillStyle(0x170521,p*.62).fillRect(40*48,2*48,20*48,22*48);
  }
  if(t>38.48)veil.fillStyle(0x040812,at(38.48,.5)).fillRect(36*48,0,30*48,24*48);
 }
 function destroy(){
  if(disposed)return;
  disposed=true;pin?.destroy();defense.destroy();reset();effects.stop();voice.destroy();cam.destroy();ambush?.destroy();
  if(cast)dispose(cast);
  labels.forEach(l=>l.destroy());front.destroy();floor.destroy();veil.destroy();
  sc.events.off('shutdown',destroy);
 }
 sc.events.once('shutdown',destroy);
 return {update,destroy};
}
