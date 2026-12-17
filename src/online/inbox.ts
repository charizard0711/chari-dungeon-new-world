import {DEEP_THEMES} from './adventure/deepThemes';
import {EMOTES,emoteVoiceEnabled,setEmoteVoice,emoteArt} from './emotes';
import {online} from './api';
import {backgroundRetryDelay,boundedRequest} from './requestTiming';
import {GAME_W,GAME_H,IS_MOBILE} from '../layout';
import './inbox.css';
export const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
export async function inboxRpc(action:string,payload:Record<string,unknown>={}){
 if(!online)throw Error('オンライン設定を確認してください。');
 const client=online;
 const {data,error}=await (action==='counts'
  ? boundedRequest(signal=>client.rpc('online_inbox',{action,payload}).abortSignal(signal),2500)
  : client.rpc('online_inbox',{action,payload}));
 if(error)throw Error(error.message);
 return data;
}
export function badgeText(n:number){return n>0?String(n):'';}
export function mailForm(parent:HTMLElement,send:(title:string,body:string)=>Promise<unknown>){
 const form=el('form'),title=el('input'),body=el('textarea'),status=el('p'),submit=el('button','送信');title.placeholder='件名（100文字まで）';title.maxLength=100;title.setAttribute('aria-label','件名');body.placeholder='メッセージ（4000文字まで）';body.maxLength=4000;body.setAttribute('aria-label','本文');submit.type='submit';status.role='status';form.className='zero-mail-form';form.noValidate=true;form.append(title,body,submit,status);parent.append(form);
 form.onsubmit=async e=>{e.preventDefault();if(submit.disabled)return;if(!title.value.trim()||!body.value.trim()){status.textContent='件名と本文を入力してください。';return;}submit.disabled=true;try{await send(title.value.trim(),body.value.trim());status.textContent='送信しました。';title.value='';body.value='';}catch(e){status.textContent=(e as Error).message;}finally{submit.disabled=false;}};return {form,title,body,status,submit};
}
const icons={bell:'<path d="M8 17h8M10 21h4M5 17l2-3V9a5 5 0 0110 0v5l2 3z"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>'};
export function mountInbox(hud:any){
 const host=el('div');host.className='zero-overlay-root'+(IS_MOBILE?' mobile':'');document.body.append(host);
 const top=el('header');top.className='zero-game-header';const logo=el('img');logo.src='/assets/new-world/logo-silver-v2.png';logo.alt='Chari Dungeon: ZERO';const place=el('span'),server=el('span'),gold=el('strong');place.className='zero-location';server.className='zero-server';gold.className='zero-gold';top.append(logo,place,server,gold);
 const buttons={} as Record<string,HTMLButtonElement>;for(const [key,label] of [['bell','お知らせ'],['mail','メール']]){const b=el('button');b.setAttribute('aria-label',label);b.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${icons[key as keyof typeof icons]}</svg><span class="zero-badge"></span>`;buttons[key]=b;top.append(b);b.onclick=()=>void open(key==='bell'?'notices':'mail');}const settings=el('button');settings.setAttribute('aria-label','設定');settings.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 3 6 0 1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z"/><circle cx="12" cy="12" r="3"/></svg>';settings.onclick=()=>hud.showSettings();top.append(settings);host.append(top);const scrim=el('div');scrim.className='zero-scrim';scrim.hidden=true;host.append(scrim);
 let lastHeader='',active=true,countsBusy=false,oldMode='none',modal:HTMLElement|undefined,kind='mail',offset=0,generation=0;
 let inputState:{hud:boolean;town:boolean;hudKeys:boolean;townKeys:boolean}|undefined;
 const pauseInput=()=>{if(inputState)return;inputState={hud:hud.input.enabled,town:hud.gs.input.enabled,hudKeys:hud.input.keyboard?.enabled??false,townKeys:hud.gs.input.keyboard?.enabled??false};hud.input.enabled=false;hud.gs.input.enabled=false;if(hud.input.keyboard)hud.input.keyboard.enabled=false;if(hud.gs.input.keyboard)hud.gs.input.keyboard.enabled=false;};
 const resumeInput=()=>{if(!inputState)return;hud.input.enabled=inputState.hud;hud.gs.input.enabled=inputState.town;for(const [input,key]of [[hud.input,'hudKeys'],[hud.gs.input,'townKeys']]as const)if(input.keyboard){input.keyboard.resetKeys();input.keyboard.enabled=inputState[key];}inputState=undefined;};
 const fit=()=>{const r=hud.game.canvas.getBoundingClientRect();document.documentElement.style.setProperty('--zero-ui-scale',String(r.width/GAME_W));host.style.cssText=`left:${r.left}px;top:${r.top}px;width:${GAME_W}px;height:${GAME_H}px;transform:scale(${r.width/GAME_W},${r.height/GAME_H})`;};const ro=new ResizeObserver(fit);ro.observe(hud.game.canvas);window.addEventListener('resize',fit);window.addEventListener('scroll',fit);fit();
 const applyCounts=(s:any)=>{for(const [key,n] of [['bell',s.noticeCount],['mail',s.mailCount]] as const){buttons[key].querySelector('.zero-badge')!.textContent=badgeText(n);buttons[key].title=`${key==='bell'?'お知らせ':'メール'}・未読 ${n}件`;}};
 let nextCounts=0,countsFailures=0;
 const poll=async()=>{
  if(countsBusy||!active||hud.gs.preview||document.hidden||modal||performance.now()<nextCounts)return;
  if(hud.gs.requestBusy||hud.gs.moveSending)return;
  countsBusy=true;
  const token=generation;
  try{
   const state=await inboxRpc('counts');
   countsFailures=0;
   if(active&&token===generation)applyCounts(state);
  }catch{countsFailures++;}
  finally{
   countsBusy=false;
   nextCounts=performance.now()+backgroundRetryDelay(countsFailures,15000,90000);
  }
 };
 void poll();
 const timer=setInterval(poll,1000);
 function close(){resumeInput();hud.townUI?.cancelExternalDrag();generation++;modal?.remove();modal=undefined;scrim.hidden=true;hud.overlayMode=oldMode;hud.gs.clearMoveInput?.();hud.townUI?.refresh();hud.game.canvas.focus();}
 function shell(title:string){scrim.hidden=false;if(!modal){pauseInput();oldMode=hud.overlayMode;hud.overlayMode='inbox';hud.gs.stopClickPath?.();hud.gs.clearMoveInput?.();hud.townUI?.refresh();}else modal.remove();modal=el('section');modal.className='zero-window';modal.role='dialog';modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label',title);const head=el('header'),exit=el('button','✕');exit.setAttribute('aria-label','閉じる');exit.onclick=close;head.append(el('h2',title),exit);modal.append(head);host.append(modal);exit.focus();return modal;}
 async function open(next:string){kind=next;offset=0;await list();}
 async function list(){const token=++generation,box=shell(kind==='mail'?'メール':'お知らせ'),content=el('div','読み込み中…');content.className='zero-content';box.append(content);try{const s=hud.gs.preview?{mail:[],notices:[],mailCount:0,noticeCount:0}:await inboxRpc('list',{offset});if(token!==generation||!active)return;applyCounts(s);content.replaceChildren();const rows=s[kind];if(!rows.length)content.append(el('p','まだ届いていません。'));for(const row of rows){const b=el('button');b.className='zero-message-row';const read=kind==='mail'?row.read_at:row.is_read;b.append(el('strong',`${read?'':'● '}${row.title}`),el('small',`${row.sender_name??'運営'} · ${new Date(row.created_at).toLocaleString()}`));b.onclick=()=>void detail(row);content.append(b);}const nav=el('nav'),prev=el('button','前へ'),next=el('button','次へ');prev.disabled=offset===0;next.disabled=rows.length<50;prev.onclick=()=>{offset=Math.max(0,offset-50);void list();};next.onclick=()=>{offset+=50;void list();};nav.append(prev,el('span',`${offset/50+1}ページ`),next);content.append(nav);}catch(e){content.textContent=(e as Error).message;}}
 async function detail(row:any){const token=++generation,box=shell(kind==='mail'?'メール':'お知らせ'),content=el('article');content.className='zero-content';const back=el('button','一覧に戻る');back.onclick=()=>void list();content.append(back,el('h3',row.title),el('small',`${row.sender_name??'運営'} · ${new Date(row.created_at).toLocaleString()}`),el('p',row.body));box.append(content);try{const s=await inboxRpc(kind==='mail'?'read_mail':'read_notice',{id:row.id});if(active&&token===generation)applyCounts(s);}catch(e){if(token===generation)content.append(el('p',`既読の保存に失敗しました：${(e as Error).message}`));}}
 const compose=(e:Event)=>{const d=(e as CustomEvent).detail;generation++;const box=shell(`${d.name} にメール`),content=el('div');content.className='zero-content';box.append(content);mailForm(content,async(title,body)=>{if(hud.gs.preview)return;await inboxRpc('send',{friend_id:d.id,title,body});});};window.addEventListener('zero-compose-mail',compose);
 host.addEventListener('keydown',e=>{if(modal){e.stopPropagation();if(e.key==='Escape')close();}});host.addEventListener('pointerdown',e=>e.stopPropagation());host.addEventListener('contextmenu',e=>e.preventDefault());
 function emotes(){const box=shell('エモート'),content=el('div'),grid=el('div'),status=el('p');content.className='zero-content';grid.className='zero-emote-grid';box.classList.add('zero-emote-window');hud.overlayMode='emotes';hud.townUI?.refresh();const label=el('label'),check=el('input');check.type='checkbox';check.checked=emoteVoiceEnabled();check.onchange=()=>setEmoteVoice(check.checked);label.append(check,document.createTextNode(' 挨拶を音声で読み上げる'));content.append(el('p','絵を押して挨拶。下のショートカットへドラッグして登録できます。'),grid,label,status);status.role='status';let sending=false;for(const emote of EMOTES){const b=el('button');b.setAttribute('aria-label',emote.label);const caption=el('span',emote.label);caption.className='zero-emote-caption';b.append(emoteArt(emote.id,hud.gs.packet.active),caption);b.onclick=async()=>{if(sending)return;sending=true;for(const button of grid.querySelectorAll('button'))button.disabled=true;try{await hud.gs.action('chat',{message:`【エモート】${emote.label}`});close();}catch(e){status.textContent=(e as Error).message;}finally{sending=false;for(const button of grid.querySelectorAll('button'))button.disabled=false;}};hud.townUI?.attachEmote(b,emote.id,()=>b.onclick?.(new MouseEvent('click') as any),(text:string)=>status.textContent=text);grid.append(b);}box.append(content);}
 return {emotes,close,update(){const c=hud.gs,key=[c.inDungeon,c.packet.adventure?.floor,c.inInn,c.packet.house?.name,c.packet.superAccount,c.player.gold].join(':');if(key!==lastHeader){lastHeader=key;place.textContent=(c.lessonView?'始まりの聖域':c.inInn?'冒険者の宿 · 酒場':c.inHouse?c.packet.house?.name??'住まい':c.inDungeon?(c.packet.adventure?.floor===2?'白嶺の氷鐘堂':c.packet.adventure?.floor===3?'熔冠の火炉迷宮':c.packet.adventure?.floor===4?'雷雲の天空楼':c.packet.adventure?.floor===5?'黒蝕の王廟':c.packet.adventure?.floor===6?'花霞の旧庭園':(['翠嵐の空廊','光冠の大聖堂','潮鳴りの水都','氷焔の双界',...DEEP_THEMES.map(t=>t[1])][c.packet.adventure.floor-7]??'精霊樹と結晶門の遺跡')):'はじまりの町')+(c.packet.superAccount?' [SUPER]':'');server.textContent='サーバー1';gold.textContent=`🪙 ${c.player.gold.toLocaleString()} G`;}top.style.visibility=modal||hud.overlayMode==='none'?'visible':'hidden';},destroy(){resumeInput();active=false;generation++;clearInterval(timer);ro.disconnect();window.removeEventListener('resize',fit);window.removeEventListener('scroll',fit);window.removeEventListener('zero-compose-mail',compose);host.remove();}};
}
