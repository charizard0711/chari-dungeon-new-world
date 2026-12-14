import type {OnlineCharacter} from './worldApi';
import {Audio} from '../audio/manager';
import {prepareOutfit} from './moonlit/paint';
import {renderActor} from './moonlit/renderer.js';
import './firstSteps.css';

const lines=[
 "ようこそ、冒険者。ここは、あなただけの試練の回廊です。少し先の、光る床を押してみましょう。",
 "スライムが現れました。敵を押すと、近づいて攻撃できます。もう一度押して、とどめを刺しましょう。",
 "お見事です。奥にもう一体いますね。今度は、下のスキルを使ってみましょう。",
 "道が開きました。奥の青いクリスタルに触れると、はじまりの町へ移動します。",
 "それでは、よい冒険を。"
];
const goals=['光る床へ進む','スライムを２回攻撃','武器スキルを使う','クリスタルに触れる','はじまりの町へ'];
const targets=[3,6,9,12,12];
const url='assets/online/first-steps/';
const pending=(id:string)=>'zero:first-steps:'+id;
export function needsTraining(id:string){
 try{return localStorage.getItem(pending(id))==='1';}catch{return false;}
}
export function markTraining(id:string,on:boolean){
 try{if(on)localStorage.setItem(pending(id),'1');else localStorage.removeItem(pending(id));}catch{/* Private browsing */}
}
async function texture(path:string){
 const img=new Image();img.src='assets/'+path;await img.decode();return img;
}

// Local practice only. No presence, character writes, drops or combat rewards.
export async function firstSteps(host:HTMLElement,hero:OnlineCharacter,signal:AbortSignal){
 const room=document.createElement('section');room.className='first-steps';
 room.innerHTML=`<canvas aria-label="試練の回廊"></canvas>
 <div class="guide-bar"><span>試練の回廊</span><button type="button">スキップ</button></div>
 <section><strong>準備中…</strong><p aria-live="polite"></p>
 <div><button type="button" class="act" disabled>進む</button><button type="button" class="replay">もう一度聞く</button></div>
 <small>VOICEVOX:雨晴はう</small></section>`;
 const siblings=Array.from(host.children) as HTMLElement[];
 for(const el of siblings)el.inert=true;
 host.scrollTop=0;
 host.append(room);
 const canvas=room.querySelector('canvas')!,g=canvas.getContext('2d')!;
 const heading=room.querySelector('strong')!,caption=room.querySelector('p')!;
 const [skip,act,replay]=room.querySelectorAll('button');
 replay.disabled=!Audio.seOn||!Audio.seVolume||new URLSearchParams(location.search).get('mute')==='1';
 const voice=new window.Audio();
 let stage=0,hits=0,pos=0,dest=0,frame=0,done=false;
 let effect='',start=0,last=0;
 const speak=()=>{
  voice.pause();
  if(!Audio.seOn||!Audio.seVolume||document.hidden||new URLSearchParams(location.search).get('mute')==='1')return;
  voice.volume=Math.min(1,Audio.seVolume*1.8);
  voice.src=url+stage+'.wav';void voice.play().catch(()=>{});
 };
 const refresh=()=>{
  room.dataset.stage=String(stage);
  heading.textContent=(stage===4?'✦ ':('0'+(stage+1)+' / 04　'))+goals[stage];
  caption.textContent=lines[stage];
  act.textContent=['前へ進む　↑','攻撃　Space','武器スキル　Q','町へ帰る','転送中…'][stage];
  act.disabled=stage===4;skip.disabled=stage===4;
  speak();
 };
 const result=new Promise<void>(resolve=>{
  const finish=()=>{
   if(done)return;
   done=true;cancelAnimationFrame(frame);voice.pause();voice.removeAttribute('src');
   signal.removeEventListener('abort',finish);
   document.removeEventListener('visibilitychange',silence);
   room.remove();for(const el of siblings)el.inert=false;resolve();
  };
  const silence=()=>{if(document.hidden)voice.pause();};
  document.addEventListener('visibilitychange',silence);
  signal.addEventListener('abort',finish,{once:true});
  skip.onclick=finish;
  replay.onclick=speak;
  const load=async()=>{
   const [floor,wall,mob,gem,lamp,suit]=await Promise.all([
    texture('terrain/floor-era1.png'),texture('terrain/wall-era1.png'),
    texture('halloween-v1/m_hw_slime.png'),texture('online/housing-v3/crystal.webp'),texture('terrain/rune-lamp.png'),
    prepareOutfit({gender:hero.gender,hair:hero.hair_color??'brown',armor:hero.gear.armor?hero.gear.armor_key:'',weapon:hero.gear.weapon?hero.gear.weapon_key:null})
   ]);
   if(done)return;
   const action=()=>{
    if(done||stage===4||effect||pos!==dest)return;
    dest=targets[stage]-(stage===0?0:1);
    effect='approach';room.focus();act.disabled=true;
   };
   act.onclick=action;
   canvas.onclick=e=>{
    if(stage===2||effect)return;
    const r=canvas.getBoundingClientRect();
    const x=(e.clientX-r.left)*canvas.width/r.width;
    const y=(e.clientY-r.top)*canvas.height/r.height;
    const tile=unit(),distance=(canvas.height*.58-y)/tile;
    if(Math.abs(x-canvas.width/2)>tile*1.6||distance<.35)return;
    if(distance<targets[stage]-pos-.8){
     if(!effect&&dest===pos)dest=Math.min(targets[stage]-1,pos+Math.round(distance));
    }else action();
   };
   room.onkeydown=e=>{
    if(e.repeat||(e.code==='Space'&&(e.target===skip||e.target===replay)))return;
    if((stage===2&&e.code==='KeyQ')||(stage===1&&e.code==='Space')||((stage===0||stage===3)&&['KeyW','ArrowUp'].includes(e.code))){
     e.preventDefault();action();
    }
   };
   room.tabIndex=-1;room.focus();refresh();
   const unit=()=>Math.min(canvas.width/6,canvas.height/11.8);
   const tick=(now:number)=>{
    if(done)return;
    frame=requestAnimationFrame(tick);
    if(now-last<30)return;
    const dt=Math.min(.06,(now-last)/1000);last=now;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const tile=unit(),cx=w/2,cy=h*.58;
    pos=Math.min(dest,pos+dt*4.7);
    if(pos===dest&&effect==='approach'){
     start=now;
     if(stage===0){effect='';stage=1;refresh();}
     else if(stage===3){stage=4;effect='warp';refresh();void Audio.playSe('warp');}
     else{effect=stage===1?'attack':'skill';void Audio.playSe(stage===1?'weaponDagger':'weaponLongsword');}
    }
    const elapsed=now-start,phase=Math.min(1,elapsed/620);
    const fighting=effect==='attack'||effect==='skill';
    if(fighting&&phase===1){
     effect='';act.disabled=false;
     if(stage===1&&hits===0){hits=1;heading.textContent='あと一撃！';}
     else{stage++;hits=0;refresh();}
    }
    const bob=Math.sin(now/310);
    g.clearRect(0,0,w,h);
    const glow=(x:number,y:number,r:number,color:string)=>{
     const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,'transparent');
     g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);
    };
    for(let i=-4;i<=16;i++){
     const y=Math.round(cy+(pos-i)*tile);
     if(y< -tile||y>h+tile)continue;
     for(let j=-2;j<=2;j++){
      const x=Math.round(cx+(j-.5)*tile);
      g.drawImage(Math.abs(j)===2?wall:floor,x,y,Math.ceil(tile)+1,Math.ceil(tile)+1);
      if(Math.abs(j)===2&&i%4===0){
       g.drawImage(lamp,x,y-tile*.5,tile,tile*1.4);
       glow(x+tile/2,y,tile*1.5,'#ffb44977');
      }
     }
    }
    const ty=cy+(pos-targets[stage])*tile;
    glow(cx,ty,tile*1.4,'#52f4ff99');
    g.strokeStyle='#99fbff';g.lineWidth=2;g.strokeRect(cx-tile*.5,ty-tile*.5,tile,tile);
    if(stage===1||stage===2){
     const hit=fighting&&phase>.4;
     g.save();g.globalAlpha=hit&&(hits||stage===2)?(1-phase)*1.6:1;
     g.drawImage(mob,cx-tile*1.1,ty-tile*(1.1+bob*.055+(hit?.16:0)),tile*2.2,tile*1.75);g.restore();
     g.fillStyle='#291419';g.fillRect(cx-tile*.6,ty-tile*1.04,tile*1.2,6);
     g.fillStyle='#fd4564';g.fillRect(cx-tile*.6,ty-tile*1.04,tile*1.2*(hit?(hits||stage===2?0:.5):hits?.5:1),6);
     if(hit){glow(cx,ty,tile,'#ffdc77');g.font='bold 21px Georgia';g.fillStyle='#fff3c9';g.fillText(stage===2?'−60':'−15',cx+tile*.4,ty-tile*phase);}
    }else if(stage>=3){
     g.drawImage(gem,cx-tile*.8,ty-tile*1.35+bob*4,tile*1.6,tile*1.6);
    }
    g.save();
    if(stage===4)g.globalAlpha=Math.max(0,1-elapsed/1600);
    renderActor(g,cx,cy+tile*.36,tile*1.18,suit,'up',pos!==dest?'walk':effect==='skill'?'skill':effect==='attack'?'attack':'idle',fighting?phase:(now%640)/640,now);
    g.restore();
    if(stage===4){
     const t=elapsed/2200;
     glow(cx,cy,tile*(1+4*t),'#97faff');
     for(let i=0;i<28;i++){
      const a=i*2.4+t*5;
      g.fillStyle='#baffff';g.fillRect(cx+Math.sin(a)*tile,cy+tile*.5-((i/28+t*1.6)%1)*h*.68,3,11);
     }
     g.fillStyle='rgba(212,251,255,'+Math.min(1,t*t*t)+')';g.fillRect(0,0,w,h);
     if(t>=1)finish();
    }else if(!effect){
     g.font='bold 22px sans-serif';g.fillStyle='#fff4ac';g.textAlign='center';
     g.fillText('▼',cx,ty-tile*(stage===0?.65:1.42)+bob*4);
    }
   };
   frame=requestAnimationFrame(tick);
  };
  void load().catch(()=>{heading.textContent='回廊を読み込めませんでした';caption.textContent='スキップして町へ進めます。';});
 });
 return result;
}
