import type Phaser from 'phaser';
import {PARTY_FOG_DEPTH} from './bossPresentation';
import {Audio} from '../../audio/manager';
import {actionSoundVolume} from '../actionAudio';
import art from './whitepeak-art.json';
import {SNOW_FLOOR as F,inSnowArena} from './snowLayout';
import {translate as tr} from '../../i18n';
import {startTapAction} from '../tapActions';
import type {AdventureSnapshot} from './types';

const T=48,mid=(x:number)=>(x+.5)*T;
export function mountWhitepeak(scene:any){
 const objects:Phaser.GameObjects.GameObject[]=[];
 const keep=<A extends Phaser.GameObjects.GameObject>(o:A)=>{objects.push(o);return o};
 const image=(x:number,y:number,k:string,f?:string):Phaser.GameObjects.Image=>keep(scene.add.image(x,y,k,f));
 const ground=keep<Phaser.GameObjects.Graphics>(scene.add.graphics().setDepth(-.32));
 const sparks=keep<Phaser.GameObjects.Graphics>(scene.add.graphics().setDepth(158));
 const props=art.scenery.map(o=>{
  const [,name,index]=o.k.match(/^([a-z]+)(\d*)$/)!;
  const texture=name==='depot'?'rail_depot_snow':index?'snow_'+name:'whitepeak';
  const x=mid(o.x),y=(o.y+1)*T;
  const sprite=image(x,y,texture,index|| (name==='depot'?undefined:name)).setOrigin(.5,1)
   .setDisplaySize(T*o.w,T*o.h).setDepth(o.y+.78).setName('peak-'+o.k);
  const warm=['fire','inn','lamp','depot'].includes(o.k);
  const glow=warm?image(x,y-26,'snow-structure-glow').setTint(0xffa136).setDisplaySize(158,128).setDepth(-.45):undefined;
  const flame=o.k==='fire'?image(x,y-o.h*T*.68,'snow-hearth-flames','0').setDepth(o.y+.86).setBlendMode(1):undefined;
  return {o,sprite,glow,flame};
 });
 const ball=image(0,0,'whitepeak','ball').setName('peak-snowball').setInteractive({useHandCursor:true});
 const wall=image(mid(75),mid(69),'whitepeak','wall').setDisplaySize(T*3.45,T*3.15).setDepth(PARTY_FOG_DEPTH+.1).setName('peak-wall');
 const shadow=keep<Phaser.GameObjects.Ellipse>(scene.add.ellipse(0,0,46,14,0x071931,.42).setDepth(-.35));
 const label=()=>keep<Phaser.GameObjects.Text>(scene.add.text(0,0,'',{fontFamily:'Meiryo',fontSize:'15px',fontStyle:'bold',color:'#dcfcff',stroke:'#0b243a',strokeThickness:4,resolution:2}).setOrigin(.5,1).setDepth(169));
 const caption=label();
 const ice=new Map<string,{body:Phaser.GameObjects.Image;text:Phaser.GameObjects.Text}>();
 ball.on('pointerdown',(p:Phaser.Input.Pointer,_x:number,_y:number,event:Phaser.Types.Input.EventData)=>{
  event.stopPropagation();
  if(scene.busy||scene.hud?.overlayMode!=='none')return;
  const s=scene.packet.adventure.snapshot, x=s.snowball?.x??59,y=s.snowball?.y??69;
  const run=()=>{
   const dx=x-scene.player.x,dy=y-scene.player.y;
   if(dx||dy)void scene.performAttack(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');
  };
  if(p.rightButtonDown())run();
  else startTapAction(scene,{x,y,reach:1,aligned:true,run});
 });
 const inView=(x:number,y:number)=>scene.cameras.main.worldView.contains(mid(x),mid(y));
 let last=-1,practiceEnd=0,ringEnd=0,burstAt=0,shattered=0;
 let practiceResult='',resultUntil=0;
 const cue=(key:'crystalTouch'|'elementIce'|'break')=>{if(actionSoundVolume(scene)>0)void Audio.playSe(key)};
 const bell=props.find(p=>p.o.k==='props10'&&p.o.y===41);
 bell?.sprite.setInteractive({useHandCursor:true}).on('pointerdown',(_p:unknown,_x:number,_y:number,event:Phaser.Types.Input.EventData)=>{
  event.stopPropagation();
  if(!bell.sprite.visible||scene.busy||scene.hud?.overlayMode!=='none')return;
  startTapAction(scene,{x:23,y:41,reach:1,run:()=>{practiceEnd=scene.time.now+3000;}});
 });
 const countdown=label();
 return {
  update(see:(x:number,y:number)=>boolean,s:AdventureSnapshot,now:number){
   const {x,y}=scene.player,t=scene.time.now;
   const warning=s.telegraphs.find(w=>w.kind==='requiem');
   const training=x>=15&&x<=37&&y>=35&&y<=51;
   const cold=s.cold?.[scene.packet.active?.id];
   const showWave=warning&&inSnowArena(x,y);
   const practice=training&&practiceEnd>t;
   const remainMs=showWave?(warning.resolvesAt??now)-now:practice?practiceEnd-t:0;
   const end=showWave?warning.resolvesAt:practice?practiceEnd:0;
   if(end&&end!==ringEnd){
    cue('crystalTouch');ringEnd=end;
    props.filter(p=>p.o.k==='props10'&&p.sprite.visible).forEach(p=>scene.tweens.add({targets:p.sprite,angle:10,duration:130,yoyo:true,repeat:4}));
   }
   if(!end&&ringEnd){
    if(training&&ringEnd===practiceEnd){
     practiceResult=Math.max(Math.abs(x-28),Math.abs(y-42))<=1?'回避成功！':'もう一度、鐘を調べてみよう。';
     resultUntil=t+2000;
    }
    ringEnd=0;if(inSnowArena(x,y)||training){burstAt=t;cue('elementIce')}}
   countdown.setVisible(remainMs>0).setPosition(mid(x),mid(y)-73).setText('♢ '+Math.ceil(remainMs/1000));
   const hint=showWave||practice?'鐘が鳴る！ 火鉢の金色の円へ！':
    (cold?.until??0)>now?'凍結！ 仲間の攻撃で氷を割れます':
    cold?.count?'冷気が３つで凍結。火鉢のそばで冷気を払おう。':
    x<=37&&y>=85?'安全地帯　赤い旗の灯りをたどり、北の雪道へ。':
    x>=51&&x<=76&&y>=62&&y<=76&&!s.wallBroken?'雪玉を東へ攻撃して氷壁を壊そう。雪の台座でやり直せます。':
    x>=94&&x<=118&&y>=33&&y<=53&&!s.snowGateOpen?'白熊の突進を火鉢にぶつけよう！':
    training&&t<resultUntil?practiceResult:
    training?'鐘を調べて、金色の円に逃げ込む練習をしよう。':'';
   const b=s.snowball,breaking=!!s.wallAt&&now-s.wallAt<350,broken=s.wallBroken&&!breaking;
   const u=Math.max(0,Math.min(1,(now-(breaking?s.wallAt!:b?.at??0))/350));
   const bx=breaking?(s.rollFrom??71)+(75-(s.rollFrom??71))*u:b?b.fromX+(b.x-b.fromX)*u:59;
   const by=breaking?s.impactY??69:b?b.fromY+(b.y-b.fromY)*u:69;
   const d=breaking?16:b?b.distance-(Math.abs(b.x-b.fromX)+Math.abs(b.y-b.fromY))*(1-u):0;
   const size=T*(.73+.86*Math.max(0,Math.min(1,d/8)));
   const show=!broken&&see(Math.round(bx),Math.round(by));
   const dx=mid(bx),dy=mid(by)+T*.4;
   ball.setVisible(show).setPosition(dx,dy-size*.5).setDisplaySize(size,size).setDepth(by+.84)
    .setRotation(d*.86*((b?.fromX??0)>bx||(b?.fromY??0)>by?-1:1));
   shadow.setVisible(show).setPosition(dx,dy-3).setDisplaySize(size*.98,size*.25);
   caption.setVisible(show).setPosition(dx,dy-size-3).setText(tr(d>=8?'大':d>=4?'中':'小'));
   wall.setVisible(!broken&&[68,69,70].some(v=>see(75,v)));
   if(last>=0&&t-last<40)return hint;
   last=t;ground.clear();sparks.clear();
   if(show&&u<1)for(let i=0;i<14;i++){
    const a=(u+i*.177)%1;
    sparks.fillStyle(0xffffff,1-a).fillCircle(dx+Math.sin(i*12)*size*.62,dy-a*31,2+i%3);
   }
   if(s.wallAt&&now-s.wallAt>=350&&now-s.wallAt<1100){
    if(shattered!==s.wallAt&&see(75,69)){shattered=s.wallAt;cue('break')}
    const a=(now-s.wallAt-350)/750;
    for(let i=0;i<44;i++){
     const xx=mid(75)+Math.cos(i*2.4)*a*135,yy=mid(69)+Math.sin(i*2.4)*a*84-58*Math.sin(a*Math.PI);
     sparks.fillStyle(i%2?0x95faff:0xffffff,1-a).fillTriangle(xx-6,yy,xx+6,yy,xx,yy-14);
    }
   }
   if(burstAt&&t-burstAt<680){
    const elapsed=(t-burstAt)/680;
    for(let i=0;i<4;i++){
     const radius=elapsed*710-i*17;
     if(radius>0)sparks.lineStyle(6-i,0xb7f8ff,(1-elapsed)*.87).strokeCircle(mid(training?23:26),mid(training?41:14),radius);
    }
   }
   for(const w of s.telegraphs)if(w.kind==='chill')for(const tile of w.tiles){
    if(!see(tile.x,tile.y))continue;
    const ax=mid(tile.x)-14,ay=mid(tile.y)-13;
    sparks.lineStyle(2,0xe9ffff,.94);
    for(let i=0;i<6;i++){
     const a=i*Math.PI/3;
     sparks.lineBetween(ax,ay,ax+Math.cos(a)*8,ay+Math.sin(a)*8);
    }
   }
   for(const e of s.enemies){
    if(e.hp<=0||!see(e.x,e.y))continue;
    if((e.stunnedUntil??0)>now)for(let i=0;i<3;i++){
     const a=t*.006+i*2*Math.PI/3,ex=mid(e.x)+26*Math.cos(a),ey=mid(e.y)-57+8*Math.sin(a);
     sparks.fillStyle(0xffdb56).fillTriangle(ex-6,ey+4,ex,ey-7,ex+6,ey+4).fillTriangle(ex-6,ey-4,ex,ey+7,ex+6,ey-4);
    }
    if((e.crackedUntil??0)>now){
     const px=mid(e.x),py=mid(e.y);
     ground.lineStyle(3,0xffc467,.95).strokeEllipse(px,py+10,99,39);
     for(let i=0;i<6;i++){
      const ex=px+Math.cos(i*1.047+t*.002)*48,ey=py+Math.sin(i*1.047+t*.002)*23;
      sparks.fillStyle(0xffcd67,.8).fillTriangle(ex,ey-9,ex+4,ey,ex-4,ey+2);
     }
    }
   }
   const boss=s.enemies.find(e=>e.id==='glacio'&&e.hp>0);
   if(boss&&inSnowArena(x,y)&&warning){
    const u=Math.max(0,Math.min(1,1-((warning.resolvesAt??now)-now)/3000)),cx=mid(boss.x),cy=mid(boss.y);
    for(const r of [80,92,160,165,190+u*240]){
     ground.lineStyle(2,0x99edff,.85).strokeCircle(cx,cy,r);
    }
    for(let i=0;i<12;i++){
     const a=i*Math.PI/6+t*.0005,px=cx+155*Math.cos(a),py=cy+155*Math.sin(a);
     ground.lineStyle(2,0xb9fbff,.85).lineBetween(cx+92*Math.cos(a-.2),cy+92*Math.sin(a-.2),px,py)
      .lineBetween(cx+92*Math.cos(a+.2),cy+92*Math.sin(a+.2),px,py).fillStyle(0xffdc92).fillCircle(px,py,4);
    }
   }
   for(const {o,sprite,glow,flame} of props){
    const visible=see(Math.round(o.x),Math.round(o.y))&&!(o.k==='gate'&&['battle','opening'].includes(s.bossEncounter?.phase??''));
    sprite.setVisible(visible);glow?.setVisible(visible);flame?.setVisible(visible);
    if(!visible||!inView(o.x,o.y))continue;
    glow?.setAlpha(.68+.09*Math.sin(t*.007+o.x));
    if(flame){
     flame.setFrame(Math.floor(t/88+o.x)%8).setDisplaySize(32,36).setAlpha(.58);
     if(o.y<30||training||o.x>90||cold?.count){
      const px=mid(o.x),py=mid(o.y);
      ground.fillStyle(0xffb82c,.14).fillRoundedRect(px-71,py-71,142,142,22)
       .lineStyle(2,0xffdc91,.85).strokeCircle(px,py,70).strokeCircle(px,py,66);
      for(let i=0;i<8;i++)ground.fillStyle(0xffefba).fillCircle(px+68*Math.sin(i*.7854),py+68*Math.cos(i*.7854),3);
     }
    }
   }
   for(const f of ice.values()){f.body.setVisible(false);f.text.setVisible(false)}
   for(const p of scene.packet.players){
    const id=p.character_id,status=s.cold?.[id],remain=(status?.until??0)-now;
    if(!status||(!status.count&&remain<=0)||!see(p.x,p.y))continue;
    if(!ice.has(id)){
     const body=image(0,0,'whitepeak','freeze').setDisplaySize(74,84).setAlpha(.79);
     if(id!==scene.packet.active?.id)body.setInteractive({useHandCursor:true}).on('pointerdown',(_p:unknown,_x:number,_y:number,event:Phaser.Types.Input.EventData)=>{
      event.stopPropagation();
      if(!body.visible||scene.busy||scene.hud?.overlayMode!=='none')return;
      const ally=scene.packet.players.find((a:any)=>a.character_id===id);
      if(!ally)return;
      startTapAction(scene,{x:ally.x,y:ally.y,aligned:true,reach:1,valid:()=>body.visible,run:()=>{
       const dx=ally.x-scene.player.x,dy=ally.y-scene.player.y;
       if(body.visible)void scene.performAttack(dx?dx>0?'right':'left':dy>0?'down':'up');
      }});
     });
     ice.set(id,{body,text:label()});
    }
    const f=ice.get(id)!;
    f.body.setVisible(remain>0).setPosition(mid(p.x),mid(p.y)-18).setDepth(p.y+1.4);
    f.text.setVisible(true).setPosition(mid(p.x),mid(p.y)-66).setText(remain>0?tr('凍結')+' '+(remain/1000).toFixed(1)+'s':'❄ '+status.count+'/3');
   }
   return hint;
  },
  destroy(){objects.forEach(o=>o.destroy());ice.clear()}
 };
}
