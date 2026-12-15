import './titleMotion.css';

const motionQuery='(prefers-reduced-motion: reduce), (orientation: portrait)';
function useStill(media:MediaQueryList){
  return media.matches || (navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData;
}
function video(mode:'intro'|'idle'){
  const v=document.createElement('video');
  v.muted=true;
  v.playsInline=true;
  v.loop=mode==='idle';
  v.preload='auto';
  v.className='throne-film';
  v.setAttribute('aria-hidden','true');
  v.src='assets/new-world/'+(v.loop?'throne-idle-v1.mp4':'throne-intro-wide-v3.mp4');
  return v;
}
function release(v:HTMLVideoElement){
  v.pause();v.removeAttribute('src');v.load();v.remove();
}

// Phaser shuts down the title before creating the lobby. Retain only its looping video.
let handoff:HTMLVideoElement|undefined;
function passToLobby(v:HTMLVideoElement){
  handoff=v;
  window.setTimeout(()=>{
    if(handoff===v){handoff=undefined;release(v);}
  },1500);
}
export function mountLobbyMotion(root:HTMLElement){
  const media=matchMedia(motionQuery);
  if(useStill(media))return {video:undefined,stop:()=>{}};
  const idle=handoff??video('idle');
  handoff=undefined;
  const controller=new AbortController();
  const options={signal:controller.signal};
  function stop(){
    if(controller.signal.aborted)return;
    controller.abort();
    release(idle);
  }
  idle.addEventListener('playing',()=>idle.classList.add('show'),options);
  idle.addEventListener('error',()=>stop(),options);
  media.addEventListener('change',()=>stop(),options);
  root.prepend(idle);
  idle.play().catch(()=>stop());
  return {video:idle,stop};
}

export function mountTitleMotion(root:HTMLElement){
  const media=matchMedia(motionQuery);
  if(useStill(media))return ()=>{};
  const abort=new AbortController();
  const options={signal:abort.signal};
  const intro=video('intro'),idle=video('idle');
  const skip=document.createElement('button');
  skip.type='button';
  skip.className='throne-skip';
  skip.textContent='SKIP  ›';
  const actions=root.querySelector<HTMLElement>('.new-world-actions')!;
  root.prepend(intro,idle);
  root.append(skip);
  root.classList.add('throne-opening');
  actions.inert=true;
  let waiting=false;
  function stop(transfer=false){
    if(abort.signal.aborted)return;
    abort.abort();
    actions.inert=false;
    skip.remove();
    root.classList.remove('throne-opening','throne-reveal');
    release(intro);
    if(transfer && waiting)passToLobby(idle);else release(idle);
  }
  function waitForStart(){
    if(waiting || abort.signal.aborted)return;
    waiting=true;
    intro.pause();
    actions.inert=false;
    root.classList.remove('throne-opening','throne-reveal');
    skip.remove();
    idle.play().catch(()=>stop());
  }
  intro.addEventListener('playing',()=>intro.classList.add('show'),options);
  intro.addEventListener('timeupdate',()=>{
    if(!waiting && intro.currentTime>=1.6)root.classList.add('throne-reveal');
  },options);
  idle.addEventListener('playing',()=>{
    idle.classList.add('show');
    release(intro);
  },{...options,once:true});
  intro.addEventListener('ended',waitForStart,options);
  intro.addEventListener('error',waitForStart,options);
  idle.addEventListener('error',()=>stop(),options);
  skip.addEventListener('click',waitForStart,options);
  media.addEventListener('change',()=>stop(),options);
  window.addEventListener('keydown',e=>{
    if(!waiting && (e.key==='Escape'||e.key==='Enter') && document.activeElement===document.body){
      e.preventDefault();e.stopImmediatePropagation();waitForStart();
    }
  },{...options,capture:true});
  intro.play().catch(waitForStart);
  return ()=>stop(true);
}