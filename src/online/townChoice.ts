import {online} from './api';
import {dedicated} from './gameSocket';
import './townChoice.css';
type Choice={mode:'public'|'invite'|'solo'|'code'|'join';target?:string};
export function chooseTown():Promise<Choice|null|undefined>{
 if(!dedicated)return Promise.resolve(undefined);
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog');
  dialog.className='zero-town-choice';
  dialog.setAttribute('aria-label','はじまりの町を選択');
  dialog.innerHTML=`<header><span>CHARI DUNGEON　/　ZERO</span><h2>はじまりの町</h2><button aria-label="戻る">×</button></header>
  <div class="town-modes"><button>ひとりで入場<small>自分だけの町</small></button><button>公開の町を作る<small>誰でも参加可能・4人まで</small></button><button>招待の町を作る<small>コードで招待・4人まで</small></button></div>
  <form><input aria-label="招待コード" placeholder="招待コードを入力" maxlength="10" required pattern="[0-9A-Fa-f]{10}" autocomplete="off"><button>招待で入場</button></form>
  <nav>公開中の町<button>更新</button></nav><section aria-live="polite"></section>
  <footer>マーケットの取引はすべての町で共通です。</footer>`;
  const done=(choice:Choice|null)=>{dialog.close();dialog.remove();resolve(choice)};
  dialog.oncancel=e=>{e.preventDefault();done(null)};
  dialog.querySelector('header button')!.addEventListener('click',()=>done(null));
  const modes=['solo','public','invite'] as const;
  dialog.querySelectorAll('.town-modes button').forEach((b,i)=>b.addEventListener('click',()=>done({mode:modes[i]})));
  dialog.querySelector('form')!.onsubmit=e=>{e.preventDefault();done({mode:'code',target:dialog.querySelector('input')!.value.toUpperCase()})};
  const list=dialog.querySelector('section')!,refresh=dialog.querySelector<HTMLButtonElement>('nav button')!;
  refresh.onclick=async()=>{
   list.textContent='町を探しています…';refresh.disabled=true;
   try{
    const {data,error}=await online!.rpc('zero_lobby',{mode:'list'});
    if(error)throw error;
    list.textContent=data.length?'':'今は入場できる公開の町がありません。';
    for(const room of data){
     const b=document.createElement('button');
     b.textContent=room.host+' の町　　'+room.members+' / 4　　入場する ›';
     b.onclick=()=>done({mode:'join',target:room.id});list.append(b);
    }
   }catch{list.textContent='一覧を取得できませんでした。更新してください。'}
   finally{refresh.disabled=false}
  };
  document.body.append(dialog);dialog.showModal();refresh.click();
 });
}
export function showInvite(scene:Phaser.Scene){
 if(!dedicated||!online)return;
 const button=document.createElement('button');
 button.className='zero-town-share';
 let closed=false;
 scene.events.once('shutdown',()=>{closed=true;button.remove()});
 void online.rpc('zero_lobby',{mode:'current'}).then(({data})=>{
  if(closed||!data?.code)return;
  const label='招待コード　'+data.code;
  button.textContent=label;button.title='クリックでコピー';
  button.onclick=async()=>{
   try{await navigator.clipboard.writeText(data.code);button.textContent='コピーしました';setTimeout(()=>button.textContent=label,1400)}
   catch{button.textContent=label}
  };
  document.body.append(button);
 },()=>{});
}
