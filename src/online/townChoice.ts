const PUBLIC_TOWN='みんなの村';
import {online} from './api';
import {dedicated} from './gameSocket';
import './townChoice.css';

type Choice={mode:'solo'|'public'|'join';target?:string;title?:string;password?:string};
export function chooseTown(parent?:HTMLElement,feedback=''):Promise<Choice|null|undefined>{
 if(!dedicated)return Promise.resolve(undefined);
 return new Promise(resolve=>{
  const step=document.createElement('section');
  step.className='aq-step'+(parent?'':' aq-standalone');
  step.innerHTML=`<div class="aq-options">
   <button type="button" data-town="solo"><span class="aq-scene"></span><strong>自分の村</strong><span>自分の村を育てる</span><b>すぐに入る　›</b></button>
   <button type="button" data-town="list"><span class="aq-scene"></span><strong>みんなの村</strong><span>冒険者の村を訪れる</span><b>村を探す　›</b></button>
   <button type="button" data-town="create"><span class="aq-scene"></span><strong>お気に入りの村</strong><span>★ 登録した村</span><b>一覧を見る　›</b></button>
  </div><div class="aq-grid" hidden><section hidden>
   <header>${PUBLIC_TOWN} <button type="button">↻ 更新</button></header>
   <div class="aq-list" aria-live="polite"></div>
  </section></div>
  <p role="status"></p><button type="button" class="aq-back">‹　キャラクター選択に戻る</button>`;
  (parent??document.body).append(step);
  const status=step.querySelector('p')!;
  const note='どの町でもキャラクターと持ち物は共通です。';
  status.textContent=feedback||note;
  if(feedback)status.className='aq-error';
  const observer=new MutationObserver(()=>{if(!step.isConnected)finish(null)});
  observer.observe(document.body,{childList:true,subtree:true});
  function finish(value:Choice|null){observer.disconnect();step.remove();resolve(value)}
  const back=step.querySelector<HTMLButtonElement>('.aq-back')!;
  const options=step.querySelector<HTMLElement>('.aq-options')!;
  const grid=step.querySelector<HTMLElement>('.aq-grid')!;
  const rooms=grid.querySelector('section')!;
  let selected:HTMLButtonElement|undefined;
  back.onclick=()=>{
   if(!selected)return finish(null);
   grid.hidden=true;options.hidden=false;
   back.textContent='‹　キャラクター選択に戻る';
   status.textContent=note;
   selected.focus();selected=undefined;
  };
  const list=step.querySelector<HTMLElement>('.aq-list')!,refresh=step.querySelector<HTMLButtonElement>('header button')!;
  const search=document.createElement('input'),sort=document.createElement('select');
  search.placeholder='村名・村主で検索';
  for(const key of ['おすすめ','人数順','名前順','フレンド'])sort.add(new Option(key));
  list.before(search,sort);
  let villages:any[]=[];
  search.oninput=sort.onchange=()=>render();
  function render(){
    const data=villages.filter(v=>(selected?.dataset.town!=='create'||v.star)&&(sort.selectedIndex!==3||v.friend)&&(v.title+v.host).toLowerCase().includes(search.value.trim().toLowerCase()));
    if(sort.selectedIndex===1)data.sort((a,b)=>b.members-a.members);
    if(sort.selectedIndex===2)data.sort((a,b)=>a.title.localeCompare(b.title));
    list.textContent=data.length?'':'入場できる村がありません。';
    for(const room of data){
     const row=document.createElement('form');
     const b=document.createElement('button');
     const label=document.createElement('span'),count=document.createElement('span');
     const host=document.createElement('small');
     label.textContent=(room.locked?'🔒 ':'')+(room.title||room.host+'の町');
     host.textContent='ホスト　'+room.host;label.append(host);
     count.textContent=room.members+' / '+room.capacity+' ›';b.disabled=room.members>=room.capacity;
     const star=document.createElement('button');star.type='button';star.textContent=room.star?'★':'☆';star.style.cssText='flex:0 0 44px;color:#ffcf67';
     star.onclick=async()=>{const {error}=await online!.rpc('zero_village',{action:'star',payload:{id:room.id}});if(!error){room.star=!room.star;render()}};row.append(star);host.title=room.intro;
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
  }
  refresh.onclick=async()=>{
   list.textContent='町を探しています…';refresh.disabled=true;
   try{
    const {data,error}=await online!.rpc('zero_lobby',{mode:'list'});
    if(error)throw error;
    villages=data;render();
   }catch{list.textContent='一覧を取得できませんでした。更新してください。'}
   finally{refresh.disabled=false}
  };
  for(const card of options.querySelectorAll<HTMLButtonElement>('button')){
   card.onclick=()=>{
    const mode=card.dataset.town;
    if(mode==='solo')return finish({mode:'solo'});
    selected=card;
    options.hidden=true;grid.hidden=false;
    rooms.hidden=false;
    status.className='';
    status.textContent='各村は10人まで。冒険の募集とマーケットは全ての町で共通です。';
    back.textContent='‹　町の選択に戻る';
    back.focus();if(!refresh.disabled)refresh.click();
   };
  }
 });
}
