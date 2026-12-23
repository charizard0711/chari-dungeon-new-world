import {playTownSound} from './presentation';
import furnishings from './furnishings.json';
import {online} from './api';
import {world} from './worldApi';
import {chooseTown} from './townChoice';
import {setVillageRace} from './townMode';
import {races,raceOf} from './races';
import {cue} from './actionCues';
import {translate as tr} from '../i18n';
import {SHOP_LOTS,VILLAGE_SHOPS,type VillageShop} from './villageShops';
import './village.css';
import {isVillageInvite} from './villageInvite';
import {GAME_H,GAME_W,MAP_H,MAP_W,MAP_X,MAP_Y} from '../layout';

const facilities={house:'マイハウス',smith:'鍛冶屋',barber:'床屋',warehouse:'個人倉庫',market:'冒険者マーケット'};
async function rpc(action:string,payload={}){
 const {data,error}=await online!.rpc('zero_village',{action,payload});
 if(error)throw Error(error.message);return data;
}
function node<K extends keyof HTMLElementTagNameMap>(tag:K,label=''){
 const el=document.createElement(tag);el.textContent=label;return el;
}
export function mountVillage(gs:any){
 let live=true,info=gs.packet.village,last='',busy=false,checking=false;
 const root=document.documentElement,art=raceOf(gs.packet.active?.race).id;
 root.style.setProperty('--race-art','url("/assets/villages/'+art+'.webp")');
 const banner=node('div'),invite=node('aside'),panel=node('dialog');
 banner.className='village-notice';invite.className='village-invite';panel.className='village-panel';
 document.body.append(banner,invite,panel);
 const canvas=gs.game.canvas;
 const fit=()=>{
  const r=canvas.getBoundingClientRect(),sx=r.width/GAME_W,sy=r.height/GAME_H;
  banner.style.left=(r.left+r.width*.425)+'px';banner.style.top=(r.top+r.height*.085)+'px';banner.style.maxWidth=r.width*.36+'px';
  // Anchor inside the playable map, clear of the sidebar and shortcut bar.
  const inset=12;
  invite.style.right=innerWidth-r.left-(MAP_X+MAP_W)*sx+inset+'px';
  invite.style.bottom=innerHeight-r.top-(MAP_Y+MAP_H)*sy+inset+'px';
  invite.style.maxWidth=Math.max(0,MAP_W*sx-2*inset)+'px';
 };
 const resize=new ResizeObserver(fit);
 resize.observe(canvas);fit();window.addEventListener('resize',fit);window.addEventListener('scroll',fit);
 let hide=0,checked=0;
 type Gain={label:string;image?:HTMLImageElement};
 function notify(msg:string,color='#ffda84',items?:Gain[]){
  if(!live)return;
  gs.chat?.system(msg,color);banner.textContent=msg;banner.style.color=color;
  if(items?.length){
   banner.replaceChildren();
   for(const {label,image} of items){
    const part=node('span');part.className='village-gain';
    if(image?.src){image.onerror=()=>image.remove();part.append(image);}
    part.append(node('span',label));banner.append(part);
   }
  }
  clearTimeout(hide);hide=window.setTimeout(()=>banner.textContent='',3200)
 }
 const error=(e:any)=>notify(e.message||String(e),'#ff8989');
 function theme(){setVillageRace(info?.race??art);if(info){gs.packet.village=info;gs.events.emit('village-refresh',info.levels);gs.events.emit('village-shops');gs.events.emit('decor',info.decor)}}
 theme();
 if(!info)void online?.rpc('zero_lobby',{mode:'current'}).then(({data}:any)=>{if(live&&data){info=data;theme()}});
 const music=()=>('village_'+raceOf(info?.music??info?.race??art).id) as `village_${ReturnType<typeof raceOf>['id']}`;
 let counts:Map<string,number>|undefined;
 function sync(){
  const c=gs.packet.active;
  if(!c?.inventory||!c.equipment)return;
  const current=new Map<string,number>(),gains:Gain[]=[];
  function count(slot:string,key:string,n:number){
   const id=slot+':'+key;
   current.set(id,(current.get(id)??0)+n);
  }
  for(const [key,n] of Object.entries(c.inventory))count('item',key,Number(n));
  for(const [slot,keys] of Object.entries(c.equipment))if(Array.isArray(keys))for(const key of keys)count(slot,key,1);
  if(counts){
   for(const [id,n] of current){
    const gain=n-(counts.get(id)??0);
    if(gain<=0)continue;
    const sep=id.indexOf(':'),slot=id.slice(0,sep),key=id.slice(sep+1);
    const {name,image}=gs.hud?.townUI?.pickupItem(slot,key)??gs.groundItemInfo({kind:key});
    gains.push({image,label:name+(gain>1?' ×'+gain:'')});
   }
   if(gains.length){
    playTownSound(gs,'pickup');
    const suffix=tr('を入手しました。');
    const msg=gains.map(g=>g.label).join('、')+suffix;
    gains[gains.length-1].label+=suffix;
    notify(msg,'#85f9ae',gains);
   }
  }
  counts=current;
 }
 sync();
 const enter=async(town:any)=>{
  if(!town||!live||busy)return;
  if(gs.inDungeon||gs.inHouse)return notify(tr('村に戻ってください。'));
  busy=true;
  try{const state=await world('join',{character_id:gs.packet.active.id,town});if(live){gs.transitioning=true;gs.scene.restart({state})}}
  catch(e){error(e)}finally{busy=false}
 };
 async function visit(){
  if(gs.inDungeon||gs.inHouse)return notify(tr('村に戻ってください。'));
  gs.clearMoveInput();gs.busy=true;
  try{await enter(await chooseTown())}finally{gs.busy=false}
 }
 const send=async(e:Event)=>{
  const {kind:key,name}=(e as CustomEvent).detail;
  try{await rpc('invite',{key,name});notify(name+tr('を招待しました。'))}catch(e){error(e)}
 };
 window.addEventListener('zero-invite',send);
 let inviteTimer:number|undefined;
 function clearInvite(){
  window.clearInterval(inviteTimer);
  inviteTimer=undefined;
  invite.replaceChildren();
 }
 async function check(){
  if(checking||document.hidden||!live||busy)return;
  checking=true;
  try{
   if(!gs.inDungeon&&!panel.open&&Date.now()-checked>15000){
    checked=Date.now();
    const {data:current}=await online!.rpc('zero_lobby',{mode:'current'});
    if(live&&!panel.open&&current&&current.id===info?.id){
     const changed=JSON.stringify([info.levels,info.decor,info.shops])!==JSON.stringify([current.levels,current.decor,current.shops]);
     info=current;if(changed)theme();
    }
   }
   const data=await rpc('inbox');
   if(!live)return;
   if(!isVillageInvite(data)){
    clearInvite();
    last='';
    if(data?.departed&&info&&!gs.inDungeon&&!gs.inHouse&&!gs.requestBusy&&!gs.busy){
     await enter({mode:'solo'});
    }
    return;
   }
   if(data.id===last)return;
   clearInvite();
   const town=data.kind==='village',gauge=node('progress'),yes=node('button',tr('参加')),no=node('button',tr('拒否'));
   const end=performance.now()+data.ms;gauge.max=30000;gauge.value=data.ms;
   const dismiss=()=>{
    if(!live||last!==data.id||!invite.contains(gauge))return;
    clearInvite();
    void rpc('dismiss',{id:data.id}).catch(error);
   };
   no.onclick=dismiss;
   yes.onclick=async()=>{
    if(performance.now()>=end){clearInvite();return;}
    if(gs.inDungeon||gs.inHouse)return notify(tr('村に戻ってください。'));
    yes.disabled=true;
    try{
     if(town)await enter({mode:'join',target:data.target});
     else{await gs.action('room_board_join',{room_id:data.target});dismiss()}
    }catch(e){error(e)}finally{yes.disabled=false}
   };
   last=data.id;
   fit();
   invite.append(node('strong',tr(town?'村への招待':'ダンジョンへの招待')),node('p',data.name),gauge,no,yes);
   inviteTimer=window.setInterval(()=>{
    gauge.value=Math.max(0,end-performance.now());
    if(gauge.value<=0)clearInvite();
   },100);
   cue(gs,'arrival');
  }catch{/* transient network failure: retry on next check */}finally{checking=false}
 }
 const poll=setInterval(check,4000);
 function open(start='info'){
  if(!info?.host||gs.inDungeon||gs.inHouse)return notify(tr('自分の村で操作してください。'));
  panel.replaceChildren();
  const close=node('button','×'),nav=node('nav'),main=node('section'),message=node('output');
  close.onclick=()=>panel.close();panel.append(close,node('h2',tr('村管理')),nav,main,message);
  let key='house',piece='tea';
  function display(mode:string){
   main.replaceChildren();message.textContent='';
   for(const btn of nav.querySelectorAll('button'))btn.classList.toggle('chosen',btn.dataset.mode===mode);
   if(mode==='info'){
    const img=node('img');img.src='/assets/villages/'+raceOf(info.race).id+'.webp';
    main.append(img,node('h2',info.title),node('p',info.intro),node('p',tr('最大入場人数')+'　'+info.capacity+' / 10'));
    return
   }
   if(mode==='home'){
    const level=info.levels.house??1,w=5+level,h=3+level;
    const floor=node('div'),menu=node('div');floor.className='village-home'+(level>=4?' marble':'');menu.className='village-furniture';
    floor.style.gridTemplateColumns='repeat('+w+',1fr)';
    floor.style.backgroundImage='url(/assets/online/housing-v3/interior-'+(level===5?9:level>=3?5:1)+'.webp)';
    const image=(id:string)=>{const img=node('img');img.src='/assets/online/housing-v3/'+id+'.webp';return img};
    for(const item of [...furnishings,{key:'none',name:'撤去'}]){
     const b=node('button');b.title=tr(item.name);b.setAttribute('aria-label',b.title);
     if(item.key==='none')b.textContent='×';else b.append(image(item.key));
     b.classList.toggle('chosen',item.key===piece);b.onclick=()=>{piece=item.key;display(mode)};menu.append(b);
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const slot=y*10+x,cell=node('button'),id=info.interior?.[slot];
     cell.setAttribute('aria-label',(x+1)+', '+(y+1));
     if(id)cell.append(image(id));
     cell.onclick=async()=>{floor.inert=true;menu.inert=true;try{info=await rpc('place',{key:piece,slot});if(floor.isConnected)display(mode)}catch(e){error(e)}finally{floor.inert=false;menu.inert=false}};
     floor.append(cell);
    }
    main.append(node('p',tr('家具を選んで配置・移動')+'　'+w+' × '+h),floor,menu);
    return
   }
   if(mode==='build'){
    main.append(node('h3',tr('店舗の追加')),node('p',tr('南通りの4区画に店を設置できます。')));
    for(const [slot] of SHOP_LOTS.entries()){
     const row=node('div'),select=node('select'),label=node('label',tr('区画')+' '+(slot+1)),apply=node('button',tr('保存'));
     select.setAttribute('aria-label',tr('区画')+' '+(slot+1));select.add(new Option(tr('空き区画'),'none'));
     for(const [kind,shop] of Object.entries(VILLAGE_SHOPS)){
      const elsewhere=Object.entries(info.shops??{}).some(([i,k])=>Number(i)!==slot&&k===kind);
      if(!elsewhere)select.add(new Option(tr(shop.label)+(kind==='resident'&&!info.levels.shop?' · 10,000 G':''),kind));
     }
     select.value=info.shops?.[slot]??'none';
     apply.onclick=async()=>{row.inert=true;try{info=await rpc('build_shop',{key:select.value,slot});theme();display(mode);message.textContent=tr('保存しました。')}catch(e){message.textContent=(e as Error).message;row.inert=false}};
     label.append(select);row.className='village-build-row';row.append(label,apply);main.append(row);
    }
    return
   }
   if(mode==='visitors'){
    const rows=node('div');main.append(rows);
    void rpc('visitors').then(data=>{
     for(const group of ['guests','blocked']){
      rows.append(node('h3',tr(group==='guests'?'訪問者':'ブロック中')+'　'+data[group].length));
      for(const guest of data[group]){
       const line=node('div'),name=node('span',guest.label);name.translate=false;
       line.className='village-visitor';line.append(name);rows.append(line);
       for(const action of group==='guests'?['kick','block']:['unblock']){
        const button=node('button',tr(action==='kick'?'退場':action==='block'?'ブロック':'解除'));
        line.append(button);
        button.onclick=async()=>{
         if(action!=='unblock'&&!confirm(guest.label+'　'+button.textContent+'？'))return;
         line.inert=true;try{await rpc(action,{id:guest.id});if(rows.isConnected)display(mode)}catch(e){error(e)}finally{line.inert=false}
        };
       }
      }
     }
    }).catch(error);return
   }
   if(mode==='shop'){
    const shop=node('button',tr('開店する')+'　10,000 G');
    main.append(node('h2',tr('村主の店')),node('p',tr('マーケットの出品を村主の店にも並べます。')));
    if(info.levels.shop)main.append(node('h3',tr('営業中')));else main.append(shop);
    shop.onclick=async()=>{shop.disabled=true;try{info=await rpc('shop');theme();display(mode);cue(gs,'coins')}catch(e){message.textContent=(e as Error).message;shop.disabled=false}};
    return
   }
   if(mode==='records'){
    main.append(node('h3',tr('訪問者数')+' '+info.visits+'　'+tr('売上金')+' '+info.proceeds+' G'));
    const collect=node('button',tr('売上を回収'));collect.disabled=!info.proceeds;
    collect.onclick=async()=>{collect.disabled=true;try{info=await rpc('collect');display(mode)}catch(e){error(e)}};
    main.append(collect);
    const rows=node('div');rows.style.cssText='max-height:240px;overflow:auto';main.append(rows);
    void rpc('records').then(records=>{for(const rec of records)rows.append(node('p',new Date(rec.stamp).toLocaleString()+' '+rec.who+' '+tr(({visit:'訪問',collect:'回収',buy:'購入',gacha:'ガチャ'} as Record<string,string>)[rec.event]??rec.event)+' '+rec.amount+' G'))}).catch(error);
    return
   }
   if(mode==='decor'){
    const box=node('div');box.className='village-spots';
    for(let i=0;i<8;i++){
     const label=node('label',String(i+1)+'　'),select=node('select');
     for(const [id,name] of Object.entries({none:'なし',flowers:'花壇',lamp:'街灯',banner:'旗',tree:'木'}))select.add(new Option(tr(name),id));
     select.value=info.decor[i]??'none';label.append(select);box.append(label);
     select.onchange=async()=>{select.disabled=true;try{info=await rpc('decorate',{key:select.value,slot:i});gs.events.emit('decor',info.decor);message.textContent=tr('保存しました。')}catch(e){error(e)}finally{select.disabled=false}}
    }
    main.append(box);return
   }
   const form=node('form');
   main.append(form);
   const btn=node('button',tr(mode==='settings'?'設定を保存':'強化する'));
   const field=(label:string,name:string,type:string,value:any,max=80)=>{
    const row=node('label',tr(label)),i=node('input');i.type=type;i.name=name;
    if(type==='checkbox')i.checked=value;else i.value=value;
    i.maxLength=max;row.append(i);form.append(row);return i;
   };
   if(mode==='settings'){
    field('村の名前','title','text',info.title,24);field('紹介文','intro','text',info.intro);
    const row=node('label',tr('公開範囲')),scope=node('select');scope.name='access';
    for(const [value,text] of Object.entries({private:'非公開',public:'一般公開',friends:'フレンド限定',key:'鍵付き'}))scope.add(new Option(tr(text),value));
    scope.value=info.access;row.append(scope);form.append(row);
    const music=node('select');music.name='music';music.add(new Option(tr('種族に合わせる'),''));
    for(const race of races)music.add(new Option(tr(race.name),race.id));
    music.value=info.music??'';
    const track=node('label',tr('村のBGM'));track.append(music);form.append(track);
    const pw=field('パスワード','password','password','',64);pw.autocomplete='new-password';
    const update=()=>{pw.parentElement!.hidden=scope.value!=='key';pw.required=scope.value==='key'&&!info.locked};
    scope.onchange=update;update();
    const cap=field('最大入場人数','capacity','number',info.capacity);cap.min='1';cap.max='10';cap.required=true;
    field('ログアウト中も公開','offline','checkbox',info.offline);field('訪問者の施設利用','facilities','checkbox',info.facilities);
   }else{
    const select=node('select');
    for(const [id,label] of Object.entries(facilities))if(!['smith','barber'].includes(id)||Object.values(info.shops??{}).includes(id))select.add(new Option(tr(label),id));
    if(!Array.from(select.options).some(o=>o.value===key))key='house';
    select.value=key;select.onchange=()=>{key=select.value;display(mode)};
    const level=info.levels[key]??1;
    const previews=node('div');previews.className='village-previews';
    for(const l of [level,Math.min(5,level+1)]){
     const picture=node('div');picture.style.backgroundPosition=(Object.keys(facilities).indexOf(key)*25)+'% '+((l-1)*25)+'%';previews.append(picture)
    }
    form.append(select,previews,node('h2','Lv.'+level+(level<5?'   →   Lv.'+(level+1):' MAX')),node('p',level<5?(level*50000).toLocaleString()+' G':''));
    if(key==='house')form.append(node('p',tr('マイハウス')+'　'+(level+5)+' × '+(level+3)+(level<5?' → '+(level+6)+' × '+(level+4):'')));
    if(key==='warehouse')form.append(node('p',tr('個人倉庫')+'　'+(250+level*50)+' → '+Math.min(500,300+level*50)));
    if(key==='market')form.append(node('p',tr('村主収益')+'　'+level+'% → '+Math.min(5,level+1)+'%'));
    btn.disabled=level>=5;
   }
   form.append(btn);
   form.onsubmit=async e=>{
    e.preventDefault();btn.disabled=true;
    const p=Object.fromEntries(new FormData(form));
    try{
     info=mode==='settings'?await rpc('save',{...p,offline:!!p.offline,facilities:!!p.facilities}):await rpc('upgrade',{key,level:info.levels[key]??1});
     theme();display(mode);cue(gs,'coins');message.textContent=tr('保存しました。')
    }catch(e){message.textContent=(e as Error).message;btn.disabled=false}
   };
  }
  for(const [id,label] of Object.entries({info:'村の情報',build:'店舗の追加',upgrade:'施設強化',home:'マイハウス',decor:'村の編集',shop:'村主の店',records:'経営記録',visitors:'訪問者',settings:'村の設定'})){
   const button=node('button',tr(label));button.dataset.mode=id;button.onclick=()=>display(id);nav.append(button)
  }
  display(start);gs.clearMoveInput();gs.busy=true;panel.onclose=()=>gs.busy=false;panel.showModal()
 }
 gs.events.once('shutdown',()=>{
  live=false;clearInterval(poll);clearTimeout(hide);window.removeEventListener('resize',fit);window.removeEventListener('zero-invite',send);
  resize.disconnect();window.removeEventListener('scroll',fit);
  clearInvite();banner.remove();invite.remove();panel.remove();root.style.removeProperty('--race-art')
 });
 return {snapshot:()=>info,services:()=>!info||info.host||info.facilities,sync,music,notify,visit,open,storage:()=>info?.storage??300}
}
