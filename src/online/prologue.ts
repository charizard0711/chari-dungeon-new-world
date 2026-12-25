import {Audio as sound} from '../audio/manager';
import {translate} from '../i18n';
import './prologue.css';

const base='assets/online/prologue/';
const scenes=[
 [0,'floor-22','ねえ、あなたは何を願いますか？'],
 [4.1,'floor-30','神々が姿を消した夜、'],
 [6.62,'floor-1-hd','世界の真ん中に、地の底へ続く門が開きました。'],
 [11.14,'floor-2','その奥には、雪の降りやまない森。'],
 [14.54,'floor-3','炎の海。'],
 [16.12,'floor-22','そして、星の眠る都。'],
 [19.3,'floor-8','伝説では、第七十二層にたどり着いた者は、'],
 [23.44,'floor-8','世界の理を、ひとつだけ書き換えられるそうです。'],
 [27.49,'ramil','私の願い？'],
 [29.84,'ramil','それは、もう少し仲良くなってから。'],
 [32.95,'floor-1-hd','さあ、行きましょう！'],
 [34.65,'floor-1-hd','誰も見たことのない、第七十二層へ！'],
 [38.4,'floor-1-hd','']
] as const;
export function muted(gs:any){
 return gs.game.config.audio?.noAudio||new URLSearchParams(location.search).get('mute')==='1';
}
export function playGuide(gs:any,voice:HTMLAudioElement,n:number){
 voice.pause();
 if(n<0||n>10||muted(gs)||!sound.seOn||!sound.seVolume||document.hidden)return;
 voice.src=base+(n===4?'4-arc':n)+'.mp3';voice.volume=Math.min(1,sound.seVolume*1.6);
 void voice.play().catch(()=>{});
}
export function openPrologue(gs:any,done:()=>void){
 const key='zero:opening:'+gs.packet.active.id;
 if(gs.packet.lesson.stage!==0){done();return}
 try{if(localStorage.getItem(key)){done();return}}catch{}
 const root=document.createElement('section');
 root.className='zero-intro';
 root.innerHTML='<div class="vista"></div><canvas width="1280" height="720"></canvas><strong></strong><p></p><img src="assets/new-world/logo-silver-v2.png" alt="Chari Dungeon ZERO"><button type="button"></button><progress max="41"></progress>';
 const parent=gs.game.canvas.parentElement;
 parent.append(root);
 const inputs=[gs.input,gs.hud?.input].filter(Boolean);
 const enabled=inputs.map(input=>input.enabled);
 inputs.forEach(input=>input.enabled=false);
 for(const type of ['pointerdown','mousedown','touchstart','pointerup','mouseup','touchend','click']){
  root.addEventListener(type,e=>e.stopPropagation());
 }
 const button=root.querySelector('button')!,caption=root.querySelector('p')!,meter=root.querySelector('progress')!;
 const title=root.querySelector('strong')!,sky=root.querySelector('div')!;
 const c=root.querySelector('canvas')!.getContext('2d')!;
 const quiet=muted(gs),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const images=new Map<string,HTMLImageElement>();
 for(const [,name] of scenes){
  if(images.has(name))continue;
  const img=new Image();img.src=name==='ramil'?base+'ramil-prism.png':'assets/online/journeys-v1/'+name+'.webp';
  img.alt='';images.set(name,img);sky.append(img);
 }
 sound.stopBgm();gs.musicName='';
 const voice=new window.Audio(),score=new window.Audio();
 let runtime=0,clock=0,last=performance.now(),frame=0,waiting=false,closed=false,active='',paused=false;
 const tracks=[voice,score];
 function finish(cancel=false){
  if(closed)return;closed=true;cancelAnimationFrame(frame);
  window.removeEventListener('keydown',keys,true);document.removeEventListener('visibilitychange',visibility);
  tracks.forEach(a=>{a.pause();a.removeAttribute('src');a.load()});
  inputs.forEach((input,i)=>input.enabled=enabled[i]);
  root.remove();gs.events.off('shutdown',stop);
  if(!cancel){
   try{localStorage.setItem(key,'1')}catch{}
   gs.clearMoveInput();done();
  }
 }
 function stop(){finish(true)}
 function keys(e:KeyboardEvent){
  e.stopImmediatePropagation();
  if(e.key==='Escape'||e.key==='Enter'&&!waiting)finish();else if(waiting&&e.key==='Enter')start.click();
 }
 function play(){
  if(quiet||closed)return;
  const track=async(a:HTMLAudioElement)=>{
   if(!a.src||a.ended)return;
   try{await a.play()}catch(e){
    if(!closed&&!document.hidden&&(e as Error).name==='NotAllowedError'){waiting=true;start.hidden=false;tracks.forEach(track=>track.pause())}
   }
  };
  tracks.forEach(a=>void track(a));
 }
 const start=document.createElement('button');start.className='intro-resume';start.textContent=translate('再生');start.hidden=true;
 root.append(start);start.onclick=()=>{waiting=false;start.hidden=true;last=performance.now();play()};
 function visibility(){paused=document.hidden;last=performance.now();if(paused)tracks.forEach(a=>a.pause());else if(!waiting)play()}
 if(!quiet){
  if(sound.seOn&&sound.seVolume){voice.volume=Math.min(1,sound.seVolume*1.7);voice.src=base+'wish.mp3'}
  if(sound.bgmOn&&sound.bgmVolume){score.volume=sound.bgmVolume*.68;score.src=base+'score.mp3'}
 }
 button.textContent=translate('スキップ')+'  ››';button.onclick=()=>finish();
 window.addEventListener('keydown',keys,true);document.addEventListener('visibilitychange',visibility);
 gs.events.once('shutdown',stop);
 function draw(now:number){
  if(closed)return;
  const dt=(now-last)/1000;last=now;
  if(!paused&&!waiting){
   runtime+=dt;clock+=dt;
   if(voice.src&&!voice.ended&&!voice.error&&(voice.currentTime>0||runtime<3))clock=voice.currentTime;
  }
  if(clock>=41||runtime>=55){finish();return}
  const t=clock;meter.value=t;
  const i=scenes.reduce((best,row,j)=>t>=row[0]?j:best,0);
  const [,name,line]=scenes[i];
  if(active!==name){
   images.get(active)?.classList.remove('current');
   active=name;images.get(name)!.classList.add('current');
  }
  const text=translate(line);if(caption.textContent!==text)caption.textContent=text;
  const numeral=i===6||i===7?'LXXII':'';if(title.textContent!==numeral)title.textContent=numeral;
  root.classList.toggle('end',t>=37.85);
  c.clearRect(0,0,1280,720);
  if(!reduced){
   c.save();c.globalCompositeOperation='lighter';
   const snow=name==='floor-2',lava=name==='floor-3';
   c.fillStyle=lava?'#ff7d22':snow?'#defaff':'#ffe6a2';
   for(let j=1;j<=120;j++){
    const speed=20+j%53;
    const y=((j*143+(snow?1:lava?-2:-.47)*t*speed)%760+760)%760;
    const x=(j*217+Math.sin(y/130+j)*33+t*(snow?48:9))%1300;
    c.globalAlpha=.35+.3*Math.sin(t*2+j);
    c.beginPath();c.ellipse(x,y,1+j%3*.55,lava?5:1+j%3*.55,.3,0,Math.PI*2);c.fill();
   }
   if(t>18.7&&t<27.8){
    c.translate(640,330);
    c.strokeStyle='#ffecb0';c.shadowColor='#ffc064';c.shadowBlur=12;
    for(let j=0;j<3;j++){
     c.rotate(t*(j===1?-.14:.06));
     const r=150+j*32+Math.max(0,20-t)*150;
     c.globalAlpha=.76*Math.min(1,t-18.7,27.8-t);
     c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
     for(let n=0;n<72;n++){c.rotate(Math.PI/36);c.fillRect(-1,r+3,2,n%6?4:15)}
    }
   }
   c.restore();
  }
  frame=requestAnimationFrame(draw);
 }
 play();draw(last);
}
