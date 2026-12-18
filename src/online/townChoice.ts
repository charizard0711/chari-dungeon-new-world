import {online} from './api';
import {dedicated} from './gameSocket';
import './townChoice.css';

type Choice={mode:'public'|'join';target?:string;title?:string;password?:string};
export function chooseTown(parent?:HTMLElement,feedback=''):Promise<Choice|null|undefined>{
 if(!dedicated)return Promise.resolve(undefined);
 return new Promise(resolve=>{
  const step=document.createElement('section');
  step.className='aq-step'+(parent?'':' aq-standalone');
  step.innerHTML=`<div class="aq-grid"><section>
   <header>公開中の町 <button type="button">↻ 更新</button></header>
   <div class="aq-list" aria-live="polite"></div>
  </section><form class="aq-create">
   <header>自分の町を作る</header>
   <label>町のタイトル <small>任意</small><input maxlength="24" placeholder="冒険者名の町" autocomplete="off"></label>
   <label>パスワード <small>任意</small><input type="password" maxlength="64" placeholder="空欄なら誰でも入場できます" autocomplete="new-password"></label>
   <button>町を作って入場　›</button>
  </form></div>
  <p role="status"></p><button type="button" class="aq-back">‹　キャラクター選択に戻る</button>`;
  (parent??document.body).append(step);
  const status=step.querySelector('p')!;
  status.textContent=feedback||'各町は4人まで。冒険の募集とマーケットは全ての町で共通です。';
  if(feedback)status.className='aq-error';
  const observer=new MutationObserver(()=>{if(!step.isConnected)finish(null)});
  observer.observe(document.body,{childList:true,subtree:true});
  function finish(value:Choice|null){observer.disconnect();step.remove();resolve(value)}
  step.querySelector<HTMLButtonElement>('.aq-back')!.onclick=()=>finish(null);
  const create=step.querySelector('form')!;
  const [title,pw]=Array.from(create.querySelectorAll('input'));
  pw.oninput=()=>create.querySelector('header')!.textContent=(pw.value?'🔒 ':'')+'自分の町を作る';
  create.onsubmit=e=>{e.preventDefault();finish({mode:'public',title:title.value.trim(),password:pw.value})};
  const list=step.querySelector<HTMLElement>('.aq-list')!,refresh=step.querySelector<HTMLButtonElement>('header button')!;
  refresh.onclick=async()=>{
   list.textContent='町を探しています…';refresh.disabled=true;
   try{
    const {data,error}=await online!.rpc('zero_lobby',{mode:'list'});
    if(error)throw error;
    list.textContent=data.length?'':'入場できる町がありません。自分の町を作ってみましょう。';
    for(const room of data){
     const row=document.createElement('form');
     const b=document.createElement('button');
     const label=document.createElement('span'),count=document.createElement('span');
     const host=document.createElement('small');
     label.textContent=(room.locked?'🔒 ':'')+(room.title||room.host+'の町');
     host.textContent='ホスト　'+room.host;label.append(host);
     count.textContent=room.members+' / 4　›';
     b.append(label,count);row.append(b);
     const key=document.createElement('input');
     key.type='password';key.maxLength=64;key.required=true;key.placeholder='パスワード';key.autocomplete='off';
     row.onsubmit=e=>{
      e.preventDefault();
      if(room.locked&&!key.isConnected){
       const enter=document.createElement('button');enter.textContent='入場';
       row.append(key,enter);key.focus();return;
      }
      finish({mode:'join',target:room.id,password:key.value});
     };
     list.append(row);
    }
   }catch{list.textContent='一覧を取得できませんでした。更新してください。'}
   finally{refresh.disabled=false}
  };
  refresh.click();
 });
}
