import './titleMotion.css';

export function mountTitleMotion(root:HTMLElement){
  const media=matchMedia('(prefers-reduced-motion: reduce), (orientation: portrait)');
  if(media.matches || (navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData)
    return ()=>{};
  const abort=new AbortController();
  const options={signal:abort.signal};
  const video=(mode:'intro'|'idle')=>{
    const v=document.createElement('video');
    v.muted=true;
    v.playsInline=true;
    v.loop=mode==='idle';
    v.preload='auto';
    v.className='throne-film';
    v.setAttribute('aria-hidden','true');
    v.src='assets/new-world/throne-'+mode+'-v1.mp4';
    return v;
  };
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
  const release=(v:HTMLVideoElement)=>{
    v.pause();v.removeAttribute('src');v.load();v.remove();
  };
  function stop(){
    if(abort.signal.aborted)return;
    abort.abort();
    actions.inert=false;
    skip.remove();
    root.classList.remove('throne-opening','throne-reveal');
    release(intro);release(idle);
  }
  function waitForStart(){
    if(waiting || abort.signal.aborted)return;
    waiting=true;
    intro.pause();
    actions.inert=false;
    root.classList.remove('throne-opening','throne-reveal');
    skip.remove();
    idle.play().catch(stop);
  }
  intro.addEventListener('playing',()=>intro.classList.add('show'),options);
  intro.addEventListener('timeupdate',()=>{
    if(!waiting && intro.currentTime>=8.2)root.classList.add('throne-reveal');
  },options);
  idle.addEventListener('playing',()=>{
    idle.classList.add('show');
    release(intro);
  },{...options,once:true});
  intro.addEventListener('ended',waitForStart,options);
  intro.addEventListener('error',waitForStart,options);
  idle.addEventListener('error',stop,options);
  skip.addEventListener('click',waitForStart,options);
  media.addEventListener('change',stop,options);
  window.addEventListener('keydown',e=>{
    if(!waiting && (e.key==='Escape'||e.key==='Enter') && document.activeElement===document.body){
      e.preventDefault();e.stopImmediatePropagation();waitForStart();
    }
  },{...options,capture:true});
  intro.play().catch(waitForStart);
  return stop;
}