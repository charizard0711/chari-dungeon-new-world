import type Phaser from 'phaser';
import {mountFurnitureShop} from './furnitureShop';
import {fixedDecor,furnitureBounds} from './houseDecor';
import {mountGarden} from './gardenRenderer';
import {HOUSES,HOUSING_DISTRICTS,houseFurniture,placedFurniture,type Furnishing} from './housingCatalog';
import {MAP_X,MAP_Y,MAP_W,MAP_H} from '../layout';
import {TOWN_TILE as T} from './townLayout';
import './housing.css';
const node=<K extends keyof HTMLElementTagNameMap>(tag:K,text='')=>{const n=document.createElement(tag);n.textContent=text;return n;};
export function mountHousingUI(scene:any){
 let root:HTMLElement|undefined,mode:'sale'|'settings'='sale',district='north',selected=HOUSES[0].id,pending=false,confirm='';
 const close=()=>{root?.remove();root=undefined;scene.housingModal=false;if(scene.hud?.overlayMode==='housing'){scene.hud.overlayMode='none';scene.hud.townUI?.refresh();}};
 function open(next:'sale'|'settings',id?:string){if(scene.busy)return;scene.stopClickPath();scene.clearMoveInput();scene.housingModal=true;if(scene.hud){scene.hud.overlayMode='housing';scene.hud.townUI?.refresh();}mode=next;confirm='';if(id){selected=id;district=HOUSES.find(h=>h.id===id)?.district??district;}root?.remove();root=node('section');root.className='housing-modal';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',next==='sale'?'住宅案内所':'住まいの管理');document.body.append(root);render();}
 async function act(action:string,payload:Record<string,unknown>){if(pending)return;pending=true;try{await scene.action(action,payload);confirm=action==='house_settings'?'設定を保存しました。':action==='house_buy'?'家を購入しました。':action==='house_sell'?'家を売却し、購入価格の70％を受け取りました。':'';if(root)render();}catch(e){confirm=(e as Error).message;if(root)render();}finally{pending=false;if(root)render();}}
 function render(){if(!root)return;root.replaceChildren();const header=node('header'),title=node('h2',mode==='sale'?'住宅案内所 · 住まいを探す':'クリスタル · 住まいの管理'),exit=node('button','閉じる');exit.onclick=close;header.append(title,exit);root.append(header);
  if(mode==='settings'){
   const h=scene.packet.house;if(!h){close();return;}root.append(node('p',`${h.ownerName}の家 · ${h.name}`));if(!h.mine){root.append(node('p','持ち主だけが設定できます。'));return;}
   const shop=node('button','家具を買う・配置する');
   shop.className='housing-furnish';shop.disabled=pending;
   shop.onclick=()=>mountFurnitureShop(root!,scene,close,()=>{root?.classList.remove('furniture-shop');render()});
   root.append(shop,node('h3','入室設定'));

   const friends=node('input');friends.type='checkbox';friends.checked=h.allowFriends;const guild=node('input');guild.type='checkbox';guild.checked=h.allowGuild;
   const f=node('label','フレンドの入室を許可する '),g=node('label','同じクランのメンバーの入室を許可する ');f.prepend(friends);g.prepend(guild);root.append(f,g,node('p','両方OFFなら持ち主だけが入れます。権限を外した訪問者は次の更新で外に戻ります。'));
   const save=node('button','設定を保存');save.disabled=pending;save.onclick=()=>void act('house_settings',{allow_friends:friends.checked,allow_guild:guild.checked});root.append(save,node('p',confirm));return;
  }
  root.append(node('p',`所持金 ${(scene.packet.active?.gold??0).toLocaleString()} G · キャラクターごとに1軒 · 持ち主本人はここで購入価格の70％で売却できます`));
  const tabs=node('nav');for(const d of HOUSING_DISTRICTS){const b=node('button',d.name);b.classList.toggle('selected',district===d.id);b.onclick=()=>{district=d.id;selected=HOUSES.find(h=>h.district===d.id)!.id;confirm='';render();};tabs.append(b);}root.append(tabs);
  const content=node('div');content.className='housing-catalog';const list=node('div');list.className='housing-house-list';
  for(const h of HOUSES.filter(h=>h.district===district)){const owned=scene.packet.houses?.find((x:any)=>x.id===h.id),b=node('button');b.className='housing-card'+(selected===h.id?' selected':'');const icon=node('div');icon.className='housing-thumbnail';icon.style.backgroundImage=`url(assets/online/housing-v3/house-${h.art}.webp)`;icon.style.backgroundPosition="center";icon.style.backgroundSize="contain";icon.style.backgroundRepeat="no-repeat";b.append(icon,node('strong',h.name),node('span',`${h.price.toLocaleString()} G`),node('small',owned?.ownerId?`${owned.ownerName}の家`:`${h.width-2}×${h.height-2}マス · 販売中`));b.onclick=()=>{selected=h.id;confirm='';render();};list.append(b);}
  const h=HOUSES.find(h=>h.id===selected)!,owned=scene.packet.houses?.find((x:any)=>x.id===h.id),detail=node('aside');detail.append(node('h3',h.name),node('p',`${h.price.toLocaleString()} G`),node('p',`室内 ${h.width-2}×${h.height-2}マス。ベッド・机・入室設定の水晶付き。${h.tier===9?'最高級の寝室、長椅子とグランドピアノを備えた超豪華邸宅。':''}`),node('p',`扉の位置 (${h.doorX}, ${h.doorY})。購入後は住宅区の扉から入れます。`));
  const buy=node('button',owned?.ownerId?`${owned.ownerName}が所有`:confirm===`buy:${h.id}`?'この家を購入する':`${h.price.toLocaleString()} Gで購入`);buy.disabled=pending||!!owned?.ownerId||!!scene.packet.houses?.some((x:any)=>x.mine)||(scene.packet.active?.gold??0)<h.price;buy.onclick=()=>{if(confirm!==`buy:${h.id}`){confirm=`buy:${h.id}`;render();return;}void act('house_buy',{house_id:h.id});};detail.append(buy);if(owned?.mine){const refund=owned.resalePrice??Math.floor(h.price*.7),sell=node('button',confirm===`sell:${h.id}`?`${refund.toLocaleString()} Gで売却を確定`:`この家を売却 · ${refund.toLocaleString()} G`);sell.disabled=pending;sell.onclick=()=>{if(confirm!==`sell:${h.id}`){confirm=`sell:${h.id}`;render();return;}void act('house_sell',{house_id:h.id});};detail.append(sell);}detail.append(node('p',confirm.startsWith('sell:')?'購入価格の70％が戻ります。家の所有権と入室設定は解除され、訪問者は町へ戻ります。もう一度押すと確定します。':confirm.startsWith('buy:')?'購入すると所持金から差し引かれます。もう一度押すと確定します。':confirm));content.append(list,detail);root.append(content);
 }
 return{sale:(id?:string)=>open('sale',id),settings:()=>open('settings'),close,destroy:close};
}
export function mountHousingTown(scene:any){
 const garden=mountGarden(scene);
 if(!garden.houseSprites.size)return garden;
 for(const h of HOUSES){const art=garden.houseSprites.get(h.id)!;art.setInteractive();art.on('pointerover',()=>scene.hoverHousing=h.id);art.on('pointerout',()=>scene.hoverHousing=undefined);art.on('pointerdown',(_p:any,_x:any,_y:any,event:any)=>{event?.stopPropagation();scene.approachHouse(h.id);});scene.add.text((h.doorX+.5)*T,(h.doorY+1)*T+3,`${h.name.split(' · ')[0]} · ${h.price/10000}万G`,{fontFamily:'Meiryo',fontSize:'12px',color:'#ffe6b4',backgroundColor:'#10231bc9',padding:{x:4,y:2}}).setOrigin(.5,0).setDepth(h.doorY+1.1);}
 const booth=garden.plaza.get('住宅案内所')!;booth.setInteractive();booth.on('pointerover',()=>scene.hoverHousing='sale');booth.on('pointerout',()=>scene.hoverHousing=undefined);booth.on('pointerdown',(_p:any,_x:any,_y:any,e:any)=>{e?.stopPropagation();scene.approachHouse('sale');});
 return garden;
}

export function mountHouseInterior(scene:any){
 const h=scene.packet.house;
 // Center smaller houses without changing world coordinates or pointer hit tests.
 const sx=Math.min(0,Math.floor((h.width*T-MAP_W)/2)),sy=Math.min(0,Math.floor((h.height*T-MAP_H)/2));
 scene.cameras.main.setViewport(MAP_X,MAP_Y,MAP_W,MAP_H)
  .setBounds(sx,sy,Math.max(h.width*T,MAP_W),Math.max(h.height*T,MAP_H)).setBackgroundColor('#100e16');
 const edge=scene.add.graphics().setDepth(-5);
 for(let i=14;i>0;i--){
  edge.fillStyle(0x957048,.028).fillRoundedRect(-i*6,-i*6,h.width*T+12*i,h.height*T+12*i,i*5);
 }
 edge.lineStyle(2,0x8f6a39,1).strokeRect(-2,-2,h.width*T+4,h.height*T+4);
 scene.add.image(0,0,'room-'+h.tier).setOrigin(0).setDisplaySize(h.width*T,h.height*T).setDepth(-4);
 const furniture=new Set<Phaser.GameObjects.Image>();
 const movingLight=new Map<Phaser.GameObjects.Image,string>();
 const animate=!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const effects=scene.add.graphics().setDepth(h.height-.1).setBlendMode('ADD');
 function place(key:string,f:{x:number;y:number;w:number;h:number}){
  const sprite:Phaser.GameObjects.Image=scene.add.image(0,0,'home-'+key);
  const b=furnitureBounds(key,f,sprite.width/sprite.height);
  const shadow=scene.add.ellipse((f.x+f.w/2)*T,(f.y+f.h-.15)*T,b.width*T*.95,T*.33,0x1a0d16,.37).setDepth(-2);
  sprite.setOrigin(0).setPosition(b.left*T,b.top*T).setDisplaySize(b.width*T,b.height*T).setDepth(f.y+f.h-.1);
  furniture.add(sprite);
  if(animate&&['lamp','fish','hearth','fountain'].includes(key))movingLight.set(sprite,key);
  return {sprite,shadow};
 }
 function interact(img:any,id:'settings'|'exit'){
  img.setInteractive({useHandCursor:true});
  img.on('pointerover',()=>scene.hoverHousing=id);
  img.on('pointerout',()=>scene.hoverHousing=undefined);
  img.on('pointerdown',(_p:any,_x:any,_y:any,event:any)=>{event?.stopPropagation();scene.approachHouse(id);});
 }
 for(const f of h.village?[]:houseFurniture(h.width,h.height,h.tier)){
  const {sprite}=place(fixedDecor[f.frame],f);
  if(f.kind!=='crystal')continue;
  if(h.mine)interact(sprite,'settings');
  const cx=(f.x+.5)*T,cy=(f.y+.14)*T;
  const aura=scene.add.ellipse(cx,cy,T*1.25,T*1.3,0x69fff5,.13).setDepth(f.y+.91).setBlendMode('ADD');
  if(animate)scene.tweens.add({targets:aura,alpha:.27,scale:1.18,duration:1550,yoyo:true,repeat:-1});
  if(h.mine)scene.add.text(cx,cy-T*.93,'家具・設定',{fontFamily:'Meiryo',fontSize:'12px',color:'#e0fffd',backgroundColor:'#082532d9',padding:{x:6,y:3}}).setOrigin(.5).setDepth(f.y+1);
 }
 const doorX=(Math.floor(h.width/2)+.5)*T;
 const exit=scene.add.image(doorX,(h.height-.04)*T,'home-exit').setOrigin(.5,1).setDisplaySize(T*1.38,T*1.42).setDepth(h.height);
 interact(exit,'exit');
 scene.add.text(doorX,(h.height-.39)*T,'町へ出る',{fontFamily:'Meiryo',fontSize:'12px',color:'#ffe5a3',backgroundColor:'#211015d9',padding:{x:4,y:2}}).setOrigin(.5).setDepth(h.height+.1);
 const displayed=new Map<string,ReturnType<typeof place>&{x:number;y:number}>();
 let previous:Furnishing[]|undefined,lastX=NaN,lastY=NaN;
 function refresh(){
  const room=scene.packet.house;
  if(room?.id!==h.id||previous===room.furnishings)return;
  previous=room.furnishings;
  lastX=NaN;
  const items=new Map(placedFurniture(room).map(f=>[f.id,f]));
  for(const [id,old] of displayed){
   const f=items.get(id);
   if(f&&old.x===f.x&&old.y===f.y)continue;
   furniture.delete(old.sprite);movingLight.delete(old.sprite);
   old.sprite.destroy();old.shadow.destroy();displayed.delete(id);
  }
  for(const [id,f] of items)if(!displayed.has(id))displayed.set(id,{...place(f.key,f),x:f.x,y:f.y});
 }
 refresh();
 scene.events.on('update',refresh);
 // Use one low-rate overlay for light, bubbles and ripples. Furniture itself stays still.
 let lastLight=0,lit=false;
 function updateDecor(now:number){
  const actor=scene.actors?.get(scene.packet.active?.id)?.anchor;
  if(actor&&(actor.x!==lastX||actor.y!==lastY)){
   lastX=actor.x;lastY=actor.y;
   for(const item of furniture){
    const covers=item.depth>lastY/T+.2&&lastX>item.x-12&&lastX<item.x+item.displayWidth+12
     &&lastY+24>item.y&&lastY<item.y+item.displayHeight;
    item.setAlpha(covers?.48:1);
   }
  }
  if(now-lastLight<80||(!movingLight.size&&!lit))return;
  lastLight=now;
  effects.clear();lit=movingLight.size>0;
  const view=scene.cameras.main.worldView;
  for(const [img,key] of movingLight){
   const w=img.displayWidth,height=img.displayHeight,x=img.x+w/2,y=img.y;
   if(x<view.left-w||x>view.right+w||y+height<view.top||y>view.bottom||img.alpha<1)continue;
   const phase=now*.001+x;
   if(key==='fish'){
    for(let i=0;i<4;i++){
     const u=(phase*.43+i*.27)%1;
     effects.lineStyle(1,0xc9fbff,.58*Math.sin(Math.PI*u))
      .strokeCircle(x+(i%2?.28:-.29)*w+Math.sin(phase+i*2)*2,y+height*(.64-u*.4),1.1+u);
    }
   }else if(key==='fountain'){
    const u=phase%1;
    effects.lineStyle(1,0x81efff,.65*(1-u)).strokeEllipse(x,y+height*.56,w*(.19+u*.56),height*(.05+u*.10));
   }else{
    const fire=key==='hearth',cy=y+height*(fire?.74:.22);
    const flicker=fire?.76+.14*Math.sin(phase*11)+.1*Math.sin(phase*17):.86+.12*Math.sin(phase*2);
    for(let i=1;i<=4;i++)effects.fillStyle(0xff9741,(5-i)*.035*flicker).fillCircle(x,cy,i*w*.094*flicker);
   }
  }
 }
 scene.events.on('update',updateDecor);
 scene.events.once('shutdown',()=>{
  scene.events.off('update',refresh);
  scene.events.off('update',updateDecor);
 });
}
