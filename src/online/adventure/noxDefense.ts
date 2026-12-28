import type Phaser from 'phaser';
import {translate as tr} from '../../i18n';
import {MAP_X,MAP_Y,MAP_W,GAME_W,GAME_H} from '../../layout';
import {mapMessages} from '../mapMessages';
import {createRamilCast} from './ramilCast';
import {mountRamilEffects} from './ramilAudio';
import {mountAmbush} from './ambush';
import {mountVoices} from './ramilVoices';
import {voices,type Line} from './noxScript';
import type {Dir} from '../../types';
import type {AdventureEnemy} from './types';
import './noxDefense.css';

type Point={x:number;y:number};
type Hunter=Point & {id:string;move?:number;warn?:{dx:number;dy:number;range:number;due:number};hit?:number;tx?:number;ty?:number;damage?:number;immune?:number;covered?:boolean;blocked?:boolean};
export type Defense={start:number;stop:number;done?:boolean;settled?:boolean;firstHit?:number;
 party:Record<string,{ms:number;earned:Record<string,number>}>;
 ramil:Point & {hp:number;cast?:number;power?:number;tx?:number;ty?:number;healed?:number;amount?:number;pulled?:number};
 onyx:Hunter;scarlet:Hunter};
export const defending=(n:Defense|undefined,now:number)=>!!n&&now>=n.start&&now<n.stop;
export function noxTarget(n:Defense|undefined,now:number,x:number,y:number):AdventureEnemy|undefined{
 if(!n||!defending(n,now))return;
 const target=[n.onyx,n.scarlet].find(p=>p.x===x&&p.y===y);
 if(target)return {x,y,id:target.id,key:target.id,name:'？？？',hp:999999,max:999999,atk:9999,def:9999};
}
type Role='onyx'|'scarlet'|'ramil';
type Beat=[number,Role,string,Line?];
const intro:Beat[]=[
 [650,'ramil','やりましたね！ 初めての討伐、大成功です！'],
 [3450,'ramil','もう立派な冒険者ですね。'],
 [5700,'ramil','','exit'],
 [9000,'scarlet','……ようやく見つけた。こんな浅い層にいたとはな。'],
 [12000,'ramil','','who'],
 [13700,'onyx','プリズム族の女だ。連れていくぞ。'],
 [16000,'ramil','','nox'],
 [19500,'ramil','下がってください！ この人たちは危険です！'],
 [21700,'onyx','抵抗するな。用があるのは、お前だけだ。']
];
const battle:Beat[]=[
 [0,'ramil','','flee'],[3800,'scarlet','おいおい、本気でやってるのか？'],
 [6700,'ramil','私が回復します！ まだ大丈夫です！'],
 [9500,'onyx','……面倒だな。先に治癒術師を黙らせろ。'],
 [13000,'ramil','その矢、私を狙ってる……！'],[26100,'scarlet','……こいつ、まだ立つのか。']
];
const ending:Beat[]=[
 [0,'onyx','もういい。ナイトメア・プリズン。'],
 [2600,'ramil','お願い……この人たちには手を出さないで！'],
 [5200,'onyx','ならば、おとなしく来い。'],
 [7300,'ramil','……ごめんなさい。一緒に、第72層まで行きたかったな。'],
 [11300,'scarlet','','red'],[14900,'onyx','','black'],
 [19000,'scarlet','こいつらはどうする？'],[20700,'onyx','放っておけ。どうせ、ここまでだ。']
];
type Cast=Awaited<ReturnType<typeof createRamilCast>>;
type Ink=Phaser.GameObjects.Graphics;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const facing=(x:number,y:number):Dir=>Math.abs(x)>Math.abs(y)?x<0?'left':'right':y<0?'up':'down';
const pi=Math.PI;
export function mountDefense(sc:any,front:Ink,floor:Ink,
 label:(id:string,value:string,x:number,y:number,color:string,size?:number,alpha?:number)=>any,
 effects:ReturnType<typeof mountRamilEffects>,voice:ReturnType<typeof mountVoices>,
 ambush:ReturnType<typeof mountAmbush>|undefined){
 const messages=mapMessages(sc);
 const card=document.createElement('aside');
 card.className='nox-defense';card.hidden=true;
 card.style.left=100*(MAP_X+MAP_W*.64)/GAME_W+'%';card.style.top=100*(MAP_Y+10)/GAME_H+'%';
 card.innerHTML='<b></b><i><em></em></i><small></small>';
 sc.game.canvas.parentElement.append(card);
 const headline=card.querySelector('b')!,detail=card.querySelector('small')!,bar=card.querySelector('em')!;
 let spoken='',notice='',epoch=0;
 const played=new Set<string>();
 const pos=new Map<string,{x:number;y:number;dir:Dir;distance:number}>();
 function cue(key:string,age:number,fx:Parameters<typeof effects.cue>[0]){
  if(age<0||age>450||played.has(key))return;
  played.add(key);effects.cue(fx);
 }
 function hide(){card.hidden=true;if(spoken){spoken='';messages.clear('speech')}}
 function update(n:Defense,now:number,cast:Cast,dt:number){
  if(epoch!==n.start){epoch=n.start;played.clear();pos.clear();spoken='';notice=''}
  const elapsed=now-n.start,post=now-n.stop,combat=elapsed>=0&&post<0;
  const time=now/1000,r=n.ramil;
  const party=n.party[sc.packet.active.id];
  const beats=post>=0?ending:combat?battle:intro;
  const age=post>=0?post:combat?elapsed:elapsed+24000;
  const line=beats.filter(([at])=>at<=age&&age-at<3400).pop();
  const dynamic:Beat|undefined=combat&&r.healed&&now-r.healed<2300?[r.healed-n.start,'ramil','助けてくれたんですね。ありがとう！']:
   combat&&n.firstHit&&now-n.firstHit<2100?[n.firstHit-n.start,'ramil','そんな……攻撃が通らない！？']:undefined;
  const phrase=dynamic??line;
  if(phrase){
   const [at,role,text,key]=phrase;
   const langText=tr(key?voices[key][0]:text);
   const token=[n.start,role,langText].join('/');
   if(spoken!==token){
    spoken=token;voice.stop();
    if(key)voice.say(key,now-age+at,now);
    messages.show('speech',(role==='ramil'?tr('ラミル'):'？？？')+'  「'+langText+'」',
     role==='ramil'?'#a0fbe0':role==='scarlet'?'#ff9490':'#e4b8ff',Math.max(800,3400-age+at));
   }
  }
  for(const [key,stamp] of Object.entries(party?.earned??{})){
   if(now-stamp>2800||played.has(key))continue;
   played.add(key);
   messages.show('gain',key==='xp'?'+100 EXP':key==='gold'?'+1,000 G':'✦ '+tr(key==='guardian'?'小さな守護者':'抗う者'),'#ffdc8e',2600);
  }
  card.hidden=!combat&&post<0||post>=3400;
  if(!card.hidden){
   const title=combat?tr('ラミルを守れ！')+'　'+Math.ceil(-post/1000)+'s　 '+r.hp+'/120':tr('禁術　ナイトメア・プリズン');
   const hint=combat?(elapsed<10000?tr('矢の前に立って防ごう'):tr('ラミルを狙っている！')):tr('スタン');
   if(notice!==title+hint){headline.textContent=title;detail.textContent=hint;notice=title+hint}
   card.classList.toggle('sealed',!combat);bar.style.width=r.hp/1.2+'%';
  }
  if(post>=0){
   cue('seal',post-1050,'seal');cue('thrust',post-650,'thrust');
   // The binding lattice closes over the actual final positions.
   const power=clamp(post/1100)*(1-clamp((post-1800)/1200));
   if(power>0){
    front.fillStyle(0x10031a,.56*power).fillRect(40*48,2*48,20*48,22*48);
    for(const a of sc.actors.values()){
     if(!a.anchor.visible)continue;
     const x=a.anchor.x,y=a.anchor.y;
     for(let i=0;i<6;i++){
      const angle=i*pi/3+time*.34;
      for(let j=0;j<14;j++){
       const d=(1-power)*235+j*15;
       const X=x+Math.cos(angle)*d,Y=y+Math.sin(angle)*d;
       front.lineStyle(j%2?3:2,j%3?0xaa5be4:0xff9091,power*(1-j/15)).strokeEllipse(X,Y,j%2?16:8,j%2?8:16);
      }
     }
     front.lineStyle(3,0xe484ff,power).strokeCircle(x,y,86-51*power);
    }
   }
   if(post>=1950)return;
  }
  if(elapsed>=-15500)ambush?.fog(20.5+Math.max(0,elapsed/4500));
  const x=(r.x+.5)*48,y=(r.y+1)*48;
  const pulse=now-(r.cast??0),heal=now-(r.healed??0);
  cast.ramil.pose(x,y,elapsed<-14500?'down':'right',pulse<1300?'chant':'idle',pulse/1300,time).clearTint();
  label('ramil',tr('ラミル'),x,y+9,'#99ffda',14);
  if(combat){
   front.fillStyle(0x101220,.95).fillRoundedRect(x-31,y-73,62,8,3);
   front.fillStyle(r.hp<40?0xff565a:0x6cebb2).fillRect(x-29,y-71,58*r.hp/120,4);
  }
  if(pulse<1250||heal<1250||now-(r.pulled??0)<900){
   const self=heal<pulse||now-(r.pulled??0)<900;
   const X=self?x:(r.tx!+.5)*48,Y=self?y:(r.ty!+1)*48;
   const p=clamp(Math.min(pulse,heal,now-(r.pulled??0))/1250);
   cue('heal'+(self?r.healed:r.cast),p*1250,'blessing');
   for(let i=0;i<18;i++){
    const a=i*2.4+time*3,u=(i*.062+p)%1;
    front.fillStyle(0x88ffcf,1-p).fillCircle(X+Math.cos(a)*32,Y-u*78,2.8);
   }
   floor.lineStyle(2,0x6effcd,1-p).strokeEllipse(X,Y,92*p,38*p);
   if((self?heal:pulse)<1250)label('heal','+'+(self?r.amount:r.power),X,Y-68-p*36,'#72ffb3',18,1-p);
  }
  for(const role of ['scarlet','onyx'] as const){
   const red=role==='scarlet',m=n[role],c=red?0xff6652:0xbc79ff;
   const arrival=(elapsed+(red?15400:14600))/1000;
   if(arrival<0)continue;
   cue(role+'portal',arrival*1000,'portal');
   const X=(m.x+.5)*48,Y=(m.y+1)*48;
   const pt=pos.get(role)??{x:X,y:Y,dir:'left' as Dir,distance:0};
   const gap=Math.hypot(X-pt.x,Y-pt.y),moving=gap>1;
   if(moving){
    const step=Math.min(1,dt*200/gap);pt.dir=facing(X-pt.x,Y-pt.y);pt.distance+=step*gap;
    pt.x+=(X-pt.x)*step;pt.y+=(Y-pt.y)*step;
   }
   pos.set(role,pt);
   const u=pt.x,v=pt.y,w=m.warn,hit=now-(m.hit??0),shield=now-(m.immune??0);
   if(w){
    pt.dir=facing(w.dx,w.dy);
    for(let j=1;j<=w.range;j++){
     const q=X+j*w.dx*48,z=Y+j*w.dy*48-24;
     floor.fillStyle(c,.24+Math.sin(time*18)*.08).fillRect(q-23,z-23,46,46);
     floor.lineStyle(1,c,.88).strokeRect(q-23,z-23,46,46);
    }
    front.lineStyle(2,c,.95).lineBetween(u,v-27,X+w.dx*w.range*48,Y+w.dy*w.range*48-27);
   }
   const phase=w?clamp((now-w.due+520)/900):hit<380?.58+hit/920:0;
   cast[role].pose(u,v-35*(1-clamp(arrival)),pt.dir,phase?'attack':moving?'walk':'idle',phase||pt.distance,time,clamp(arrival*1.8));
   label(role,'？？？',u,v+10,'#ff4356',15,clamp(arrival*2));
   const flash=1-clamp(shield/540);
   front.fillStyle(c,.07+flash*.27).fillEllipse(u,v-32,72,90);
   for(let i=0;i<3;i++){
    const a=time*1.6+i*2*pi/3;
    front.lineStyle(1.8,c,.76).beginPath().arc(u,v-32,43,a,a+1.32).strokePath();
    front.fillStyle(0xffdeae,.9).fillCircle(u+43*Math.cos(a),v-32+43*Math.sin(a),2.4);
   }
   if(arrival<1.7||flash){
    const a=arrival<1.7?clamp((1.7-arrival)*2):flash;
    for(let i=0;i<3;i++)front.lineStyle(2,c,a).strokeEllipse(u,v-32,86+52*(1-a)+i*8,94+i*8);
    if(flash)label(role+'immune',tr('無効'),u,v-90-(1-flash)*20,'#ffedc4',16,flash);
   }
   if(hit>=0&&hit<800){
    const tx=(m.tx!+.5)*48,ty=(m.ty!+1)*48-31;
    cue(role+m.hit,hit,red?'phoenix':'thrust');
    if(red&&ty===Y-31&&tx<X)ambush?.fire(X,ty,tx,hit/1000,.24);
    else {
     const k=clamp(hit/190);
     for(const width of [13,5,2])front.lineStyle(width,width===2?0xffefd0:c,(width===13?.32:1)*(1-clamp(hit/420)))
      .lineBetween(u,v-36,u+(tx-u)*k,v-36+(ty-v+36)*k);
    }
    cue('impact'+role+m.hit,hit-190,'impact');
    if(m.damage||m.blocked)label(role+'hurt',m.blocked?tr('防御成功'):(m.covered?tr('かばった！')+' ':'')+'−'+m.damage,tx,ty-43-hit*.036,m.blocked||m.covered?'#81fff0':'#ff9973',19,1-clamp(hit/850));
   }
  }
 }
 return {update,hide,destroy(){hide();card.remove()}};
}
