import {translate as tr} from '../i18n';
import {friendIcons,type FriendIcons} from './friendIcons';
const names:Record<string,string>={resist:'抗う者',guardian:'小さな守護者'};
const criteria=[['resist','ラミルを30秒間守り抜く'],['guardian','グレートヒールでラミルを回復する']] as const;
export function titleText(key?:string|null){return key&&names[key]?tr(names[key]):''}
export function mountNoxProfile(parent:HTMLElement,gs:any){
 const row=document.createElement('div'),label=document.createElement('label');
 row.className='nox-profile';
 const select=document.createElement('select'),status=document.createElement('small');
 const retry=document.createElement('label'),check=document.createElement('input');
 label.append(tr('称号'),select);select.setAttribute('aria-label',tr('フレンド一覧に表示する称号'));
 check.type='checkbox';retry.append(check,tr('次の主催時にノクス戦を再挑戦する'));
 select.disabled=check.disabled=true;row.append(label,status,retry);parent.append(row);
 const id=gs.packet.active?.id;
 const preview:FriendIcons=gs.previewNox??{characterId:id,selected:null,friends:{},marks:{},cleared:false};
 let last:FriendIcons|undefined;
 function render(data:FriendIcons){
  if(data.characterId!==id)return;
  last=data;
  select.replaceChildren(new Option(tr('称号なし'),''));
  for(const [key,hint] of criteria){
   const unlocked=data.marks?.[key]===true;
   const option=new Option((unlocked?'✦ ':'◇ ')+titleText(key),key);
   option.disabled=!unlocked;option.title=tr(hint);select.append(option);
  }
  select.value=data.title??'';select.disabled=false;
  check.checked=!!data.replay;check.disabled=!data.cleared;
  status.replaceChildren();
  for(const [k,hint] of criteria){
   const item=document.createElement('span');
   item.textContent=(data.marks?.[k]?'✓ ':'◇ ')+titleText(k)+'  ·  '+tr(hint);
   item.classList.toggle('unlocked',!!data.marks?.[k]);status.append(item);
  }
 }
 async function sync(action:'list'|'replay'|'title'){
  select.disabled=check.disabled=true;
  const arg=action==='list'?null:action==='title'?select.value||null:check.checked?'on':'off';
  try{
   if(gs.preview){
    gs.previewNox={...(last??preview),...(action==='title'?{title:arg}:action==='replay'?{replay:check.checked}:{})};
    render(gs.previewNox);
   }else render(await friendIcons(action,arg));
  }catch{
   if(last)render(last);
   status.textContent=tr('称号を保存できませんでした。');
  }
 }
 select.onchange=()=>void sync('title');check.onchange=()=>void sync('replay');
 void sync('list');
}
