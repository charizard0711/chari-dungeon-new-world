import {raceOf} from './races';
import {villageName} from './townMode';
import type Phaser from 'phaser';
import './online.css';

export type TownLoading=ReturnType<typeof mountTownLoading>;
export function mountTownLoading(scene:Phaser.Scene,destination?:string,race?:string){
  const root=document.createElement('section');root.className='town-entry-loading';root.classList.toggle('town-plaza',!destination);root.setAttribute('aria-label',destination?'冒険を読み込み中':'町を読み込み中');root.setAttribute('aria-busy','true');
  const painting=document.createElement('img');painting.fetchPriority='high';painting.alt='';painting.className='town-entry-painting';root.append(painting);
  const panel=document.createElement('div');panel.className='town-entry-caption';
  const eyebrow=document.createElement('p');eyebrow.textContent=destination?'DUNGEON':'TOWN';eyebrow.className='town-entry-eyebrow';
  const title=document.createElement('h2');title.textContent=destination??'';
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent='町への道を準備しています…';
  const bar=document.createElement('div');bar.className='town-entry-progress';bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','町の読み込み状況');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');
  const fill=document.createElement('div');bar.append(fill);
  const percent=document.createElement('span');percent.className='town-entry-percent';
  const logo=document.createElement('img');logo.src='assets/new-world/logo-silver-v2.png';logo.alt='Chari Dungeon: ZERO';logo.className='town-loading-logo';panel.append(logo,eyebrow,title,status,bar,percent);root.append(panel);const parent=scene.game.canvas.parentElement!;parent.append(root);Object.assign(root.style,{position:'absolute',inset:'0',width:'100%',height:'100%'});
  const started=Date.now();
  const setDestination=(label:string,floor?:number,hostRace?:string,inn=false)=>{
    title.textContent=label;
    eyebrow.textContent=floor?'DUNGEON':'TOWN';
    root.classList.toggle('town-plaza',!floor);
    root.setAttribute('aria-label',label);
    bar.setAttribute('aria-label',label);
    const key=floor===1?'floor-1-hd':floor?'floor-'+floor:inn?'inn':raceOf(hostRace).id;
    const url=new URL(floor&&floor>50?'assets/online/arc50/journey'+floor+'.webp':floor&&floor>30?'assets/online/arc50/arena'+floor+'.webp':'assets/online/journeys-v1/'+key+'.webp',scene.game.canvas.ownerDocument.baseURI).href;
    if(painting.src!==url)painting.src=url;
  };
  if(race)setDestination(villageName(race)+'へ',undefined,race);
  else if(!destination)eyebrow.textContent='';
  let disposed=false,timer:ReturnType<typeof setTimeout>|undefined;
  const destroy=()=>{if(disposed)return;disposed=true;clearTimeout(timer);root.remove();};
  const update=(progress:number,label=root.classList.contains('town-plaza')?'町の画像と冒険者を読み込み中…':'遺跡と冒険者を準備中…')=>{if(disposed)return;const value=Math.round(Math.max(0,Math.min(1,progress))*100);fill.style.width=`${value}%`;bar.setAttribute('aria-valuenow',String(value));percent.textContent=`${value}%`;status.textContent=label;};
  update(.03,'サーバーに接続中…');
  const delay=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
  async function finish(done:()=>void,prime?:(step:number)=>void){
    const warm=async()=>{
      for(let i=0;i<4&&!disposed;i++){
        await new Promise(requestAnimationFrame);
        if(!disposed)prime?.(i);
      }
    };
    await Promise.all([delay(Math.max(0,600-(Date.now()-started))),
      Promise.race([painting.decode().catch(()=>{}),delay(600)]),warm()]);
    if(disposed)return;
    update(1,'準備ができました');
    root.setAttribute('aria-busy','false');
    root.classList.add('ready');
    root.style.pointerEvents='none';
    timer=setTimeout(destroy,220);
    done();
  }
  return {root,update,destroy,setDestination,finish};
}
