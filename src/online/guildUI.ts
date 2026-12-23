import {fitCrest,reportCrest,showCrest} from './crest';
import {GUILD_FLAGS,guildFlagPath} from './guildFlags';
import type {GuildState,GuildRequest} from './worldApi';
export interface GuildDraft{expandedFlags?:boolean;upload?:{guild:string;url:string;pixels:string};flag?:number;name:string;description:string;joinName:string;confirm:string;}
const node=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{const e=document.createElement(tag);e.textContent=text;return e;};
export function renderGuildPanel(body:HTMLElement,guild:GuildState|null|undefined,requests:GuildRequest[],draft:GuildDraft,pending:boolean,act:(action:string,payload?:Record<string,unknown>)=>void,redraw:()=>void){
 body.className='town-guild-body';body.replaceChildren();
 const button=(label:string,action:string,payload:Record<string,unknown>={},confirmKey='')=>{const b=node('button',confirmKey&&draft.confirm===confirmKey?'もう一度押して確定':label);b.type='button';b.disabled=pending;b.onclick=()=>{if(confirmKey&&draft.confirm!==confirmKey){draft.confirm=confirmKey;redraw();return;}draft.confirm='';act(action,payload);};return b;};
 const intro=node('section');intro.className='guild-summary';intro.append(node('h3',guild?guild.name:'クランで仲間を集めよう'),node('p','キャラクターごとに1つのクランに所属できます。定員30人。加入は承認制です。'));
 const available=draft.expandedFlags?GUILD_FLAGS:GUILD_FLAGS.slice(0,10);
 const flagPicker=(selected:number,onPick:(id:number)=>void)=>{
  const box=node('div'),pages=node('div'),grid=node('div');
  box.className='guild-flag-picker';
  pages.className='clan-pages';grid.className='clan-options';
  const size=10;
  const show=(start:number)=>{
   grid.replaceChildren();
   Array.from(pages.children).forEach((tab,index)=>tab.setAttribute('aria-pressed',String(index*size===start)));
   for(const flag of available.slice(start,start+size)){
    const b=node('button'),img=node('img');
    b.type='button';b.disabled=pending;b.title=flag.name;
    b.setAttribute('aria-label',flag.name);b.setAttribute('aria-pressed',String(selected===flag.id));
    img.src=flag.path;img.alt=flag.name;img.width=32;img.height=38;
    b.append(img);b.onclick=()=>onPick(flag.id);grid.append(b);
   }
  };
  for(let start=0;start<available.length;start+=size){
   const tab=node('button',`${start+1} – ${Math.min(start+size,available.length)}`);
   tab.type='button';tab.onclick=()=>show(start);pages.append(tab);
  }
  const current=GUILD_FLAGS.find(f=>f.id===selected)??GUILD_FLAGS[0];
  const label=node('div'),preview=node('img');
  preview.src=current.path;preview.width=24;preview.height=28;preview.alt='';
  label.className='clan-current';label.append(preview,node('span',current.name));
  box.append(pages,grid,label);show(Math.floor((current.id-1)/size)*size);
  return box;
 };
 if(guild){const banner=node('img');banner.src=guildFlagPath(guild.flag??1);banner.alt='クラン旗';banner.width=32;banner.height=38;if(guild.crest)showCrest(banner,guild.crest);intro.prepend(banner);intro.append(node('p',guild.description||'クランの仲間と冒険へ。'),node('strong',`${guild.members.length} / ${guild.limit}人 · ${guild.isLeader?'クランマスター':'メンバー'}`));body.append(intro);
  if(guild.isLeader){const flags=node('section');flags.append(node('h3','クラン旗を変更'),node('p','選んだ旗をメンバー全員の名前の左に表示します。'),flagPicker(draft.flag??guild.flag??1,id=>{draft.flag=id;redraw();}),button('この旗に変更','guild_flag',{flag:draft.flag??guild.flag??1}));body.append(flags);
   if(draft.expandedFlags){
   const form=node('section'),file=node('input'),error=node('p');
   file.type='file';file.accept='image/png,image/webp';file.disabled=pending;
   file.setAttribute('aria-label','自作旗を選択');
   file.onchange=async()=>{
    const f=file.files?.[0];if(!f)return;
    file.disabled=true;error.textContent='';
    try{
     const image=await fitCrest(f);if(!file.isConnected)return;
     draft.upload={...image,guild:guild.id};redraw();
    }catch(e){error.textContent=e instanceof DOMException?'画像を確認してください。':(e as Error).message}
    finally{file.disabled=false}
   };
   form.append(node('h3','自作旗を登録'),node('p','PNG・WebP（4MBまで）'),file,error);
   if(draft.upload && draft.upload.guild===guild.id){
    const preview=node('div');preview.className='clan-current';
    for(const [w,h] of [[96,96],[14,16]]){
     const img=node('img');img.src=draft.upload.url;img.width=w;img.height=h;img.alt='クラン旗';preview.append(img);
    }
    const cancel=node('button','取消');cancel.type='button';cancel.disabled=pending;
    cancel.onclick=()=>{delete draft.upload;redraw()};
    form.append(preview,button('この画像を公開','crest_set',{guild:guild.id,pixels:draft.upload.pixels}),cancel);
   }
   body.append(form);
   }
  }else if(guild.crest)intro.append(reportCrest(guild.crest));
  const roster=node('section');roster.className='guild-roster';roster.append(node('h3','メンバー'));
  for(const member of guild.members){const row=node('div');row.className='guild-member-row';row.append(node('strong',`${member.leader?'♛ ':''}${member.name}`),node('span',member.online?'● オンライン':'○ オフライン'));
   if(member.online)for(const kind of ['village','dungeon']){const invite=node('button',kind==='village'?'村に招待':'ダンジョンに招待');invite.onclick=()=>window.dispatchEvent(new CustomEvent('zero-invite',{detail:{kind,name:member.name}}));row.append(invite)}
   if(guild.isLeader&&!member.leader){row.append(button('マスターを引き継ぐ','guild_transfer',{character_id:member.id},'transfer:'+member.id),button('除名','guild_kick',{character_id:member.id},'kick:'+member.id));}roster.append(row);
  }body.append(roster);
  if(guild.isLeader)body.append(node('p','未所属の冒険者を右クリックし、ステータス画面から招待できます。'));
  if(!guild.isLeader||guild.members.length===1)body.append(button(guild.isLeader?'クランを解散':'クランを脱退','guild_leave',{},'leave'));
  else body.append(node('p','脱退する場合は、先に別のメンバーへマスターを引き継いでください。'));
 }else{body.append(intro);const forms=node('div');forms.className='guild-forms';
  const create=node('form');create.noValidate=true;create.append(node('h3','新しいクランを作成'));
  const name=node('input');name.maxLength=20;name.value=draft.name;name.placeholder='クラン名（2〜20文字）';name.setAttribute('aria-label','作成するクラン名');name.oninput=()=>draft.name=name.value;
  const description=node('textarea');description.maxLength=160;description.rows=3;description.value=draft.description;description.placeholder='紹介文（160文字まで・省略可）';description.setAttribute('aria-label','クランの紹介文');description.oninput=()=>draft.description=description.value;
  const submit=node('button','クランを作成');submit.type='submit';submit.disabled=pending;create.append(name,description,node('p','クラン旗'),flagPicker(draft.flag??1,id=>{draft.flag=id;redraw();}),submit);create.onsubmit=e=>{e.preventDefault();act('guild_create',{name:draft.name.trim(),description:draft.description.trim(),flag:draft.flag??1});};
  const join=node('form');join.noValidate=true;join.append(node('h3','クランへ加入申請'));const target=node('input');target.maxLength=20;target.value=draft.joinName;target.placeholder='加入したいクランの名前';target.setAttribute('aria-label','加入先のクラン名');target.oninput=()=>draft.joinName=target.value;const send=node('button','加入申請');send.type='submit';send.disabled=pending;join.append(target,send,node('p','冒険者のステータスから、その人のクランへ申請することもできます。'));join.onsubmit=e=>{e.preventDefault();act('guild_request_join',{name:draft.joinName.trim()});};forms.append(create,join);body.append(forms);
 }
 const inbox=node('section');inbox.className='guild-requests';inbox.append(node('h3','招待・加入申請'));
 if(!requests.length)inbox.append(node('p','招待・加入申請はありません。'));
 for(const req of requests){const row=node('div');row.className='guild-request-row';row.append(node('strong',req.kind==='invite'?`${req.guildName} → ${req.name}`:`${req.name} → ${req.guildName}`),node('span',`${req.kind==='invite'?'招待':'加入申請'} · ${req.incoming?'承認待ち':'送信済み'}`));if(req.incoming)row.append(button('承認','guild_accept',{id:req.id}));row.append(button(req.incoming?'拒否':'取消','guild_decline',{id:req.id}));inbox.append(row);}body.append(inbox,node('p','招待・加入申請の有効期限は7日です。'));
}
