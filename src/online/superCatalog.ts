import {CATALOG_TABS, ITEM_CATALOG, WEAPON_NAMES, type CatalogEntry} from '../itemCatalog';
import {ELEMENT_INFO,WEAPON_DEFS} from '../data';
import {onlineEquipmentDescription} from './equipmentDefence';
import {equipmentIconFlipX} from '../artRefresh';
import {weaponRarity} from '../player';
import {gear} from './moonlit/gear.js';
import {relicGlow} from './moonlit/relicGlow.js';
import './superCatalog.css';

function glow(holder:HTMLElement,img:HTMLImageElement,key:string,star:boolean){
 const item=gear.weapon.find(w=>w.key===key&&w.grade==='SSS');
 if(!item)return;
 const canvas=node('canvas'),mask=node('canvas');
 canvas.width=canvas.height=332;mask.width=mask.height=240;
 const ctx=canvas.getContext('2d')!;
 const spec={image:mask,colors:star?item.starColors:item.colors,grip:[0,0],angle:-Math.PI/4};
 holder.prepend(canvas);
 img.onload=()=>{
  const k=240/Math.max(img.naturalWidth,img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k;
  mask.getContext('2d')!.drawImage(img,(240-w)/2,(240-h)/2,w,h);
  function paint(){
   if(!canvas.isConnected)return;
   ctx.clearRect(0,0,332,332);
   ctx.save();ctx.translate(46,46);relicGlow(ctx,spec,performance.now());ctx.restore();
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)setTimeout(paint,80);
  }
  paint();
 };
}

const grades=['SSS','SS','S','A','B','C','D'];
const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
const rows=ITEM_CATALOG.map(entry=>{
 const weapon=WEAPON_DEFS.find(w=>w.key===entry.key);
 const grade=weapon?weaponRarity(weapon):entry.grade??'';
 const type=weapon?WEAPON_NAMES[weapon.weaponType]:'';
 const text=normalize([entry.name,entry.summary,entry.description,entry.key,type==='二刀流'?'双剣':''].join(' '));
 return {entry,grade,type,text,attack:weapon?.atkMax??0};
});
function node<K extends keyof HTMLElementTagNameMap>(tag:K,cls='',text=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
}
export function superCatalog(box:HTMLElement,gs:any,art:(key:string,flip?:boolean)=>HTMLImageElement,
 button:(label:string,fn:()=>void)=>HTMLButtonElement,back:()=>void){
 const body=node('section','super-catalog'),gold=node('div','sc-gold'),tabs=node('nav','sc-tabs'),filters=node('div','sc-filters');
 const list=node('div','sc-list'),foot=node('div','sc-foot'),status=node('span','sc-status');
 status.role='status';
 const detail=node('div','sc-detail');
 const search=node('input');search.type='search';search.placeholder='名前・効果を検索（複数語可）';search.setAttribute('aria-label','アイテム検索');
 let page=0,category='all',pending=false,last:HTMLElement|undefined;
 function select(items:string[]){
  const s=node('select');s.setAttribute('aria-label',items[0]);
  for(const label of items)s.add(new Option(label));
  s.onchange=reset;return s;
 }
 const grade=select(['全ランク',...grades]),type=select(['全武器種',...Object.values(WEAPON_NAMES)]);
 const element=select(['全属性','無属性',...Object.values(ELEMENT_INFO).map(e=>e.name+'属性')]);
 const order=select(['標準順','レア度↓','レア度↑','名前順','最大攻撃力↓']);
 const controls=[grade,type,element,order];
 function reset(){page=0;draw()}
 search.oninput=reset;
 filters.append(search,...controls,button('クリア',()=>{search.value='';for(const s of controls)s.selectedIndex=0;reset()}));
 function canClaim(){return gs.packet.superAccount&&gs.packet.active?.catalogUnlocked}
 async function claim(action:()=>Promise<unknown>,target:HTMLElement,message:string){
  if(pending||!canClaim())return;
  pending=true;target.textContent='処理中…';box.setAttribute('aria-busy','true');
  try{await action();target.textContent=message}
  catch(e){target.textContent=(e as Error).message}
  finally{pending=false;box.removeAttribute('aria-busy')}
 }
 for(const amount of [10000,100000,1000000,10000000]){
  const label=amount.toLocaleString()+' G';
  gold.append(button('＋'+label,()=>void claim(()=>gs.action('claim_gold',{amount}),status,label+' 取得しました')));
 }
 for(const tab of CATALOG_TABS){
  const b=button(tab.label,()=>{category=tab.key;type.selectedIndex=0;reset()});b.dataset.category=tab.key;tabs.append(b);
 }
 function show(entry:CatalogEntry,star=false){
  if(pending)return;
  body.hidden=true;detail.hidden=false;
  const nav=node('div','sc-nav'),msg=node('p','sc-message');msg.role='status';
  nav.append(button('‹ 一覧に戻る',()=>{if(pending)return;detail.replaceChildren();detail.hidden=true;body.hidden=false;last?.focus({preventScroll:true})}));
  const toggle=button(star?'★ 色違い　→　通常':'☆ 色違いを表示',()=>show(entry,!star));
  toggle.setAttribute('aria-pressed',String(star));
  if(entry.category!=='item')nav.append(toggle);
  const hero=node('div','sc-hero'+(star?' sc-star':''));
  const icon=art((star?'star_':'')+entry.textureKey,equipmentIconFlipX(entry.textureKey));
  hero.append(icon);
  if(entry.category==='weapon')glow(hero,icon,entry.key,star);
  const desc=node('div','sc-desc');
  desc.append(node('h3','',entry.name+(star?' ★':'')),node('strong','',entry.summary),
   node('p','',onlineEquipmentDescription(entry)+(star?'\n装備中の最大HP +50':'')));
  const take=button((star?'★ 色違い':entry.category==='item'?'道具':'通常')+'を1個取得',()=>void claim(
    ()=>gs.claimOnlineItem(entry.key,star),msg,entry.name+(star?' ★':'')+' を1個取得しました。'));
  take.className='sc-take';
  detail.replaceChildren(nav,hero,desc,msg,take);
  (entry.category==='item'?nav.firstElementChild as HTMLElement:toggle).focus();
 }
 function draw(){
  for(const b of tabs.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.category===category));
  type.disabled=category!=='all'&&category!=='weapon';
  const terms=normalize(search.value).trim().split(/\s+/);
  const hits=rows.filter(r=>(category==='all'||category===r.entry.category)
   &&(!grade.selectedIndex||r.grade===grade.value)&&(!type.selectedIndex||r.type===type.value)
   &&(!element.selectedIndex||(r.entry.element?ELEMENT_INFO[r.entry.element].name+'属性':r.entry.summary.includes('無属性')?'無属性':'')===element.value)
   &&terms.every(t=>r.text.includes(t)));
  const rank=(r:typeof rows[number])=>!r.grade?99:order.selectedIndex===2?-grades.indexOf(r.grade):grades.indexOf(r.grade);
  if(order.selectedIndex)hits.sort((a,b)=>order.selectedIndex===3?a.entry.name.localeCompare(b.entry.name,'ja'):order.selectedIndex===4?b.attack-a.attack:rank(a)-rank(b));
  const pages=Math.max(1,Math.ceil(hits.length/36));page=Math.min(page,pages-1);
  list.replaceChildren();list.scrollTop=0;
  for(const {entry,grade:g,type:t} of hits.slice(page*36,page*36+36)){
   const b=button('',()=>{last=b;show(entry)});b.title=entry.name+'　'+entry.summary;b.dataset.grade=g;
   const label=node('span','sc-name',entry.name);
   const meta=node('small','',t||entry.summary.split(' / ').pop());
   if(t&&entry.element)meta.textContent+=' · '+ELEMENT_INFO[entry.element].name;
   b.append(art(entry.textureKey,equipmentIconFlipX(entry.textureKey)),label,node('b','',g),meta);list.append(b);
  }
  if(!hits.length)list.append(node('p','sc-empty','該当するアイテムがありません。検索条件を変更してください。'));
  const prev=button('‹',()=>{page--;draw()}),next=button('›',()=>{page++;draw()});
  prev.disabled=!page;next.disabled=page>=pages-1;
  prev.setAttribute('aria-label','前のページ');next.setAttribute('aria-label','次のページ');
  foot.replaceChildren(button('専用操作へ',back),node('span','',hits.length+' / '+rows.length+' 件'),prev,node('b','',(page+1)+' / '+pages),next,status);
 }
 list.onwheel=e=>{if(list.scrollHeight>list.clientHeight||!e.deltaY)return;e.preventDefault();
  if(e.timeStamp-lastWheel<240)return;lastWheel=e.timeStamp;page=Math.max(0,page+Math.sign(e.deltaY));draw()};
 let lastWheel=-Infinity;
 body.append(gold,tabs,filters,list,foot);detail.hidden=true;box.append(body,detail);draw();
}
