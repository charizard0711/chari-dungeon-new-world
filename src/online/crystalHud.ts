import {isTwoHanded} from '../equipmentRules';
import {wingHud} from './wingHud';
import type Phaser from 'phaser';
import {Audio} from '../audio/manager';
import {GAME_W,GAME_H,IS_MOBILE,MAP_X,MAP_Y,MAP_W,MAP_H} from '../layout';
import {mountMiniMap} from './miniMap';
import './crystalHud.css';

type CaptionScene=Phaser.Scene & {overlayMode?:string};
type CaptionStyle={width:number;height:number;size:number;center?:boolean;source?:Phaser.GameObjects.Text};
const hudCaptions=new WeakMap<CaptionScene,{root:HTMLDivElement;mirrors:{caption:HTMLSpanElement;source:Phaser.GameObjects.Text}[]}>();

/** UI lettering is rasterized at the viewport size rather than enlarged with the game framebuffer. */
export function hudCaption(scene:CaptionScene,x:number,y:number,text:string,style:CaptionStyle){
 let layer=hudCaptions.get(scene);
 if(!layer){
  const canvas=scene.game.canvas,root=document.createElement('div');
  const mirrors:{caption:HTMLSpanElement;source:Phaser.GameObjects.Text}[]=[];
  root.className='zero-hud-captions';root.setAttribute('aria-hidden','true');document.body.append(root);
  const fit=()=>{
   const rect=canvas.getBoundingClientRect();
   root.style.left=rect.left+'px';root.style.top=rect.top+'px';
   root.style.setProperty('--caption-x',String(rect.width/GAME_W));
   root.style.setProperty('--caption-y',String(rect.height/GAME_H));
  };
  const sync=()=>{
   const hide=!!scene.overlayMode&&scene.overlayMode!=='none';
   if(root.hidden!==hide)root.hidden=hide;
   if(hide)return;
   for(const {caption,source}of mirrors){
    if(caption.textContent!==source.text)caption.textContent=source.text;
    const muted=source.style.color==='#6b7c8c';
    if(caption.classList.contains('muted')!==muted)caption.classList.toggle('muted',muted);
   }
  };
  const resize=new ResizeObserver(fit);
  resize.observe(canvas);window.addEventListener('resize',fit);window.addEventListener('scroll',fit);fit();
  scene.events.on('postupdate',sync);
  scene.events.once('shutdown',()=>{
   scene.events.off('postupdate',sync);resize.disconnect();
   window.removeEventListener('resize',fit);window.removeEventListener('scroll',fit);root.remove();hudCaptions.delete(scene);
  });
  layer={root,mirrors};hudCaptions.set(scene,layer);
 }
 const caption=document.createElement('span');
 caption.textContent=text;
 caption.className=style.center?'zero-hud-caption centered':'zero-hud-caption';
 for(const [key,value]of Object.entries({left:x,top:y,width:style.width,height:style.height,size:style.size}))caption.style.setProperty('--caption-'+key,value+'px');
 layer.root.append(caption);
 if(style.source){
  caption.translate=false;style.source.setVisible(false);
  layer.mirrors.push({caption,source:style.source});
 }
}

function panelBackdrop(scene: Phaser.Scene, x: number, y: number, w: number, h: number,
 paint: (graphics: Phaser.GameObjects.Graphics, left: number, top: number) => void) {
 if (!IS_MOBILE) {
  const graphic = scene.add.graphics();
  paint(graphic, x, y);
  return graphic;
 }

 // Bake stationary mobile backdrops once. Pad the centered strokes and render
 // at 2× so rounded edges stay smooth when composited at their original size.
 const pad = 3;
 const density = 2;
 const width = w + 2 * pad;
 const height = h + 2 * pad;
 const graphic = scene.make.graphics({x: 0, y: 0}, false).setScale(density);
 paint(graphic, pad, pad);
 const backdrop = scene.add.renderTexture(x - pad, y - pad, width * density, height * density)
  .setOrigin(0).setDisplaySize(width, height).setName('mobile-hud-panel-backdrop');
 backdrop.draw(graphic);
 graphic.destroy();
 return backdrop;
}

/** Geometry shared by canvas HUD and the DOM inventory/chat docks. */
export function crystalPanel(scene:any,x:number,y:number,w:number,h:number,title?:string){
 const backdrop = panelBackdrop(scene, x, y, w, h, (graphic, left, top) => {
  graphic.fillStyle(0x201c19,.98).fillRoundedRect(left,top,w,h,10);
  graphic.lineStyle(4,0x956032,.10).strokeRoundedRect(left,top,w,h,10);
  graphic.lineStyle(1,0xa77d50,.85).strokeRoundedRect(left,top,w,h,10);
  graphic.lineStyle(1,0x876143,.3).strokeRoundedRect(left+4,top+4,w-8,h-8,7);
 });
 const frame=scene.add.container(0,0,[backdrop]);
 if(IS_MOBILE&&h>150&&scene.textures.exists('crystal_corner'))for(const [cx,cy,fx,fy] of [[x+21,y+21,false,false],[x+w-21,y+21,true,false],[x+21,y+h-21,false,true],[x+w-21,y+h-21,true,true]])frame.add(scene.add.image(cx,cy,'crystal_corner').setDisplaySize(44,44).setFlip(fx,fy).setAlpha(.85));
 if(title)frame.add(scene.add.text(x+(h>150?48:16),y+7,title,{fontFamily:'Meiryo',fontSize:'12px',color:'#f4ce89',fontStyle:'bold'}));return frame;
}
/** Plain charcoal panels for information that needs maximum contrast. */
export function neutralHudPanel(scene:any,x:number,y:number,w:number,h:number,title?:string){
 const backdrop = panelBackdrop(scene, x, y, w, h, (graphic, left, top) => {
  graphic.fillStyle(0x171516,.99).fillRoundedRect(left,top,w,h,5);
  graphic.lineStyle(1,0xb29361,.85).strokeRoundedRect(left,top,w,h,5);
  graphic.lineStyle(1,0xffffff,.12).lineBetween(left+5,top+2,left+w-5,top+2);
  graphic.lineStyle(1,0x000000,.6).lineBetween(left+5,top+h-2,left+w-5,top+h-2);
 });
 const root=scene.add.container(0,0,[backdrop]);if(title)root.add(scene.add.text(x+12,y+7,title,{fontFamily:'Meiryo',fontSize:'12px',color:'#e8eaed',fontStyle:'bold'}));return root;
}
function resourceBar(g:any,x:number,y:number,w:number,h:number,ratio:number,health:boolean){
 ratio=Math.max(0,Math.min(1,ratio));const key=[x,y,w,h,ratio,health].join(':');if(g.getData('resource-key')===key)return;g.setData('resource-key',key);g.clear().fillStyle(health?0x33181c:0x181a1c).fillRoundedRect(x,y,w,h,h/2);
 if(ratio>0){g.fillStyle(health?0xce2235:0xb28d4c).fillRoundedRect(x,y,w*ratio,h,h/2);g.fillStyle(health?0xff4c59:0xe2c280,.9).fillRoundedRect(x+1,y+1,Math.max(1,w*ratio-2),Math.max(2,h*.35),h/4);}
 g.lineStyle(1,health?0x9c4a54:0x9e865c).strokeRoundedRect(x,y,w,h,h/2);
}
export const MENU_ART_KEY='zero_rpg_menu_icons';
export const MENU_ART_PATH='assets/online/menu-a-v1/icons.webp';

export function crystalMenu(h:any,mobile=false){
 const inventory={frame:0,label:'持ち物',run:()=>h.openInventory()},codex={frame:1,label:'冒険図鑑',run:()=>h.setOverlay('codex')};
 const items=[inventory,codex,
  {frame:2,label:'フレンド',run:()=>h.townUI?.open('friends')},
  {frame:3,label:'クラン',run:()=>h.townUI?.open('guild')},
  {frame:4,label:'スキル',run:()=>h.townUI?.open('skills')},
  {frame:5,label:'エモート',run:()=>h.inboxUI?.emotes()},
 ];
 items.push({frame:-3,label:'村管理',run:()=>h.gs.villageUI?.open()},{frame:-4,label:'村を探す',run:()=>h.gs.villageUI?.visit()});
 if(mobile)items.splice(2,0,
  {frame:-1,label:'ログ',run:()=>h.setOverlay('details')},
  {frame:-2,label:'マップ',run:()=>h.townUI?.openMap()},
 );
 items.forEach(({frame,label,run},index)=>{
  const w=mobile?35:108,height=mobile?32:32;
  const x=mobile?6+index*37:1044+index%2*112,y=mobile?802:420+Math.floor(index/2)*35;
  const frameArt=h.add.graphics(),corner=mobile?4:6;
  const octagon=(inset:number)=>{
   const left=x+inset,right=x+w-inset,top=y+inset,bottom=y+height-inset,c=corner-inset*.55;
   return [{x:left+c,y:top},{x:right-c,y:top},{x:right,y:top+c},{x:right,y:bottom-c},
    {x:right-c,y:bottom},{x:left+c,y:bottom},{x:left,y:bottom-c},{x:left,y:top+c}];
  };
  const outer=octagon(0),rim=octagon(1),inner=octagon(3);
  const paint=(hover:boolean)=>{
   frameArt.clear().fillStyle(0x181516).fillPoints(outer,true);
   frameArt.lineStyle(1,hover?0xfff0af:0xe5bb7e).strokePoints(outer,true);
   frameArt.lineStyle(2,0x775334).strokePoints(rim,true);
   frameArt.fillStyle(hover?0x543e2a:0x262120).fillPoints(inner,true);
   frameArt.lineStyle(1,hover?0xffe7b4:0xffdc8a,.85).lineBetween(x+corner+1,y+1,x+w-corner-1,y+1);
  };
  paint(false);
  const size=mobile?18:26;
  if(frame===-4){
   const globe=h.add.graphics().setPosition(x+(mobile?w/2:21),y+(mobile?10:height/2)).setName('village-search-globe');
   const radius=mobile?7:9;
   globe.lineStyle(mobile?1.4:2,0xedc579).strokeCircle(0,0,radius).strokeEllipse(0,0,radius,2*radius);
   for(const lat of [-.45,.45])globe.lineBetween(-radius*.88,lat*radius,radius*.88,lat*radius);
  }else if(frame===-3)h.add.text(x+8,y+(mobile?0:4),'🏡',{fontSize:mobile?'14px':'20px'});else
  h.add.image(x+(mobile?w/2:21),y+(mobile?10:16),frame>=0?MENU_ART_KEY:frame===-1?'ui_nav_damage_log':'ui_online_map',frame>=0?frame:undefined).setDisplaySize(size,size);
  const caption=mobile&&frame===-4?'訪問':mobile&&frame===1?'図鑑':mobile&&frame===2?'友達':label;
  hudCaption(h,mobile?x:x+41,y+(mobile?18:4),caption,{width:mobile?w:w-44,height:mobile?14:24,size:mobile?9:12,center:mobile});
  h.add.zone(x,y,w,height).setName('rpg-menu-'+frame).setOrigin(0).setInteractive({useHandCursor:true})
   .on('pointerover',()=>paint(true)).on('pointerout',()=>paint(false)).on('pointerdown',()=>{void Audio.playSe('click');run();});
  if(frame===2||frame===3)requestBadge(h,frame===2?'friends':'guild',x+w-(mobile?3:8),y+(mobile?4:7));
 });
}
export function requestBadge(h:any,kind:'friends'|'guild',x:number,y:number){
 const circle=h.add.circle(x,y,8,0xd5294a).setVisible(false);
 const text=h.add.text(x,y,'',{fontFamily:'sans-serif',fontStyle:'bold',fontSize:'9px',color:'#fff'}).setOrigin(.5).setVisible(false);
 (h.requestBadges??={})[kind]={circle,text,count:0};
}
export function refreshRequestBadges(h:any){
 const counts={friends:h.gs.packet.friends?.filter((f:{status:string;incoming:boolean})=>f.status==='pending'&&f.incoming).length??0,
  guild:h.gs.packet.guildRequests?.filter((r:{incoming:boolean})=>r.incoming).length??0};
 for(const kind of ['friends','guild'] as const){
  const badge=h.requestBadges?.[kind],count=counts[kind];
  if(!badge||badge.count===count)continue;
  badge.count=count;badge.circle.setRadius(count>9?10:8).setVisible(count>0);
  badge.text.setText(String(count)).setVisible(count>0);
 }
}
export function crystalStatus(h:any){
 h.expText=undefined;h.lastExpRatio=undefined;const style={fontFamily:'Meiryo',fontSize:'12px',color:'#e5e7ea'};h.L.hpBar={x:246,y:75,w:188};
 h.statusText=h.add.text(20,61,'',{...style,fontSize:'13px'});h.hpLabel=h.add.text(246,52,'',{...style,fontSize:'11px'});h.hpBar=h.add.graphics();h.atkLabel=h.add.text(714,61,'',style);
 h.expBar=h.add.graphics();neutralHudPanel(h,1044,47,228,129);hudCaption(h,1056,52,'周辺マップ',{width:192,height:18,size:13});h.miniMap=mountMiniMap(h,()=>h.townUI?.openMap());
 h.wingReadout=wingHud(hudCaptions.get(h)!.root);
 h.panel(1044,224,228,188);hudCaption(h,1139,227,'装備',{width:154,height:18,size:13});h.equipSlots=[];h.equipIconSize=36;
 for(const [kind,tag,x,y,index] of [['weapon','武器',1054,245,0],['armor','服',1054,295,1],['shield','盾',1164,245,2]] as const){const bg=h.add.graphics(),icon=h.add.image(x+28,y+21,'coin').setDisplaySize(36,36),name=h.add.text(x+76,y+21,tag,{...style,fontSize:'10px'}).setOrigin(.5),sub=h.add.text(0,0,'').setVisible(false);h.equipSlots.push({kind,tag,bg,icon,name,sub,rect:[x,y,100,42]});h.add.zone(x,y,100,42).setOrigin(0).setInteractive({useHandCursor:true}).on('pointerover',()=>h.showEquipmentTooltip(kind,x,y)).on('pointerout',()=>h.hideTooltip()).on('pointerdown',()=>{h.hideTooltip();if(kind==='shield'&&isTwoHanded(h.gs.player.weapon))return;h.pickSlot=index;h.setOverlay('pick');});}
 for(const slot of h.equipSlots){const [x,y]=slot.rect;hudCaption(h,x+53,y+11,slot.tag,{width:46,height:20,size:11,center:true,source:slot.name});}
 for(const old of [h.hpBar,h.statusText,h.hpLabel,h.atkLabel])old.setVisible(false);
 h.codexText=undefined;h.paperDoll=undefined;
}
export function crystalRefresh(h:any){
 const p=h.gs.player;
 if(!IS_MOBILE){h.wingReadout?.(p,h.gs.playerAttackMs,h.gs.moveStepMs,!!h.gs.inDungeon);return;}
 h.statusText.setText(`${p.name}  Lv.${p.level}`);h.hpLabel.setText(`HP ${p.hp}/${p.hpMax}`);
 if(!h.expText)h.expText=h.add.text(IS_MOBILE?220:458,IS_MOBILE?88:52,'',{fontFamily:'Meiryo',fontSize:IS_MOBILE?'8px':'11px',color:'#bbb7ac'});
 h.expText.setText(`EXP ${p.exp} / ${p.expNext}`);h.expBar??=h.add.graphics();
 resourceBar(h.hpBar,IS_MOBILE?20:246,IS_MOBILE?95:75,IS_MOBILE?180:188,IS_MOBILE?9:10,p.hp/Math.max(1,p.hpMax),true);
 resourceBar(h.expBar,IS_MOBILE?220:458,IS_MOBILE?100:75,IS_MOBILE?148:235,IS_MOBILE?4:10,p.exp/Math.max(1,p.expNext),false);
 h.goldText?.setText(`${p.gold.toLocaleString()} G`);
}
export function crystalMiniMap(h:any,time:number){
 h.miniMap?.update(time,h.gs);
}
export function crystalFrames(h:any){const g=h.add.graphics();g.lineStyle(1,0xdcbc80,.85).strokeRoundedRect(MAP_X-1,MAP_Y-1,MAP_W+2,MAP_H+2,8);}
