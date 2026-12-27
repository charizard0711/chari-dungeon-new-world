import {dedicated} from './gameSocket';
import {lessonMessage,lessonSkillName,mountLessonGuide} from './lessonGuide';
import {playGuide} from './prologue';
import {tourProgress} from './ramilGuide';
import {online} from './api';
import {world,type OnlineCharacter,type WorldState,type WorldPlayer} from './worldApi';
import {Audio} from '../audio/manager';
import {IS_MOBILE,MAP_X,MAP_Y,MAP_W,MAP_H} from '../layout';
import {planSkill} from '../weaponSkills';
import {mountEffectPanels,preloadEffectPanels} from './adventure/effectPanels';

const id='sanctuary',sword='w_soldier_blade';
const root='assets/online/first-steps/';
const pending=(cid:string)=>'zero:first-steps:'+cid;
export function needsTraining(cid:string){try{return localStorage.getItem(pending(cid))==='1'}catch{return false}}
export function markTraining(cid:string,on:boolean){
 try{if(on)localStorage.setItem(pending(cid),'1');else localStorage.removeItem(pending(cid))}catch{}
}
export const isSanctuary=(state:WorldState)=>state.adventure?.id===id;
const progressKey=(cid:string)=>'zero:lesson:3:'+cid;
type Lesson={stage:number,x:number,y:number,dir:WorldPlayer['dir'],blade:boolean,coat:boolean,hp:number,enemy:number,panel:boolean,warning:number,column:number,kingX:number,kingY:number};
type Training=WorldState&{lesson:Lesson};
export const objects=[{id:'lessonChest',kind:'chest',x:15,y:21},{id:'lessonExit',kind:'crystal',x:16,y:2}];
const hints=[IS_MOBILE?'光の輪をタップして進もう':'W・↑ で光の印へ進もう',IS_MOBILE?'スライムをタップして２回攻撃':'左クリックで敵を確認。近づいてスペースで２回攻撃','左の宝箱に近づいて開けよう','持ち物 → 兵士の直剣・旅人の革装を装備','３体の正面中央に立ち、上向きで Q「{skill}」','F「回復」でパネルを置き、緑のマスへ','正面・左右から攻撃！ 赤い列の外へ避けよう','奥のクリスタルに触れて町へ','自分の村へ移動中…'];
const cell=(n:number)=>(n+.5)*48;
function radius(y:number){
 if(y<2||y>30)return -1;
 if(y<=4)return 2;
 if(y<=10)return [4,5,6,6,5,4][y-5];
 if(y>=12&&y<=14)return 0;
 if(y>=15&&y<=17)return 4;
 if(y>=20&&y<=22)return 2;
 if(y>=29)return 3;
 return 1;
}
function kingAt(l:Lesson,x:number,y:number){
 return l.stage===6&&y===l.kingY&&Math.abs(x-l.kingX)<=1;
}
export function lessonBlocked(state:Training,x:number,y:number){
 const l=state.lesson;
 if(Math.abs(x-16)>radius(y)||y<[27,26,21,21,17,13,l.kingY,2,2][l.stage])return true;
 if(kingAt(l,x,y))return true;
 if(l.stage===5&&y<14&&(!l.panel||x!==16))return true;
 if(y===27&&!l.stage&&x!==16)return true;
 return (x===15&&y===21&&l.stage<=2)||(x===16&&y===2)||!!state.adventure!.snapshot.enemies.find(e=>e.x===x&&e.y===y);
}
function rebuild(state:Training){
 const l=state.lesson,c=state.active!,me=state.players[0],a=state.adventure!,s=a.snapshot;
 c.hp=l.hp;
 Object.assign(me,{x:l.x,y:l.y,dir:l.dir,weapon:l.blade?sword:null,armor:l.coat?'leather':null});
 c.equipment={weapon:l.stage>=3?[sword]:[],armor:l.stage>=3?['leather']:[],shield:[]};
 c.gear={weapon:l.blade,weapon_key:l.blade?sword:undefined,armor:l.coat,armor_key:l.coat?'leather':undefined};
 a.x=l.x;a.y=l.y;
 const mob=(x:number,y:number,hp:number,max:number,boss=false)=>({id:boss?'lessonKing':'mob'+x,key:'slime',x,y,hp,max,atk:boss?24:0,def:0,boss,name:boss?'苔むしたスライムキング':'スライム'});
 s.enemies=l.stage<=1?[mob(16,25,l.enemy,2)]:l.stage===4?[15,16,17].map(x=>mob(x,16,1,1)):l.stage===6?[mob(l.kingX,l.kingY,l.enemy,3,true)]:[];
 s.effectPanels=l.panel?[{id:'lesson',x:16,y:13,kind:'heal',placed:true,ownerId:c.id}]:[];
 s.personalChests={[c.id]:l.stage>=3?['lessonChest']:[]};
 s.version++;
}
export function sanctuaryState(hero:OnlineCharacter):Training{
 let lesson:Lesson={stage:0,x:16,y:29,dir:'up',blade:false,coat:false,hp:100,enemy:2,panel:false,warning:0,column:16,kingX:16,kingY:7};
 try{
  const oldKey='zero:lesson:2:'+hero.id;
  const saved=sessionStorage.getItem(progressKey(hero.id));
  const v=JSON.parse(saved??sessionStorage.getItem(oldKey)??'null');
  if(!saved&&v&&Number.isInteger(v.stage)&&v.stage>=0&&v.stage<=7){
   // Restore the same objective on the new grid, clear any expired boss telegraph.
   Object.assign(v,{x:16,y:[29,26,21,21,17,14,8,3][v.stage],dir:'up',warning:0,column:16});
   sessionStorage.setItem(progressKey(hero.id),JSON.stringify(v));
   sessionStorage.removeItem(oldKey);
  }
  if(v&&Number.isInteger(v.stage)&&v.stage>=0&&v.stage<=7&&Number.isInteger(v.y)&&Number.isInteger(v.x)&&Math.abs(v.x-16)<=radius(v.y))lesson={...lesson,...v};
 }catch{}
 const active={id:hero.id,name:hero.name,slot:hero.slot,gender:hero.gender,race:hero.race,hair_color:hero.hair_color,level:1,gear:{weapon:false,armor:false},inventory:{},gold:300,hp:100};
 const state={lesson,active,characters:[active],messages:[],superAccount:false,trainingHits:[],
  players:[{character_id:hero.id,name:hero.name,gender:hero.gender,race:hero.race,hair_color:hero.hair_color,x:16,y:29,dir:'up'}],
  adventure:{id,inside:true,name:'始まりの聖域',creator:true,status:'active',floor:1,x:16,y:29,members:[],
   snapshot:{version:0,enemies:[],keys:[],opened:[],discovered:[],tick:0,telegraphs:[],events:[],seq:0,stairs:false,trapDisabled:true,messages:[]}}} as Training;
 rebuild(state);return state;
}
export function preloadSanctuary(gs:any){
 preloadEffectPanels(gs);
 gs.load.spritesheet('san-slate','assets/online/maze-v1/ravine-slate.webp',{frameWidth:96,frameHeight:96});
 for(const [key,file] of Object.entries({sky:'assets/online/maze-v1/spirit-ravine.webp',pillar:'assets/online/sanctuary-v1/pillar.webp',actors:root+'sanctuary1.webp',box:'assets/items/chests-centered/treasure-chest-rare.png',opened:'assets/items/chests-centered/treasure-chest-rare-open.png'})){
  if(!gs.textures.exists('san-'+key))gs.load.image('san-'+key,file);
 }
}
export function mountSanctuary(gs:any){
 const state=gs.packet as Training,l=state.lesson,c=state.active!,me=state.players[0];
 const panels=mountEffectPanels(gs);
 gs.cameras.main.setViewport(MAP_X,MAP_Y,MAP_W,MAP_H).setBounds(cell(16)-Math.max(512,MAP_W/2),0,Math.max(1024,MAP_W),1536).setBackgroundColor('#183853');
 gs.add.tileSprite(cell(16),768,Math.max(MAP_W,1152),1536,'san-sky').setDepth(-10);
 const grid=gs.add.graphics().setDepth(-6);
 for(let y=2;y<=30;y++){
  const span=radius(y);
  for(let x=16-span;x<=16+span;x++){
   const u=x*48,v=y*48;
   gs.add.image(u+24,v+24,'san-slate',(x*5+y*7)%36).setDisplaySize(48,48).setDepth(-7);
   grid.lineStyle(1,0x06151d,.92).strokeRect(u+.5,v+.5,47,47);
   for(const d of [-1,1]){
    if(Math.abs(x+d-16)>span){
     const edge=u+(d<0?0:42);
     grid.fillStyle(0x071420).fillRect(edge,v,6,48);
     grid.fillStyle(0x47dce8,.76).fillRect(edge+2,v,1.5,48);
     grid.fillStyle(0xafffff).fillCircle(edge+3,v+24,2);
    }
    if(Math.abs(x-16)>radius(y+d)){
     grid.fillStyle(0x061929).fillRect(u,v+(d<0?0:43),48,5);
     grid.fillStyle(0x49dadc).fillRect(u,v+(d<0?2:45),48,1);
    }
   }
  }
 }
 for(const y of [29,21,17,10,4]){
  for(const side of [-1,1]){
   const x=cell(16)+side*(radius(y)+.72)*48;
   gs.add.ellipse(x,cell(y)-3,82,74,0x29e6ff,.12).setDepth(-5);
   gs.add.image(x,cell(y)+14,'san-pillar').setDisplaySize(50,69).setOrigin(.5,1).setDepth(-4);
  }
 }
 const atlas=gs.textures.get('san-actors');
 for(const [key,x,y,w,h] of [['king',0,0,622,603],['rage',630,0,622,603],['crystal',761,678,350,514],['slime',150,815,309,257]] as const)
  if(!atlas.has(key))atlas.add(key,0,x,y,w,h);
 const crystal=gs.add.image(cell(16),cell(2)+32,'san-actors','crystal').setOrigin(.5,1).setDisplaySize(95,139);
 const box=gs.add.image(cell(15),cell(21)+24,'san-box').setOrigin(.5,1).setDisplaySize(43,43);
 const king=gs.add.image(cell(l.kingX),cell(l.kingY)+24,'san-actors','king').setOrigin(.5,1).setDisplaySize(150,145).setName('sanctuary-king');
 const shadow=gs.add.ellipse(king.x,king.y-8,128,24,0x311e12,.26).setDepth(-1);
 let readyAt=0,hopAt=-1000,fromX=l.kingX,fromY=l.kingY,nextHop=0,slamAt=-1000;
 function moveKing(t:number){
  if(l.warning||gs.busy||gs.hud?.overlayMode!=='none'||t<nextHop)return;
  nextHop=t+950;
  const dx=l.x-l.kingX,dy=l.y-l.kingY;
  const gap=Math.max(0,Math.abs(dx)-1)+dy;
  if(gap<=2){
   if(t>=readyAt){l.warning=Date.now()+1800;l.column=l.x;save()}
   return;
  }
  fromX=l.kingX;fromY=l.kingY;
  if(dy>1&&l.kingY<9)l.kingY++;
  else if(Math.abs(dx)>1&&Math.abs(l.kingX+Math.sign(dx)-16)<=2)l.kingX+=Math.sign(dx);
  hopAt=t;
  if(fromX!==l.kingX||fromY!==l.kingY){
   const boss=state.adventure!.snapshot.enemies[0];
   boss.x=l.kingX;boss.y=l.kingY;
   state.adventure!.snapshot.version++;save();
  }
 }
 const label=(x:number,y:number,t:string)=>gs.add.text(x,y,t,{fontFamily:'Meiryo,sans-serif',fontSize:'14px',fontStyle:'bold',color:'#ffefae',stroke:'#07101b',strokeThickness:4}).setOrigin(.5).setDepth(40);
 const name=label(cell(16),cell(7)-216,'苔むしたスライムキング');
 const slimes=[[16,25],[15,16],[16,16],[17,16]].map(([x,y])=>gs.add.image(cell(x),cell(y),'san-actors','slime').setDisplaySize(47,40));
 for(const [i,sprite] of [...slimes,king].entries()){
  sprite.setInteractive({useHandCursor:true}).on('pointerdown',(p:any,_x:number,_y:number,event:any)=>{
   if(gs.busy||gs.hud?.overlayMode!=='none'||!(p.leftButtonDown()||p.wasTouch))return;
   const target=state.adventure!.snapshot.enemies.find(e=>e.id===(i===4?'lessonKing':'mob'+[16,15,16,17][i]));
   if(!target)return;
   event.stopPropagation();gs.dossier?.select(target.id,()=>sprite.visible);
   if(p.wasTouch)gs.tapEnemy(target.x,target.y);
  });
 }
 const petals=gs.add.graphics().setDepth(21);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const marks=gs.add.graphics().setDepth(-2);
 const guide=mountLessonGuide(gs,say);
 const skip=label(MAP_W-52,IS_MOBILE?90:MAP_H-34,'スキップ').setScrollFactor(0).setBackgroundColor('#06192add').setPadding(7,4).setInteractive({useHandCursor:true});
 const voice=new window.Audio();
 let last=-1,ended=false,reported='',until=0;
 function say(){
  playGuide(gs,voice,l.stage===8?-1:l.stage);
 }
 function hint(message:string){reported=message;until=gs.time.now+2200;gs.log(lessonMessage(message))}
 function save(){
  try{sessionStorage.setItem(progressKey(c.id),JSON.stringify({...l,stage:Math.min(7,l.stage)}))}catch{}
 }
 function commit(){
  save();rebuild(state);gs.packet=state;gs.confirmedPacket=state;gs.syncPlayer();gs.drawPlayers();
 }
 async function channelCrystal(){
  const body=gs.actors.get(c.id)?.body;
  const fx=gs.add.graphics().setDepth(36).setName('sanctuary-channel');
  const x=cell(l.x),y=cell(l.y)+21;
  void Audio.playSe('crystalTouch');
  const start=gs.time.now;
  let warped=false;
  await new Promise<void>(resolve=>{
   const draw=()=>{
    const p=Math.min(1,(gs.time.now-start)/2050);
    body?.setData('sanctuaryChant',p);
    if(!warped&&p>=.76){
     warped=true;void Audio.playSe('warp');
     if(!reduced)gs.cameras.main.flash(470,170,246,255);
    }
    fx.clear();
    const power=Math.sin(Math.PI*p),r=22+power*23;
    if(!reduced)crystal.y=cell(2)+32-30*power;
    fx.lineStyle(2,0x7efaff,.95).strokeEllipse(x,y,r*2,r);
    fx.lineStyle(1,0xffeb9f,.9).strokeEllipse(x,y,r*2+10,r+6);
    if(reduced)return;
    for(let i=0;i<16;i++){
     const a=i*Math.PI/8+p*5,k=(p*1.7+i*.381)%1;
     const u=x+Math.cos(a)*r,v=y+Math.sin(a)*r*.5;
     fx.fillStyle(i%2?0xc2ffff:0xffeead,.97).fillCircle(u,v,2);
     fx.lineStyle(2,0x87faff,power*(1-k)).lineBetween(u,v-k*105,u,v-k*105-13);
    }
    fx.fillStyle(0xbbffff,power*.17).fillRect(x-r,y-170,r*2,170);
    fx.fillStyle(0xeeffff,power*.9).fillCircle(x,y-73,3+power*6);
   };
   draw();gs.events.on('update',draw);
   gs.time.delayedCall(2050,()=>{gs.events.off('update',draw);fx.destroy();body?.setData('sanctuaryChant',null);resolve()});
  });
 }
 async function exit(choice:'skip'|'finish'){
  if(ended||gs.busy||gs.hud?.overlayMode!=='none')return;
  ended=gs.busy=true;gs.clearMoveInput();gs.stopClickPath();
  if(choice==='finish'){
   l.stage=8;say();await channelCrystal();
  }
  try{
   const reply=await online!.rpc('online_sanctuary',{cid:c.id,choice});
   if(reply.error)throw reply.error;
   markTraining(c.id,false);tourProgress(c.id,choice==='finish'?0:-1);
   try{sessionStorage.removeItem(progressKey(c.id))}catch{}
   if(dedicated){
    gs.registry.set('sanctuaryTownChoice',c.id);
    gs.scene.start('OnlineLobbyScene');
    return;
   }
   const town=await world('join',{character_id:c.id});
   if(gs.packet.active?.id!==c.id||!gs.scene.isActive())return;
   gs.transitioning=true;gs.scene.restart({state:town});
  }catch{
   ended=gs.busy=false;l.stage=Math.min(l.stage,7);hint('接続を確認し、もう一度お試しください');
  }
 }
 skip.on('pointerdown',(_:unknown,_x:number,_y:number,event:any)=>{event.stopPropagation();void exit('skip')});
 function advance(){
  l.stage++;until=0;if(l.stage!==1){gs.stopClickPath();gs.clearMoveInput()}
  if(l.stage===6){l.enemy=3;readyAt=gs.time.now+3500;nextHop=gs.time.now+550;}
 }
 function strike(dir:WorldPlayer['dir'],skill:boolean){
  if(l.warning){hint('赤い列の外へ避けよう');return;}
  l.dir=dir;
  const dx=dir==='left'?-1:dir==='right'?1:0,dy=dir==='up'?-1:dir==='down'?1:0;
  const near=gs.enemyAt(l.x+dx,l.y+dy);
  const sweep=skill&&l.blade?planSkill('longsword',me,dir,{blocked:(x,y)=>!gs.enemyAt(x,y)&&gs.blocked(x,y),enemyAt:(x,y)=>gs.enemyAt(x,y)??null,canHit:()=>true}):undefined;
  const fan=sweep?.targets.length===3;
  const hit=l.stage===4?fan:!!near;
  state.trainingHits=[{id:++state.adventure!.snapshot.seq,character_id:c.id,dir,weapon_key:me.weapon,damage:hit?10:0,action_kind:skill?'skill':'attack',origin_x:l.x,origin_y:l.y,hit_target:hit}];
  if(fan)state.trainingHits[0].hit_tiles=sweep.tiles;
  if(hit){
   if(fan||l.enemy===1){
    const defeated=fan?slimes.slice(1):l.stage===6?[king]:[slimes[0]];
    for(const sprite of defeated){
     const ghost=gs.add.image(sprite.x,sprite.y,'san-actors',sprite.frame.name).setOrigin(sprite.originX,sprite.originY).setDisplaySize(sprite.displayWidth,sprite.displayHeight);
     gs.tweens.add({targets:ghost,delay:145,alpha:0,y:ghost.y-23,duration:360,onStart:()=>ghost.setTintFill(0xfff0bc),onComplete:()=>ghost.destroy()});
    }
   }
   const x=fan?16:near.x;
   gs.time.delayedCall(150,()=>{
    const pop=label(cell(x),cell(fan?16:near.y)-38,fan?lessonSkillName()+'！':'10');
    gs.tweens.add({targets:pop,y:pop.y-40,alpha:0,duration:640,onComplete:()=>pop.destroy()});
   });
  }
  if(l.stage===4){
   if(fan){l.hp=70;advance();void Audio.playSe('hurt')}
   else if(near||skill)hint(hints[4]);
  }else if(near&&--l.enemy<=0){if(l.stage===6)void Audio.playSe('levelup');advance()}
  else if(near&&l.stage===6){l.warning=Date.now()+1800;l.column=l.x}
  else if(near)hint('あと一撃！');
 }
 function action(key:string,p:any){
  if(ended)return state;
  if(key==='move'){
   if(Math.abs(p.x-l.x)+Math.abs(p.y-l.y)!==1||lessonBlocked(state,p.x,p.y))return state;
   l.dir=p.x<l.x?'left':p.x>l.x?'right':p.y<l.y?'up':'down';l.x=p.x;l.y=p.y;
   if(!l.stage&&l.y===27)advance();
   if(l.panel&&l.x===16&&l.y===13){l.hp=gs.player.hpMax;l.panel=false;void Audio.playSe('heal');advance()}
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
   if(l.y!==14||l.x!==16){hint('光の印に立って F「回復」を使おう');return state}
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
  if(!gs.busy&&last!==l.stage){last=l.stage;gs.log(lessonMessage(hints[last]));say()}
  if(l.stage===6)moveKing(t);
  if(l.warning&&Date.now()>=l.warning){
   slamAt=t;nextHop=t+750;readyAt=t+3200;
   const hit=l.x===l.column;l.warning=0;
   if(hit){l.hp=Math.max(1,l.hp-24);gs.cameras.main.shake(160,.004);void Audio.playSe('hurt')}
   hint(hit?'次は赤い列の外へ！':'回避成功！ 正面か横から攻撃');commit();return;
  }
  const skill=l.stage===4&&l.x===16&&l.y===17?'weapon':l.stage===5&&!l.panel&&l.x===16&&l.y===14?'panel':undefined;
  guide.update(l.stage,l.warning?'赤い列の外へ移動！':t<until?reported:l.panel?'緑の回復パネルを踏もう':hints[l.stage],l.blade,l.coat,skill,l.dir==='up');
  skip.setVisible(!gs.busy&&!ended&&gs.hud?.overlayMode==='none');

  marks.clear();panels.update();
  if(!reduced){
   petals.clear();
   for(let i=0;i<48;i++){
    const x=cell(16)-600+(i*143+t*.024)%1200+16*Math.sin(i+t*.002);
    const y=(i*227+t*(.025+i%3*.01))%1536;
    petals.fillStyle(i%3?0xcbfffe:0x5dcfe1,.83).fillEllipse(x,y,6,2+2*Math.cos(i+t*.004));
   }
  }
  box.setTexture(l.stage>=3?'san-opened':'san-box');
  if(l.stage!==8)crystal.y=cell(2)+32+Math.sin(t/350)*4;
  slimes.forEach((s,i)=>{s.visible=i===0?l.stage<=1:l.stage===4;s.y=cell(i?16:25)-Math.max(0,Math.sin(t/170+i))*8});
  king.visible=name.visible=shadow.visible=l.stage===6;
  const offset=gs.cameras.main.followOffset;
  offset.y+=((king.visible?42:0)-offset.y)*(1-Math.exp(-gs.game.loop.delta/140));
  if(king.visible){
   const progress=Math.min(1,(t-hopAt)/420),rise=reduced?0:4*progress*(1-progress);
   const charge=l.warning?Math.max(0,1-(l.warning-Date.now())/1800):0;
   const squash=reduced?0:charge*.19+.14*Math.max(0,1-(t-slamAt)/210)-rise*.075+Math.sin(t/190)*.022;
   const x=cell(fromX+(l.kingX-fromX)*progress),ground=cell(fromY+(l.kingY-fromY)*progress)+24;
   shadow.setPosition(x,ground-8).setScale(1-rise*.24);
   king.setFrame(l.warning?'rage':'king').setDisplaySize(150*(1+squash*.6),145*(1-squash))
    .setPosition(x,ground-rise*29).setFlipX(l.x<l.kingX);
   const top=ground-142-rise*29;
   name.setPosition(x,top-14);
   marks.fillStyle(0x331a26).fillRect(x-70,top,140,7).fillStyle(0xfa3264).fillRect(x-69,top+1,138*l.enemy/3,5);
  }
  if(l.warning)for(let y=l.kingY;y<=30;y++)if(Math.abs(l.column-16)<=radius(y))marks.fillStyle(0xf52849,.43+.13*Math.sin(t/65)).fillRect(l.column*48+1,y*48+1,46,46);
  if(l.stage===0)pulse(16,27,t);
  if(l.stage===4)pulse(16,17,t);
  if(l.stage===5&&!l.panel)pulse(16,14,t);
  if(l.stage===7)pulse(16,2,t);
 }
 // The king moves. Keep the score tied to the encounter from the healing pad to victory.
 return {guideUp:()=>l.stage===4&&l.x===16&&l.y===17||l.stage===5&&!l.panel&&l.x===16&&l.y===14,
  get music(){return l.stage===6?'boss' as const:'floor01' as const},sync,update:sync,action,kingAt:(x:number,y:number)=>kingAt(l,x,y),chestAt:(x:number,y:number)=>objects.find(o=>o.x===x&&o.y===y&&(o===objects[0]?l.stage===2:l.stage===7))?.id,
  showActor:()=>{},destroy(){guide.destroy();panels.destroy();voice.pause();voice.removeAttribute('src')}};
}
