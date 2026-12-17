import {online} from './api';
import {world,type OnlineCharacter,type WorldState,type WorldPlayer} from './worldApi';
import {Audio} from '../audio/manager';
import {MAP_X,MAP_Y,MAP_W,MAP_H} from '../layout';
import {planSkill} from '../weaponSkills';
import {mountEffectPanels,preloadEffectPanels} from './adventure/effectPanels';

const id='sanctuary',sword='w_soldier_blade',dagger='w_iron_dagger';
const root='assets/online/first-steps/';
const pending=(cid:string)=>'zero:first-steps:'+cid;
export function needsTraining(cid:string){try{return localStorage.getItem(pending(cid))==='1'}catch{return false}}
export function markTraining(cid:string,on:boolean){
 try{if(on)localStorage.setItem(pending(cid),'1');else localStorage.removeItem(pending(cid))}catch{}
}
export const isSanctuary=(state:WorldState)=>state.adventure?.id===id;
const progressKey=(cid:string)=>'zero:lesson:2:'+cid;
type Lesson={stage:number,x:number,y:number,dir:WorldPlayer['dir'],blade:boolean,coat:boolean,hp:number,enemy:number,panel:boolean,warning:number,column:number};
type Training=WorldState&{lesson:Lesson};
export const objects=[{id:'lessonChest',kind:'chest',x:15,y:25},{id:'lessonExit',kind:'crystal',x:16,y:2}];
const hints=['W・↑ で光の印へ進もう','スライムに向かって移動して２回攻撃','左の宝箱に近づいて開けよう','持ち物 → 兵士の直剣・旅人の革装を装備','３体の正面中央に立ち、上向きで Q「扇斬り」','R「回復」でパネルを置き、緑のマスへ','王冠の下を攻撃！ 赤い列から A・D で回避','奥のクリスタルに触れて町へ','はじまりの町へ転送中…'];
const cell=(n:number)=>(n+.5)*48;
function radius(y:number){
 if(y<2||y>36)return -1;
 if(y<=4)return 2;
 if(y<=13)return [4,6,7,7,7,7,6,5,3][y-5];
 if(y>=17&&y<=21)return 5;
 if(y>=24&&y<=26)return 2;
 if(y>=33)return 3;
 return 1;
}
export function lessonBlocked(state:Training,x:number,y:number){
 const l=state.lesson;
 if(Math.abs(x-16)>radius(y)||y<[33,31,25,25,20,15,10,2,2][l.stage])return true;
 if(y===33&&!l.stage&&x!==16)return true;
 return (x===15&&y===25&&l.stage<=2)||(x===16&&y===2)||!!state.adventure!.snapshot.enemies.find(e=>e.x===x&&e.y===y);
}
function rebuild(state:Training){
 const l=state.lesson,c=state.active!,me=state.players[0],a=state.adventure!,s=a.snapshot;
 c.hp=l.hp;
 Object.assign(me,{x:l.x,y:l.y,dir:l.dir,weapon:l.blade?sword:dagger,armor:l.coat?'leather':null});
 c.equipment={weapon:l.stage>=3?[dagger,sword]:[dagger],armor:l.stage>=3?['leather']:[],shield:[]};
 c.gear={weapon:true,weapon_key:me.weapon!,armor:l.coat,armor_key:'leather'};
 a.x=l.x;a.y=l.y;
 const mob=(x:number,y:number,hp:number,max:number,boss=false)=>({id:'mob'+x,key:'slime',x,y,hp,max,atk:5,def:0,boss,name:boss?'苔むしたスライムキング':'スライム'});
 s.enemies=l.stage<=1?[mob(16,30,l.enemy,2)]:l.stage===4?[15,16,17].map(x=>mob(x,19,1,1)):l.stage===6?[mob(16,9,l.enemy,3,true)]:[];
 s.effectPanels=l.panel?[{id:'lesson',x:16,y:16,kind:'heal',placed:true,ownerId:c.id}]:[];
 s.personalChests={[c.id]:l.stage>=3?['lessonChest']:[]};
 s.version++;
}
export function sanctuaryState(hero:OnlineCharacter):Training{
 let lesson:Lesson={stage:0,x:16,y:36,dir:'up',blade:false,coat:false,hp:100,enemy:2,panel:false,warning:0,column:16};
 try{
  const v=JSON.parse(sessionStorage.getItem(progressKey(hero.id))??'null');
  if(v&&Number.isInteger(v.stage)&&v.stage>=0&&v.stage<=7&&Number.isInteger(v.y)&&Number.isInteger(v.x)&&Math.abs(v.x-16)<=radius(v.y))lesson=v;
 }catch{}
 const active={id:hero.id,name:hero.name,slot:hero.slot,gender:hero.gender,hair_color:hero.hair_color,level:1,gear:{weapon:true,armor:false},inventory:{},gold:300,hp:100};
 const state={lesson,active,characters:[active],messages:[],superAccount:false,trainingHits:[],
  players:[{character_id:hero.id,name:hero.name,gender:hero.gender,hair_color:hero.hair_color,x:16,y:36,dir:'up'}],
  adventure:{id,inside:true,name:'始まりの聖域',creator:true,status:'active',floor:1,x:16,y:36,members:[],
   snapshot:{version:0,enemies:[],keys:[],opened:[],discovered:[],tick:0,telegraphs:[],events:[],seq:0,stairs:false,trapDisabled:true,messages:[]}}} as Training;
 rebuild(state);return state;
}
export function preloadSanctuary(gs:any){
 preloadEffectPanels(gs);
 for(const [key,file] of Object.entries({sky:root+'sanctuary0.webp',actors:root+'sanctuary1.webp',box:'assets/items/chests-centered/treasure-chest-rare.png',opened:'assets/items/chests-centered/treasure-chest-rare-open.png'})){
  if(!gs.textures.exists('san-'+key))gs.load.image('san-'+key,file);
 }
}
export function mountSanctuary(gs:any){
 const state=gs.packet as Training,l=state.lesson,c=state.active!,me=state.players[0];
 const panels=mountEffectPanels(gs);
 gs.cameras.main.setViewport(MAP_X,MAP_Y,MAP_W,MAP_H).setBounds(cell(16)-614,0,1228,1843).setBackgroundColor('#183853');
 gs.add.image(cell(16),0,'san-sky').setOrigin(.5,0).setDisplaySize(1228.8,1843.2).setDepth(-10);
 const atlas=gs.textures.get('san-actors');
 for(const [key,x,y,w,h] of [['king',0,0,622,603],['rage',630,0,622,603],['crystal',761,678,350,514],['slime',150,815,309,257]] as const)
  if(!atlas.has(key))atlas.add(key,0,x,y,w,h);
 const crystal=gs.add.image(cell(16),cell(2)+32,'san-actors','crystal').setOrigin(.5,1).setDisplaySize(95,139);
 const box=gs.add.image(cell(15),cell(25),'san-box').setDisplaySize(59,53);
 const king=gs.add.image(cell(16),cell(9)+24,'san-actors','king').setOrigin(.5,1).setDisplaySize(231,218);
 const label=(x:number,y:number,t:string)=>gs.add.text(x,y,t,{fontFamily:'Meiryo,sans-serif',fontSize:'14px',fontStyle:'bold',color:'#ffefae',stroke:'#07101b',strokeThickness:4}).setOrigin(.5).setDepth(40);
 const name=label(cell(16),cell(9)-216,'苔むしたスライムキング');
 const slimes=[[16,30],[15,19],[16,19],[17,19]].map(([x,y])=>gs.add.image(cell(x),cell(y),'san-actors','slime').setDisplaySize(47,40));
 const petals=gs.add.graphics().setDepth(21);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const marks=gs.add.graphics().setDepth(-2);
 const note=label(MAP_W/2,MAP_H-24,'').setScrollFactor(0).setBackgroundColor('#071627ec').setPadding(10,5);
 const skip=label(MAP_W-48,24,'スキップ').setScrollFactor(0).setBackgroundColor('#06192add').setPadding(7,4).setInteractive({useHandCursor:true});
 const voice=new window.Audio();
 let last=-1,ended=false,reported='',until=0;
 function say(){
  voice.pause();
  if(!Audio.seOn||!Audio.seVolume||document.hidden||new URLSearchParams(location.search).get('mute')==='1')return;
  voice.volume=Math.min(1,Audio.seVolume*1.8);voice.src=root+'guide-'+l.stage+'.wav';void voice.play().catch(()=>{});
 }
 function hint(message:string){reported=message;until=gs.time.now+2200;gs.log(message)}
 function save(){
  try{sessionStorage.setItem(progressKey(c.id),JSON.stringify({...l,stage:Math.min(7,l.stage)}))}catch{}
 }
 function commit(){
  save();rebuild(state);gs.packet=state;gs.confirmedPacket=state;gs.syncPlayer();gs.drawPlayers();
 }
 async function exit(choice:'skip'|'finish'){
  if(ended||gs.busy||gs.hud?.overlayMode!=='none')return;
  ended=gs.busy=true;gs.clearMoveInput();gs.stopClickPath();
  if(choice==='finish'){
   l.stage=8;say();void Audio.playSe('warp');
   gs.cameras.main.flash(650,150,240,255);
   await new Promise(r=>gs.time.delayedCall(1300,r));
  }
  try{
   const reply=await online!.rpc('online_sanctuary',{cid:c.id,choice});
   if(reply.error)throw reply.error;
   markTraining(c.id,false);
   try{sessionStorage.removeItem(progressKey(c.id))}catch{}
   const town=await world('join',{character_id:c.id});
   if(gs.packet.active?.id!==c.id||!gs.scene.isActive())return;
   gs.transitioning=true;gs.scene.restart({state:town});
  }catch{
   ended=gs.busy=false;l.stage=Math.min(l.stage,7);hint('接続を確認し、もう一度お試しください');
  }
 }
 skip.on('pointerdown',(_:unknown,_x:number,_y:number,event:any)=>{event.stopPropagation();void exit('skip')});
 note.setInteractive({useHandCursor:true}).on('pointerdown',(_:unknown,_x:number,_y:number,event:any)=>{event.stopPropagation();say()});
 function advance(){
  l.stage++;until=0;if(l.stage!==1){gs.stopClickPath();gs.clearMoveInput()}
  if(l.stage===6)l.enemy=3;
 }
 function strike(dir:WorldPlayer['dir'],skill:boolean){
  if(l.warning)return;
  l.dir=dir;
  const dx=dir==='left'?-1:dir==='right'?1:0,dy=dir==='up'?-1:dir==='down'?1:0;
  const near=gs.enemyAt(l.x+dx,l.y+dy);
  const fan=skill&&l.blade&&planSkill('longsword',me,dir,{blocked:(x,y)=>!gs.enemyAt(x,y)&&gs.blocked(x,y),enemyAt:(x,y)=>gs.enemyAt(x,y)??null,canHit:()=>true}).targets.length===3;
  const hit=l.stage===4?fan:!!near;
  state.trainingHits=[{id:++state.adventure!.snapshot.seq,character_id:c.id,dir,weapon_key:me.weapon,damage:hit?10:0,action_kind:skill?'skill':'attack',origin_x:l.x,origin_y:l.y,hit_target:hit}];
  if(hit){
   if(fan||l.enemy===1){
    const defeated=fan?slimes.slice(1):l.stage===6?[king]:[slimes[0]];
    for(const sprite of defeated){
     const ghost=gs.add.image(sprite.x,sprite.y,'san-actors',sprite.frame.name).setOrigin(sprite.originX,sprite.originY).setDisplaySize(sprite.displayWidth,sprite.displayHeight);
     gs.tweens.add({targets:ghost,delay:145,alpha:0,y:ghost.y-23,duration:360,onStart:()=>ghost.setTintFill(0xfff0bc),onComplete:()=>ghost.destroy()});
    }
   }
   const targets=fan?[15,16,17]:[near.x];
   gs.time.delayedCall(150,()=>{
    for(const x of targets){
     const pop=label(cell(x),cell(fan?19:near.y)-38,fan?'扇斬り！':'10');
     gs.tweens.add({targets:pop,y:pop.y-40,alpha:0,duration:640,onComplete:()=>pop.destroy()});
    }
   });
  }
  if(l.stage===4){
   if(fan){l.hp=70;advance();void Audio.playSe('hurt')}
   else if(near||skill)hint('３体の中央の下から、上向きで Q「扇斬り」');
  }else if(near&&--l.enemy<=0){if(l.stage===6)void Audio.playSe('levelup');advance()}
  else if(near&&l.stage===6){l.warning=Date.now()+1800;l.column=l.x}
  else if(near)hint('あと一撃！');
 }
 function action(key:string,p:any){
  if(ended)return state;
  if(key==='move'){
   if(Math.abs(p.x-l.x)+Math.abs(p.y-l.y)!==1||lessonBlocked(state,p.x,p.y))return state;
   l.dir=p.x<l.x?'left':p.x>l.x?'right':p.y<l.y?'up':'down';l.x=p.x;l.y=p.y;
   if(!l.stage&&l.y===33)advance();
   if(l.panel&&l.x===16&&l.y===16){l.hp=gs.player.hpMax;l.panel=false;void Audio.playSe('heal');advance()}
  }else if(key==='attack'||key==='skill')strike(p.dir,key==='skill');
  else if(key==='interact'){
   const obj=objects.find(o=>o.id===p.id);
   if(!obj||Math.abs(obj.x-l.x)+Math.abs(obj.y-l.y)>(obj===objects[0]?2:1))return state;
   if(l.stage===2&&obj===objects[0]){void Audio.playSe('chest');advance()}
   if(l.stage===7&&obj===objects[1])void exit('finish');
  }else if(key==='equip'){
   if(l.stage!==3||!p.equipped)throw Error('聖域では練習用の装備を使います。');
   if(p.slot==='weapon'&&p.key===sword)l.blade=true;
   if(p.slot==='armor'&&p.key==='leather')l.coat=true;
   if(l.blade&&l.coat)advance();
  }else if(key==='cast_panel_skill'){
   if(l.stage!==5){hint(hints[l.stage]);return state}
   if(l.y!==17||l.x!==16){hint('光の印に立って R「回復」を使おう');return state}
   l.panel=true;until=0;void Audio.playSe('pickup');
  }else if(key!=='poll')throw Error('町に着くと利用できます。');
  commit();return state;
 }
 const pulse=(x:number,y:number,t:number)=>{
  marks.fillStyle(0xffcd38,.22).fillCircle(cell(x),cell(y),22);
  marks.lineStyle(3,0xffb01a,.85).strokeCircle(cell(x),cell(y),17+Math.sin(t/200)*4);
 };
 function sync(){
  const t=gs.time.now;
  if(!gs.busy&&last!==l.stage){last=l.stage;gs.log(hints[last]);say()}
  if(l.warning&&Date.now()>=l.warning){
   const hit=l.x===l.column;l.warning=0;
   if(hit){l.hp=Math.max(1,l.hp-24);gs.cameras.main.shake(160,.004);void Audio.playSe('hurt')}
   hint(hit?'次は赤い列の外へ！':'回避成功！ 中央に戻って攻撃');commit();return;
  }
  note.setVisible(!gs.hud||gs.hud.overlayMode==='none');
  note.setText((l.stage<8?(l.stage+1)+'/8　':'')+(l.warning?'赤い列の外へ移動！':t<until?reported:l.panel?'緑の回復パネルを踏もう':hints[l.stage]));
  skip.setVisible(!ended&&note.visible);
  marks.clear();panels.update();
  if(!reduced){
   petals.clear();
   for(let i=0;i<48;i++){
    const x=cell(16)-600+(i*143+t*.024)%1200+16*Math.sin(i+t*.002);
    const y=(i*227+t*(.025+i%3*.01))%1840;
    petals.fillStyle(i%3?0xfffbea:0xffda6b,.83).fillEllipse(x,y,6,2+2*Math.cos(i+t*.004));
   }
  }
  box.setTexture(l.stage>=3?'san-opened':'san-box');
  crystal.y=cell(2)+32+Math.sin(t/350)*4;
  slimes.forEach((s,i)=>{s.visible=i===0?l.stage<=1:l.stage===4;s.y=cell(i?19:30)-Math.max(0,Math.sin(t/170+i))*8});
  king.visible=name.visible=l.stage===6;
  const offset=gs.cameras.main.followOffset;
  offset.y+=((king.visible?78:0)-offset.y)*(1-Math.exp(-gs.game.loop.delta/140));
  if(king.visible){
   king.setFrame(l.warning?'rage':'king');king.y=cell(9)+24+Math.sin(t/250)*5;
   marks.fillStyle(0x331a26).fillRect(cell(16)-80,cell(9)-205,160,7).fillStyle(0xfa3264).fillRect(cell(16)-79,cell(9)-204,158*l.enemy/3,5);
  }
  if(l.warning)for(let y=10;y<=14;y++)marks.fillStyle(0xf52849,.43+.13*Math.sin(t/65)).fillRect(l.column*48+1,y*48+1,46,46);
  if(l.stage===0)pulse(16,33,t);
  if(l.stage===4)pulse(16,20,t);
  if(l.stage===5&&!l.panel)pulse(16,17,t);
  if(l.stage===7)pulse(16,2,t);
 }
 return {sync,update:sync,action,chestAt:(x:number,y:number)=>objects.find(o=>o.x===x&&o.y===y&&(o===objects[0]?l.stage===2:l.stage===7))?.id,
  showActor:()=>{},destroy(){panels.destroy();voice.pause();voice.removeAttribute('src')}};
}
