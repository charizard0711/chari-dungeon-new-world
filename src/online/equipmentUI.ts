import {getLanguage,translate as masteryText} from '../i18n';
import {masteryPanel,wielded,slotInfo,sockets,describeSkill} from './mastery';
import {cue} from './actionCues';
import {townName} from './townMode';
import {zeroCue} from './zeroAudio';
import './rubySlots.css';
import {installRubySlots} from './rubySlots';
import {setDetails} from '../armorSets';
import {growthButton,mountGrowth} from './growth';
import {createFriendPanel} from './friendPanel';
import {friendIcons,type FriendIcons} from './friendIcons';
import {attachFloorTooltip,floorItemEffects} from './floorHud';
import {markPreviewMap} from './adventure/exploration';
import {mountExplorationMap} from './explorationMap';
import {quickSlots,shortcutDrop} from './quickSlots';
import {emoteById,emoteArt} from './emotes';
import {baseAttackMs} from './adventure/combatProfiles';
import {weaponSkill} from '../weaponSkills';
import {weaponTraits} from '../weaponProgression';
import {weaponCriticalStats,weaponPassiveDetails} from './weaponPassives';
import {equipmentDefence,onlineEquipmentDescription} from './equipmentDefence';
import {railNow} from './adventure/railway';
import {skillPortrait} from './skillPortrait';
import {crestCall,crestSupport,reportCrest,showCrest} from './crest';
import {renderGuildPanel,type GuildDraft} from './guildUI';
import {inspectionActions} from './socialActions';
import type {PlayerInspection} from './worldApi';
import {createAmountControl} from './amountControl';
import type Phaser from 'phaser';
import {ITEM_CATALOG,type CatalogEntry} from '../itemCatalog';
import {WEAPON_DEFS,ELEMENT_INFO,gradeColor} from '../data';
import {BOOTS_DEFS,NECKLACE_DEFS,GLOVES_DEFS,EQUIPMENT_HASTE,NECKLACE_SKILL} from '../townEquipment';
import {baseEquipmentKey,equipmentCatalogKey,isEquipmentVariant} from '../equipmentVariants';
import {equipmentIconTexture} from '../artRefresh';
import {GAME_W,GAME_H,IS_MOBILE} from '../layout';
import {canInteract,TOWN_INTERACTIONS} from './townInteractions';
import type {EquipmentSlot,EquipmentInstance,QuickSlot,OnlineCharacter} from './worldApi';
import './equipmentUI.css';
import {playTownSound} from './presentation';
import {trackPointerDrag} from './pointerDrag';
import {mountAdventureBoard} from './adventure/board';
import {mountWarehouseUI} from './warehouseUI';
import {CARRIED_EQUIPMENT_LIMIT,carriedCapacityMessage,equipmentTotal,itemStackLimit} from './inventoryCapacity';
import {createGachaRattle}from './actionAudio';
import {createGachaPresentation} from './gachaPresentation';
import {SPIRIT_EGGS,spiritEggElement} from './spiritEggs';
import {spiritEggImage} from './spiritEggUI';
import {PANEL_SKILL_COOLDOWN_MS,PANEL_SKILL_KINDS,PANEL_SKILL_OPTIONS,readPanelSkill,savePanelSkill,type PanelSkillKind} from './panelSkillSelection';

export type Entry={key:string;category:EquipmentSlot|'item';index:number;instance?:EquipmentInstance;count:number;definition:CatalogEntry;equipped:boolean;price?:number};
type QuickEntry=Omit<Entry,'category'>&{category:EquipmentSlot|'item'|'emote'};
const slots:EquipmentSlot[]=['weapon','armor','shield','necklace','boots','gloves'];
const label:Record<string,string>={all:'すべて',equip:'装備',item:'消耗品',spirit:'精霊の卵',weapon:'武器',armor:'服',shield:'盾',necklace:'マント',boots:'靴',gloves:'手袋'};
const node=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{const e=document.createElement(tag);e.textContent=text;return e;};
const keyOf=(e:{instance?:EquipmentInstance;category:string;key:string})=>e.instance?.id??`${e.category}:${e.key}`;
const baseKey=baseEquipmentKey;
const catalogByKey=new Map(ITEM_CATALOG.map(entry=>[entry.key,entry]));
const ranks=['SSS','SS','S','A','B','C','D'] as const;
const nameOrder=new Intl.Collator('ja',{numeric:true,sensitivity:'base'});
const searchName=(value:string)=>value.normalize('NFKC').trim().toLocaleLowerCase('ja')
 .replace(/[ぁ-ゖ]/g,char=>String.fromCharCode(char.charCodeAt(0)+0x60));
function rankOrder(a:Entry,b:Entry){
 if(a.key==='gold'||b.key==='gold')return Number(b.key==='gold')-Number(a.key==='gold');
 const grade=(entry:Entry)=>entry.definition.grade?ranks.indexOf(entry.definition.grade):ranks.length;
 const slot=(entry:Entry)=>entry.category==='item'?slots.length:slots.indexOf(entry.category);
 return grade(a)-grade(b)||slot(a)-slot(b)||nameOrder.compare(a.definition.name,b.definition.name);
}
const panelSkillUsage='隣接する空きマスに設置。各プレイヤーが1回ずつ使用できます。';
const panelSkillCooldown=`再使用まで ${PANEL_SKILL_COOLDOWN_MS/1000} 秒`;
const panelSkillNames:Record<PanelSkillKind,string>={heal:'回復',attack_up:'攻撃アップ',defense_up:'防御アップ'};
function panelSkillIcon(kind:PanelSkillKind){
 const icon=skillPortrait('panel_'+kind);
 icon.classList.add('town-panel-skill-icon');
 icon.dataset.panelKind=kind;
 icon.setAttribute('aria-hidden','true');
 return icon;
}

export function mountTownEquipmentUI(hud:any,gs:any){
 const floorTooltip=document.createElement('div');floorTooltip.id='zero-shortcut-tooltip';floorTooltip.className='zero-floor-tooltip';floorTooltip.role='tooltip';floorTooltip.hidden=true;document.body.append(floorTooltip);
 const root=node('section');root.className='town-equipment-ui'+(IS_MOBILE?' mobile':'');root.setAttribute('aria-label','町の装備とショートカット');document.body.append(root);
 const quickIndices=IS_MOBILE?[0,1,2,3,4]:[0,1,2,3,4,5,10,11,12,13,14,15];
 const skillDock=node('div');skillDock.className='town-skill-dock';skillDock.setAttribute('aria-label','装備中のスキル');
 const skillLayer=node('div');skillLayer.className='town-skill-layer'+(IS_MOBILE?' mobile':'');skillLayer.append(skillDock);document.body.append(skillLayer);
 const quick=node('div');quick.className='town-quickbar';quick.setAttribute('aria-label',IS_MOBILE?'クイックアイテム 5枠':'クイックアイテム 12枠');
 const neck=node('button');neck.className='town-necklace-slot';neck.title='マントを変更';neck.onclick=()=>open('inventory','necklace');
 const gloves=node('button');gloves.className='town-necklace-slot town-gloves-slot';gloves.title='手袋を変更';gloves.onclick=()=>open('inventory','gloves');
 const boots=node('button');boots.className='town-necklace-slot town-boots-slot';boots.title='靴を変更';boots.onclick=()=>open('inventory','boots');
 installRubySlots();
 const setLinks=node('div'),summary=node('strong');summary.dataset.i18n='';
 setLinks.className='town-set-links';
 setLinks.hidden=true;
 setLinks.append(node('i'),node('i'),node('i'),summary);
 const shine=node('div');shine.className='town-star-overlay';shine.setAttribute('aria-hidden','true');
 const modal=node('section');modal.className='town-window';modal.hidden=true;modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','false');modal.setAttribute('aria-label','所持品');
 const header=node('header'),title=node('h2','所持品'),gold=node('span');gold.className='town-gold';const closeButton=node('button','×');closeButton.type='button';closeButton.dataset.lessonClose='';closeButton.setAttribute('aria-label','閉じる');closeButton.onclick=close;const friendSetting=node('button','アイコン設定');friendSetting.type='button';friendSetting.className='zero-friend-icon-setting';friendSetting.hidden=true;friendSetting.onclick=()=>openFriendIcon();header.append(title,gold,friendSetting,closeButton);
 const tabs=node('nav');tabs.className='town-tabs';tabs.setAttribute('aria-label','所持品の種類');
 const inventoryControls=node('div');inventoryControls.className='town-inventory-controls';
 const search=node('input');search.type='search';search.placeholder='アイテム名で検索';search.setAttribute('aria-label',search.placeholder);search.enterKeyHint='search';search.autocomplete='off';
 const rarity=node('select');rarity.setAttribute('aria-label','レアリティで絞り込む');
 for(const [value,name]of [['all','全レアリティ'],...ranks.map(rank=>[rank,rank]),['variant','色違い'],['spirit','精霊の卵']]){
  const option=node('option',name);option.value=value;rarity.append(option);
 }
 const sortButton=node('button','レア順');sortButton.type='button';sortButton.setAttribute('aria-pressed','true');sortButton.title='レアリティ・装備の種類・名前の順に整列';
 const capacity=node('span');capacity.className='town-equipment-capacity';
 const organize=node('button','自動整理');organize.type='button';organize.setAttribute('aria-pressed','false');
 inventoryControls.append(search,rarity,sortButton,organize,capacity);
 const selling=()=>mode==='shop'&&shopTab==='sell';
 const sellOrder=node('select');sellOrder.setAttribute('aria-label','売却の並べ替え');
 const sellSlot=node('select');sellSlot.setAttribute('aria-label','装備の種類');
 for(const [value,text] of [['all','全装備'],...slots.map(s=>[s,label[s]])])sellSlot.add(new Option(text,value));
 for(const [value,text] of [['low','安い順'],['high','高い順'],['name','名前順'],['plus','強化値順'],['original','所持順']])sellOrder.add(new Option(text,value));
 const bulk=node('button','一括売却');bulk.type='button';
 for(const control of [sellSlot,sellOrder,bulk]){control.className='sale-only';inventoryControls.append(control)}
 const marks=new Set<string>();let picking=false,review=false;
 const priceOf=(e:Entry)=>({D:10,C:25,B:50,A:100,S:200,SS:400,SSS:800})[e.definition.grade??'D'];
 const eligible=(e:Entry)=>!!e.instance?.id&&!e.equipped;
 function resetSale(){marks.clear();picking=false;review=false}
 bulk.onclick=()=>{if(pending)return;const next=!picking;resetSale();picking=next;renderInventory()};
 sellSlot.onchange=sellOrder.onchange=updateInventoryFilters;
 let sorted=true,organized=false;
 organize.onclick=()=>{
  organized=true;sorted=false;
  organize.setAttribute('aria-pressed','true');sortButton.setAttribute('aria-pressed','false');
  updateInventoryFilters();
 };
 function updateInventoryFilters(){
  if(modal.hidden||mode!=='inventory'&&!selling())return;
  if(selling()){marks.clear();review=false;category=sellSlot.value}
  cancelDrag?.();grid.scrollTop=0;renderInventory();
 }
 search.oninput=updateInventoryFilters;
 rarity.onchange=updateInventoryFilters;
 sortButton.onclick=()=>{
  organized=false;organize.setAttribute('aria-pressed','false');
  sorted=!sorted;sortButton.setAttribute('aria-pressed',String(sorted));updateInventoryFilters();
 };
 const body=node('div');body.className='town-inventory-body';const grid=node('div');grid.className='town-icon-grid';grid.setAttribute('aria-label','アイテム一覧');const detail=node('section');detail.className='town-item-detail';detail.setAttribute('aria-label','選択したアイテムの詳細');
 const scrollSync:(()=>void)[]=[];
 function scrollWrapper(view:HTMLElement){const wrapper=node('div');wrapper.className='town-scroll-wrapper';const track=node('div');track.className='town-scroll-track';const thumb=node('div');thumb.className='town-scroll-thumb';thumb.setAttribute('role','scrollbar');thumb.setAttribute('aria-label',view.getAttribute('aria-label')+'のスクロール');thumb.setAttribute('aria-valuemin','0');thumb.tabIndex=0;track.append(thumb);wrapper.append(view,track);
  const sync=()=>{const max=Math.max(0,view.scrollHeight-view.clientHeight),height=track.clientHeight,size=max?Math.max(22,height*view.clientHeight/view.scrollHeight):height;thumb.style.height=size+'px';thumb.style.top=(max?(height-size)*view.scrollTop/max:0)+'px';thumb.setAttribute('aria-valuemax',String(max));thumb.setAttribute('aria-valuenow',String(Math.round(view.scrollTop)));track.hidden=!max;};
  view.addEventListener('scroll',sync);thumb.onpointerdown=e=>{e.preventDefault();thumb.setPointerCapture(e.pointerId);const start=e.clientY,top=view.scrollTop;const move=(ev:PointerEvent)=>{const scale=track.getBoundingClientRect().height/track.clientHeight;view.scrollTop=top+(ev.clientY-start)/scale*(view.scrollHeight-view.clientHeight)/Math.max(1,track.clientHeight-thumb.offsetHeight);};const end=()=>{thumb.removeEventListener('pointermove',move);thumb.removeEventListener('pointerup',end);thumb.removeEventListener('pointercancel',end);};thumb.addEventListener('pointermove',move);thumb.addEventListener('pointerup',end);thumb.addEventListener('pointercancel',end);};
  track.onpointerdown=e=>{if(e.target===track)view.scrollTop+=(e.clientY<thumb.getBoundingClientRect().top?-1:1)*view.clientHeight*.8;};thumb.onkeydown=e=>{if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key)){e.preventDefault();e.stopPropagation();view.scrollTop+=e.key==='Home'?-view.scrollHeight:e.key==='End'?view.scrollHeight:(e.key.includes('Up')?-1:1)*(e.key.startsWith('Page')?view.clientHeight:45);}};scrollSync.push(sync);return wrapper;
 }
 const gridWrapper=scrollWrapper(grid),detailWrapper=scrollWrapper(detail);body.append(gridWrapper,detailWrapper);
 detailWrapper.classList.add('gear-pane');
 const footer=node('footer','アイテムを選択すると詳細を表示。下の枠へドラッグして登録できます。');footer.setAttribute('role','status');modal.append(header,tabs,inventoryControls,body,footer);root.append(neck,boots,gloves,shine,setLinks,quick,modal);
 const inventoryToolbar=node('div');inventoryToolbar.className='town-inventory-toolbar';
 const dock=node('section');dock.className='town-inventory-dock';dock.setAttribute('aria-label','ショートカット登録');
 const dockIntro=node('div');dockIntro.className='town-inventory-dock-intro';
 const dragHint=node('span');dragHint.className='town-quick-drop-hint';dragHint.hidden=true;
 dockIntro.append(node('strong','ショートカット'),dragHint);dock.append(dockIntro);
 function placeInventoryControls(open:boolean){
  if(open===dock.isConnected)return;
  if(open){
   inventoryToolbar.append(tabs,inventoryControls);modal.insertBefore(inventoryToolbar,body);
   dockIntro.insertBefore(footer,dragHint);dock.append(quick);modal.append(dock);
  }else{
   modal.insertBefore(tabs,body);modal.insertBefore(inventoryControls,body);
   root.insertBefore(quick,modal);modal.append(footer);inventoryToolbar.remove();dock.remove();
  }
 }
 let mode:'inventory'|'shop'|'gacha'|'guide'|'friends'|'guild'|'skills'|'map'|'inspect'|'friendIcon'|'forge'|'growth'='inventory',category='all',shopTab='buy',selected='',signature='',pending=false,active=true,notice='',reward:Entry|undefined;
 let iconData:FriendIcons|undefined,iconRequest=0,iconPending=false;const guildDraft:GuildDraft={name:'',description:'',joinName:'',confirm:''};let inspected:PlayerInspection|undefined;
 let inputState:{hud:boolean;town:boolean;hudKeys:boolean;townKeys:boolean}|undefined;
 let cancelDrag:(()=>void)|undefined;
 let gacha:ReturnType<typeof createGachaPresentation>|undefined;let gachaRattle:ReturnType<typeof createGachaRattle>|undefined;
 let gachaRollButton:HTMLButtonElement|undefined,gachaSkip:HTMLButtonElement|undefined,gachaResult:HTMLElement|undefined,gachaNote:HTMLElement|undefined;
 function pauseGameInput(){if(inputState)return;inputState={hud:hud.input.enabled,town:gs.input.enabled,hudKeys:hud.input.keyboard?.enabled??false,townKeys:gs.input.keyboard?.enabled??false};hud.input.enabled=false;gs.input.enabled=false;if(hud.input.keyboard)hud.input.keyboard.enabled=false;if(gs.input.keyboard)gs.input.keyboard.enabled=false;}
 function resumeGameInput(){if(!inputState)return;hud.input.enabled=inputState.hud;gs.input.enabled=inputState.town;if(hud.input.keyboard){hud.input.keyboard.resetKeys();hud.input.keyboard.enabled=inputState.hudKeys;}if(gs.input.keyboard){gs.input.keyboard.resetKeys();gs.input.keyboard.enabled=inputState.townKeys;}inputState=undefined;}
 const urls=new Map<string,string>();let goldDraft='100',textureRefresh=0;
 const iconKeys=new Set(ITEM_CATALOG.flatMap(e=>[e.textureKey,equipmentIconTexture(e.textureKey),equipmentIconTexture('star_'+e.key)]));
 const character=()=>gs.packet.active as OnlineCharacter|null;
 const fit=()=>{
  const r=gs.game.canvas.getBoundingClientRect(),sx=r.width/GAME_W,sy=r.height/GAME_H;
  root.style.cssText=`left:${r.left}px;top:${r.top}px;width:${GAME_W}px;height:${GAME_H}px;transform:scale(${sx},${sy})`;
  // Size the dock in CSS pixels to keep the key legends and characters sharp.
  skillLayer.style.cssText=`left:${r.left}px;top:${r.top}px;--skill-sx:${sx};--skill-sy:${sy}`;
 };
 const resize=new ResizeObserver(fit);resize.observe(gs.game.canvas);window.addEventListener('resize',fit);window.addEventListener('scroll',fit);fit();
 function iconURL(key:string){
  if(key.startsWith('book_'))return 'assets/online/mastery/books/'+key.slice(5)+'.svg';
  if(key==='i_floorkey')return 'assets/online/floor-key.webp';
  const texture=equipmentIconTexture(key,hud);if(urls.has(texture))return urls.get(texture)!;
  if(!hud.textures.exists(texture)){
   // A pickup can arrive before the lazily loaded equipment art.
   const asset=gs.registry.get('assetManifest')?.find((e:any)=>e.key===texture&&e.kind!=='spritesheet');
   return asset?new URL(asset.path,document.baseURI).href:'';
  }
  const frame=hud.textures.getFrame(texture);if(!frame)return '';const image=frame.source.image as CanvasImageSource;const manifestEntry=(gs.registry.get('assetManifest') as any[]??[]).find(e=>e.key===texture&&e.kind!=='spritesheet');if(manifestEntry&&frame.cutX===0&&frame.cutY===0){const url=new URL(manifestEntry.path,document.baseURI).href;urls.set(texture,url);return url;}if(image instanceof HTMLImageElement&&!image.src.startsWith('blob:')&&frame.cutX===0&&frame.cutY===0&&frame.cutWidth===image.naturalWidth&&frame.cutHeight===image.naturalHeight){urls.set(texture,image.src);return image.src;}
  const c=document.createElement('canvas');
  const scale=Math.min(1,384/Math.max(frame.cutWidth,frame.cutHeight));
  c.width=Math.max(1,Math.round(frame.cutWidth*scale));c.height=Math.max(1,Math.round(frame.cutHeight*scale));
  c.getContext('2d')!.drawImage(image,frame.cutX,frame.cutY,frame.cutWidth,frame.cutHeight,0,0,c.width,c.height);const url=c.toDataURL();urls.set(texture,url);return url;
 }
 function definition(slot:string,key:string){
  if(key==='stone')return {...catalogByKey.get('stone')!,description:masteryText('武器を最大＋50まで強化。＋10ごとに武器スキルを抽選します。')};
  const item=catalogByKey.get(equipmentCatalogKey(slot,key));
  if(item?.key==='skill_drink'){
   const effect=masteryText(floorItemEffects.skill_drink);
   return {...item,summary:effect,description:effect};
  }
  if(item&&key.startsWith('book_')){
   const [name,desc]=describeSkill('',key.slice(5));
   return {...item,name:masteryText('スキルの書')+' · '+name,summary:desc,description:desc+'\n'+masteryText(character()?.gear.skillsOpen?'すべての共通スキルが使えます。スキルの書は不要です。':'一度覚えると、どの武器でも使えます。')};
  }
  if(item?.key==='mystery_bread')return {...item,name:'クロワッサン',description:floorItemEffects.mystery_bread};
  if(!item)return undefined;
  const description=onlineEquipmentDescription(item).replace(/　耐久 \d+/g,'');
  return description===item.description?item:{...item,description};
 }
 function entries():Entry[]{
  const c=character();if(!c)return [];const result:Entry[]=[];
  for(const slot of slots){const list=slot==='necklace'?c.equipment?.necklace??[]:c.equipment?.[slot]??[];
   list.forEach((key,index)=>{const def=definition(slot,key);if(!def)return;const instance=c.instances?.[slot]?.[index];const gear=c.gear as Record<string,unknown>;result.push({key,category:slot,index,instance,count:1,definition:def,equipped:!!gear[slot]&&(instance?gear[slot+'_instance_id']===instance.id:gear[slot+'_key']===key)});});
  }
  for(const [key,count]of Object.entries(c.inventory)){const def=definition('item',key);if(count>0&&def)result.push({key,category:'item',index:0,count,definition:def,equipped:false});}
  const balance=c.gold??0;result.unshift({key:'gold',category:'item',index:0,count:balance,equipped:false,definition:{key:'gold',category:'item',name:'所持金',textureKey:'coin',summary:'お金',description:`${balance.toLocaleString()} G`}});
  return result;
 }
 function itemImage(key:string,textureKey:string){
  const element=spiritEggElement(key);
  if(element)return spiritEggImage(SPIRIT_EGGS[element]);
  const image=node('img');image.alt='';image.draggable=false;
  const url=iconURL(isEquipmentVariant(key)?'star_'+textureKey:textureKey);
  if(url)image.src=url;
  return image;
 }
 function pickupItem(slot:string,key:string){
  const item=definition(slot,key);
  const name=item?item.name+(isEquipmentVariant(key)?'★':''):gs.groundItemInfo({kind:key}).name;
  const image=itemImage(key,item?.textureKey??(key==='gold'?'coin':'ui_nav_inventory'));
  return {name,image};
 }
 function makeIcon(e:QuickEntry){
  const b=node('button');b.type='button';b.className='town-icon'+(e.key.startsWith('star_')?' town-starred':'');
  b.style.setProperty('--grade',e.definition.grade?'#'+gradeColor(e.definition.grade).toString(16).padStart(6,'0'):'#8a9d9d');b.title=`${e.definition.name}${e.key.startsWith('star_')?' ★ 色違い':''}`;b.setAttribute('aria-label',b.title);b.dataset.itemKey=e.key;b.dataset.category=e.category;
  if(e.category==='emote'){const caption=node('span',e.definition.name);caption.className='town-emote-caption';b.append(emoteArt(e.key,character()),caption);return b;}
  const passive=weaponPassiveDetails(e.instance?.passive);
  if(passive){
   b.title+=` · ${passive.rank} · ${passive.name} Lv.${passive.level}`;
   b.setAttribute('aria-label',b.title);
   const badge=node('span',passive.symbol);badge.className='town-weapon-passive-badge';
   badge.style.setProperty('--passive-color',passive.color);badge.setAttribute('aria-hidden','true');b.append(badge);
  }
  if(spiritEggElement(e.key))b.classList.add('spirit-egg-icon');
  const image=itemImage(e.key,e.definition.textureKey);
  b.append(image);
  const radiant=e.category==='weapon'&&e.key.startsWith('star_');
  if(radiant){
   const fx=node('span');fx.className='weapon-sparkles';fx.setAttribute('aria-hidden','true');
   fx.style.setProperty('--offset',(-.31*(e.index%9))+'s');
   if(image instanceof HTMLImageElement&&image.src){
    const shine=node('span');shine.className='weapon-sheen';
    shine.style.maskImage='url("'+image.src+'")';
    fx.append(shine);
   }
   for(let i=0;i<4;i++)fx.append(node('i'));
   b.append(fx);
  }
  if(e.instance?.plus){const tag=node('span','+'+e.instance.plus);tag.className='forge-plus';b.append(tag);}
  if(e.equipped){const eq=node('span','E');eq.className='town-equipped';b.append(eq);}if(e.key==='gold')b.title=e.count.toLocaleString()+' G';else if(e.count>1){const count=node('span',String(e.count));count.className='town-count';b.append(count);}
  if(!radiant&&e.key.startsWith('star_')){const glints=node('span');glints.className='town-glints';glints.setAttribute('aria-hidden','true');for(let i=0;i<7;i++){const dot=node('i');dot.style.setProperty('--i',String(i));dot.style.left=(9+(i*31)%81)+'%';dot.style.top=(8+(i*23)%80)+'%';glints.append(dot);}b.append(glints);}
  return b;
 }
 function quickRef(e:QuickEntry):QuickSlot{return {category:e.category,key:e.key,...e.instance?{instanceId:e.instance.id}:{}};}
 function clearShortcut(index:number){
  return run(()=>gs.action('set_quick_slot',{index,ref:null}));
 }
 function attachDrag(button:HTMLButtonElement,e:QuickEntry,sourceSlot?:number,onTap?:()=>void,onRegistered?:(text:string)=>void){
  button.draggable=false;button.style.touchAction='none';let suppressClick=false;
  button.addEventListener('click',event=>{if(suppressClick){event.preventDefault();event.stopImmediatePropagation();suppressClick=false;}},true);
  button.ondragstart=event=>event.preventDefault();
  button.onpointerdown=event=>{if(event.button!==0)return;event.preventDefault();cancelDrag?.();suppressClick=false;const startX=event.clientX,startY=event.clientY;let moved=false,ghost:HTMLElement|undefined;
   const destinations=Array.from(quick.querySelectorAll<HTMLElement>('[data-quick-slot]'));
   const target=(x:number,y:number)=>{if(quick.hidden)return;return destinations.find(slot=>{const r=slot.getBoundingClientRect();return x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom;});};
   let hovered:HTMLElement|undefined;
   const clear=()=>{button.classList.remove('drag-source');quick.classList.remove('quick-dragging');ghost?.remove();hovered?.classList.remove('drag-over');dragHint.hidden=true;cancelDrag=undefined;if(button.hasPointerCapture(event.pointerId))button.releasePointerCapture(event.pointerId);requestAnimationFrame(refresh);};
   cancelDrag=trackPointerDrag(window,event,{move:ev=>{if(!moved&&Math.hypot(ev.clientX-startX,ev.clientY-startY)>6){moved=true;floorTooltip.hidden=true;button.classList.add('drag-source');quick.classList.add('quick-dragging');ghost=makeIcon(e);ghost.classList.add('town-drag-ghost');ghost.setAttribute('aria-hidden','true');document.body.append(ghost);}if(!moved)return;ev.preventDefault();ghost!.style.left=ev.clientX+'px';ghost!.style.top=ev.clientY+'px';const drop=target(ev.clientX,ev.clientY);if(drop!==hovered){hovered?.classList.remove('drag-over');drop?.classList.add('drag-over');hovered=drop;if(drop){dragHint.textContent=`${drop.querySelector('.town-quick-label')?.textContent} の枠にドロップ`;}dragHint.hidden=!drop;}},end:ev=>{
    const drop=ev&&moved?target(ev.clientX,ev.clientY):undefined;suppressClick=moved||sourceSlot!==undefined||!!onTap;clear();
    if(drop){const index=Number(drop.dataset.quickSlot),ref=quickRef(e);if(resolve(ref))void run(async()=>{const command=shortcutDrop(index,ref,sourceSlot);if(!command)return;await gs.action(command.action,command.payload);const message=sourceSlot===undefined?`${e.definition.name}をショートカットに登録しました。`:'ショートカットを入れ替えました。';say(message);onRegistered?.(message);});}
    else if(ev&&moved&&sourceSlot!==undefined){
     // Gaps between slots and cancelled drags must leave the binding intact.
     const r=quick.getBoundingClientRect();
     if(!quick.hidden&&r.width>0&&(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom))
      void clearShortcut(sourceSlot);
    }
    else if(ev&&!moved&&sourceSlot!==undefined){void use(e,true);}
    else if(ev&&!moved&&onTap){onTap();}
    else if(ev&&!moved){selected=keyOf(e);for(const a of grid.children)a.classList.toggle('selected',(a as HTMLElement).dataset.entryId===selected);renderDetail();}
    else if(ev&&moved)say('下のショートカット枠に重ねて離してください。');
   }});button.setPointerCapture(event.pointerId);
  };
 }
 function emoteEntry(id:string):QuickEntry|undefined{const e=emoteById(id);return e?{category:'emote',key:e.id,index:0,count:1,equipped:false,definition:{key:e.id,category:'item',name:e.label,textureKey:'',summary:'エモート',description:'絵の吹き出しで挨拶'}}:undefined;}
 function resolve(ref:QuickSlot|null|undefined, available?:Entry[]):QuickEntry|undefined{if(ref?.category==='emote')return emoteEntry(ref.key);return ref?(available??entries()).find(e=>e.category===ref.category&&e.key===ref.key&&(e.category==='item'||e.instance?.id===ref.instanceId)):undefined;}
 function renderQuick(){
  const available=entries();
  // Only shortcut buttons are replaced here. Other HUD slots keep their tooltip.
  if(quick.querySelector(':hover, :focus'))floorTooltip.hidden=true;
  const c=character();const refs=quickSlots(c?.quickSlots);quick.replaceChildren();
  for(const i of quickIndices){
   const e=resolve(refs[i],available),b=e?makeIcon(e):node('button');b.classList.add('town-icon','town-quick-slot');b.type='button';b.dataset.quickSlot=String(i);b.dataset.occupied=String(!!e);if(e)b.title+=String.fromCharCode(10)+'ドラッグで移動・入れ替え';b.setAttribute('aria-label',`ショートカット ${i<10?'':'Shift+'}${(i+1)%10}${e?' '+e.definition.name:' 空き'}`);
   const number=node('span',`${i>=10?'⇧':''}${(i+1)%10}`);number.className='town-quick-label';b.append(number);b.onclick=()=>{if(e)void use(e,true);};
   b.oncontextmenu=event=>{event.preventDefault();void clearShortcut(i);};
   b.ondragover=event=>{event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect='copy';b.classList.add('drag-over');};b.ondragleave=()=>b.classList.remove('drag-over');
   b.ondrop=event=>{event.preventDefault();b.classList.remove('drag-over');try{const ref=JSON.parse(event.dataTransfer?.getData('application/x-chari-item')||'null');if(resolve(ref))void run(()=>gs.action('set_quick_slot',{index:i,ref}));}catch{say('所持品からドラッグしてください。');}};
   if(e){attachDrag(b,e,i);const effect=spiritEggElement(e.key)?e.definition.description:floorItemEffects[e.key]?masteryText(floorItemEffects[e.key]):e.definition.summary??e.definition.description;const passive=weaponPassiveDetails(e.instance?.passive);
    const passiveText=passive?`\n${passive.rank} · ${passive.name} Lv.${passive.level}\n${passive.description}`:'';
    attachFloorTooltip(b,e.definition.name+'\n'+effect+passiveText,floorTooltip);b.removeAttribute('title');}quick.append(b);
  }
 }
 function say(message:string){notice=message;footer.textContent=message;}
 async function run(fn:()=>Promise<any>,onFailure?:()=>void){if(pending){onFailure?.();say('処理中です。完了してからもう一度お試しください。');return;}pending=true;if(mode==='guild')renderGuild();else if(mode==='inspect')renderInspection();else renderDetail();try{const deadline=Date.now()+3000;while(gs.requestBusy&&active&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,30));if(!active)return;if(gs.requestBusy)throw Error('通信中です。少し待ってからもう一度お試しください。');const state=await fn();signature='';refresh();return state;}catch(e){onFailure?.();say((e as Error).message);}finally{pending=false;if(mode==='gacha'&&!modal.hidden)renderGacha();else if(mode==='friends'&&!modal.hidden)renderFriends();else if(mode==='guild'&&!modal.hidden)renderGuild();else if(mode==='inspect'&&!modal.hidden)renderInspection();else renderDetail();}}
 function canUseOrdinaryItem(key:string){return key.startsWith('book_')&&!character()?.gear.skillsOpen&&!character()?.gear.learnedSkills?.includes(key.slice(5))||key==='stone'||key==='shieldstone'||key==='potion'||key==='skill_drink'||gs.inDungeon&&['warp','invis','dynamite','mystery_bread'].includes(key);}
 async function use(e:QuickEntry,equipOnly=false){
  if(e.category==='item'&&(e.key==='stone'||e.key==='shieldstone')){openForge(e.key);return;}
  if(e.category==='emote'){const emote=emoteById(e.key);if(emote)await run(()=>gs.action('chat',{message:`【エモート】${emote.label}`}));return;}
  if(e.category==='item'){
   const element=spiritEggElement(e.key);if(element){gs.log('精霊の卵は所持中に自動で発動します。');return;}
   if(!canUseOrdinaryItem(e.key)){playTownSound(gs,'deny');say('この道具はここでは使えません。');return;}
   if(e.key.startsWith('book_')){
    await run(async()=>{await gs.action('mastery',{op:'read',skill:e.key.slice(5)});say(masteryText('習得済み')+' · '+describeSkill('',e.key.slice(5))[0]);});
    return;
   }
   if(e.key==='warp'||e.key==='dynamite'||e.key==='mystery_bread')close();await run(()=>gs.action('use_item',{kind:e.key}),()=>playTownSound(gs,'deny'));
  }else await run(async()=>{await gs.action('equip',{slot:e.category,key:e.key,index:e.index,instanceId:e.instance?.id,equipped:equipOnly||!e.equipped});},()=>playTownSound(gs,'deny'));
 }
 function renderNeck(){
  const gear=character()?.gear;
  const currentSet=gear?.armor?setDetails('armor',gear.armor_key??'leather',gear):undefined;
  setLinks.classList.toggle('complete',!!currentSet&&!currentSet.missing.length);
  if(currentSet){
   const {set,missing}=currentSet;
   summary.textContent=set.name+' '+(3-missing.length)+'/3　'+(missing.length
    ?missing.map(s=>label[s]).join('・')+'で発動'
    :'HP +'+set.hp+'　防御 +'+set.defence);
  }else summary.textContent='服・靴・手袋でセット発動';
  const gearSlots=[
   [neck,'necklace',NECKLACE_DEFS],
   [boots,'boots',BOOTS_DEFS],
   [gloves,'gloves',GLOVES_DEFS],
  ] as const;
  for(const [button,slot,defs] of gearSlots){
   const key=gear?.[slot]?gear[`${slot}_key`]:undefined;
   const item=typeof key==='string'?defs.find(d=>d.key===baseKey(key)):undefined;
   const variant=!!item&&isEquipmentVariant(key);
   button.replaceChildren();
   button.classList.toggle('town-slot-variant',variant);
   let tip=label[slot]+' 未装備';
   if(item&&typeof key==='string'){
    const img=node('img'),url=iconURL(key);
    img.alt=item.name;if(url)img.src=url;button.append(img);
    const effect=slot==='necklace'?`スキル威力 ×${NECKLACE_SKILL[item.grade]}`:
     `${slot==='boots'?'移動速度':'攻撃速度'} +${Math.round(EQUIPMENT_HASTE[item.grade]*100)}%`;
    tip=[`${item.name} [${item.grade}]`,effect,`防御力 +${equipmentDefence(slot,item.grade)}`].join('\n');
    if(variant)tip+='\n★ 最大HP +50';
   }
   button.append(node('span',label[slot]));
   button.removeAttribute('title');
   attachFloorTooltip(button,tip,floorTooltip);
  }
  shine.hidden=!gs.player.weapon?.starred;
 }
 function shopEntries():Entry[]{return (gs.packet.shopCatalog??[]).flatMap((s:{key:string;price:number})=>{
  if(character()?.gear.skillsOpen&&s.key.startsWith('book_'))return [];
  const item=catalogByKey.get(s.key);
  const def=item?definition(item.category,s.key):item;
  return def?[{key:s.key,category:def.category,index:0,count:1,definition:def,equipped:false,price:s.price}]:[];
 });}
 function visibleEntries(){
  let list=mode==='shop'&&shopTab==='buy'?shopEntries():entries();
  if(mode==='shop'&&shopTab==='sell')list=list.filter(e=>e.category!=='item');
  list=list.filter(e=>category==='all'||category==='equip'&&e.category!=='item'||category==='spirit'&&!!spiritEggElement(e.key)||e.category===category);
  if(mode!=='inventory'&&!selling())return list;
  const query=searchName(search.value),grade=rarity.value;
  if(query)list=list.filter(e=>searchName(e.definition.name).includes(query));
  if(grade!=='all')list=list.filter(e=>grade==='variant'?isEquipmentVariant(e.key):grade==='spirit'?!!spiritEggElement(e.key):e.definition.grade===grade);
  if(selling()){
   switch(sellOrder.value){
    case 'low':return list.sort((a,b)=>priceOf(a)-priceOf(b)||rankOrder(a,b));
    case 'high':return list.sort(rankOrder);
    case 'name':return list.sort((a,b)=>nameOrder.compare(a.definition.name,b.definition.name));
    case 'plus':return list.sort((a,b)=>(b.instance?.plus??0)-(a.instance?.plus??0)||rankOrder(a,b));
    default:return list;
   }
  }
  if(organized&&mode==='inventory'){
   const group=(e:Entry)=>e.key==='gold'?-1:e.category==='item'?slots.length+Number(!!spiritEggElement(e.key)):slots.indexOf(e.category);
   return list.sort((a,b)=>group(a)-group(b)||Number(b.equipped)-Number(a.equipped)||
    rankOrder(a,b)||Number(isEquipmentVariant(b.key))-Number(isEquipmentVariant(a.key))||
    (b.instance?.plus??0)-(a.instance?.plus??0)||a.index-b.index);
  }
  return sorted?list.sort(rankOrder):list;
 }
 const gridCache=new Map<string,{signature:string;icons:HTMLElement[]}>();let tabMode='';
 function renderInventory(){
  const renderStarted=performance.now();const choices=mode==='shop'?[['buy','購入'],['sell','売却']]:Object.entries(label);
  if(tabMode!==(mode==='shop'?'shop':'inventory')){tabMode=mode==='shop'?'shop':'inventory';tabs.replaceChildren();for(const [key,name]of choices){const b=node('button',name);b.type='button';b.setAttribute('aria-pressed',String(mode==='shop'?shopTab===key:category===key));b.dataset.tab=key;b.onclick=()=>{if(mode==='shop'){resetSale();shopTab=key;category=selling()?sellSlot.value:'all';}else category=key;selected='';grid.scrollTop=0;renderInventory();};tabs.append(b);}}for(const b of Array.from(tabs.children) as HTMLButtonElement[])b.setAttribute('aria-pressed',String(mode==='shop'?shopTab===b.dataset.tab:category===b.dataset.tab));
  modal.classList.toggle('selling',selling());
  modal.classList.toggle('picking',selling()&&picking);
  bulk.textContent=picking?'選択終了':'一括売却';
  const list=visibleEntries(),oldScroll=grid.scrollTop;
  if(selling()&&picking){
   const valid=new Set(list.filter(eligible).map(keyOf));
   for(const id of marks)if(!valid.has(id)){marks.delete(id);review=false}
  }
  const focused=grid.contains(document.activeElement)?(document.activeElement as HTMLElement).dataset.entryId:undefined;
  if(!list.some(e=>keyOf(e)===selected))selected=list[0]?keyOf(list[0]):'';
  const cacheKey=mode+':'+shopTab+':'+category;
  const cacheSig=JSON.stringify(list.map(e=>[keyOf(e),e.key,e.index,e.count,e.equipped,e.instance?.plus,e.instance?.dur,e.instance?.passive?.code,e.instance?.passive?.level,e.price]));
  let cached=gridCache.get(cacheKey);
  if(!cached||cached.signature!==cacheSig){
   const icons=list.map(e=>{
    const b=makeIcon(e);
    let firstClick=false;
    b.onclick=event=>{
     if(selling()&&picking){
      if(!eligible(e)||pending||review)return;
      const id=keyOf(e);if(marks.has(id))marks.delete(id);else marks.add(id);
      b.classList.toggle('sale-checked',marks.has(id));b.setAttribute('aria-pressed',String(marks.has(id)));
      renderDetail();return;
     }
     selected=keyOf(e);for(const a of grid.children)a.classList.toggle('selected',(a as HTMLElement).dataset.entryId===selected);renderDetail(e);
     if(mode!=='inventory'||pending||e.key==='gold')return;
     const activate=firstClick&&event.detail===2;
     firstClick=event.detail===1;
     if(!activate)return;
     const current=resolve(quickRef(e));
     if(current&&(current.category!=='item'||canUseOrdinaryItem(current.key)))void use(current);
    };
    b.dataset.entryId=keyOf(e);
    if(e.key!=='gold'&&(mode!=='shop'||shopTab!=='buy'))attachDrag(b,e);
    return b;
   });
   cached={signature:cacheSig,icons};gridCache.set(cacheKey,cached);
  }
  cached.icons.forEach((b,i)=>{
   b.classList.toggle('selected',!picking&&b.dataset.entryId===selected);
   if(mode!=='shop')return;
   const checked=picking&&marks.has(keyOf(list[i]));
   b.classList.toggle('sale-checked',checked);b.classList.toggle('sale-locked',picking&&!eligible(list[i]));
   if(picking)b.setAttribute('aria-pressed',String(checked));else b.removeAttribute('aria-pressed');
  });
  const filtered=(mode==='inventory'||selling())&&(search.value.trim()!==''||rarity.value!=='all');
  if(list.length)grid.replaceChildren(...cached.icons);
  else grid.replaceChildren(node('p',filtered?'条件に合うアイテムがありません。':'この種類のアイテムはありません。'));
  grid.scrollTop=oldScroll;
  if(focused){
   const target=cached.icons.find(icon=>icon.dataset.entryId===focused)??cached.icons.find(icon=>icon.dataset.entryId===selected);
   target?.focus({preventScroll:true});
  }
  if(mode==='inventory'){
   const current=equipmentTotal(character()?.equipment);
   capacity.textContent='装備 '+current.toLocaleString()+' / '+CARRIED_EQUIPMENT_LIMIT;
   capacity.classList.toggle('at-limit',current>=CARRIED_EQUIPMENT_LIMIT);
  }
  renderDetail(list.find(e=>keyOf(e)===selected));
  if((import.meta as any).env.DEV)gs.game.canvas.dataset.inventoryRenderMs=String(performance.now()-renderStarted);
  requestAnimationFrame(()=>scrollSync.forEach(fn=>fn()));
 }
 function renderSale(){
  const available=visibleEntries().filter(eligible),chosen=available.filter(e=>marks.has(keyOf(e)));
  const total=chosen.reduce((sum,e)=>sum+priceOf(e),0);
  const add=(text:string,fn:()=>void,disabled=false)=>{
   const b=node('button',text);b.disabled=pending||disabled;b.onclick=fn;detail.append(b)
  };
  detail.append(node('h3',review?'売却の最終確認':'一括売却'),node('strong',chosen.length+'点　'+total.toLocaleString()+' G'));
  if(!review){
   detail.append(node('p','売る装備を選択してください。装備中の品は対象外です。絞り込みや並べ替えで選択は解除されます。'));
   add('表示中の対象をすべて選択',()=>{for(const e of available)marks.add(keyOf(e));renderInventory()},!available.length);
   add('選択を解除',()=>{marks.clear();renderInventory()},!chosen.length);
   add('売却内容を確認',()=>{review=true;renderDetail()},!chosen.length);
  }else{
   detail.append(node('p','売却すると元に戻せません。'));
   add('選び直す',()=>{review=false;renderDetail()});
   add(total.toLocaleString()+' Gで売却する',()=>{
    if(!review||pending||!chosen.length)return;
    const items=Object.fromEntries(chosen.map(e=>[keyOf(e),{slot:e.category,key:e.key,plus:e.instance?.plus??0}]));
    void run(async()=>{
     if(!review||!selling()||modal.hidden)throw Error('売却を中止しました。');
     await gs.action('sell_batch',{items,total});
     resetSale();say(chosen.length+'点を '+total.toLocaleString()+' Gで売却しました。');
    },()=>{review=false});
   },!chosen.length);
  }
  const summary=node('div');summary.className='sale-summary';
  for(const e of chosen){
   const row=node('div'),plus=e.instance?.plus??0;
   row.append(node('span',e.definition.name+(isEquipmentVariant(e.key)?' ★':'')+' ['+e.definition.grade+']'+(plus?' +'+plus:'')),node('b',priceOf(e)+' G'));summary.append(row);
  }
  detail.append(summary);requestAnimationFrame(()=>scrollSync.forEach(fn=>fn()));
 }
 function renderDetail(e=visibleEntries().find(e=>keyOf(e)===selected)){
  if(modal.hidden||mode==='gacha'||mode==='guide'||mode==='friends'||mode==='friendIcon'||mode==='guild'||mode==='map'||mode==='inspect')return;
  detailWrapper.querySelector('.town-detail-actions')?.remove();
  detail.replaceChildren();
  const current=e?keyOf(e):'';
  if(detail.dataset.entry!==current)detail.scrollTop=0;
  detail.dataset.entry=current;
  detail.classList.toggle('gear-info',!!e&&e.category!=='item'&&!(selling()&&picking));
  if(selling()&&picking){renderSale();return}if(!e){detail.append(node('p','左のアイテムを選択してください。'));return;}
  if(e.key==='gold'){const icon=makeIcon(e);icon.style.width='78px';icon.style.height='78px';detail.append(icon,node('h3','所持金'),node('p',`${e.count.toLocaleString()} G`),node('p','落とす金額を入力してください。町のほかのプレイヤーも拾えます。'));const control=createAmountControl('落とす金額',e.count,goldDraft,value=>goldDraft=value),amount=control.input;const drop=node('button','お金を落とす');drop.type='button';drop.disabled=pending||e.count<1;drop.onclick=()=>{const value=control.value();if(!Number.isSafeInteger(value)||value<1||value>e.count){say('1Gから所持金までの整数を入力してください。');return;}void run(async()=>{const before=new Set<string>((gs.packet.drops??[]).map((d:{id:string})=>d.id));await gs.action('drop_gold',{amount:value});gs.ignoreOwnDrops(before);say(`${value.toLocaleString()} Gを落としました。`);});};detail.append(control.root,drop);requestAnimationFrame(()=>scrollSync.forEach(fn=>fn()));return;}
  const heading=node('div');heading.className='town-detail-heading';const icon=makeIcon(e);icon.tabIndex=-1;icon.setAttribute('aria-hidden','true');icon.style.pointerEvents='none';const name=node('h3',`${e.definition.name}${e.key.startsWith('star_')?' ★':''}${e.definition.grade&&!e.definition.name.endsWith('['+e.definition.grade+']')?' ['+e.definition.grade+']':''}`);name.style.setProperty('--grade',e.definition.grade?'#'+gradeColor(e.definition.grade).toString(16).padStart(6,'0'):'#d4dfdf');heading.append(icon,name);detail.append(heading);
  const element=spiritEggElement(e.key);
  const w=WEAPON_DEFS.find(w=>w.key===baseKey(e.key));
  if(e.category==='item')detail.append(node('p',label[element?'spirit':e.category]));
  else {
   const text=node('div'),meta=node('div');
   meta.className='gear-meta';
   const kind=w?.key.startsWith('w_hammer_')?'ハンマー':w?({longsword:'片手剣',greatsword:'大剣',katana:'刀',dagger:'短剣',lance:'槍',bow:'弓',handgun:'銃',dual_sword:'二刀流',twin_daggers:'双短剣'})[w.weaponType]:label[e.category];
   meta.append(node('span',kind));
   if(e.definition.element)meta.append(node('span',ELEMENT_INFO[e.definition.element].name+'属性'));
   if(isEquipmentVariant(e.key))meta.append(node('em','★ 色違い'));
   if(e.equipped)meta.append(node('span','装備中'));
   name.textContent=e.definition.name;
   if(e.definition.grade&&!e.definition.name.endsWith('['+e.definition.grade+']'))name.append(node('small',' '+e.definition.grade));
   text.append(name,meta);heading.append(text);
  }
  if(mode==='inventory'&&e.category==='item')detail.append(node('p','所持 '+e.count.toLocaleString()+' / '+itemStackLimit(e.key).toLocaleString()));
  if(w){
   const baseMs=Math.round(baseAttackMs(w.weaponType)/(w.key==='w_wind_sss'?1.15:w.key==='w_forged_dual_sword_b'?1.02:1));
   const {chance,multiplier}=weaponCriticalStats(w.weaponType,e.instance?.passive,w.key);
   const row=node('div');row.className='gear-stats';
   function metric(title:string,value:string,unit=''){
    const cell=node('div'),number=node('b',value);
    if(unit)number.append(node('small',' '+unit));
    cell.append(node('span',title),number);row.append(cell);return cell;
   }
   metric('攻撃力',w.atkMin+'–'+w.atkMax);
   metric('攻撃速度',(1000/baseMs).toFixed(2),'回/秒');
   metric('会心率',String(chance),'%').title='通常攻撃の初撃のみ。追加効果を含む会心率です。';
   const sub=node('div');sub.className='gear-sub';
   sub.append(node('span','攻撃間隔 '+baseMs+' ms'),node('span','会心ダメージ '+multiplier+'倍'));
   detail.append(row,sub);
  }else detail.append(node('p',floorItemEffects[e.key]?masteryText(floorItemEffects[e.key]):e.definition.description.split('\n')[0]));
  if(isEquipmentVariant(e.key)){
   const hp=node('div','装備中の最大HP');hp.className='gear-hp';hp.append(node('b','+50'));detail.append(hp);
  }
  const match=setDetails(e.category,e.key,character()?.gear??{});
  if(match){
   const {set,missing}=match;
   const block=node('div');
   block.className='town-weapon-passive';
   block.style.setProperty('--passive-color',missing.length?'#a6c1d5':'#74edbc');
   block.append(node('strong',set.name+'セット　'+(3-missing.length)+'/3'+(missing.length?'':'　発動中')),
    node('p','最大HP +'+set.hp+'　防御力 +'+set.defence));
   if(missing.length)block.append(node('small','未装備　'+missing.map(s=>catalogByKey.get(equipmentCatalogKey(s,set[s]))?.name??label[s]).join('・')));
   detail.append(block);
  }
  if(w){
   const effect=(title:string,description:string,unique=false)=>{
    const section=node('div');section.className='gear-effect'+(unique?' gear-unique':'');
    section.append(node('strong',title),node('p',description));detail.append(section);
   };
   effect('通常攻撃',weaponTraits[w.weaponType]);
   if(e.instance?.master)effect('武器スキル',String(e.instance.master.draws?.length??0)+' / 5');
   if(w.passive)effect(w.passive.name,w.passive.description,true);
  }
  if(e.instance?.plus)detail.append(node('p','強化 +'+e.instance.plus+'　'+(w?'攻撃力':'防御力')+' +'+e.instance.plus));
  const passive=weaponPassiveDetails(e.instance?.passive);
  if(passive){
   const block=node('div'),title=node('strong',`${passive.rank} · ${passive.name} Lv.${passive.level}`);
   block.className='town-weapon-passive';block.style.setProperty('--passive-color',passive.color);
   const effect=node('p',passive.description);effect.className='town-weapon-passive-effect';block.append(title,effect);
   detail.append(block);
  }
  if(e.category==='item'&&e.definition.element)detail.append(node('p',`${ELEMENT_INFO[e.definition.element].name}属性`));
  const descriptionText=e.definition.description.split('\n').slice(1).filter(line=>!w?.passive||!line.startsWith(w.passive.name+'：')).join('\n');if(descriptionText)detail.append(node('p',descriptionText));
  if(e.category==='weapon'&&gs.player.weapon){const compare=node('p',`装備中：${gs.player.weapon.name}\n攻撃力 ${gs.player.weapon.atkMin}–${gs.player.weapon.atkMax}`);compare.className='comparison';detail.append(compare);}
  if(e.price!==undefined)detail.append(node('p',`価格 ${e.price} G`));
  const actions=node('div');actions.className='town-detail-actions';const button=(text:string,fn:()=>void,disabled=false)=>{const b=node('button',text);b.type='button';b.disabled=pending||disabled;if(text==='装備する')b.dataset.lessonEquip=e.key;b.onclick=fn;actions.append(b);return b;};
  if(mode==='shop'&&shopTab==='buy'){
   const consumableKey=e.category==='item'?e.definition.key:undefined;
   const capacityMessage=carriedCapacityMessage(character(),consumableKey);
   if(capacityMessage)detail.append(node('p',capacityMessage));
   button('購入',()=>void run(async()=>{
    const currentLimit=carriedCapacityMessage(character(),consumableKey);
    if(currentLimit)throw Error(currentLimit);
    await gs.action('buy',{key:e.definition.key});
    say(`${e.definition.name}を購入しました。`);
   }),!character()||(character()?.gold??0)<(e.price??0)||!!capacityMessage);
  }
  else if(mode==='shop'&&shopTab==='sell'){const sale=({D:10,C:25,B:50,A:100,S:200,SS:400,SSS:800} as Record<string,number>)[e.definition.grade??'D'];button(`売却 ${sale}G`,()=>void run(async()=>{await gs.action('sell_equipment',{slot:e.category,index:e.index,instanceId:e.instance?.id});say('売却しました。');}));}
  else {
   if(element)detail.append(node('p','所持中は自動発動。同じ卵の効果は重複しません。'));else button(e.key.startsWith('book_')?masteryText(character()?.gear.skillsOpen?'全開放中':canUseOrdinaryItem(e.key)?'読む':'習得済み'):e.category==='item'?'使用':e.equipped?'外す':'装備する',()=>void use(e),e.category==='item'&&!canUseOrdinaryItem(e.key));
   button('落とす',()=>void run(async()=>{const before=new Set<string>((gs.packet.drops??[]).map((d:{id:string})=>d.id));if(e.category==='item')await gs.action('drop_item',{kind:e.key});else await gs.action('drop_equipment',{slot:e.category,index:e.index,key:e.key,instanceId:e.instance?.id});gs.ignoreOwnDrops(before);say(`${e.definition.name}を落としました。`);})).classList.add('danger');
  }
  detailWrapper.append(actions);requestAnimationFrame(()=>scrollSync.forEach(fn=>fn()));
 }
 function updateGachaControls(){
  if(!gachaRollButton)return;
  const rolling=!!gacha?.running,c=character(),capacityMessage=carriedCapacityMessage(c);
  gachaRollButton.disabled=rolling||pending||(c?.gold??0)<1000||!!capacityMessage;
  gachaRollButton.textContent=rolling?'カプセルを開いています…':'ガチャを回す 1,000G';
  if(gachaNote)gachaNote.textContent=rolling||!capacityMessage?'演出中でも獲得した装備は保存されます。':capacityMessage;
  if(gachaSkip)gachaSkip.hidden=!rolling;
  closeButton.disabled=rolling;
 }
 function variantChime(volume:number){
  if(gs.cache.audio.exists('gacha_variant')){gs.sound.play('gacha_variant',{volume:volume*.45});return;}
  if(!('context' in gs.sound))return;
  const manager=gs.sound as Phaser.Sound.WebAudioSoundManager;
  const ctx=manager.context;
  if(ctx?.state!=='running'||!manager.destination)return;
  const start=ctx.currentTime;
  [523.25,659.26,783.99,1046.5,1318.51,1567.98].forEach((hz,i)=>{
   const tone=ctx.createOscillator(), gain=ctx.createGain(), at=start+i*.052;
   tone.frequency.value=hz;
   gain.gain.setValueAtTime(0,at);
   gain.gain.linearRampToValueAtTime(volume*.071,at+.009);
   gain.gain.exponentialRampToValueAtTime(.00001,at+.92);
   tone.connect(gain);gain.connect(manager.destination);
   tone.onended=()=>{tone.disconnect();gain.disconnect();};
   tone.start(at);tone.stop(at+.93);
  });
 }
 function renderGacha(){
  if(gacha){updateGachaControls();return;}
  tabs.replaceChildren();body.className='town-gacha-body';body.replaceChildren();gachaRattle=createGachaRattle(gs);gacha=createGachaPresentation(phase=>{gachaRattle?.phase(phase);const audio=gs.registry.get('onlineAudio');if(!audio?.seOn||gs.sound.mute||gs.game.config.audio.noAudio||new URLSearchParams(location.search).get('mute')==='1')return;if(phase==='variant'){if(audio.seVolume>0)variantChime(Math.min(1,audio.seVolume));return;}const key=phase==='drop'?'online_charia_drop':phase==='opening'?'online_charia_jingle':'';if(key&&gs.cache.audio.exists(key))gs.sound.play(key,{volume:Math.min(1,audio.seVolume)*.45});});
  const info=node('div');info.className='town-gacha-info';info.append(node('h3','運命をひらく、魔法のガチャ'),node('p','1回 1,000G\n武器・服・盾・手袋・靴・マントのいずれかを獲得します。\nD 35% / C 25% / B 18% / A 12% / S 6% / SS 3% / SSS 1%\n装備は1%の確率で色違いになります。'));
  gachaRollButton=node('button','ガチャを回す 1,000G');gachaRollButton.type='button';
  gachaRollButton.onclick=async()=>{if(pending||gs.requestBusy||gacha?.running)return;if(carriedCapacityMessage(character())){updateGachaControls();return;}const presentation=gacha!;gachaResult!.textContent='';const playing=presentation.play(async()=>{const before=new Set(entries().map(keyOf));await gs.action('gacha');const key=gs.packet.reward;reward=entries().find(e=>!before.has(keyOf(e))&&(baseKey(e.key)===baseKey(key??'')||e.definition.key===baseKey(key??'')));if(!reward)throw Error('所持品を更新して獲得アイテムを確認してください。');return{name:reward.definition.name+(isEquipmentVariant(reward.key)?' ★':''),grade:reward.definition.grade??'D',starred:isEquipmentVariant(reward.key),normalIconUrl:isEquipmentVariant(reward.key)?iconURL(reward.definition.textureKey):undefined,icon:makeIcon(reward)};});updateGachaControls();
   try{const result=await playing;if(result&&active){say(`${result.name}を獲得しました。`);gachaResult!.textContent=result.name+'を獲得！';}}
   catch(error){if(active)say((error as Error).message);}
   finally{if(active){signature='';refresh();updateGachaControls();}}
  };
  gachaSkip=node('button','演出をスキップ');gachaSkip.type='button';gachaSkip.className='gacha-skip';gachaSkip.onclick=()=>gacha?.skip();
  gachaNote=node('p');gachaNote.className='gacha-roll-note';gachaResult=node('p');gachaResult.className='gacha-result-label';gachaResult.setAttribute('role','status');info.append(gachaRollButton,gachaSkip,gachaResult,gachaNote);body.append(gacha.element,info);updateGachaControls();
 }
 function avatar(key?:string){
  const shell=node('span');shell.className='zero-friend-avatar';shell.setAttribute('aria-hidden','true');
  const item=key&&slots.map(slot=>definition(slot,key)).find(Boolean);
  const imageURL=item&&iconURL(key!.startsWith('star_')?'star_'+item.textureKey:item.textureKey);
  if(imageURL){const image=node('img');image.src=imageURL;image.alt='';shell.append(image);}
  else shell.innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 22c0-5 3-8 8-8s8 3 8 8z"/></svg>';
  return shell;
 }
 const friendsPanel=createFriendPanel({
  avatar,
  async request(name){let sent=false;await run(async()=>{await gs.action('friend_request',{name});sent=true;say('フレンド申請を送りました。');});if(sent)void loadFriendIcons();return sent;},
  change(action,id){void run(async()=>{await gs.action(action,{id});say(action==='friend_accept'?'フレンドになりました。':'登録・申請を解除しました。');void loadFriendIcons();});}
 });
 function renderFriends(){
  tabs.replaceChildren();body.className='town-friends-body';
  if(friendsPanel.root.parentElement!==body)body.replaceChildren(friendsPanel.root);
  friendsPanel.update(gs.packet.friends??[],iconData?.friends??{},pending);
 }
 async function loadFriendIcons(){
  const id=++iconRequest;
  try{
   if(gs.preview)return;
   const result=await friendIcons('list');
   if(!active||iconRequest!==id||result.characterId!==character()?.id)return;
   iconData=result;
   if(modal.hidden)return;
   if(mode==='friends')renderFriends();else if(mode==='friendIcon')renderFriendIcon();
  }catch(e){if(active&&!modal.hidden&&mode==='friendIcon'&&iconRequest===id)say((e as Error).message);}
 }
 function renderFriendIcon(){
  const picker=node('div');picker.className='zero-friend-picker';
  const add=(label:string,key:string|null)=>{
   const b=node('button');b.type='button';b.disabled=iconPending;
   b.setAttribute('aria-pressed',String((iconData?.selected??null)===key));
   b.append(avatar(key??undefined),node('span',label));b.onclick=()=>void saveFriendIcon(key);picker.append(b);
  };
  add('標準アイコン',null);
  const seen=new Set<string>();
  for(const entry of entries()){
   if(entry.category==='item'||seen.has(entry.key))continue;
   seen.add(entry.key);add(entry.definition.name+(entry.key.startsWith('star_')?' ★':''),entry.key);
  }
  body.replaceChildren(picker);
 }
 async function saveFriendIcon(key:string|null){
  const cid=character()?.id;if(!cid||iconPending)return;
  iconPending=true;++iconRequest;renderFriendIcon();
  try{
   const result=gs.preview?{characterId:cid,selected:key,friends:iconData?.friends??{}}:await friendIcons('save',key);
   if(!active||result.characterId!==character()?.id)return;
   iconData=result;if(mode==='friendIcon'&&!modal.hidden)say('アイコンを設定しました。');
  }catch(e){if(active&&mode==='friendIcon'&&!modal.hidden)say((e as Error).message);}
  finally{iconPending=false;if(active&&mode==='friendIcon'&&!modal.hidden)renderFriendIcon();}
 }
 function openFriendIcon(){
  if(!auxiliaryPanel('friendIcon','フレンドアイコン設定'))return;
  body.className='town-friends-body';
  footer.textContent='所持している装備から、フレンド欄に表示するアイコンを選べます。';
  renderFriendIcon();void loadFriendIcons();refresh();
 }
 const updateGrowth=growthButton(root,()=>{
  const c=character();
  if(!c||hud.overlayMode!=='none'||!auxiliaryPanel('growth','ステータス'))return;
  footer.textContent='レベルの上昇で最大HPが1増えます。振り直しは町で行えます。';
  refresh();
  mountGrowth(body,c,async (action,payload)=>{
   await gs.action(action,payload);const result=gs.packet;
   if(!result?.active?.growth||result.active.id!==c.id||JSON.stringify(result.active.growth)!==JSON.stringify(action==='growth_reset'?result.active.growth.map(()=>0):payload.points))throw Error('更新できませんでした。ステータスを再確認してください。');
   if(mode==='growth'&&!modal.hidden)close();
   gs.log(action==='growth_reset'?'ステータスを振り直しました。':'ステータスを更新しました。');
  });
 });
 function openForge(scroll?:'stone'|'shieldstone'){
  const fusion=!scroll;
  if(pending||!auxiliaryPanel('forge',fusion?'闇の鍛冶屋　◆　追加効果の合成':scroll==='stone'?'武器強化':'防具強化'))return;
  let base='',material='',locked=false;
  const pane=node('div');pane.className='forge-panel';body.append(pane);
  footer.textContent=fusion?'同じ追加効果の武器を1本消費します。素材の強化値は引き継がれません。':'巻物1枚で必ず＋1。';
  const id=(e:Entry)=>e.instance!.id;
  const level=(e:Entry)=>e.instance?.plus??0;
  const titleOf=(e:Entry)=>e.definition.name+' +'+level(e);
  function show(result='',kind=''){
   const list=entries().filter(e=>e.instance&&(scroll==='shieldstone'?e.category!=='weapon':e.category==='weapon'));
   const compatible=(a:Entry,b:Entry)=>id(a)!==id(b)&&!b.equipped&&!!a.instance?.passive&&a.instance.passive.code===b.instance?.passive?.code;
   const bases=list.filter(e=>fusion?(e.instance?.passive?.level??10)<10&&list.some(m=>compatible(e,m)):level(e)<(e.category==='weapon'?50:15));
   const chosen=bases.find(e=>id(e)===base);
   const donors=chosen&&fusion?list.filter(m=>compatible(chosen,m)):[];
   const donor=donors.find(e=>id(e)===material);
   const count=scroll?character()?.inventory[scroll]??0:0;
   pane.replaceChildren();
   const status=node('div',result||(fusion?'同じ追加効果を持つ武器を選択　／　最大 Lv.10':'所持スクロール　'+count+' 枚　／　強化上限 +'+(scroll==='stone'?50:15)));
   status.className='forge-result '+kind;status.setAttribute('role','status');pane.append(status);
   if(fusion){
    const forge=node('button',masteryText('武器スキル'));
    forge.onclick=()=>{if(!locked)open('skills');};status.append('　',forge);
   }
   const columns=node('div');columns.className='forge-columns';pane.append(columns);
   function column(label:string,items:Entry[],isDonor=false){
    const col=node('section');columns.append(col);col.append(node('h3',label));
    const box=node('div');col.append(box);
    if(!items.length)box.append(node('p',isDonor?'先にベースを選択してください。':'対象の装備がありません。'));
    for(const item of items){
     const row=node('button');row.type='button';row.className='forge-row';
     row.setAttribute('aria-pressed',String(id(item)===(isDonor?material:base)));
     const icon=makeIcon(item),art=node('span');art.className=icon.className;art.style.cssText=icon.style.cssText;art.append(...Array.from(icon.childNodes));
     const info=node('span',titleOf(item)+(item.equipped?'　装備中':''));
     const pass=weaponPassiveDetails(item.instance?.passive);
     const sub=node('small',pass?pass.name+' Lv.'+pass.level:'防御力 +'+level(item));
     if(pass)sub.style.color=pass.color;
     info.append(sub);row.append(art,info);
     row.onclick=()=>{if(locked)return;const pos=Array.from(columns.querySelectorAll('section>div')).map(v=>v.scrollTop);
      if(isDonor)material=id(item);else{base=id(item);material='';}show();
      pane.querySelectorAll('section>div').forEach((v,i)=>v.scrollTop=pos[i]??0);
     };box.append(row);
    }
   }
   column(fusion?'① ベースにする武器':'強化する装備',bases);
   if(fusion)column('② 消費する素材',donors,true);
   const preview=node('aside');columns.append(preview);
   const lv=chosen?(fusion?chosen.instance!.passive!.level:level(chosen)):0;
   const rate=100;
   if(chosen){
    const pass=chosen.instance?.passive;
    const icon=makeIcon(chosen);icon.tabIndex=-1;preview.append(icon,node('strong',titleOf(chosen)));
    preview.append(node('p',fusion?weaponPassiveDetails(pass)!.name+' Lv.'+lv+' → Lv.'+(lv+1):(scroll==='stone'?'攻撃力':'防御力')+' +'+lv+' → +'+(lv+1)));
    preview.append(node('b','成功率 '+rate+'%'));
    preview.append(node('p',fusion?(donor?'消滅する素材　'+titleOf(donor)+'（Lv.'+donor.instance!.passive!.level+'）':'素材を選択してください。'):'残り '+count+'枚'));
   }else preview.append(node('p','装備を選ぶと結果を確認できます。'));
   const go=node('button',fusion?'素材を消費して合成':'1枚使って強化');
   go.className='forge-go';preview.append(go);go.disabled=!chosen||(fusion?!donor:!count);
   go.onclick=async()=>{
    if(locked||!chosen)return;
    zeroCue(gs,'forge',.82);
    locked=true;go.disabled=true;pane.classList.add('forging');status.textContent=fusion?'魔力を融合中…':'鍛錬中…';
    try{
     await Promise.all([gs.action(fusion?'weapon_fuse':'forge_scroll',{slot:chosen.category,instanceId:base,donorId:material,level:lv,count}),new Promise(resolve=>setTimeout(resolve,750))]);
     const after=entries().find(e=>e.instance?.id===base);
     if(!after||!after.instance)throw Error('結果を確認できません。所持品を開き直してください。');
     const next=fusion?after.instance.passive!.level:level(after);
     if(fusion?next!==lv+1:(character()?.inventory[scroll!]??0)!==count-1)throw Error('更新を確認できません。所持品をご確認ください。');
     material='';
     if(!pane.isConnected)return;
     const ok=next>lv;
     const m=after.instance.master,draw=!fusion&&ok&&next%10===0&&m?.draws?.[next/10-1];
     const levelNow=draw&&m?.family?character()?.gear.weaponSkills?.[m.family+'/'+draw]:0;
     const learned=draw&&m?.family?'　✦ '+describeSkill(m.family,draw)[0]+' Lv.'+levelNow:'';
     zeroCue(gs,ok?'success':'fail',.88);
     show((ok?fusion?'合成成功　':'強化成功　':'強化失敗　')+after.definition.name+'　'+(fusion?'Lv.':'+')+lv+' → '+(fusion?'Lv.':'+')+next+learned,ok?'win':'loss');
    }catch(err){if(pane.isConnected)show((err as Error).message,'loss');}
    finally{locked=false;pane.classList.remove('forging');}
   };
  }
  show();refresh();
 }
 function auxiliaryPanel(next:'map'|'inspect'|'friendIcon'|'forge'|'growth',heading:string){if(gacha?.running)return false;cancelDrag?.();clearGacha();clearMap();pauseGameInput();mode=next;notice='';hud.overlay?.setVisible(false);hud.overlayMode='townInventory';gs.stopClickPath?.();gs.clearMoveInput?.();modal.hidden=false;modal.dataset.mode=mode;title.textContent=heading;modal.setAttribute('aria-label',heading);tabs.replaceChildren();tabMode='';body.className='town-aux-body';body.replaceChildren();closeButton.focus();return true;}
 let mapView: ReturnType<typeof mountExplorationMap> | undefined;
 function clearMap(){mapView?.destroy();mapView=undefined;}
 function openMap(){
  if(!auxiliaryPanel('map','マップ・味方の位置'))return;
  mapView=mountExplorationMap(body,{
   mobile:IS_MOBILE,
   setHint:message=>{notice='';footer.textContent=message;},
   sharePin:point=>{
    const current=mapView;
    void run(async()=>{
     if(mapView!==current)return;
     await gs.action('map_pin',{scope:'room',...point});
     if(mapView===current)say('ピンを共有しました（30秒間）');
    });
   },
  });
  refresh();
 }
 function makeSkillSocket(key:string,kind:string,label:string,onUse?:()=>void){
  const button=node('button'),art=node('span'),status=node('strong');
  button.type='button';button.className='town-skill-socket';button.dataset.skillSocket=kind;
  button.setAttribute('aria-keyshortcuts',key);
  art.className='town-skill-glyph';art.setAttribute('aria-hidden','true');
  button.append(node('small',label),node('kbd',key),art,status);
  button.onclick=onUse??null;
  skillDock.append(button);
  return {button,art,status};
 }
 const weaponSocket=makeSkillSocket('Q','weapon','Q',()=>gs.castWeaponSkill());
 const emptySockets=['E','R'].map(key=>makeSkillSocket(key,'empty',key));
 const masterSockets=sockets.map((k,i)=>makeSkillSocket(k,k,k,()=>gs.castMaster(i)));
 const panelSocket=makeSkillSocket('F','panel','F',()=>{
  const c=character();gs.usePanelSkill(readPanelSkill(c?.id,c?.level,c?.gear.skillsOpen));
 });
 type SkillSocket=ReturnType<typeof makeSkillSocket>;
 function setSkillStatus(socket:SkillSocket,ready:boolean,charge:number,status:string,label:string,tip:string){
  socket.button.dataset.ready=String(ready);
  socket.button.setAttribute('aria-disabled',String(!ready));
  socket.button.setAttribute('aria-label',label);
  socket.button.style.setProperty('--skill-charge',`${Math.max(0,Math.min(1,charge))*100}%`);
  if(socket.status.textContent!==status){
   socket.status.textContent=status;
   socket.status.classList.toggle('long-call',status.length>=9);
  }
  attachFloorTooltip(socket.button,tip,floorTooltip);
 }
 for(const socket of emptySockets){socket.art.textContent='–';socket.button.disabled=true;socket.status.textContent=masteryText('空き');}


 let lastWeapon='',lastPanel='';
 function renderSkillDock(){
  const c=character(),type=gs.player.weapon?.weaponType as Parameters<typeof weaponSkill>[0],weapon=weaponSkill(type);
  const remaining=gs.skillStepsRemaining??0,inDungeon=!!gs.inDungeon,inHouse=!!gs.inHouse,armed=!!gs.skillArmed;
  const held=wielded(c);
  const master=!!held&&!gs.lessonView;


  for(const [i,s] of [...masterSockets,panelSocket].entries()){
   const armedState=String(gs.aim?.slot===i);
   if(s.button.dataset.armed!==armedState)s.button.dataset.armed=armedState;
  }
  skillDock.classList.toggle('master-bar',master);
  for(const socket of [weaponSocket,...emptySockets])socket.button.hidden=master;

  for(const [i,socket] of masterSockets.entries()){
   socket.button.hidden=!master;
   if(!master||!held)continue;
   const {k,locked,name,family,desc,variant}=slotInfo(held,i,c?.gear.learnedSkills,c?.gear.weaponSkills,c?.gear.skillsOpen);
   const sec=Math.max(0,Math.ceil(((c?.masteryReady?.[k]??0)-railNow(gs))/1000),k==='base'?remaining:0);
   const label=locked?masteryText('空き'):sec?sec+'s':k==='heal'&&getLanguage()!=='ja'?masteryText('ヒール'):name;
   const tip=locked?masteryText('空き'):name+' · '+desc;
   if(socket.button.dataset.master!==label+tip+inDungeon+family+k){
    socket.button.dataset.master=label+tip+inDungeon+family+k;
    socket.art.replaceChildren(skillPortrait(k,family,locked,locked,variant));
    setSkillStatus(socket,!locked&&!sec&&(inDungeon||k==='base'),locked||sec?0:1,label,sockets[i]+' '+tip,tip);
   }
  }
  const baseFamily=gs.player.weapon?.key?.includes('w_hammer_')?'hammer':type;
  const weaponSignature=`${getLanguage()}:${baseFamily}:${remaining}:${inHouse}:${armed}`;
  if(lastWeapon!==weaponSignature){
   lastWeapon=weaponSignature;
   const wp=weaponSocket.button;
   const [name,description]=weapon&&baseFamily?describeSkill(baseFamily,'base'):[];
   if(wp.dataset.weaponType!==String(baseFamily)){
    wp.dataset.weaponType=String(baseFamily);
    if(baseFamily)weaponSocket.art.replaceChildren(skillPortrait('base',baseFamily));
    else weaponSocket.art.textContent='–';
   }
   const current=inHouse?'建物内では使えません':remaining?`あと ${remaining} 秒で使用可能`:'';
   wp.dataset.armed=String(armed&&gs.aim?.slot===0);
   setSkillStatus(weaponSocket,!!weapon&&!inHouse&&remaining===0,weapon?1-remaining/Math.ceil(weapon.chargeSteps/5):0,
    remaining?`${remaining}s`:name??'空き',`Q 武器 · ${name??'未装備'}`,
    ['Q · 武器',name,description,current].filter(Boolean).join('\n'));
  }
  const kind=readPanelSkill(c?.id,c?.level,c?.gear.skillsOpen),option=PANEL_SKILL_OPTIONS[kind];
  const remainingMs=Math.max(0,(c?.panelSkillReadyAt??0)-railNow(gs));
  const progressStep=250,wait=Math.ceil(remainingMs/progressStep)*progressStep;
  const panelSignature=`${kind}:${wait}:${inDungeon}`;
  if(lastPanel!==panelSignature){
   lastPanel=panelSignature;
   if(panelSocket.button.dataset.panelKind!==kind){
    panelSocket.button.dataset.panelKind=kind;panelSocket.art.replaceChildren(panelSkillIcon(kind));
   }
   const seconds=Math.ceil(wait/1000),available=inDungeon?(seconds?`あと ${seconds} 秒で使用可能`:'設置できます'):'ダンジョン内で使用可能';
   setSkillStatus(panelSocket,inDungeon&&wait===0,1-wait/PANEL_SKILL_COOLDOWN_MS,
    seconds?`${seconds}秒`:panelSkillNames[kind],`F パネルスキル · ${option.name} · ${available}`,
    [`F · ${option.name}`,option.description,panelSkillUsage,panelSkillCooldown,available].join('\n'));
  }
 }
 let skillTab:'weapon'|'common'|'panel'='weapon';
 function renderSkills(){
  tabs.replaceChildren();tabMode='';body.className='town-aux-body town-skill-settings';body.replaceChildren();
  const c=character(),level=c?.level??1;
  for(const [key,label] of [['weapon','武器スキル'],['common','共通スキル'],['panel','パネルスキル']] as const){
   const tab=node('button',masteryText(label));tab.type='button';tab.dataset.skillTab=key;
   tab.setAttribute('aria-pressed',String(skillTab===key));
   tab.onclick=()=>{skillTab=key;renderSkills();body.scrollTop=0;};tabs.append(tab);
  }
  footer.textContent=masteryText(skillTab==='panel'?'選んだパネルを F キーかスキル欄から設置できます。':c?.location==='town'?'キーを選んでセット。武器ごとに保存されます。':'町でスキルを変更できます。');
  if(skillTab!=='panel'){
   if(c)body.append(masteryPanel(c,p=>void run(()=>gs.action('mastery',p)),skillTab));
   return;
  }
  const open=c?.gear.skillsOpen===true;
  const equipped=readPanelSkill(c?.id,level,open);
  const header=node('div');header.className='town-panel-skill-header';
  header.append(node('h3','F　パネルスキル'),node('p',panelSkillUsage+' '+panelSkillCooldown+'。'));
  body.append(header);
  for(const kind of PANEL_SKILL_KINDS){
   const option=PANEL_SKILL_OPTIONS[kind],row=node('section'),info=node('div');
   row.className='town-skill-option town-panel-skill-option';
   info.append(node('h3',option.name),node('p',option.description));
   const chosen=equipped===kind;
   const locked=!open&&level<option.level;
   const b=node('button',locked?`Lv.${option.level}で解放`:chosen?'選択中':'選択する');
   b.type='button';b.disabled=locked;b.dataset.panelChoice=kind;
   b.setAttribute('aria-pressed',String(chosen));
   b.setAttribute('aria-label',`${option.name} · ${b.textContent}`);
   b.onclick=()=>{
    if(chosen||!c||!savePanelSkill(c.id,level,kind,open))return;
    say(`${option.name}をFに設定しました。`);refresh();
    body.querySelector<HTMLButtonElement>(`[data-panel-choice="${kind}"]`)?.focus();
   };
   row.append(panelSkillIcon(kind),info,b);body.append(row);
  }
 }
 function renderGuild(){tabs.replaceChildren();tabMode='';renderGuildPanel(body,gs.packet.guild,gs.packet.guildRequests??[],guildDraft,pending,(action,payload)=>{void run(async()=>{const wasLeader=gs.packet.guild?.isLeader;if(action==='crest_set'){
   const result=await crestCall(action,payload);
   if(gs.packet.guild?.id===payload?.guild)gs.packet.guild.crest=result.crest;
  }else await gs.action(action,payload??{});
  delete guildDraft.upload;guildDraft.confirm='';guildDraft.flag=undefined;const messages:Record<string,string>={guild_create:'クランを作成しました。',guild_request_join:'加入申請を送りました。',guild_invite:'クランへ招待しました。',guild_accept:'加入を承認しました。',guild_decline:'招待・申請を取り消しました。',guild_leave:wasLeader?'クランを解散しました。':'クランを脱退しました。',guild_kick:'メンバーを除名しました。',guild_transfer:'クランマスターを引き継ぎました。'};say(messages[action]??'クラン情報を更新しました。');});},renderGuild);}
 function renderInspection(){const info=inspected;if(!info||modal.hidden)return;tabs.replaceChildren();tabMode='';body.className='town-aux-body';body.replaceChildren();
  const relation=info.friend&&gs.packet.friends?.find((f:any)=>f.id===info.friend!.id);if(relation)info.friend=relation;
  const ownGuild=gs.packet.guild;if(ownGuild?.members.some((member:any)=>member.id===info.characterId))info.guild={id:ownGuild.id,name:ownGuild.name,crest:ownGuild.crest};else if(ownGuild&&info.guild?.id===ownGuild.id)info.guild=null;
  const request=gs.packet.guildRequests?.find((r:any)=>(ownGuild&&r.guildId===ownGuild.id&&r.characterId===info.characterId)||(!ownGuild&&r.guildId===info.guild?.id&&r.characterId===character()?.id));info.guildRequest=request?{id:request.id,kind:request.kind,incoming:request.incoming}:null;
  const summary=node('div');summary.className='town-inspection-summary';summary.append(node('strong',info.name),node('span',`体力 ${info.hp}`),node('span',info.guild?`クラン：${info.guild.name}`:'クラン：未所属'));
  if(info.guild?.crest){
   const icon=node('img');icon.width=icon.height=36;icon.alt='クラン旗';showCrest(icon,info.guild.crest);
   summary.append(icon,reportCrest(info.guild.crest));
  }
  body.append(summary);
  const actions=node('div');actions.className='town-inspect-actions';for(const entry of gs.inDungeon?[]:inspectionActions(info,gs.packet.guild)){const b=node('button',entry.label);b.type='button';b.disabled=pending||!!entry.disabled;b.onclick=()=>{if(!entry.action)return;void run(async()=>{await gs.action(entry.action!,entry.payload??{});if(gs.packet.inspection?.characterId===inspected?.characterId)inspected=gs.packet.inspection;say(entry.action==='friend_request_character'?'フレンド申請を送りました。':entry.action==='guild_invite'?'クランへ招待しました。':entry.action==='guild_request_join'?'クラン加入申請を送りました。':'申請を承認しました。');});};actions.append(b);}body.append(actions);
  const cards=node('div');cards.className='town-inspect-grid';for(const slot of slots){const item=info.equipment.find((e:any)=>e.slot===slot),card=node('section');card.className='town-inspect-card';card.append(node('h3',label[slot]));const def=item?.key&&definition(slot,item.key);if(item&&def){const entry:Entry={key:item.key,category:slot,index:0,count:1,equipped:true,definition:def};const icon=makeIcon(entry);icon.disabled=true;card.append(icon,node('strong',def.name+(item.key.startsWith('star_')?' ★ 色違い':'')),node('p',def.summary??''),node('p',def.description));if(isEquipmentVariant(item.key))card.append(node('p','装備中の最大HP +50'));}else card.append(node('p','未装備'));cards.append(card);}body.append(cards);
 }
 async function inspectPlayer(id:string,fromRoster=false){if((gs.inDungeon&&!fromRoster)||gs.inHouse||id===gs.packet.active?.id||gacha?.running||gs.requestBusy||pending)return;try{await gs.action(fromRoster?'room_inspect':'inspect_player',{character_id:id});const info=gs.packet.inspection;if((gs.inDungeon&&!fromRoster)||gs.inHouse||!info||!auxiliaryPanel('inspect',`${info.name} · ステータス・装備`))return;inspected=info;renderInspection();footer.textContent=fromRoster?'同じ部屋の冒険者の装備です。':'近くの冒険者の装備を確認し、フレンド・クランの申請ができます。';refresh();}catch(e){gs.log((e as Error).message);}}

 function clearGacha(){gachaRattle?.destroy();gachaRattle=undefined;gacha?.dispose();gacha=undefined;gachaRollButton=undefined;gachaSkip=undefined;gachaResult=undefined;gachaNote=undefined;closeButton.disabled=false;}
 function renderGuide(){tabs.replaceChildren();body.className='town-guide';body.replaceChildren(node('p','案内人リーフ「ようこそ、'+townName()+'へ。\n商人ミラから買い物や装備の修理ができます。\n東のガチャ機では、新しい装備が手に入ります。\nNPCや機械の近くで、右クリックしてみてください。」'));}
 function open(next:'inventory'|'shop'|'gacha'|'friends'|'guild'|'skills',filter?:string){
  if(next==='shop'||next==='gacha'){const npc=TOWN_INTERACTIONS.find(n=>n.id===(next==='shop'?'merchant':'gacha'))!;if(!canInteract(gs.player,npc)){gs.log('町の設備に近づいて右クリックしてください。');return;}}
  if(gacha?.running)return;cue(gs,'panel');cancelDrag?.();clearGacha();clearMap();pauseGameInput();mode=next;category=filter??'all';selected='';notice='';resetSale();modal.classList.remove('selling','picking');if(next==='shop'||next==='inventory'){search.value='';rarity.value='all';sellSlot.value='all';}hud.overlay?.setVisible(false);hud.overlayMode='townInventory';gs.destination=undefined;gs.clearMoveInput?.();modal.hidden=false;modal.dataset.mode=mode;title.textContent=next==='inventory'?'所持品':next==='shop'?'商人ミラ · 取引と修理':next==='friends'?'フレンド':next==='skills'?'スキル':next==='guild'?'クラン':'魔法のガチャ';modal.setAttribute('aria-label',title.textContent);body.className='town-inventory-body';body.replaceChildren(gridWrapper,detailWrapper);footer.textContent=next==='inventory'?'アイテムを選択して詳細を確認。下の枠にドラッグすると登録できます。':next==='friends'?'キャラクター名から申請できます。相手の承認でフレンドになります。':'町の所持金で利用できます。';if(next==='gacha')renderGacha();else if(next==='friends'){renderFriends();void loadFriendIcons();}else if(next==='skills'){skillTab='weapon';footer.textContent='選んだパネルを F キーかスキル欄から設置できます。';renderSkills();}else if(next==='guild'){
   if(!guildDraft.expandedFlags)void crestSupport().then(ok=>{
    if(ok){guildDraft.expandedFlags=true;if(active&&mode==='guild'&&!modal.hidden)renderGuild()}
   });
   delete guildDraft.upload;guildDraft.confirm='';guildDraft.flag=undefined;footer.textContent='招待・加入申請を承認して仲間を増やせます。';renderGuild();}else renderInventory();refresh();closeButton.focus();
 }
 function openGuide(){if(gacha?.running)return;cancelDrag?.();clearGacha();clearMap();pauseGameInput();mode='guide';hud.overlayMode='townInventory';modal.hidden=false;modal.dataset.mode=mode;title.textContent='案内人リーフ';renderGuide();refresh();}
 function close(){if(gacha?.running){gacha.skip();return;}cancelDrag?.();clearGacha();clearMap();resetSale();modal.hidden=true;resumeGameInput();if(hud.overlayMode==='townInventory')hud.overlayMode='none';gs.clearMoveInput?.();gs.game.canvas.tabIndex=0;gs.game.canvas.focus();refresh();}
 let previousInputs:unknown[]=[];
 function refresh(){if(!active)return;updateGrowth(character(),hud.overlayMode!=='none'||!!gs.deathPlaying||!!gs.bossCinematicActive||character()?.location==='warehouse');friendSetting.hidden=modal.hidden||mode!=='friends';boardUI?.refresh();warehouseUI?.refresh();if(character()?.location==='warehouse'){cancelDrag?.();clearMap();modal.hidden=true;placeInventoryControls(false);pauseGameInput();hud.overlayMode='townWarehouse';quick.hidden=true;skillDock.hidden=true;neck.hidden=boots.hidden=gloves.hidden=setLinks.hidden=true;shine.style.display='none';return;}if(hud.overlayMode==='townWarehouse'){resumeGameInput();hud.overlayMode='none';signature='';gs.clearMoveInput?.();}const inventoryOpen=!modal.hidden&&mode==='inventory',overlay=hud.overlayMode;placeInventoryControls(inventoryOpen);root.classList.toggle('emote-shortcuts',overlay==='emotes');quick.hidden=!(overlay==='none'||inventoryOpen||overlay==='emotes');skillDock.hidden=overlay!=='none';if(!skillDock.hidden)renderSkillDock();neck.hidden=boots.hidden=gloves.hidden=setLinks.hidden=overlay!=='none';shine.style.display=overlay==='none'?'':'none';if(cancelDrag)return;const c=character();
  if(!modal.hidden&&(mode==='growth'||mode==='forge')){gold.textContent='所持金 '+(c?.gold??0).toLocaleString()+' G';return;}
  if(!modal.hidden&&mode==='map'){
   gold.textContent=`所持金 ${(c?.gold??0).toLocaleString()} G`;
   markPreviewMap(gs);
   mapView?.update(gs.packet,gs.player);
   return;
  }
  const inputs=modal.hidden?[c?.id,c?.gear,c?.quickSlots,c?.inventory,c?.instances,c?.equipment]:mode==='friends'?[mode,gs.packet.friends]:mode==='friendIcon'?[mode,c?.id,c?.equipment]:mode==='skills'?[mode,getLanguage(),c?.id,c?.level,c?.gear,c?.inventory,c?.instances?.weapon,readPanelSkill(c?.id,c?.level,c?.gear.skillsOpen)]:mode==='guild'?[mode,c?.id,gs.packet.guild,gs.packet.guildRequests]:mode==='inspect'?[mode,c?.id,gs.packet.guild,gs.packet.friends,gs.packet.guildRequests,inspected]:[c?.id,c?.gear,c?.quickSlots,c?.inventory,c?.instances,c?.equipment,c?.gold,gs.packet.shopCatalog,gs.packet.friends];
  if((modal.hidden||mode==='friends'||mode==='friendIcon')&&signature&&inputs.length===previousInputs.length&&inputs.every((value,i)=>Object.is(value,previousInputs[i])))return;
  const next=JSON.stringify(inputs);
  if(!modal.hidden)gold.textContent=`所持金 ${(c?.gold??0).toLocaleString()} G`;if(next===signature){previousInputs=inputs;return;}if(!modal.hidden&&modal.contains(document.activeElement)&&(document.activeElement instanceof HTMLInputElement&&document.activeElement!==search||document.activeElement instanceof HTMLTextAreaElement))return;previousInputs=inputs;signature=next;if(modal.hidden||mode==='inventory'){renderQuick();renderNeck();}if(!modal.hidden){if(mode==='gacha')renderGacha();else if(mode==='friends')renderFriends();else if(mode==='friendIcon')renderFriendIcon();else if(mode==='guild')renderGuild();else if(mode==='skills')renderSkills();else if(mode==='inspect')renderInspection();else if(mode!=='guide')renderInventory();}if(notice)footer.textContent=notice;}
 const onKey=(e:KeyboardEvent)=>{if(e.repeat||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)return;if(e.key==='Escape'&&boardUI.visible){e.preventDefault();boardUI.close();return;}if(e.key==='Escape'&&character()?.location==='warehouse'){e.preventDefault();void warehouseUI.exit();return;}if(e.key==='Escape'&&!modal.hidden){e.preventDefault();close();return;}if((hud.overlayMode==='none'||!modal.hidden&&mode==='inventory')&&/^Digit\d$/.test(e.code)){const digit=Number(e.code.slice(-1)),i=(digit===0?9:digit-1)+(e.shiftKey?10:0),entry=resolve(character()?.quickSlots?.[i]);if(entry&&quickIndices.includes(i)){e.preventDefault();void use(entry,true);}}};window.addEventListener('keydown',onKey);
 root.addEventListener('keydown',e=>{if(!modal.hidden||/^Digit\d$/.test(e.code)||e.key==='Escape'){onKey(e);e.stopPropagation();}});root.addEventListener('pointerdown',e=>e.stopPropagation());root.addEventListener('contextmenu',e=>e.preventDefault());
 skillLayer.addEventListener('pointerdown',e=>e.stopPropagation());skillLayer.addEventListener('contextmenu',e=>e.preventDefault());
 const boardUI=mountAdventureBoard(root,gs,()=>{clearMap();modal.hidden=true;pauseGameInput();hud.overlayMode='adventureBoard';quick.hidden=true;skillDock.hidden=true;neck.hidden=boots.hidden=gloves.hidden=setLinks.hidden=true;shine.style.display='none';gs.destination=undefined;},()=>{resumeGameInput();hud.overlayMode='none';refresh();},refresh);
 const warehouseUI=mountWarehouseUI(root,gs,entries,makeIcon,refresh);
 window.addEventListener('chari-language-changed',refresh);
 const textureAdded=(key:string)=>{if(!iconKeys.has(key))return;urls.delete(key);gridCache.clear();if(textureRefresh)return;textureRefresh=requestAnimationFrame(()=>{textureRefresh=0;signature='';refresh();});};hud.textures.on('addtexture',textureAdded);refresh();
 return {pickupItem,attachEmote(button:HTMLButtonElement,id:string,onTap:()=>void,onRegistered:(text:string)=>void){const entry=emoteEntry(id);if(entry)attachDrag(button,entry,undefined,onTap,onRegistered);},cancelExternalDrag(){cancelDrag?.();},openForge,openFriendIcon,openMap,inspectPlayer,openBoard(){if(!gacha?.running)boardUI.open();},open,openGuide,close,refresh,destroy(){floorTooltip.remove();active=false;cancelAnimationFrame(textureRefresh);boardUI.destroy();warehouseUI.destroy();cancelDrag?.();clearGacha();clearMap();resize.disconnect();window.removeEventListener('resize',fit);window.removeEventListener('scroll',fit);window.removeEventListener('keydown',onKey);window.removeEventListener('chari-language-changed',refresh);hud.textures.off('addtexture',textureAdded);root.remove();skillLayer.remove();}};
}
