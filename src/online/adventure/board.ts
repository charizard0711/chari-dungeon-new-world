
import {loadAdventureBoard,type AdventureBoardState,type BoardGuest,type BoardListing,type OwnAdventure,type RecruitGoal} from './boardApi';
import './board.css';

const FLOORS=['精霊樹と結晶門の遺跡','白嶺の氷鐘堂','熔冠の火炉迷宮','雷雲の天空楼','黒蝕の王廟'];
const GOALS:Record<RecruitGoal,string>={explore:'迷路探索',treasure:'宝箱探し',boss:'ボス討伐'};
const node=<K extends keyof HTMLElementTagNameMap>(tag:K,text='',className='')=>{
 const n=document.createElement(tag);
 n.textContent=text;
 if(className)n.className=className;
 return n;
};

export function mountAdventureBoard(root:HTMLElement,gs:any,onOpen:()=>void,onClose:()=>void,changed:()=>void,read=loadAdventureBoard){
 const panel=node('section','','adventure-board');
 panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','冒険の掲示板');
 const header=node('header'),title=node('h2','冒険の掲示板'),close=node('button','×','unified-modal-close');
 close.type='button';close.setAttribute('aria-label','閉じる');header.append(title,close);
 const body=node('div','','adventure-board-body'),status=node('footer');
 status.setAttribute('role','status');status.hidden=true;
 panel.append(header,body,status);root.append(panel);
 let active=true,busy=false,refreshing=false,request=0;
 let tab:'own'|'list'='own',data:AdventureBoardState|undefined;
 let timer:ReturnType<typeof setInterval>|undefined;
 let name='',password='',signature='',sceneSignature='';
 let selectedFloor:number|undefined,showFloors=false,showSettings=false,confirmEnd=false,showRecruit=false;
 let recruitGoal:RecruitGoal='boss',recruitFloor=0,vacancies=2;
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
   if(action==='room_board_recruit')showRecruit=false;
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
 function floorStrip(maxFloor:number,choice:number,completed=false){
  const list=node('div','','board-floor-strip');
  for(let floor=1;floor<=FLOORS.length;floor++){
   const unlocked=floor<=maxFloor,selected=floor===choice;
   const card=node('div','','board-floor');
   card.dataset.floor=String(floor);card.dataset.state=selected?'selected':unlocked?'available':'locked';
   const content=node('div','','board-floor-caption');
   content.append(node('strong',`第${floor}層`),node('span',unlocked?(completed||floor<maxFloor?'✓ クリア':'攻略中'):'未解放'));
   if(showFloors&&unlocked){
    const select=button('',()=>reloadPage(()=>{selectedFloor=floor;}),'board-floor-choice');
    select.setAttribute('aria-pressed',String(selected));select.append(content);card.append(select);
   }else card.append(content);
   list.append(card);
  }
  return list;
 }
 function ownCard(own:OwnAdventure,guest:BoardGuest|null){
  const room=gs.packet.adventure;
  const inside=!!(room?.inside&&room.id===own.id);
  const choice=Math.min(own.maxFloor,selectedFloor??own.maxFloor);
  const hero=imageCard(choice,'board-hero');
  const content=node('div','','board-hero-content');
  content.append(node('span',`第${choice}層`,'board-floor-tag'),node('h3',FLOORS[choice-1]),node('p',own.name,'board-adventure-name'));
  const controls=node('div','','board-hero-actions');
  const go=button(inside?`第${choice}層の入口へ`:`第${choice}層から再開`,()=>void act(inside?'room_teleport':'room_board_resume',{floor:choice}),'board-primary');
  go.disabled=busy||!!guest;
  controls.append(go,button(showFloors?'階層選択を閉じる':'階層を選ぶ',()=>reloadPage(()=>{showFloors=!showFloors;})));
  if(inside)controls.append(button('町へ戻る',()=>void act('room_return')));
  else if(own.completed&&!guest)controls.append(button('冒険を終了する',()=>void act('room_finish')));
  content.append(controls);hero.append(content);
  const left=node('div','','board-main');
  left.append(hero,floorStrip(own.maxFloor,choice,own.completed));
  return left;
 }
 function newAdventure(guest:BoardGuest|null){
  const main=node('div','','board-main'),hero=imageCard(1,'board-hero');
  const content=node('div','','board-hero-content');
  const form=node('form','','board-create');
  const title=node('input');title.value=name;title.placeholder='冒険名（30文字まで）';title.maxLength=30;title.required=true;
  title.setAttribute('aria-label','冒険名');title.oninput=()=>name=title.value;
  const key=node('input');key.type='password';key.autocomplete='off';key.value=password;key.maxLength=64;
  key.placeholder='合言葉（任意）';key.setAttribute('aria-label','合言葉');key.oninput=()=>password=key.value;
  const create=node('button','冒険を始める','board-primary');create.type='submit';create.disabled=busy||!!guest;
  form.append(title,key,create);
  form.onsubmit=e=>{
   e.preventDefault();
   if(!name.trim()){report('冒険名を入力してください。');return;}
   void act('room_board_create',{name:name.trim(),password});
  };
  content.append(node('span','第1層','board-floor-tag'),node('h3','新しい冒険'),form);
  hero.append(content);main.append(hero,floorStrip(1,1));return main;
 }
 function guestCard(guest:BoardGuest){
  const guestPanel=node('section','','board-guest');
  guestPanel.append(node('span','同行中','board-purpose'),node('h3',guest.name),node('p',`第${guest.floor}層`));
  const controls=node('div','','board-guest-actions');
  if(gs.packet.adventure?.inside){
   const floorInput=node('select');floorInput.setAttribute('aria-label','転送先の階層');
   for(let floor=1;floor<=guest.maxFloor;floor++){
    const option=node('option',`第${floor}層`);option.value=String(floor);floorInput.append(option);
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
  const goal=node('select');goal.setAttribute('aria-label','募集の目的');goal.disabled=busy;
  for(const [value,label] of Object.entries(GOALS)){const option=node('option',label);option.value=value;goal.append(option);}
  goal.value=recruitGoal;goal.onchange=()=>recruitGoal=goal.value as RecruitGoal;
  const floors=node('select');floors.setAttribute('aria-label','募集する階層');floors.disabled=busy;
  const maxFloor=Math.min(FLOORS.length,own.maxFloor);
  for(let floor=1;floor<=maxFloor;floor++){const option=node('option',`第${floor}層`);option.value=String(floor);floors.append(option);}
  floors.value=String(recruitFloor||maxFloor);floors.onchange=()=>recruitFloor=Number(floors.value);
  const slots=node('select');slots.setAttribute('aria-label','募集人数');slots.disabled=busy||own.available===0;
  for(let count=1;count<=own.available;count++){const option=node('option',`あと${count}人`);option.value=String(count);slots.append(option);}
  slots.value=String(Math.min(vacancies,own.available));slots.onchange=()=>vacancies=Number(slots.value);
  const publish=node('button','募集を出す','board-primary');publish.type='submit';publish.disabled=busy||own.available===0;
  form.append(floors,goal,slots,publish);
  form.onsubmit=e=>{
   e.preventDefault();
   void act('room_board_recruit',{floor:Number(floors.value),goal:goal.value,vacancies:Number(slots.value)});
  };
  return form;
 }
 function recruitment(own:OwnAdventure|null){
  const section=node('aside','','board-recruit');
  section.append(node('h3','助っ人を募集'));
  if(!own){
   section.append(node('p','自分の冒険を始めると、助っ人を募集できます。'));
   return section;
  }
  if(own.completed){
   section.append(node('p','黒蝕王 ダークロードを討伐しました。'));
  }else if(own.goal){
   section.append(node('span',own.recruiting?'募集中':own.remaining===0?'満員':'受付を一時停止中','board-purpose'),
    node('p',`第${own.floor}層 · ${GOALS[own.goal]}`),node('strong',`あと${own.remaining}人`),
    button('募集を締め切る',()=>void act('room_board_recruit')));
  }else if(showRecruit){
   section.append(recruitForm(own),button('キャンセル',()=>reloadPage(()=>showRecruit=false)));
  }else{
   section.append(node('p','目的と募集人数を選んで、冒険の途中から仲間を呼べます。'),
    button('募集を出す',()=>reloadPage(()=>showRecruit=true),'board-recruit-button'));
  }
  if(own.locked)section.append(node('small','この部屋への参加には合言葉が必要です。'));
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
  const row=imageCard(listing.floor,'board-listing');
  const content=node('div','','board-listing-content');
  content.append(node('span',`第${listing.floor}層 · ${GOALS[listing.goal]}`,'board-purpose'),node('h3',listing.name),
   node('p',`あと${listing.remaining}人${listing.locked?' · 合言葉あり':''}`));
  const form=node('form','','board-listing-controls');
  const key=node('input');key.type='password';key.autocomplete='off';key.maxLength=64;key.required=listing.locked;
  key.value=joinPasswords.get(listing.id)??'';key.placeholder='合言葉';key.disabled=busy;
  key.setAttribute('aria-label',`${listing.name}の合言葉`);key.oninput=()=>joinPasswords.set(listing.id,key.value);
  if(listing.locked)form.append(key);
  const join=node('button','助っ人で参加','board-join');join.type='submit';
  join.disabled=busy||!!gs.packet.adventure?.inside||!!data?.guest;
  form.append(join);
  form.onsubmit=e=>{e.preventDefault();void act('room_board_join',{room_id:listing.id,password:key.value});};
  row.append(content,form);return row;
 }
 function render(){
  if(panel.hidden||!active)return;
  const inside=!!gs.packet.adventure?.inside;
  title.textContent=inside?'入口クリスタル':'冒険の掲示板';
  const tabs=node('nav','','board-tabs');tabs.setAttribute('aria-label','冒険の種類');
  for(const [key,label] of [['own','自分の冒険'],['list','参加できる冒険']] as const){
   const btn=button(label,()=>reloadPage(()=>tab=key),'board-tab');
   btn.dataset.tab=key;btn.setAttribute('aria-pressed',String(tab===key));tabs.append(btn);
  }
  body.replaceChildren(tabs);
  if(!data){body.append(node('p','冒険の情報を読み込み中…','board-empty'));return;}
  const {own,guest,listings}=data;
  if(tab==='own'){
   const grid=node('div','','board-columns');
   grid.append(own?ownCard(own,guest):newAdventure(guest),guest?guestCard(guest):recruitment(own));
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
  panel.hidden=true;stopRefresh();joinPasswords.clear();password='';onClose();
 }
 close.onclick=dismiss;
 return{
  get visible(){return !panel.hidden;},
  open(){
   panel.hidden=false;tab='own';selectedFloor=undefined;showFloors=showSettings=confirmEnd=showRecruit=false;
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
