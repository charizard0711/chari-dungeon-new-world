import type {OnlineCharacter} from './worldApi';
import {Audio} from '../audio/manager';
import {prepareOutfit} from './moonlit/paint';
import {renderActor} from './moonlit/renderer.js';
import './firstSteps.css';

const lines=[
 "始まりの聖域へようこそ。まずは光る印まで歩いてみましょう。",
 "スライムです！　敵を押して、二回攻撃してみましょう。",
 "宝箱を見つけましたね。近づいて、開けてみましょう。",
 "持ち物を開いて、剣と革の服を装備してみてください。",
 "三体まとめて倒すチャンスです。剣のスキルを使ってみましょう。",
 "少し傷を負いましたね。回復パネルを作って、その上に乗りましょう。",
 "スライムキングです！　赤く光った場所から離れて、隙を狙いましょう。",
 "お見事です！　奥のクリスタルに触れると、はじまりの町に着きますよ。",
 "それでは、よい冒険を！"
];
const goals=['光の印へ進もう','スライムを倒そう','宝箱を開けよう','剣と革装を身につけよう','扇斬りで３体を倒そう','回復パネルを作って踏もう','苔むしたスライムキング','クリスタルに触れよう','はじまりの町へ'];
const actions=['進む　W','攻撃　Space','宝箱を開ける','持ち物','扇斬り　Q','回復　R','攻撃　Space','町へ転送','転送中…'];
const stops=[1350,1284,1065,1065,847,690,466,171,171];
const url='assets/online/first-steps/';
const pending=(id:string)=>'zero:first-steps:'+id;
export function needsTraining(id:string){
 try{return localStorage.getItem(pending(id))==='1'}catch{return false}
}
export function markTraining(id:string,on:boolean){
 try{if(on)localStorage.setItem(pending(id),'1');else localStorage.removeItem(pending(id))}catch{/* storage disabled */}
}
async function texture(src:string){
 const img=new Image();img.src=src;await img.decode();return img;
}
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const chest='assets/items/chests-centered/treasure-chest-rare';
const sword='assets/weapons/neutral/soldier_blade.png',coat='assets/ui/generated/armor-leather.png';

export async function firstSteps(host:HTMLElement,hero:OnlineCharacter,signal:AbortSignal){
 const room=document.createElement('section');room.className='first-steps';room.tabIndex=-1;
 room.innerHTML=`<canvas aria-label="始まりの聖域"></canvas>
 <div class="san-top"><div><b>始まりの聖域</b><span>HP 100 / 100</span><meter min="0" max="100" value="100"></meter></div><button class="skip">スキップ</button></div>
 <div class="san-bag" hidden><h2>所持品</h2><p>宝箱から入手</p>
 <button data-piece="1"><img src="${sword}" alt="">兵士の直剣 <b>装備する</b></button>
 <button data-piece="2"><img src="${coat}" alt="">旅人の革装 <b>装備する</b></button>
 <button class="resume" disabled>装備して進む</button></div>
 <div class="san-guide"><div aria-live="polite"><strong>聖域を準備中…</strong><p></p><small>VOICEVOX:雨晴はう</small></div>
 <div class="san-actions"><button class="replay" aria-label="もう一度聞く">↻</button><button class="dodge" hidden>横へ回避</button><button class="act" disabled>進む</button></div></div>`;
 const get=<T extends HTMLElement=HTMLElement>(sel:string)=>room.querySelector<T>(sel)!;
 const canvas=get<HTMLCanvasElement>('canvas'),g=canvas.getContext('2d')!;
 const button=(s:string)=>get<HTMLButtonElement>('.'+s);
 const skip=button('skip'),act=button('act'),dodge=button('dodge'),bag=get('.san-bag'),resume=button('resume');
 const caption=get('.san-guide p'),heading=get('strong');
 const siblings=Array.from(host.children).map(el=>el as HTMLElement).filter(el=>!el.inert);
 for(const el of siblings)el.inert=true;
 host.scrollTop=0;host.append(room);room.focus();
 const muted=new URLSearchParams(location.search).get('mute')==='1';
 const voice=new window.Audio();
 const sound=(key:Parameters<typeof Audio.playSe>[0])=>{if(!muted)void Audio.playSe(key)};
 let stage=0,gear=0,hp=100,boss=90,hits=0,frame=0,done=false,ready=false;
 let x=512,y=1450,clock=0,walk=0,cam=Infinity,scale=1,last=0,entered=0;
 let until=0,started=0,hitAt=0,impact=0,kind='',intent=false,aim:number|null=null,auto=false,panel=false;
 let warning=0,dangerX=0,quake=0,slain=-5000;
 const keys=new Set<string>();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const speak=()=>{
  voice.pause();
  if(muted||!Audio.seOn||!Audio.seVolume||document.hidden||!ready)return;
  voice.volume=Math.min(1,Audio.seVolume*1.8);voice.src=url+'guide-'+stage+'.wav';void voice.play().catch(()=>{});
 };
 const health=(value:number)=>{
  hp=value;get('span').textContent='HP '+hp+' / 100';get<HTMLMeterElement>('meter').value=hp;
 };
 const refresh=()=>{
  room.dataset.stage=String(stage);
  heading.textContent=(stage<8?'0'+(stage+1)+' / 08　':'✦ ')+goals[stage];
  caption.textContent=lines[stage];act.textContent=actions[stage];
  dodge.hidden=true;skip.disabled=stage===8;act.disabled=stage===8;
  speak();
 };
 const advance=()=>{
  stage++;entered=clock;intent=auto=false;aim=null;keys.clear();room.focus();refresh();
 };
 const far=()=>y>(stage===5&&panel?635:stops[stage])+.1;
 return new Promise<'finish'|'skip'|'abort'>(resolve=>{
  const finish=(result:'finish'|'skip'|'abort')=>{
   if(done)return;done=true;cancelAnimationFrame(frame);voice.pause();voice.removeAttribute('src');
   signal.removeEventListener('abort',abort);document.removeEventListener('visibilitychange',pause);
   window.removeEventListener('blur',pause);observer.disconnect();
   room.remove();for(const el of siblings)el.inert=false;resolve(result);
  };
  const abort=()=>finish('abort');
  const pause=()=>{voice.pause();keys.clear();last=0;};
  const observer=new ResizeObserver(()=>{
   const dpr=Math.min(2,devicePixelRatio);
   canvas.width=Math.max(1,Math.round(canvas.clientWidth*dpr));canvas.height=Math.max(1,Math.round(canvas.clientHeight*dpr));
   scale=Math.min(canvas.height/530,Math.max(canvas.width/1024,canvas.height/750));
   cam=Infinity;
  });
  observer.observe(canvas);
  if(signal.aborted)return abort();
  signal.addEventListener('abort',abort);document.addEventListener('visibilitychange',pause);window.addEventListener('blur',pause);
  skip.onclick=()=>finish('skip');button('replay').onclick=speak;
  const load=async()=>{
   const look={gender:hero.gender,hair:hero.hair_color??'brown'};
   const [map,sprites,closed,opened,suits]=await Promise.all([
    texture(url+'sanctuary0.webp'),texture(url+'sanctuary1.webp'),texture(chest+'.png'),texture(chest+'-open.png'),
    Promise.all([0,1,2,3].map(mask=>prepareOutfit({...look,armor:mask&2?'leather':'',weapon:mask&1?'w_soldier_blade':'w_iron_dagger'})))
   ]);
   if(done)return;
   ready=true;refresh();
   for(const b of room.querySelectorAll<HTMLButtonElement>('[data-piece]')){
    b.onclick=()=>{
     gear|=Number(b.dataset.piece);b.disabled=true;b.querySelector('b')!.textContent='装備中 ✓';
     sound('pickup');resume.disabled=gear!==3;
    };
   }
   resume.onclick=()=>{if(gear===3){bag.hidden=true;advance()}};
   const begin=(type:string,duration:number)=>{
    kind=type;started=clock;until=clock+duration;hitAt=clock+duration*.45;act.disabled=true;
   };
   const resolveAction=()=>{
    intent=auto=false;
    switch(stage){
     case 0:advance();break;
     case 1:begin('attack',510);sound('weaponDagger');break;
     case 2:begin('treasure',950);sound('chest');break;
     case 3:bag.hidden=false;keys.clear();get('button[data-piece]').focus();break;
     case 4:begin('skill',830);sound('skillLongsword');break;
     case 5:
      if(!panel){panel=true;caption.textContent='緑のパネルへ進んで、HPを回復しよう。';act.textContent='パネルを踏む　W';sound('pickup')}
      else auto=true;
      break;
     case 6:
      if(!warning){begin('attack',560);sound('weaponLongsword')}
      break;
     case 7:advance();sound('warp');break;
    }
   };
   const action=()=>{
    if(!bag.hidden||kind||warning||stage===8||intent)return;
    room.focus();intent=true;auto=true;aim=null;
   };
   act.onclick=action;
   dodge.onclick=()=>{if(warning){aim=dangerX>512?440:584;room.focus()}};
   const down=(...codes:string[])=>codes.some(c=>keys.has(c));
   room.onkeydown=e=>{
    if(!bag.hidden||stage===8)return;
    if(e.target instanceof HTMLButtonElement&&['Space','Enter'].includes(e.code))return;
    const code=e.code;
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(code)){
     e.preventDefault();if(e.repeat)return;keys.add(code);aim=null;auto=false;intent=false;
    }else if(['Space','KeyR','KeyQ','Enter'].includes(code)){
     e.preventDefault();if(e.repeat)return;
     if(code==='Enter'||code==='Space'&&![4,5].includes(stage)||code==='KeyQ'&&stage===4||code==='KeyR'&&stage===5&&!panel)action();
    }
   };
   room.onkeyup=e=>{keys.delete(e.code)};
   canvas.onpointerdown=e=>{
    if(!ready||stage===8||kind)return;
    const r=canvas.getBoundingClientRect(),px=512+(e.clientX-r.left-r.width/2)*canvas.width/r.width/scale;
    const py=cam+(e.clientY-r.top)*canvas.height/r.height/scale;
    if(warning){aim=clamp(px,352,672);return}
    if(stage===4||stage===5&&!panel){
     if(far()){room.focus();auto=true}
     else {act.focus();caption.textContent=stage===4?'「扇斬り」か Q キーで３体をまとめて攻撃！':'「回復」か R キーでパネルを作ろう。'}
    }else if(py<y+55||stage===3)action();
   };
   function update(dt:number){
    if(stage===8){if(clock-entered>2100)finish('finish');return false}
    const before=y,oldX=x;
    if(kind){
     if(hitAt&&clock>=hitAt){
      hitAt=0;impact=clock;
      if(stage===1)hits++;
      if(stage===6)boss=Math.max(0,boss-30);
     }
     if(clock>=until){
      kind='';act.disabled=false;
      if(stage===1&&hits===1)caption.textContent='あと一撃！ もう一度攻撃しよう。';
      else if(stage===6&&boss>0){
       dodge.hidden=false;warning=clock;dangerX=x;act.disabled=true;
       caption.textContent='赤い範囲の外へ！　A・D キー、または「横へ回避」';
      }else {
       if(stage===4){health(70);sound('hurt')}
       if(stage===6){slain=clock;sound('levelup')}
       advance();
      }
     }
     return false;
    }
    if(!bag.hidden)return false;
    const step=dt*.155;
    const lane=y<523&&y>272?160:y>735&&y<835?125:y>967&&y<1090?90:40;
    const dx=Number(down('ArrowRight','KeyD'))-Number(down('ArrowLeft','KeyA'));
    const target=aim??(auto?512:x+step*dx);
    x=clamp(x+clamp(target-x,-step,step),512-lane,512+lane);
    if(aim!==null&&Math.abs(aim-x)<1)aim=null;
    if(warning){
     if(clock-warning>=1750){
      const hit=Math.abs(x-dangerX)<53;
      if(hit){health(hp-24);sound('hurt')}else sound('pickup');
      dodge.hidden=true;quake=clock;warning=0;aim=null;act.disabled=false;
      caption.textContent=(hit?'次は赤い範囲を避けよう。':'回避成功！ ' )+'攻撃のチャンス！';
     }
    }else{
     const forward=auto||down('ArrowUp','KeyW');
     const stop=panel&&stage===5?635:stops[stage];
     y=clamp(y+(forward?-step:down('ArrowDown','KeyS')?step:0),stop,stage===0?1450:stage===6?635:stops[stage-1]);
     if(stage===5&&panel&&y<=635){health(100);sound('heal');advance()}
     else if(!far()&&(stage===0||intent&&Math.abs(x-512)<1)){
      auto=false;resolveAction();
     }else if(!far()&&!intent)auto=false;
    }
    if(before!==y||x!==oldX){walk+=Math.hypot(x-oldX,before-y);return true}
    return false;
   }
   const glow=(x:number,y:number,r:number,color:string)=>{
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,color);grad.addColorStop(1,'transparent');
    g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
   };
   const ring=(px:number,py:number,r:number,color:string)=>{
    g.strokeStyle=color;g.lineWidth=2;g.beginPath();g.ellipse(px,py,r,r*.43,0,0,Math.PI*2);g.stroke();
   };
   function text(value:string,px:number,py:number,color='#fff4b4'){
    g.font='bold 15px Meiryo,sans-serif';g.textAlign='center';g.strokeStyle='#142135';g.lineWidth=4;
    g.strokeText(value,px,py);g.fillStyle=color;g.fillText(value,px,py);
   }
   function draw(moving:boolean){
    const w=canvas.width/scale,h=canvas.height/scale;
    const t=clock*.001,bob=Math.sin(t*3.7),phase=kind?clamp((clock-started)/(until-started),0,1):0;
    const goal=clamp(y-h*.64,0,1536-h);
    const reveal=stage===6?Math.min(1,(clock-entered)/650):0;
    cam=goal-Math.max(0,goal-100)*reveal*reveal*(3-2*reveal);
    g.setTransform(scale,0,0,scale,canvas.width/2-512*scale,-cam*scale);
    g.drawImage(map,0,0,1024,1536);
    if(!reduced){
     for(let i=0;i<80;i++){
      const side=i%2===0?-1:1,top=i%4<2;
      const px=512+side*((top?389:252)+Math.sin(i*41)*22);
      const py=(top?582:1022)+(i*47+t*148)%144;
      g.fillStyle='rgba(238,255,255,'+(.18+.14*Math.sin(i+t*4))+')';
      g.fillRect(px,py,1.3,13);
     }
    }
    if(stage<=1){
     if(stage===0){ring(512,1350,30+bob*2,'#fff8b9');glow(512,1350,40,'#ffcb3ae0')}
     if(hits<2)slime(512,1235,0);
     if(stage===1){g.fillStyle='#4e2027';g.fillRect(483,1172,58,6);g.fillStyle='#ff4558';g.fillRect(484,1173,56*(1-hits/2),4)}
    }
    const open=stage>=3||kind==='treasure'&&phase>.25;
    if(stage===2||kind==='treasure')glow(452,1015,85+bob*8,'#ffc227ec');
    g.drawImage(open?opened:closed,409,985,86,74);
    if(kind==='treasure'){
     glow(452,1003-48*phase,80*Math.sin(phase*Math.PI),'#fffdec');
     text('兵士の直剣 ＋ 旅人の革装',512,957-35*phase);
    }
    if(stage<5&&!(stage===4&&kind==='skill'&&!hitAt)){
     for(let i=-1;i<=1;i++)slime(512+56*i,797,i);
    }
    if(panel&&stage===5||stage===6&&clock-entered<700){
     glow(512,635,70,'#6ef585');g.fillStyle='#087e54';g.fillRect(484,611,56,48);
     g.strokeStyle='#fff5a7';g.strokeRect(484,611,56,48);g.fillStyle='white';
     g.fillRect(496,631,32,8);g.fillRect(508,620,8,30);
     if(stage===6)text('+30 HP',512,590-(clock-entered)*.05,'#a2ffd1');
    }
    if(warning||clock-quake<300&&quake){
     const strength=warning?(clock-warning)/1750:1;
     g.fillStyle='rgba(220,22,42,'+(.22+strength*.48)+')';g.strokeStyle='#ffedef';g.lineWidth=2;
     for(let i=-1;i<=1;i++){g.fillRect(dangerX+i*36-18,427,36,73);g.strokeRect(dangerX+i*36-18,427,36,73)}
     text('!',dangerX,460,'#fff');
    }
    if(stage<=6||clock-slain<690){
     const fade=stage===7?1-(clock-slain)/690:1;
     const jump=warning?Math.sin(Math.PI*clamp(((clock-warning)-1100)/650,0,1)):0;
     g.save();g.globalAlpha=fade;
     g.fillStyle='#43352250';g.beginPath();g.ellipse(512,402,105,21,0,0,Math.PI*2);g.fill();
     g.drawImage(sprites,warning?630:0,0,622,603,398,209+bob*2-jump*52,228,218);
     if(stage>=6){
      text('苔むしたスライムキング',512,197);
      g.fillStyle='#230d21';g.fillRect(412,205,200,9);g.fillStyle='#fb3659';g.fillRect(414,207,196*boss/90,5);
     }
     g.restore();
    }
    if(stage>=7){
     glow(512,88,95+bob*7,'#48f6ff');ring(512,118,62+bob*6,'#fff');
     g.drawImage(sprites,761,678,350,514,468,6+bob*4,88,128);
    }
    if(!kind&&stage<8&&stage!==3&&!warning){
     const target=[1326,1157,978,0,730,panel?596:632,0,0][stage];
     if(target)text('▼',stage===2?452:512,target+bob*4);
    }
    if(kind==='skill'){
     const a=phase*Math.PI;
     g.lineWidth=9;g.strokeStyle='#5beaff';g.beginPath();g.arc(x,y-21,75,-3,-3+2.9*Math.sin(a/2));g.stroke();
     glow(x,y-59,124*Math.sin(a),'#abf7ff');
    }
    if(impact&&clock-impact<480&&kind!=='treasure'){
     const p=(clock-impact)/480;
     g.save();g.globalAlpha=1-p;
     for(const j of stage===4?[-1,0,1]:[0]){
      const px=512+56*j,py=stage===1?1210:stage===4?774:371;
      glow(px,py,46,'#fff1c4');text(stage===1?'−10':stage===4?'−20':'−30',px,py-46*p);
     }
     g.restore();
    }
    const warp=stage===8?clamp((clock-entered)/2100,0,1):0;
    g.save();g.globalAlpha=1-warp;
    const dir=moving&&Math.abs(x-512)>2&&!auto&&!down('KeyW','ArrowUp')?(aim!==null?aim<x:down('KeyA','ArrowLeft'))?'left':'right':moving&&down('KeyS','ArrowDown')?'down':'up';
    const attack=kind==='attack'||kind==='skill';
    renderActor(g,x,y,71,suits[gear],attack?'up':dir,attack?kind as 'attack'|'skill':moving?'walk':'idle',attack?phase:moving?(walk%94)/94:(clock%950)/950,clock);
    g.restore();
    if(!reduced){
     for(let i=0;i<44;i++){
      const px=512+((i*231+t*17)%970)-485+Math.cos(t+i)*12,py=cam+((i*57+t*24+cam*.25)%h);
      g.fillStyle=i%3?'#fffdeacc':'#ffda78cc';g.beginPath();g.ellipse(px,py,3.5,1.6,i+t,0,Math.PI*2);g.fill();
     }
    }
    if(warp){
     for(let i=0;i<5;i++)ring(512,y-((warp*240+i*24)%120),48+warp*60,'#abffff');
     glow(512,y-46,80+warp*380,'#98ffff');
     g.fillStyle='rgba(223,254,255,'+Math.min(1,warp**3*1.5)+')';g.fillRect(0,cam,1024,h);
    }
   }
   function slime(px:number,py:number,i:number){
    const bounce=Math.max(0,Math.sin(clock*.005+i*1.8));
    g.fillStyle='#39250755';g.beginPath();g.ellipse(px,py,22,6,0,0,Math.PI*2);g.fill();
    g.drawImage(sprites,150,815,309,257,px-27,py-44-bounce*8,54,45);
   }
   function tick(now:number){
    if(done)return;
    if(!document.hidden){
     const dt=last?Math.min(50,now-last):0;last=now;clock+=dt;
     const moving=update(dt);
     if(!done)draw(moving);
    }
    if(!done)frame=requestAnimationFrame(tick);
   }
   frame=requestAnimationFrame(tick);
  };
  void load().catch(()=>{heading.textContent='聖域を読み込めませんでした';caption.textContent='スキップして町へ進めます。'});
 });
}
