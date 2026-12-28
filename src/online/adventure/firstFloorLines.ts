import {voices,type Line} from './noxScript';
import type {AdventureSnapshot} from './types';

// Map the server lock to the original attack markers. Slow the entrances
// while Ramil recognises the crest, then resume at full speed for the chase.
export function ambushTime(ms:number){
 const t=Math.max(0,ms/1000);
 if(t<6)return 17+t*.15;
 if(t<10)return 17.9+(t-6)*.65;
 if(t<15.6)return 20.5+(t-10)*.45/5.6;
 return 20.95+(t-15.6)*18.05/17.4;
}
export const dialogue=[['exit',3170],['who',10060],['nox',11640],['flee',15020],['red',23200],['black',26700]] as const;

export function floorLines(say:(key:Line,stamp:number,now:number)=>void){
 const used=new Set<Line>();
 let next=0,healed=-Infinity,attempt=-1;
 return (s:AdventureSnapshot,now:number,x:number,y:number,arena:boolean)=>{
  const b=s.bossEncounter;
  if(!b)return;
  function line(key:Line,urgent=false){
   if(used.has(key)||(!urgent&&now<next))return false;
   used.add(key);next=now+voices[key][1]*1000+(urgent?500:3100);
   say(key,now,now);return true;
  }
  const elapsed=now-b.at;
  if(b.phase==='opening'){
   if(attempt!==b.at){
    attempt=b.at;
    for(const key of ['drop','guards','crack','sweep','counter','finish'] as const)used.delete(key);
   }
   if(elapsed>=0&&elapsed<1100)line('drop',true);
   else if(elapsed>=3200&&elapsed<4300)line('reach',true);
   else if(elapsed>=9100&&elapsed<10000)line('break',true);
   return;
  }
  const heal=b.phase==='battle'?b.heal:s.ramil&&'heal' in s.ramil?s.ramil.heal:undefined;
  if(b.phase==='battle'){
   const boss=s.enemies.find(e=>e.id==='vesper');
   if(s.telegraphs.some(t=>t.kind==='starRain')||b.smash&&now-b.smash.at<950&&!b.smash.applied){line('crack',true);return}
   if(s.enemies.some(e=>e.retainer&&e.hp>0)&&elapsed<5000&&line('guards'))return;
   if(boss&&boss.hp>0&&boss.hp<=boss.max*.22&&line('finish'))return;
   if(s.telegraphs.some(a=>a.source==='vesper'&&a.pattern===2&&(a.resolvesAt??0)>now)&&line('sweep',true))return;
   if(b.smash?.applied&&now-b.smash.at<4200&&line('counter'))return;
  }else if(b.phase==='waiting'){
   if(arena){
    if(line('pad',true)||line('reach')||line('break')||line('opening')||line('promise'))return;
   }else{
    const dist=(a:number,b:number)=>Math.abs(a-x)+Math.abs(b-y);
    const nearby=s.enemies.filter(e=>e.hp>0&&dist(e.x,e.y)<=6);
    if(y>=70&&x>=44&&x<=55&&line('camp'))return;
    if(x>=16&&x<=31&&y>=4&&y<=19&&line(s.keys.includes('amber')?'portal':'guardian'))return;
    if(dist(50,49)<9&&line('spring'))return;
    const rock=s.bridge?.rock??{x:72,y:67};
    if(s.bridge?.phase==='up'&&dist(82,67)<9&&line('bridge'))return;
    if(dist(rock.x,rock.y)<=5&&(!s.bridge||s.bridge.phase==='down')){
     if(line('rock')||line('switch')||line('blocked'))return;
    }
    if(nearby.some(e=>e.key==='m_jelly'||e.id.includes(':mini:'))&&line('split'))return;
    if(nearby.length>=3&&line('crowd'))return;
    if(nearby.length&&line('inspect'))return;
    if(y<32&&y>19&&line('near'))return;
   }
  }
  if(heal&&now-heal.at<650&&heal.amount>=15&&now-healed>35000){
   for(const key of ['healA','healB','healC'] as const)if(line(key)){healed=now;break}
  }
 };
}
