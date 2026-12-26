import {movementPadSetting} from '../movementPad';
import {dedicated} from './gameSocket';
import {MAX_DUNGEON_FLOOR} from './adventure/deepThemes';
import {Audio} from '../audio/manager';
import {GAME_W,GAME_H,IS_MOBILE} from '../layout';
import {MONSTER_DEFS,ELEMENT_INFO,monsterElement} from '../data';
import {difficultyEnemy} from '../difficulty';
import {ITEM_CATALOG} from '../itemCatalog';
import {equipmentIconTexture,equipmentIconFlipX} from '../artRefresh';
import {requestEquipmentArt} from '../lazyEquipmentArt';
import {getLanguage,setLanguage,LANGUAGES,LANGUAGE_NAMES,translate} from '../i18n';
import {carriedEggs,getSpiritEgg,SPIRIT_EGGS,SPIRIT_ELEMENTS,SPIRIT_EGG_DROP_PERCENT} from './spiritEggs';
import {spiritDamageEffects,spiritEggImage,spiritEggPicture} from './spiritEggUI';
import {WEAPON_PASSIVES,weaponPassiveDetails} from './weaponPassives';
import {onlineEquipmentDescription} from './equipmentDefence';
import './redesignedModals.css';
import {skillCatalog} from './mastery';
import {skillPortrait} from './skillPortrait';
import {superCatalog} from './superCatalog';

const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text='',className='')=>{const e=document.createElement(tag);e.textContent=text;e.className=className;return e;};
export function mountRedesignedModals(h:any){
 const host=el('div','','redesigned-host'+(IS_MOBILE?' mobile':''));host.hidden=true;document.body.append(host);
 let mode:'settings'|'codex'|'equipmentcatalog'|'spiritcatalog'|'super'|'superEggs'|'superWeapons'|'superSkills'|'itemcatalog'='settings',panel:HTMLElement|undefined,previousFocus:HTMLElement|null=null;
 let page=0,selected='',filter='all',renderedArt=new Map<string,string>(),pending=false,active=true;
 let inputState:{hud:boolean;town:boolean;hudKeys:boolean;townKeys:boolean}|undefined;
 function pause(){if(inputState)return;inputState={hud:h.input.enabled,town:h.gs.input.enabled,hudKeys:h.input.keyboard?.enabled??false,townKeys:h.gs.input.keyboard?.enabled??false};h.input.enabled=false;h.gs.input.enabled=false;if(h.input.keyboard)h.input.keyboard.enabled=false;if(h.gs.input.keyboard)h.gs.input.keyboard.enabled=false;}
 function resume(){if(!inputState)return;h.input.enabled=inputState.hud;h.gs.input.enabled=inputState.town;for(const [input,key]of [[h.input,'hudKeys'],[h.gs.input,'townKeys']]as const)if(input.keyboard){input.keyboard.resetKeys();input.keyboard.enabled=inputState[key];}inputState=undefined;}
 const fit=()=>{const r=h.game.canvas.getBoundingClientRect();host.style.cssText=`left:${r.left}px;top:${r.top}px;width:${GAME_W}px;height:${GAME_H}px;transform:scale(${r.width/GAME_W},${r.height/GAME_H})`;};
 const resize=new ResizeObserver(fit);resize.observe(h.game.canvas);window.addEventListener('resize',fit);fit();
 function close(){resume();host.hidden=true;panel?.remove();panel=undefined;h.overlayMode='none';h.gs.clearMoveInput?.();h.townUI?.refresh();if(previousFocus?.isConnected)previousFocus.focus();else h.game.canvas.focus();}
 function button(label:string,run:()=>void,cls=''){const b=el('button',translate(label),cls);b.type='button';b.onclick=()=>{void Audio.playSe('click');run();};return b;}
 function shell(title:string){panel?.remove();panel=el('section','','zero-window redesigned-window');panel.role='dialog';panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',title);panel.dataset.mode=mode;const header=el('header'),heading=el('h2',translate(title)),exit=button('×',close,'redesign-close');exit.setAttribute('aria-label','閉じる');header.append(heading,exit);panel.append(header);host.append(panel);return panel;}
 function open(next:typeof mode){if(pending)return;pause();previousFocus=document.activeElement as HTMLElement;h.gs.stopClickPath?.();h.gs.clearMoveInput?.();h.overlay?.setVisible(false);mode=next;page=0;selected='';filter='all';host.hidden=false;h.overlayMode=next==='settings'||next==='super'||next==='superEggs'||next==='itemcatalog'?'modernSettings':'modernCodex';h.townUI?.refresh();render();panel?.querySelector<HTMLButtonElement>('button')?.focus();}
 function section(title:string){const box=el('section','','redesign-section');box.append(el('h3',translate(title)));return box;}
 function settings(){
  const box=shell('設定'),body=el('div','','redesign-settings-body'),sound=section('音声'),language=section('言語');
  const profile=section('プロフィール');
  profile.classList.add('redesign-profile');
  const profileAction=el('div','','redesign-profile-action');
  profileAction.append(el('p',translate('所持している装備から、フレンド欄に表示するアイコンを選べます。')),
   button('フレンドアイコンを変更',()=>{close();h.townUI?.openFriendIcon();},'accent'));
  profile.append(profileAction);
  for(const [kind,label]of [['bgm','音楽'],['se','効果音']]as const){
   const row=el('div','','redesign-volume'),title=el('span',translate(label)),toggle=button('',()=>{}),minus=button('−',()=>{}),plus=button('＋',()=>{}),slider=el('input'),value=el('output');slider.type='range';slider.min='0';slider.max='1';slider.step='.05';slider.setAttribute('aria-label',label+'音量');toggle.setAttribute('aria-label',label+'の切り替え');minus.setAttribute('aria-label',label+'音量を下げる');plus.setAttribute('aria-label',label+'音量を上げる');
   const sync=()=>{const volume=kind==='bgm'?Audio.bgmVolume:Audio.seVolume,on=kind==='bgm'?Audio.bgmOn:Audio.seOn;slider.value=String(volume);value.textContent=Math.round(volume*100)+'%';slider.style.setProperty('--fill',value.textContent);toggle.textContent=on?'入':'切';toggle.setAttribute('aria-pressed',String(on));};
   const set=(v:number)=>{if(kind==='bgm')Audio.setBgmVolume(v);else Audio.setSeVolume(v);sync();};slider.oninput=()=>set(Number(slider.value));minus.onclick=()=>set(Number(slider.value)-.05);plus.onclick=()=>set(Number(slider.value)+.05);toggle.onclick=()=>{kind==='bgm'?Audio.toggleBgm():Audio.toggleSe();sync();};sync();row.append(title,toggle,minus,slider,value,plus);sound.append(row);
  }
  const choices=el('div','','redesign-languages');for(const id of LANGUAGES){const b=button(LANGUAGE_NAMES[id],()=>{setLanguage(id);settings();});b.setAttribute('aria-pressed',String(getLanguage()===id));choices.append(b);}language.append(choices);
  const controls=section('移動操作');controls.append(movementPadSetting(()=>h.applyMovementPad()));
  body.append(profile,sound,language,controls);
  if(h.gs.packet.superAccount){
   const tools=section('SUPER');
   tools.classList.add('redesign-operator');
   tools.append(button('専用操作',()=>{mode='super';superActions();},'accent'));
   body.append(tools);
  }
  box.append(body);
  const footer=el('footer','','redesign-footer'),links=el('div','','redesign-links');for(const [label,url]of [['プライバシー','./privacy.html'],['クレジット','./credits.html']]){const a=el('a',translate(label));a.href=url;a.target='_blank';a.rel='noopener';links.append(a);}if(dedicated&&!h.gs.lessonView)footer.append(button('キャラクター選択に戻る',()=>{close();void h.gs.exitToRoster();}));footer.append(links,button('操作案内',()=>{close();h.showControlsGuide();}),button('タイトルへ',()=>{close();h.gs.scene.stop('OnlineUIScene');h.gs.scene.start('TitleScene');}));box.append(footer);
 }
 function art(key:string,flip=false){const image=el('img');image.alt='';image.draggable=false;const textureKey=key.startsWith('m_')?key:equipmentIconTexture(key,h);image.dataset.texture=textureKey;image.dataset.equipmentKey=key;if(flip)image.style.transform='scaleX(-1)';const fill=()=>{if(!h.textures.exists(textureKey))return;let url=renderedArt.get(textureKey);if(!url){const texture=h.textures.get(textureKey),f=texture.get(),source=texture.source[f.sourceIndex].image;
   if(source instanceof HTMLImageElement&&/^https?:/.test(source.src)&&f.cutWidth===source.naturalWidth&&f.cutHeight===source.naturalHeight){
    url=source.src;
   }else{
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,512/Math.max(f.cutWidth,f.cutHeight));canvas.width=Math.round(f.cutWidth*scale);canvas.height=Math.round(f.cutHeight*scale);
    canvas.getContext('2d')!.drawImage(source,f.cutX,f.cutY,f.cutWidth,f.cutHeight,0,0,canvas.width,canvas.height);
    url=canvas.toDataURL();
   }
   if(renderedArt.size>=96)renderedArt.delete(renderedArt.keys().next().value!);
   renderedArt.set(textureKey,url);}image.src=url;};fill();if(!image.src)requestEquipmentArt(textureKey);return image;}
 function spiritCodex(box:HTMLElement,toolbar:HTMLElement){
  toolbar.append(el('span',`全${SPIRIT_ELEMENTS.length}種`));box.append(toolbar);
  const carried=carriedEggs(h.gs.packet.active?.inventory),current=carried[0];
  const selectedEgg=getSpiritEgg(selected)??current??SPIRIT_EGGS[SPIRIT_ELEMENTS[0]];
  selected=selectedEgg.element;
  const body=el('div','','redesign-codex-body spirit-codex-body'),grid=el('div','','redesign-codex-grid'),detail=el('article','','redesign-codex-detail spirit-codex-detail');
  grid.setAttribute('aria-label','精霊の卵の一覧');detail.setAttribute('aria-label','精霊の卵の詳細');
  for(const element of SPIRIT_ELEMENTS){
   const egg=SPIRIT_EGGS[element];
   const card=button('',()=>{
    selected=element;codex();box.querySelector<HTMLButtonElement>(`[data-spirit-element="${element}"]`)?.focus({preventScroll:true});
   },'redesign-codex-card spirit-egg-icon');
   card.dataset.spiritElement=element;
   card.setAttribute('aria-pressed',String(selected===element));
   const caption=carried.includes(egg)?'発動中':egg.floor?`第${egg.floor}層`:'入手先未実装';
   card.append(spiritEggImage(egg),el('strong',egg.name),el('small',caption));grid.append(card);
  }
  const origin=selectedEgg.floor?`第${selectedEgg.floor}層のエリアボス（${SPIRIT_EGG_DROP_PERCENT}%）`:'入手先は未実装です。';
  detail.append(el('h3',selectedEgg.name),spiritEggPicture(selectedEgg),spiritDamageEffects(selectedEgg),
   el('p','持ち物にある間は自動発動。同属性は重複せず、耐性と弱点が重なると等倍になります。'),el('h4','入手先'),el('p',origin,'spirit-codex-origin'));
  body.append(grid,detail);box.append(body);
 }
 function codex(){
  const box=panel?.dataset.codex==='true'?panel:shell('冒険図鑑');
  box.dataset.codex='true';box.dataset.mode=mode;
  for(const child of Array.from(box.children).slice(1))child.remove();
  const toolbar=el('div','','redesign-codex-toolbar'),tabs=el('nav');tabs.setAttribute('aria-label','図鑑の種類');
  for(const [tab,label]of [['codex','モンスター'],['equipmentcatalog','装備'],['spiritcatalog','精霊']]as const){const b=button(label,()=>{mode=tab;page=0;selected='';codex();box.querySelector<HTMLButtonElement>(`[data-codex-tab="${tab}"]`)?.focus({preventScroll:true});});b.dataset.codexTab=tab;b.setAttribute('aria-pressed',String(mode===tab));tabs.append(b);}toolbar.append(tabs);
  if(mode==='spiritcatalog'){spiritCodex(box,toolbar);return;}
  const equipment=mode==='equipmentcatalog',found=(key:string)=>equipment?h.gs.discoveredEquipment.has(key):h.gs.discovered.has(key);
  const all=equipment?ITEM_CATALOG.filter(e=>e.category!=='item'):MONSTER_DEFS;
  const count=all.filter(e=>found(e.key)).length;toolbar.append(el('span',`${translate('発見')} ${count} / ${all.length}`));box.append(toolbar);
  if(equipment){const filters=el('nav','','redesign-filters');for(const [key,label]of [['all','すべて'],['weapon','武器'],['armor','服'],['shield','盾'],['necklace','マント'],['gloves','手袋'],['boots','靴']]){const b=button(label,()=>{filter=key;page=0;selected='';codex();});b.setAttribute('aria-pressed',String(filter===key));filters.append(b);}box.append(filters);}
  const equipmentArt=(entry:{key:string;textureKey:string})=>h.gs.discoveredEquipment.has('star_'+entry.key)?'star_'+entry.textureKey:entry.textureKey;
  const entries:any[]=equipment?all.filter((e:any)=>filter==='all'||e.category===filter):all;
  const pageSize=8,pages=Math.max(1,Math.ceil(entries.length/pageSize));page=Math.max(0,Math.min(page,pages-1));const visible=entries.slice(page*pageSize,(page+1)*pageSize);
  if(!visible.some(e=>e.key===selected))selected=visible.find(e=>found(e.key))?.key??'';
  const body=el('div','','redesign-codex-body'),grid=el('div','','redesign-codex-grid'),detail=el('article','','redesign-codex-detail');grid.setAttribute('aria-label','図鑑一覧');detail.setAttribute('aria-label','選択した項目の詳細');
  for(const entry of visible){const unlocked=found(entry.key),card=button('',()=>{selected=entry.key;codex();},'redesign-codex-card');card.setAttribute('aria-label',unlocked?entry.name:'未発見');if(equipment&&unlocked&&equipmentArt(entry).startsWith('star_'))card.classList.add('ruby-variant');card.setAttribute('aria-pressed',String(selected===entry.key));if(unlocked)card.append(art(equipment?equipmentArt(entry):entry.key,equipment&&equipmentIconFlipX(entry.textureKey)));else card.append(el('span','◇','redesign-locked'));card.append(el('strong',unlocked?entry.name:translate('未発見')));if(!equipment)card.append(el('small',`${entry.minFloor}〜${entry.maxFloor}階`));grid.append(card);}
  const entry=entries.find(e=>e.key===selected);if(entry&&found(entry.key)){detail.append(el('h3',entry.name),art(equipment?equipmentArt(entry):entry.key,equipment&&equipmentIconFlipX(entry.textureKey)));if(equipment){detail.append(el('p',entry.summary),el('p',onlineEquipmentDescription(entry)));const star=h.gs.discoveredEquipment.has('star_'+entry.key);if(star)detail.append(el('p','★ 色違い：装備中の最大HP +50','redesign-star'));}else{const m=difficultyEnemy(entry,h.gs.difficulty),element=monsterElement(m),stats=el('dl');for(const [label,v]of [['出現階層',`${m.minFloor}〜${m.maxFloor}階`],['HP',m.hp],['攻撃',`${m.atkMin}〜${m.atkMax}`],['防御',m.def],['属性',element?ELEMENT_INFO[element].name:'無属性']])stats.append(el('dt',translate(String(label))),el('dd',String(v)));detail.append(stats,el('h4',translate('特性')),el('p',m.gimmickText??translate('固有効果なし')));}}else detail.append(el('div','◇','redesign-locked'),el('h3',translate('未発見')),el('p',translate('発見すると詳しい情報が表示されます。')));
  body.append(grid,detail);box.append(body);const footer=el('footer','','redesign-pagination'),prev=button('‹ 前へ',()=>{page--;selected='';codex();}),next=button('次へ ›',()=>{page++;selected='';codex();});prev.disabled=page===0;next.disabled=page===pages-1;footer.append(prev,el('span',`${page+1} / ${pages}`),next);box.append(footer);
 }
 function superActions(){
  if(!h.gs.packet.superAccount){close();return;}
  const box=shell('専用操作'),body=el('div','','redesign-super-actions'),status=el('p','','redesign-status');
  status.role='status';
  const back=button('設定へ戻る',()=>{mode='settings';settings();});
  const warpFloor=()=>{const adventure=h.gs.packet.adventure;return adventure?.inside&&adventure.floor>=1&&adventure.floor<=MAX_DUNGEON_FLOOR?adventure.floor:undefined;};
  const floor=warpFloor();
  const warp=button(floor?`全員で第${floor}層のボス部屋へ`:'全員でボス部屋へ',()=>void run(true));
  const hint=el('p',floor?`同じ部屋でダンジョンにいる全員を、第${floor}層のボス部屋へ転送します。討伐済みなら、開始パネルを踏む前の状態から再戦できます。`:
   '第1〜5層のダンジョン内で使用できます。','redesign-super-warp-hint');
  hint.id='zero-super-warp-hint';
  warp.setAttribute('aria-describedby',hint.id);
  const items=button('アイテム取得',()=>void run(false),'accent');
  const skills=button('スキル一覧',()=>{if(!pending){mode='superSkills';superSkills();}},'accent');
  const weapons=button('パッシブを選んで武器を取得',()=>{if(!pending){mode='superWeapons';superWeapons();}},'accent');
  const eggs=button('精霊の卵を取得',()=>{if(!pending){mode='superEggs';selected='';superEggs();}},'accent');
  const exit=box.querySelector<HTMLButtonElement>('.redesign-close')!;
  warp.disabled=floor===undefined;
  async function run(teleport:boolean){
   if(pending||!h.gs.packet.superAccount||teleport&&warpFloor()===undefined)return;
   pending=true;items.disabled=skills.disabled=weapons.disabled=eggs.disabled=warp.disabled=back.disabled=exit.disabled=true;
   status.textContent=translate('処理中…');
   try{
    if(teleport)await h.gs.action('boss_test_warp');
    else await h.gs.openSuperItemCatalog();
    if(!active||host.hidden||panel!==box)return;
    pending=false;close();
    if(!teleport)h.setOverlay('itemcatalog');
   }catch(e){if(active&&panel===box)status.textContent=(e as Error).message;}
   finally{pending=false;items.disabled=skills.disabled=weapons.disabled=eggs.disabled=back.disabled=exit.disabled=false;warp.disabled=warpFloor()===undefined;}
  }
  body.append(items,weapons,skills,eggs,warp,hint,status,back);box.append(body);items.focus();
 }
 function superSkills(){
  if(!h.gs.packet.superAccount){close();return;}
  const box=shell('スキル一覧'),rows=skillCatalog(h.gs.packet.active);
  const tools=el('div','','skill-index-tools'),list=el('div','','skill-index-list');
  const search=el('input'),category=el('select'),weapon=el('select'),count=el('strong');
  const variant=button('色違い',()=>{
   variant.setAttribute('aria-pressed',String(variant.getAttribute('aria-pressed')!=='true'));
   const top=list.scrollTop;filterSkills();list.scrollTop=top;
  });
  variant.setAttribute('aria-pressed','false');
  weapon.setAttribute('aria-label',translate('武器種'));
  weapon.append(new Option(translate('全武器種'),''));
  for(const row of rows)if(row.type&&row.key==='base')weapon.append(new Option(row.note,row.type));
  search.type='search';search.placeholder=translate('スキル名・武器種で検索');
  search.setAttribute('aria-label',search.placeholder);
  category.setAttribute('aria-label',translate('スキル一覧'));
  for(const name of ['',...new Set(rows.map(row=>row.group))]){
   category.append(new Option(translate(name||'全スキル'),name));
  }
  function filterSkills(){
   const normalize=(text:string)=>text.normalize('NFKC').toLowerCase().trim();
   const query=normalize(search.value);
   const matches=rows.filter(row=>(!category.value||row.group===category.value)&&
    (!weapon.value||row.type===weapon.value)&&
    normalize([row.name,row.previousName,row.note,row.description,row.bonus,translate(row.group)].join(' ')).includes(query));
   variant.disabled=!matches.some(row=>row.type);
   const showVariant=variant.getAttribute('aria-pressed')==='true';
   count.textContent=matches.length+' / '+rows.length;
   list.replaceChildren();
   let previous='';
   for(const row of matches){
    if(row.group!==previous){list.append(el('h3',translate(row.group)));previous=row.group;}
    const card=el('article'),info=el('div'),line=el('div');
    const unlock=h.gs.packet.active?.gear.skillsOpen?(row.group==='共通スキル'?'':translate('全開放中')):row.group==='共通スキル'?translate('スキルの書'):!row.type?(row.group==='パッシブスキル'?'+':'Lv.')+row.level:translate(row.key==='base'?'Lv.1 確定':'抽選候補');
    line.append(el('strong',row.name),el('span',row.note),el('small',unlock));
    info.append(line,el('p',row.description));
    if(row.bonus)info.append(el('p','✦ '+translate('色違い')+' · '+row.bonus,'skill-bonus'));
    card.append(skillPortrait(row.key,row.type,false,false,showVariant),info);
    list.append(card);
   }
   if(!matches.length)list.append(el('p',translate('該当するスキルがありません。')));
   list.scrollTop=0;
  }
  search.oninput=filterSkills;
  category.onchange=()=>{if(category.value!=='武器固有スキル')weapon.value='';filterSkills();};
  weapon.onchange=()=>{if(weapon.value)category.value='武器固有スキル';filterSkills();};
  tools.append(category,weapon,search,variant,count);
  const footer=el('footer','','redesign-footer');
  footer.append(button('専用操作へ戻る',()=>{mode='super';superActions();}),el('small',translate('閲覧専用です。習得状態は変わりません。')));
  box.append(tools,list,footer);filterSkills();category.focus();
 }
 function superWeapons(){
  if(!h.gs.packet.superAccount){close();return;}
  const box=shell('武器を取得'),body=el('div','','redesign-super-actions');
  const weapon=el('select'),passive=el('select'),variant=el('select');
  const actions=el('div','','redesign-footer'),status=el('p','','redesign-status'),description=el('p');
  status.role='status';
  const option=(value:string,text:string)=>{const entry=el('option',text);entry.value=value;return entry;};
  const field=(label:string,input:HTMLSelectElement)=>{
   const row=el('label','','redesign-super-field');
   input.setAttribute('aria-label',label);
   row.append(el('span',label),input);return row;
  };
  const choices=ITEM_CATALOG.filter(item=>item.category==='weapon');
  for(const entry of choices)weapon.append(option(entry.key,entry.name));
  for(const entry of WEAPON_PASSIVES){
   const row=option(entry.code,`${entry.rank} · ${entry.name}`);row.style.color=entry.color;passive.append(row);
  }
  variant.append(option('normal','通常'),option('star','色違い'));
  const maximum=el('input'),toggle=el('label','','redesign-max-weapon'),caption=el('span');
  maximum.type='checkbox';
  caption.append(el('strong',translate('すべて最大値で取得')),el('small',translate('強化＋50・極覚醒・パッシブLv.10・耐久全快。武器スキルを5回抽選します。')));
  toggle.append(maximum,caption);
  const passiveLevel=()=>maximum.checked?10:1;
  const updatePreview=()=>{
   const info=weaponPassiveDetails({code:passive.value,level:passiveLevel()});
   description.textContent=info?.description??'';
   passive.style.setProperty('color',info?.color??'','important');
  };
  maximum.onchange=passive.onchange=updatePreview;
  updatePreview();
  const back=button('専用操作へ戻る',()=>{mode='super';superActions();});
  const grant=button('武器を1本取得',()=>void acquire(),'accent');
  const exit=box.querySelector<HTMLButtonElement>('.redesign-close')!;
  async function acquire(){
   if(pending||!h.gs.packet.superAccount)return;
   const entry=choices.find(item=>item.key===weapon.value);
   if(!entry)return;
   pending=true;maximum.disabled=weapon.disabled=passive.disabled=variant.disabled=grant.disabled=back.disabled=exit.disabled=true;
   status.textContent='取得中…';
   try{
    if(!h.gs.packet.active?.catalogUnlocked)await h.gs.openSuperItemCatalog();
    await h.gs.action('claim_item',{key:entry.key,starred:variant.value==='star',passiveCode:passive.value,maxWeapon:maximum.checked});
    if(maximum.checked){
     const items=h.gs.packet.active?.instances?.weapon;
     const item=items?.[items.length-1];
     if(item?.key!==(variant.value==='star'?'star_':'')+entry.key||item.plus!==50||item.dur!==item.max||
      item.passive?.level!==10||item.master?.draws?.length!==5||item.master?.wake!==3)
      throw Error(translate('最大値での取得を確認できません。持ち物を確認してください。'));
    }
    const effect=weaponPassiveDetails({code:passive.value,level:passiveLevel()});
    if(active&&panel===box)status.textContent=[entry.name+(variant.value==='star'?' ★':''),maximum.checked?'Lv.100 +50 · '+translate('極覚醒'):'',effect?.rank+' · '+effect?.name+' Lv.'+passiveLevel(),translate('取得完了')].filter(Boolean).join('  ');
   }catch(error){
    if(active&&panel===box)status.textContent=(error as Error).message;
   }finally{
    pending=false;maximum.disabled=weapon.disabled=passive.disabled=variant.disabled=grant.disabled=back.disabled=exit.disabled=false;
    if(active&&panel===box)grant.focus({preventScroll:true});
   }
  }
  actions.append(back,grant);
  body.append(field('武器',weapon),field('個体',variant),field('パッシブ',passive),description,toggle,status,actions);
  box.append(body);weapon.focus();
 }
 function superEggs(){
  if(!h.gs.packet.superAccount){close();return;}
  const box=shell('精霊の卵を取得'),body=el('div','','redesign-super-eggs'),grid=el('div','','redesign-super-egg-grid');
  const status=el('p','','redesign-status'),actions=el('footer','','redesign-footer redesign-super-egg-actions');
  status.role='status';
  grid.setAttribute('aria-label','精霊の卵の種類');
  const back=button('専用操作へ戻る',()=>{mode='super';superActions();});
  const grant=button('1個取得',()=>void grantEgg(),'accent');
  const exit=box.querySelector<HTMLButtonElement>('.redesign-close')!;
  const cards=SPIRIT_ELEMENTS.map(element=>{
   const egg=SPIRIT_EGGS[element],count=el('small');
   const card=button('',()=>{
    selected=element;status.textContent='';delete status.dataset.state;refresh();
   },'redesign-codex-card spirit-egg-icon');
   card.dataset.spiritElement=element;
   card.append(spiritEggImage(egg),el('strong',egg.name),count);
   grid.append(card);
   return {egg,card,count};
  });
  function refresh(){
   const character=h.gs.packet.active,egg=getSpiritEgg(selected),available=!!(character&&h.gs.packet.superAccount);
   for(const {egg,card,count} of cards){
    card.disabled=pending||!available;
    card.setAttribute('aria-pressed',String(egg.element===selected));
    count.textContent=`所持 ${character?.inventory[egg.itemKey]??0}個`;
   }
   grant.disabled=pending||!available||!egg;
   grant.setAttribute('aria-label',egg?`${egg.name}を1個取得`:'1個取得');
   back.disabled=exit.disabled=pending;
  }
  async function grantEgg(){
   const egg=getSpiritEgg(selected),character=h.gs.packet.active;
   if(pending||!egg||!character||!h.gs.packet.superAccount)return;
   const previous=character.inventory[egg.itemKey]??0;
   pending=true;status.textContent='取得中…';delete status.dataset.state;refresh();
   try{
    await h.gs.action('claim_item',{key:egg.itemKey,starred:false});
    if(!active||host.hidden||panel!==box)return;
    const current=h.gs.packet.active,count=current?.inventory[egg.itemKey]??0;
    if(current?.id!==character.id||count<=previous)throw Error('所持品への追加を確認できませんでした。');
    status.dataset.state='success';status.textContent=`${egg.name}を1個取得しました。所持 ${count}個。`;
   }catch(e){
    if(active&&!host.hidden&&panel===box){
     status.dataset.state='error';status.textContent=e instanceof Error?e.message:'精霊の卵を取得できませんでした。';
    }
   }finally{
    pending=false;
    if(active&&!host.hidden&&panel===box){refresh();if(!grant.disabled)grant.focus({preventScroll:true});}
   }
  }
  body.append(el('p','所持品に追加する卵を選んでください。','redesign-super-warp-hint'),grid);
  actions.append(status,back,grant);box.append(body,actions);refresh();cards[0].card.focus();
 }
 function render(){
  if(mode==='itemcatalog'){
   if(!h.gs.packet.superAccount||!h.gs.packet.active?.catalogUnlocked){close();return;}
   superCatalog(shell('全アイテム一覧'),h.gs,art,button,()=>{mode='super';superActions()});
   return;
  }
  if(mode==='settings')settings();else if(mode==='super')superActions();else if(mode==='superEggs')superEggs();else if(mode==='superSkills')superSkills();else if(mode==='superWeapons')superWeapons();else codex();}
 const relabelSkills=()=>{if(!host.hidden&&mode==='superSkills')superSkills();};
 window.addEventListener('chari-language-changed',relabelSkills);
 const textureAdded=(key:string)=>{if(host.hidden)return;renderedArt.delete(key);for(const image of host.querySelectorAll<HTMLImageElement>('img[data-texture]'))if(image.dataset.texture===key){const fresh=art(image.dataset.equipmentKey??key);if(fresh.src){image.src=fresh.src;image.dataset.texture=fresh.dataset.texture;}}};h.textures.on('addtexture',textureAdded);
 host.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.target===host&&!pending)close();});host.addEventListener('contextmenu',e=>e.preventDefault());
 host.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'&&!pending){e.preventDefault();close();}if(e.key==='Tab'&&panel){const controls=Array.from(panel.querySelectorAll<HTMLElement>('button:not(:disabled),input,select:not(:disabled),a[href]')),first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}});
 return {open,close,get visible(){return !host.hidden;},destroy(){active=false;resume();resize.disconnect();window.removeEventListener('resize',fit);window.removeEventListener('chari-language-changed',relabelSkills);h.textures.off('addtexture',textureAdded);host.remove();}};
}
