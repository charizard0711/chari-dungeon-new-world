import {cue} from './actionCues';
import {translate} from '../i18n';
import {emoteText,emoteFromMessage} from './emotes';
import type Phaser from 'phaser';
import './online.css';
import './chat.css';
import { IS_MOBILE, GAME_W, GAME_H } from '../layout';
import type { WorldState } from './worldApi';
export const CHAT_HISTORY_LIMIT=20;
export function mountTownChat(scene:Phaser.Scene,send:(message:string,channel:'chat'|'guild')=>Promise<void>){
 const root=document.createElement('section');root.className='town-chat';root.setAttribute('aria-label','ログと町のチャット');
 const tabs=document.createElement('nav');tabs.className='town-chat-tabs';tabs.setAttribute('aria-label','ログとチャットの切り替え');root.append(tabs);
 const guildTab=document.createElement('button');guildTab.textContent='クラン';
 const logTab=document.createElement('button'),chatTab=document.createElement('button'),toggle=document.createElement('button');
 logTab.textContent='ログ';chatTab.textContent='チャット';toggle.textContent='✕ 閉じる';toggle.setAttribute('aria-label','ログとチャットを開閉');
 for(const b of [logTab,chatTab,guildTab,toggle]){b.type='button';tabs.append(b);}
 if(!IS_MOBILE)toggle.style.display='none';
 const list=document.createElement('div');list.className='town-chat-log';list.setAttribute('role','log');const viewport=document.createElement('div');viewport.className='town-chat-viewport';viewport.append(list);root.append(viewport);const bar=document.createElement('div'),up=document.createElement('button'),track=document.createElement('div'),thumb=document.createElement('div'),down=document.createElement('button');bar.className='town-chat-scroll';up.textContent='▲';down.textContent='▼';up.type=down.type='button';up.setAttribute('aria-label','過去の発言へ');down.setAttribute('aria-label','新しい発言へ');track.className='town-chat-track';thumb.className='town-chat-thumb';thumb.setAttribute('role','scrollbar');thumb.setAttribute('aria-label','履歴のスクロール位置');thumb.tabIndex=0;track.append(thumb);bar.append(up,track,down);viewport.append(bar);
 const status=document.createElement('div');status.className='town-chat-status';status.setAttribute('role','status');root.append(status);
 const form=document.createElement('form'),input=document.createElement('input'),submit=document.createElement('button');
 input.maxLength=200;form.noValidate=true;input.setAttribute('aria-label','町にメッセージ');input.placeholder='町のみんなに話す（200文字まで）';submit.textContent='送信';submit.type='submit';form.append(input,submit);root.append(form);document.body.append(root);
 let composing=false;input.addEventListener('compositionstart',()=>composing=true);input.addEventListener('compositionend',()=>composing=false);input.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.isComposing||composing||e.keyCode===229))e.preventDefault();});root.addEventListener('pointerdown',e=>e.stopPropagation());root.addEventListener('keyup',e=>e.stopPropagation());
 let expanded=!IS_MOBILE,active=true,last='',sending=false,mode:'log'|'chat'|'guild'='chat';
 const history=new Map<number,WorldState['messages'][number]>();let messages:WorldState['messages']=[];const logs:string[]=[];const scroll={log:0,chat:0,guild:0};
 let channels:NonNullable<WorldState['channelMessages']>=[],channelBaseline:number|undefined,groupSignature='',channelLast='';
 const syncBar=()=>{const max=Math.max(0,list.scrollHeight-list.clientHeight),height=track.clientHeight,h=max?Math.max(18,height*list.clientHeight/list.scrollHeight):height;thumb.style.height=`${h}px`;thumb.style.top=`${max?(height-h)*list.scrollTop/max:0}px`;thumb.setAttribute('aria-valuemin','0');thumb.setAttribute('aria-valuemax',String(max));thumb.setAttribute('aria-valuenow',String(Math.round(list.scrollTop)));bar.classList.toggle('disabled',max===0);};const scrollBy=(dy:number)=>{list.scrollTop+=dy;scroll[mode]=list.scrollTop;syncBar();};list.addEventListener('scroll',syncBar);viewport.addEventListener('wheel',e=>{e.preventDefault();scrollBy(e.deltaY);},{passive:false});up.onclick=()=>scrollBy(-42);down.onclick=()=>scrollBy(42);track.onpointerdown=e=>{if(e.target!==thumb)scrollBy((e.clientY< thumb.getBoundingClientRect().top?-1:1)*list.clientHeight*.8);};thumb.onpointerdown=e=>{e.preventDefault();thumb.setPointerCapture(e.pointerId);const start=e.clientY,top=list.scrollTop;const move=(event:PointerEvent)=>{const scale=track.getBoundingClientRect().height/track.clientHeight;list.scrollTop=top+(event.clientY-start)/scale*(list.scrollHeight-list.clientHeight)/Math.max(1,track.clientHeight-thumb.offsetHeight);syncBar();};const end=()=>{thumb.removeEventListener('pointermove',move);thumb.removeEventListener('pointerup',end);};thumb.addEventListener('pointermove',move);thumb.addEventListener('pointerup',end);};thumb.onkeydown=e=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key)){e.preventDefault();scrollBy(e.key==='Home'?-list.scrollHeight:e.key==='End'?list.scrollHeight:(e.key.includes('Up')?-1:1)*(e.key.startsWith('Page')?list.clientHeight:42));}};
 const feed:{text:string;color?:string;localized?:()=>string}[]=[];
 const seen=new Map<string,Set<string>>();
 let roomScope='';
 const arrivals=(s:WorldState)=>{
  let changed=false;
  function diff(scope:string,people:{id:string;name:string}[],prefix:string,suffix:string,color:string){
   const prev=seen.get(scope);
   seen.set(scope,new Set(people.map(p=>p.id)));
   if(!prev)return;
   for(const p of people)if(!prev.has(p.id)&&p.id!==s.active?.id&&p.name!==s.active?.name){
    feed.push({text:'',localized:()=>'【'+translate(prefix)+'】'+p.name+translate(suffix),color});changed=true;
   }
  }
  if(s.friends)diff('friends',s.friends.filter(p=>p.status==='accepted'&&p.online),'フレンド','がログインしました。','#7fe4ff');
  if(s.guild)diff('guild:'+s.guild.id,s.guild.members.filter(p=>p.online),'クラン','がログインしました。','#93ed9b');
  const a=s.adventure;
  if(!a?.inside&&s.active?.location==='town')diff('town',s.players.map(p=>({id:p.character_id,name:p.name})),'町','が町に入りました。','#ffda84');
  else seen.delete('town');
  if(roomScope!==a?.id){seen.delete('dungeon:'+roomScope);roomScope=a?.id??'';}
  if(a?.members)diff('dungeon:'+a.id,a.members.filter(p=>p.inside).map(p=>({id:p.name,name:p.name})),'冒険','がダンジョンに入りました。','#dfafff');
  if(changed){cue(scene,'arrival');feed.splice(0,Math.max(0,feed.length-CHAT_HISTORY_LIMIT));if(mode==='chat'){const bottom=list.scrollHeight-list.scrollTop-list.clientHeight<32;render();if(bottom)list.scrollTop=list.scrollHeight;syncBar();}}
 };
 const render=()=>{const rows=mode==='log'?logs:mode==='chat'?feed:channels.filter(m=>m.channel===mode&&!emoteFromMessage(m.message)).slice(-CHAT_HISTORY_LIMIT).map(m=>`${m.name}：${emoteText(m.message)}`);list.replaceChildren(...rows.map(text=>{const row=document.createElement('p');row.textContent=typeof text==='string'?text:text.localized?.()??text.text;if(typeof text!=='string'&&text.color)row.style.color=text.color;row.translate=false;return row;}));list.style.color=mode==='guild'?'#77ed96':'';input.style.color=list.style.color;list.setAttribute('aria-label',mode==='log'?'行動ログ':mode==='guild'?'クランの発言':'周囲の発言');form.hidden=mode==='log';input.setAttribute('aria-label',mode==='guild'?'クランにメッセージ':'周囲にメッセージ');input.placeholder=mode==='guild'?'クランメンバーに話す':'周囲にメッセージを送る…';for(const [tab,key] of [[logTab,'log'],[chatTab,'chat'],[guildTab,'guild']] as const)tab.setAttribute('aria-pressed',String(mode===key));};
 const relabel=()=>{if(mode==='chat'){const top=list.scrollTop;render();list.scrollTop=top;}};window.addEventListener('chari-language-changed',relabel);
 const drafts={chat:'',guild:''};
 const select=(next:typeof mode)=>{scroll[mode]=list.scrollTop;if(mode!=='log')drafts[mode]=input.value;mode=next;if(mode!=='log')input.value=drafts[mode];expanded=true;status.textContent='';render();fit();list.scrollTop=scroll[mode];syncBar();};
 logTab.onclick=()=>select('log');chatTab.onclick=()=>select('chat');guildTab.onclick=()=>select('guild');toggle.onclick=()=>{expanded=!expanded;fit();};
 const fit=()=>{const r=scene.game.canvas.getBoundingClientRect(),scale=r.width/GAME_W;const x=8,y=IS_MOBILE?(expanded?686:758):568,w=IS_MOBILE?374:450,h=IS_MOBILE?(expanded?106:36):184;
  root.style.cssText=`left:${r.left+x*scale}px;top:${r.top+y*scale}px;width:${w}px;height:${h}px;transform:scale(${scale},${r.height/GAME_H});`;
  root.classList.toggle('compact',!expanded);toggle.setAttribute('aria-expanded',String(expanded));toggle.textContent=expanded?'▾ 閉じる':'▴ 開く';toggle.title=expanded?'チャットとログを閉じる':'チャットとログを開く';syncBar();};
 const resize=new ResizeObserver(fit);resize.observe(scene.game.canvas);window.addEventListener('resize',fit);window.addEventListener('scroll',fit);render();fit();
 root.addEventListener('keydown',e=>e.stopPropagation());
 form.onsubmit=async e=>{e.preventDefault();if(composing||sending||!input.value.trim())return;if(mode==='log')return;const channel=mode,sent=input.value;sending=true;input.blur();submit.disabled=true;try{await send(sent.trim(),channel);drafts[channel]='';if(mode===channel&&input.value===sent)input.value='';status.textContent='';}catch(e){status.textContent=(e as Error).message;}finally{sending=false;submit.disabled=false;}};
 return {root,input,system(text:string,color:string){
  feed.push({text,color});if(feed.length>CHAT_HISTORY_LIMIT)feed.shift();
  if(mode==='chat'){const bottom=list.scrollHeight-list.scrollTop-list.clientHeight<32;render();if(bottom)list.scrollTop=list.scrollHeight;syncBar()}
 },updateChannels(state:WorldState){arrivals(state);const scope=(state.guild?.id??'')+':';const next=state.channelMessages??[];if(channelBaseline===undefined){channelBaseline=Math.max(0,...next.map(m=>m.id));}if(groupSignature!==scope){channels=[];groupSignature=scope;channelLast='';}const key=JSON.stringify(next);if(key===channelLast)return;channelLast=key;const combined=[...new Map([...channels,...next.filter(m=>m.id>channelBaseline!)].map(m=>[m.id,m])).values()].sort((a,b)=>a.id-b.id);channels=combined.filter(m=>m.channel==='guild').slice(-CHAT_HISTORY_LIMIT);if(mode==='guild'){const bottom=list.scrollHeight-list.scrollTop-list.clientHeight<32,previous=list.scrollTop;render();list.scrollTop=bottom?list.scrollHeight:previous;syncBar();}},update(next:WorldState['messages']){const key=JSON.stringify(next);if(key===last)return;last=key;for(const message of next){if(!history.has(Number(message.id))&&!emoteFromMessage(message.message))feed.push({text:message.name+'：'+emoteText(message.message)});history.set(Number(message.id),message);}feed.splice(0,Math.max(0,feed.length-CHAT_HISTORY_LIMIT));messages=[...history.values()].sort((a,b)=>Number(a.id)-Number(b.id)).slice(-CHAT_HISTORY_LIMIT);history.clear();for(const message of messages)history.set(Number(message.id),message);if(mode!=='chat')return;const bottom=list.scrollHeight-list.scrollTop-list.clientHeight<32;const previous=list.scrollTop;render();list.scrollTop=bottom?list.scrollHeight:previous;syncBar();},notice(message:string){logs.push(message);if(logs.length>CHAT_HISTORY_LIMIT)logs.shift();if(mode==='log'){const bottom=list.scrollHeight-list.scrollTop-list.clientHeight<32,previous=list.scrollTop;render();list.scrollTop=bottom?list.scrollHeight:previous;syncBar();}},destroy(){if(!active)return;active=false;window.removeEventListener('chari-language-changed',relabel);resize.disconnect();window.removeEventListener('resize',fit);window.removeEventListener('scroll',fit);root.remove();}};
}
