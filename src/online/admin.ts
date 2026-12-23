import {crestCall,crestSupport,showCrest} from './crest';
async function reviewFlags(offset=0){
 const token=++generation;
 status.textContent='読み込み中…';
 try{
  const flags=await crestCall('admin_crest_list',{offset});
  if(token!==generation)return;
  content.replaceChildren();status.textContent='クラン旗管理';
  for(const flag of flags){
   const row=el('article'),img=el('img');
   img.width=img.height=96;img.alt='クラン旗';showCrest(img,flag.crest);
   const moderate=async(remove:boolean)=>{
    if(remove&&!confirm('自作旗を削除して既定の旗に戻しますか？'))return;
    try{
     await crestCall(remove?'admin_crest_remove':'admin_crest_dismiss',{crest:flag.crest});
     if(token===generation)await reviewFlags(offset);
    }catch(e){status.textContent=(e as Error).message}
   };
   row.append(img,el('strong',flag.name),el('span',' ⚑ '+flag.reports+' '));
   if(flag.reports)row.append(button('通報を確認済みにする',()=>void moderate(false)));
   row.append(button('自作旗を削除',()=>void moderate(true)));content.append(row);
  }
  if(offset)content.append(button('前へ',()=>void reviewFlags(offset-20)));
  if(flags.length===20)content.append(button('次へ',()=>void reviewFlags(offset+20)));
 }catch(e){status.textContent=(e as Error).message}
}

import {online} from './api';
import {el,inboxRpc,mailForm} from './inbox';
document.body.className='zero-admin';const main=el('main'),header=el('header'),home=el('a','ゲームに戻る'),status=el('p','管理権限を確認中…'),nav=el('nav'),content=el('section');home.href='/';header.append(el('h1','Chari Dungeon: ZERO · 管理画面'),home);main.append(header,status,nav,content);document.body.append(main);status.role='status';let generation=0;
const button=(label:string,fn:()=>void)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b;};
async function users(offset=0,search=''){const token=++generation;status.textContent='読み込み中…';try{const s=await inboxRpc('admin_users',{offset,search});if(token!==generation)return;status.textContent=`登録アカウント ${s.total}件`;content.replaceChildren();const form=el('form'),input=el('input'),find=el('button','検索');input.placeholder='メールアドレス・キャラクター名';input.setAttribute('aria-label','ユーザー検索');input.value=search;form.append(input,find);form.onsubmit=e=>{e.preventDefault();void users(0,input.value);};content.append(form);for(const u of s.users){const row=el('article');row.append(el('strong',u.email||u.name||u.id),el('p',`登録：${new Date(u.created_at).toLocaleString()} / メール確認：${u.email_confirmed_at?'確認済み':'未確認'} / 権限：${u.super_account?'SUPER':'一般'}`),el('p',u.characters.map((c:any)=>`${c.name} · Lv.${c.level} · ${Number(c.gold).toLocaleString()} G`).join(' ／ ')||'キャラクター未作成'),button('このユーザーにメール',()=>compose(u)));content.append(row);}const pager=el('nav'),prev=button('前へ',()=>void users(offset-50,search)),next=button('次へ',()=>void users(offset+50,search));prev.disabled=offset===0;next.disabled=s.users.length<50;pager.append(prev,el('span',`${offset/50+1}ページ`),next);content.append(pager);}catch(e){status.textContent=(e as Error).message;}}
function compose(u:any){generation++;content.replaceChildren(el('h2',`${u.email||u.name} に運営メール`));mailForm(content,(title,body)=>inboxRpc('admin_send',{recipient:u.id,title,body}));content.append(button('ユーザー一覧に戻る',()=>void users()));}
async function notices(offset=0){const token=++generation;status.textContent='読み込み中…';try{const s=await inboxRpc('admin_notices',{offset});if(token!==generation)return;status.textContent='公開済みのお知らせは、プレイヤーのベルに届きます。';content.replaceChildren(button('お知らせを作成',()=>editNotice()));for(const n of s.notices){const row=el('article');row.append(el('h3',n.title),el('p',`${n.published?'公開中':'下書き・非公開'} · ${new Date(n.created_at).toLocaleString()}`),button('編集・公開設定',()=>editNotice(n)));content.append(row);}const pager=el('nav'),prev=button('前へ',()=>void notices(offset-100)),next=button('次へ',()=>void notices(offset+100));prev.disabled=offset===0;next.disabled=s.notices.length<100;pager.append(prev,next);content.append(pager);}catch(e){status.textContent=(e as Error).message;}}
function editNotice(n:any={}){generation++;content.replaceChildren(el('h2',n.id?'お知らせを編集':'新しいお知らせ'));const f=mailForm(content,async(title,body)=>{await inboxRpc('admin_save',{id:n.id??null,title,body,published:published.checked});await notices();});f.title.value=n.title??'';f.body.value=n.body??'';f.submit.textContent='保存';const label=el('label','公開する '),published=el('input');published.type='checkbox';published.checked=!!n.published;label.append(published);f.form.insertBefore(label,f.submit);content.append(button('キャンセル',()=>void notices()));}
async function start(){try{const session=await online?.auth.getSession();if(!session?.data.session){status.textContent='ゲームで管理アカウントにログインしてから、このページを再読み込みしてください。';return;}const s=await inboxRpc('counts');if(!s.admin){status.textContent='このアカウントには管理権限がありません。';return;}if(await crestSupport())nav.append(button('クラン旗管理',()=>void reviewFlags()));nav.append(button('ユーザー管理',()=>void users()),button('お知らせ管理',()=>void notices()));await users();}catch(e){status.textContent=(e as Error).message;}}void start();
