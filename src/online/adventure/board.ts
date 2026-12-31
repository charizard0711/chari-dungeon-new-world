import {dedicated} from '../gameSocket';
const entrance=dedicated?'冒険のクリスタル':'冒険の掲示板';
import {ZERO_FLOOR, floorName} from './floorLabels';
import {DEEP_THEMES} from './deepThemes';

import {loadAdventureBoard,type AdventureBoardState,type BoardGuest,type BoardListing,type OwnAdventure,type RecruitGoal} from './boardApi';
import './board.css';

const FLOORS=['精霊樹と結晶門の遺跡','白嶺の氷鐘堂','熔冠の火炉迷宮','雷雲の天空楼','黒蝕の王廟','花霞の旧庭園','翠嵐の空廊','光冠の大聖堂','潮鳴りの水都','氷焔の双界',...DEEP_THEMES.map(t=>t[1])];
const GOALS:Record<RecruitGoal,string>={explore:'迷路探索',treasure:'宝箱探し',boss:'ボス討伐'};
const node=<K extends keyof HTMLElementTagNameMap>(tag:K,text='',className='')=>{
 const n=document.createElement(tag);
 n.textContent=text;
 if(className)n.className=className;
 return n;
};

export function mountAdventureBoard(root:HTMLElement,gs:any,onOpen:()=>void,onClose:()=>void,changed:()=>void,read=loadAdventureBoard){
 const panel=node('section','','adventure-board');
 panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label',entrance);
 const header=node('header'),title=node('h2',entrance),close=node('button','×','unified-modal-close');
 close.type='button';close.setAttribute('aria-label','閉じる');header.append(title,close);
 const body=node('div','','adventure-board-body'),status=node('footer');
 status.setAttribute('role','status');status.hidden=true;
 panel.append(header,body,status);root.append(panel);
 let active=true,busy=false,refreshing=false,request=0;
 let tab:'own'|'list'='own',data:AdventureBoardState|undefined;
 let timer:ReturnType<typeof setInterval>|undefined;
 let signature='',sceneSignature='';
 let selectedFloor:number|undefined,showSettings=false,confirmEnd=false,showRecruit=false;
 let recruitGoal:RecruitGoal='boss',recruitFloor=0,vacancies=2,recruitName='',recruitPassword='';
 const joinPasswords=new Map<string,string>();

 function report(text=''){status.textContent=text;status.hidden=!text;}
 function button(text:string,fn:()=>void,className=''){
  const b=node('button',text,className);
  b.type='button';b.disabled=busy;b.onclick=fn;return b;
 }
 function reloadPage(update:()=>void){update();report();render();}
 async function refreshBoard(force=false){
  if(!active||panel.hidden||refreshing||busy&&!force||document.hidden&&!force)return;
  const stamp=request;
  refreshing=true;
  try{
   const next=await read();
   if(stamp!==request||panel.hidden||!active)return;
   data=next;
   const nextSignature=JSON.stringify(next);
   if(nextSignature!==signature&&(force||!panel.contains(document.activeElement)||!(document.activeElement instanceof HTMLInputElement||document.activeElement instanceof HTMLSelectElement))){
    signature=nextSignature;render();
   }
  }catch(error){
   if(active&&stamp===request&&!data)report((error as Error).message);
  }finally{if(stamp===request)refreshing=false;}
 }
 async function act(action:string,payload:Record<string,unknown>={}){
  if(busy||gs.requestBusy)return;
  // Invalidate a listing started before this mutation.
  request++;refreshing=false;busy=true;report('処理中…');render();
  try{
   await gs.action(action,payload);
   report(action==='room_board_recruit'?(payload.goal?'募集を開始しました。':'募集を締め切りました。'):'');
   if(action==='room_board_recruit'){showRecruit=false;recruitName=recruitPassword='';}
   if(action==='room_board_join')joinPasswords.delete(String(payload.room_id));
   if(action==='room_abandon'||action==='room_finish')showSettings=confirmEnd=false;
   signature='';
  }catch(error){if(active)report((error as Error).message);}
  finally{
   busy=false;
   if(active&&!panel.hidden){await refreshBoard(true);render();changed();}
  }
 }
 function imageCard(floor:number,cls:string){
  const section=node('section','',cls);
  section.dataset.floor=String(floor);
  return section;
 }
 function floorSelect(maxFloor:number,choice:number,label:string){
  const select=node('select');
  select.setAttribute('aria-label',label);
  select.disabled=busy;
  for(let floor=1;floor<=maxFloor;floor++){
   const option=node('option',floorName(floor));
   option.value=String(floor);
   select.append(option);
  }
  select.value=String(choice);
  return select;
 }
 function adventureCard(own:OwnAdventure|null,guest:BoardGuest|null){
  const room=gs.packet.adventure,maxFloor=Math.min(FLOORS.length,own?.maxFloor??1);
  const inside=!!(own&&room?.inside&&room.id===own.id);
  let choice=Math.min(maxFloor,selectedFloor??maxFloor);
  const hero=imageCard(choice,'board-hero');
  const content=node('div','','board-hero-content');
  const title=node('h3',own?FLOORS[choice-1]:'新しい冒険');
  if(own&&maxFloor>1){
   const picker=floorSelect(maxFloor,choice,'入る階層');
   picker.className='board-floor-picker';
   picker.onchange=()=>{
    choice=selectedFloor=Number(picker.value);
    hero.dataset.floor=picker.value;
    title.textContent=FLOORS[choice-1];
    report();
   };
   content.append(picker);
  }else content.append(node('span',floorName(choice),'board-floor-tag'));
  content.append(title);
  if(own)content.append(node('p',own.name,'board-adventure-name'));
  const controls=node('div','','board-hero-actions');
  const go=button(inside?'入口へ移動':own?'冒険を再開':'冒険を始める',()=>{
   if(own)void act(inside?'room_teleport':'room_board_resume',{floor:choice});
   else void act('room_board_create');
  },'board-primary');
  go.disabled=busy||!!guest&&(!dedicated||!!gs.packet.adventure?.inside);
  controls.append(go);
  if(inside)controls.append(button('町へ戻る',()=>void act('room_return')));
  else if(own?.completed&&!guest)controls.append(button('冒険を終了する',()=>void act('room_finish')));
  content.append(controls);hero.append(content);
  return hero;
 }
 function guestCard(guest:BoardGuest){
  const guestPanel=node('section','','board-guest');
  guestPanel.append(node('span','同行中','board-purpose'),node('h3',guest.name),node('p',floorName(guest.floor)));
  const controls=node('div','','board-guest-actions');
  if(gs.packet.adventure?.inside){
   const floorInput=node('select');floorInput.setAttribute('aria-label','転送先の階層');
   for(let floor=1;floor<=guest.maxFloor;floor++){
    const option=node('option',floorName(floor));option.value=String(floor);floorInput.append(option);
   }
   floorInput.value=String(guest.floor);floorInput.disabled=busy;
   controls.append(floorInput,button('入口へ転送',()=>void act('room_teleport',{floor:Number(floorInput.value)})),
    button('町へ戻る',()=>void act('room_return')));
  }else controls.append(button('同行に戻る',()=>void act('room_enter',{floor:guest.floor}),'board-primary'));
  controls.append(button('同行をやめる',()=>void act('room_board_leave')));
  guestPanel.append(controls);return guestPanel;
 }
 function recruitForm(own:OwnAdventure){
  const form=node('form','','board-recruit-form');
  const name=node('input');
  name.value=recruitName;name.placeholder='募集名（任意）';name.maxLength=30;name.disabled=busy;
  name.setAttribute('aria-label','募集名（任意）');name.oninput=()=>recruitName=name.value;
  const key=node('input');
  key.type='password';key.autocomplete='new-password';key.value=recruitPassword;key.maxLength=64;key.disabled=busy;
  key.placeholder='合言葉（任意）';key.setAttribute('aria-label','合言葉（任意）');key.oninput=()=>recruitPassword=key.value;
  const goal=node('select');goal.setAttribute('aria-label','募集の目的');goal.disabled=busy;
  for(const [value,label] of Object.entries(GOALS)){const option=node('option',label);option.value=value;goal.append(option);}
  goal.value=recruitGoal;goal.onchange=()=>recruitGoal=goal.value as RecruitGoal;
  const maxFloor=Math.min(FLOORS.length,own.maxFloor);
  const floors=floorSelect(maxFloor,Math.min(maxFloor,recruitFloor||selectedFloor||maxFloor),'募集する階層');
  floors.onchange=()=>recruitFloor=Number(floors.value);
  const slots=node('select');slots.setAttribute('aria-label','募集人数');slots.disabled=busy||own.available===0;
  for(let count=1;count<=own.available;count++){const option=node('option',`あと${count}人`);option.value=String(count);slots.append(option);}
  slots.value=String(Math.min(vacancies,own.available));slots.onchange=()=>vacancies=Number(slots.value);
  const publish=node('button','募集を出す','board-primary');publish.type='submit';publish.disabled=busy||own.available===0;
  form.append(name,key);
  if(maxFloor>1)form.append(floors);
  form.append(goal,slots,publish);
  form.onsubmit=e=>{
   e.preventDefault();
   void act('room_board_recruit',{name:name.value.trim(),password:key.value,floor:Number(floors.value),goal:goal.value,vacancies:Number(slots.value)});
  };
  return form;
 }
 function recruitment(own:OwnAdventure|null){
  const section=node('aside','','board-recruit');
  section.append(node('h3','助っ人募集'));
  if(!own){
   section.append(node('p','自分の冒険を始めると、助っ人を募集できます。'));
   return section;
  }
  if(own.completed){
   section.append(node('p',own.zeroCleared?'零層・時の還る海を攻略しました。':
    own.maxFloor===ZERO_FLOOR?'第100層を攻略し、零層への道を開きました。':own.maxFloor>=7?'第'+own.maxFloor+'層の'+FLOORS[own.maxFloor-1]+'を攻略しました。':own.maxFloor>=6?'桜守の大鹿 オボロを討伐しました。':'黒蝕王 ダークロードを討伐しました。'));
  }else if(own.goal){
   section.append(node('span',own.recruiting?'募集中':own.remaining===0?'満員':'受付を一時停止中','board-purpose'),
    node('p',own.recruitName??own.name,'board-adventure-name'),
    node('p',`${floorName(own.floor??1)} · ${GOALS[own.goal]}`),node('strong',`あと${own.remaining}人`),
    button('募集を締め切る',()=>void act('room_board_recruit')));
   if(own.locked)section.append(node('small','この募集には合言葉が必要です。'));
  }else if(showRecruit){
   section.append(recruitForm(own),button('キャンセル',()=>reloadPage(()=>{showRecruit=false;recruitName=recruitPassword='';})));
  }else{
   section.append(button('助っ人を募集',()=>reloadPage(()=>{showRecruit=true;recruitFloor=selectedFloor??0;}),'board-recruit-button'));
  }
  section.append(button(showSettings?'部屋の設定を閉じる':'部屋の設定',()=>reloadPage(()=>{showSettings=!showSettings;confirmEnd=false;}),'board-settings'));
  if(showSettings){
   const settings=node('div','','board-room-settings');
   const inside=!!gs.packet.adventure?.inside;
   if(inside)settings.append(node('p','町へ戻ると、保存した冒険を閉じられます。'));
   else if(confirmEnd){
    settings.append(node('p','保存した冒険を閉じます。次の冒険は第1層から始まります。'),
     button('冒険を閉じる',()=>void act('room_abandon'),'board-danger'),
     button('キャンセル',()=>reloadPage(()=>confirmEnd=false)));
   }else settings.append(button('冒険を作り直す',()=>reloadPage(()=>confirmEnd=true)));
   section.append(settings);
  }
  return section;
 }
 function listingCard(listing:BoardListing){
  const hidden=listing.floor===ZERO_FLOOR&&!data?.own?.completed&&data?.guest?.maxFloor!==ZERO_FLOOR;
  const row=imageCard(hidden?0:listing.floor,'board-listing');
  const content=node('div','','board-listing-content');
  content.append(node('span',`${hidden?'未知の階層':floorName(listing.floor)} · ${GOALS[listing.goal]}`,'board-purpose'),node('h3',listing.name),
   node('p',`あと${listing.remaining}人${listing.locked?' · 合言葉あり':''}`));
  const form=node('form','','board-listing-controls');
  const key=node('input');key.type='password';key.autocomplete='off';key.maxLength=64;key.required=listing.locked;
  key.value=joinPasswords.get(listing.id)??'';key.placeholder='合言葉';key.disabled=busy;
  key.setAttribute('aria-label',`${listing.name}の合言葉`);key.oninput=()=>joinPasswords.set(listing.id,key.value);
  if(listing.locked)form.append(key);
  const join=node('button','助っ人で参加','board-join');join.type='submit';
  join.disabled=busy||!!gs.packet.adventure?.inside||(!dedicated&&!!data?.guest);
  form.append(join);
  form.onsubmit=e=>{e.preventDefault();void act('room_board_join',{room_id:listing.id,password:key.value});};
  row.append(content,form);return row;
 }
 function render(){
  if(panel.hidden||!active)return;
  const inside=!!gs.packet.adventure?.inside;
  title.textContent=inside?'入口クリスタル':entrance;
  const tabs=node('nav','','board-tabs');tabs.setAttribute('aria-label','冒険の種類');
  for(const [key,label] of [['own','自分の冒険'],['list',dedicated?'ほかの人の冒険（全ての町）':'参加できる冒険']] as const){
   const btn=button(label,()=>reloadPage(()=>tab=key),'board-tab');
   btn.dataset.tab=key;btn.setAttribute('aria-pressed',String(tab===key));tabs.append(btn);
  }
  body.replaceChildren(tabs);
  if(!data){body.append(node('p','冒険の情報を読み込み中…','board-empty'));return;}
  const {own,guest,listings}=data;
  if(tab==='own'){
   const grid=node('div','','board-columns');
   grid.append(adventureCard(own,guest),guest?guestCard(guest):recruitment(own));
   body.append(grid);
  }else{
   if(guest)body.append(guestCard(guest));
   if(inside)body.append(node('p','町へ戻ると、別の冒険に助っ人で参加できます。','board-hint'));
   if(!listings.length){body.append(node('p','現在、助っ人を募集している冒険はありません。','board-empty'));return;}
   const list=node('div','','board-listings');
   for(const listing of listings)list.append(listingCard(listing));
   body.append(list);
  }
 }
 function stopRefresh(){clearInterval(timer);request++;refreshing=false;}
 function dismiss(){
  panel.hidden=true;stopRefresh();joinPasswords.clear();recruitName=recruitPassword='';onClose();
 }
 close.onclick=dismiss;
 return{
  get visible(){return !panel.hidden;},
  open(){
   panel.hidden=false;tab='own';selectedFloor=undefined;showSettings=confirmEnd=showRecruit=false;
   onOpen();report();render();stopRefresh();void refreshBoard(true);
   timer=setInterval(()=>void refreshBoard(),6000);
  },
  close:dismiss,
  refresh(){
   if(panel.hidden||busy)return;
   const room=gs.packet.adventure;
   const next=room?`${room.id}:${room.inside}:${room.floor}`:'';
   if(sceneSignature===next)return;
   sceneSignature=next;void refreshBoard();
  },
  destroy(){active=false;stopRefresh();panel.remove();}
 };
}
