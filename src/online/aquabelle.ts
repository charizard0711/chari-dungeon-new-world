import type Phaser from 'phaser';
import {shopLotBlocked,TOWN_SOUTH} from './villageShops';
import {drawSouthStreet} from './southStreet';
export const aqua=!!(import.meta as any).env?.VITE_ZERO_GAME_WS || (import.meta as any).env?.DEV && typeof location!=='undefined' && location.pathname.endsWith('/hud-check.html') && new URLSearchParams(location.search).has('aqua');
const T=48;
// World coordinates stay on the same 48 px grid as the normal town.
function surface(x:number,y:number){
 if(x<0||x>=25||y<3||y>27)return 'edge';
 if(y>=26)return x>=12&&x<=13?'stone':'edge';
 if(y>=18&&y<=21&&((x>=1&&x<=3)||(x>=6&&x<=8)||(x>=16&&x<=18)||(x>=20&&x<=24)))return 'grass';
 if(y>=24&&(x<3||x>=22))return 'grass';
 if(y===11&&(x===9||x===16))return 'water';
 if(y===13&&(x<=3||x===8||x===9||x>=22))return 'grass';
 if(y===14&&(x===7||x===8||x===9||x===22||x===23))return 'grass';
 if(y>=14)return 'stone';
 if((x<6||x>=20)&&y<=10)return 'stone';
 if(x>=9&&x<17&&y>=8&&y<=11)return 'stone';
 if(y===9||y===10)return 'across';
 if(y>=12&&x>=12&&x<=13)return 'south';
 return 'water';
}
export const aquaBarrel={x:12,y:20} as const;
const fixtures=new Set(['1,8','2,8','23,9','24,9','10,14','15,14','17,14','5,14','22,14','1,10','10,8','12,9','13,9','1,14',aquaBarrel.x+','+aquaBarrel.y,'10,24','15,24','17,15','20,14','21,14','18,14','19,14','5,24','19,24','2,14','3,14','4,14','9,8','16,8','9,11','16,11','0,10','24,10','0,8','24,8','23,14','24,14']);
export function lagoonBlocked(x:number,y:number){
 if(y>=26)return x<0||x>=25||y>TOWN_SOUTH||shopLotBlocked(x,y);
 const tile=surface(x,y);
 if(tile==='grass'||tile==='edge'||tile==='water'||fixtures.has(x+','+y))return true;
 if(y<8||y>25)return true;
 if(y===8&&x>=20)return true;
 return false;
}
export function prepareAqua(s:Phaser.Scene){
 for(const id of ['buildings','tiles'])s.load.image('village-'+id,'assets/villages/'+id+'.webp');
 for(const k of ['props','floor','landmarks','banks'])s.load.image('aq-'+k,'assets/online/aquabelle/'+k+'.webp');
}
export function drawAqua(s:Phaser.Scene,plaza:Map<string,Phaser.GameObjects.Image>){
 prepareCrystal(s);
const village=(s as any).packet?.village;
 const row=['drake','lunar','prism','shade'].indexOf(village?.race);
 const terrain=s.textures.get('village-tiles');
 const unit=terrain.getSourceImage().width/16;
 if(!terrain.has('tile0'))for(let j=0;j<16;j++)for(let i=0;i<16;i++){
  const x=Math.round(i*unit),y=Math.round(j*unit);
  terrain.add('tile'+(j*16+i),0,x,y,Math.round((i+1)*unit)-x,Math.round((j+1)*unit)-y)
 }
 const cam=s.cameras.main;
 cam.setZoom(1).setBounds(-3*T,2*T,31*T,(TOWN_SOUTH+2)*T);
 const floor=s.textures.get('aq-floor'),land=s.textures.get('aq-landmarks');
 if(!land.has('gate')){
 land.add('gate',0,6,67,640,549);land.add('market',0,653,42,589,574);
 land.add('wall',0,7,730,618,425);land.add('falls',0,643,662,597,532);
 }
 if(!floor.has('s0')){
 for(let i=0;i<36;i++)floor.add('s'+i,0,i%6*104,Math.floor(i/6)*104,105,105);
 for(let i=0;i<16;i++)floor.add('w'+i,0,629+i%4*155,2+Math.floor(i/4)*155,155,155);
 for(let i=0;i<16;i++)floor.add('grass'+i,0,2+i%4*155,629+Math.floor(i/4)*155,155,155);
 floor.add('deck',0,630,631,617,617);
 }
 const map=s.add.renderTexture(-3*T,2*T,31*T,26*T).setOrigin(0).setDepth(-100);
 const stamp=s.make.image({key:'aq-floor',add:false}).setOrigin(0);
 const g=s.add.graphics().setDepth(-97),sparks:number[][]=[];
 for(let y=2;y<=27;y++)for(let x=-3;x<28;x++){
 const tile=surface(x,y),wet=tile==='water',across=tile==='across';
 const key=tile==='grass'||tile==='edge'?'grass'+((x+4)%4+y%4*4):wet?'w'+(x%4+y%4*4):tile==='stone'?'s'+(x%6+y%6*6):'deck';
 stamp.setTexture('aq-floor',key).setDisplaySize(T+.25,T+.25).setAngle(across?90:0);
 if(row>=0){
  const col=wet?1:tile==='edge'||tile==='grass'?2:tile==='stone'?0:3;
  stamp.setTexture('village-tiles','tile'+(row*64+(y%4)*16+col*4+(x+4)%4)).setDisplaySize(T+.25,T+.25).setAngle(0);
 }
 map.draw(stamp,(x+3+Number(across&&row<0))*T,(y-2)*T);
 if(!wet)continue;
 g.fillStyle(0x003a6c,Math.max(0,.25-.065*Math.abs(y-6))).fillRect(x*T,y*T,T,T);
 for(let i=0;i<5;i++)sparks.push([(x+.12+Math.random()*.76)*T,(y+.15+Math.random()*.7)*T,Math.random()*6.28]);
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
 const other=surface(x+dx,y+dy);if(other==='water'||other==='edge')continue;
 if(other==='grass')continue;
 const px=(x+Number(dx>0))*T,py=(y+Number(dy>0))*T,deck=other!=='stone';
 for(const [size,c] of [[13,0x143c47],[9,deck?0x542b14:0x896447],[5,deck?0xd89149:0xffe3b1],[1,0xfff7c9]])
 g.lineStyle(size,c,size===13?.47:1).lineBetween(px,py,px+Math.abs(dy)*T,py+Math.abs(dx)*T);
 }
 }
 stamp.destroy();
 drawSouthStreet(s,row>=0?'village-tiles':'aq-floor',row>=0?'tile'+row*64:'s0');
 for(const [x,y] of [[6,9],[6,11],[9,9],[9,11],[17,9],[17,11],[20,9],[20,11],[12,12],[14,12],[12,14],[14,14]]){
 g.fillStyle(0x4a2418).fillRoundedRect(x*T-6,y*T-11,12,16,2).fillStyle(0xffdc8a).fillCircle(x*T,y*T-10,7).fillStyle(0x8f4922).fillCircle(x*T,y*T-10,4);
 }
 for(const r of [1.53,1.64])g.lineStyle(2,0xbd8642,.84).strokeCircle(13*T,9.65*T,r*T);
 const feature=(key:string,x:number,y:number,w:number,h:number,z:number)=>s.add.image(x*T,y*T,'aq-landmarks',key).setOrigin(.5,1).setDisplaySize(w*T,h*T).setDepth(z);
const banks=s.textures.get('aq-banks');
 const cuts=[[45,0,223,313],[306,90,311,221],[622,106,315,192],[953,113,279,171],[8,349,299,251],[316,398,310,178],[736,333,90,278],[944,334,300,279],[12,638,295,266],[324,652,281,241],[625,630,320,275],[997,704,224,167],[89,913,136,338],[316,961,295,270],[694,946,173,298],[945,989,308,246]];
 if(!banks.has('b0'))cuts.forEach(([x,y,w,h],i)=>banks.add('b'+i,0,x,y,w,h));
 const detail=(id:number,x:number,y:number,w:number,h:number,z=y-.1)=>s.add.image(x*T,y*T,'aq-banks','b'+id).setVisible(row!==0||![3,10].includes(id)).setTint([0xff9159,0xffcdf2,0xbbecff,0xc7a1fa][row]??0xffffff).setOrigin(.5,1).setDisplaySize(w*T,h*T).setDepth(z);
 // Plant the forest beyond the playable banks, with two layers of canopy.
 for(let i=0;i<22;i++)prop(8,-3+i*1.57,5.94+.36*Math.sin(i*4),3.1,3.32,-75);
 for(const side of [-1,1])for(let i=0;i<14;i++){
 const x=12.5+side*(13.3+.45*Math.sin(i*9));
 prop(8,x,5+i*1.76,3.49,3.24,-65+i);
 detail(12,x-side*.88,5.6+i*1.79,1.21,3.1,-53+i);
 }
 // Keep the canopy south of the storefronts and their walkable forecourt.
 for(let i=0;i<17;i++){
  const x=-2+i*1.85;if(x>10.7&&x<15)continue;
  prop(8,x,TOWN_SOUTH+2.54+Math.cos(i*4)*.22,2.89,2.81,TOWN_SOUTH+1);
  detail(13,x,TOWN_SOUTH+1.68,1.41,1.15,TOWN_SOUTH+1.1);
 }
 for(const x of [11,15])detail(14,x,TOWN_SOUTH+.15,.92,1.78,TOWN_SOUTH-.6);
 detail(15,13,TOWN_SOUTH+1.55,2.82,1.56,TOWN_SOUTH+.85);
 for(const x of [11.6,14.38])detail(2,x,TOWN_SOUTH+1.95,1.19,.78,TOWN_SOUTH+1.4);
 for(const x of [1.5,23.5]){
  prop(8,x,25.96,3.22,2.92,24.8);
  detail(13,x,25.88,2.8,1.36,25.1);
 }
 for(const x of [10.5,15.5])prop(10,x,25,1.13,.86);
 for(const x of [5.5,19.5])prop(13,x,24.94,1.47,.82);
 for(const x of [3.5,21.5])detail(13,x,26.18,1.55,1.06);
 for(const x of [8.5,16.5])prop(11,x,26.5,.71,1.87);
 for(const x of [2.5,7.5,17.5,22.5]){
  g.lineStyle(1,0xbc884b,.7).strokeRect((x-1.46)*T,22.08*T,2.92*T,.83*T);
  g.lineStyle(1,0x98693c,.55).strokeRect((x-1.38)*T,22.16*T,2.76*T,.67*T);
 }
 for(const r of [1.53,1.64])g.lineStyle(2,0xbd8642,.76).strokeCircle(13*T,23*T,r*T);
 for(const x of [2.5,7.5,17.5,22.5]){
  for(const side of [-1,1]){
   const edge=x+side*(x===22.5?1.95:1.14);
   detail(13,edge,19.6,1.13,1.2,18.1);
   prop(10,edge,21.97,.85,.59,22);
  }
 }
 // The lip and splash coordinates share the waterfall dimensions.
 const cascades=[[8.68,6.64,2.45,2.42],[10.58,7.05,1.88,1.78],[15.65,6.64,2.36,2.69],[18.83,7.26,2.35,1.83],[13,7.42,2.4,.93]];
 for(const [x,y,w,h] of cascades)feature('falls',x,y,w,h,-60+y).setTint([0xff7528,0xffd5f2,0xffffff,0xc18aff][row]??0xffffff);
 feature('gate',13,6.65,3.18,2.65,-54);
 for(const [x,y,w,h] of [[7.32,6.67,1.55,3.09],[9.58,6.67,1.16,2.55],[11.52,6.93,.96,2.36],[14.48,6.84,.86,2.21],[17.23,7.24,1.85,3.77],[19.98,7.55,1.26,2.86]])detail(0,x,y,w,h,-49);
 for(const [x,y,w] of [[8.48,7.16,1.16],[9.65,7.28,1.32],[11.55,7.34,.93],[14.65,7.19,1.17],[17.35,7.57,1.95],[19.85,8.01,1.4],[6.45,8.69,1.22],[1.2,12.55,2.4],[5.18,12.41,1.74],[10.63,13.31,1.24],[15.02,13.84,1.34],[21.14,12.61,1.37],[23.63,12.91,2.28]])detail(1,x,y,w,w*.53,-39);
 for(const [x,y,w] of [[9.07,8.28,1.72],[11.48,7.87,1.33],[16.42,8.18,1.63],[18,7.4,1.24],[6,8.02,1.12],[21.72,12.43,1.33],[.91,12.37,1.9]])detail(2,x,y,w,w*.54,-37);
 for(const [x,y,w] of [[8.09,8.57,.83],[15.74,7.64,.64],[18.45,8.58,1.24],[4.42,13.16,1.37],[9.37,12.98,.84],[15.91,13.34,.7],[17.48,12.1,1.29],[22.68,13.32,1.14]])detail(3,x,y,w,w*.52,-34);
 // Stone quays with a raised landing on the south side.
 for(const [x,y,w] of [[1.5,12.04,3],[4,12.04,2],[10.99,12.87,2],[15,12.86,2],[21,11.96,2],[23.5,12.04,3]])feature('wall',x,y,w+.04,1.12,-61);
 for(const x of [11,15])prop(14,x,12.86,.54,1.14,-35);
 for(const [x,y,w] of [[5.48,11.62,1.06],[9.5,11.67,1.04],[16.5,11.68,1.04],[19.49,11.66,1.04]])detail(5,x,y,w,.68,-62);
 for(const x of [6,9,17,20])for(const y of [9,11])detail(6,x,y+.12,.31,.84,1);
 for(const x of [12,14])for(const y of [12,14])detail(6,x,y+.11,.31,.84,1);
 detail(4,13,15,2.17,1.05,-10);
 detail(4,3.5,8.91,1.79,.92,-10);
 for(const x of [1.4,5.45,19.95,23.45])prop(8,x,6.85,3.3,3.22,-47);
 plaza.set('マイハウス',prop(0,3.55,7.97,4.7,4.25,7.81));
 prop(1,6.29,7.65,2.74,2.92,6.48);
 detail(8,1.61,9,1.55,1.3);
 detail(9,23.85,10,1.28,1.02);
 detail(9,5.45,14.96,1.03,.91);
 detail(10,6.52,13.94,2.1,1.69,-26);
 detail(11,17.19,14.57,.81,.56);
 detail(15,3.33,13.71,2.89,1.88,14.94);
 for(const x of [10.86,15.11])detail(14,x,14.9,.79,1.39);
 for(const [x,y,w] of [[1,10.93,1.68],[5.58,11.12,.96],[9.51,11.36,1.43],[16.45,11.65,1.3],[20.57,11.04,1.21],[24.26,11.13,1.71],[7.74,14.8,1.64],[9.38,14.77,1.44],[22.69,14.93,1.54]])detail(13,x,y,w,w*.74);
 plaza.get('冒険者マーケット')!.setTexture('aq-landmarks','market');
 for(const x of [9.5,16.5]){prop(11,x,8.77,.68,1.9);prop(10,x,8.98,1.07,.7);detail(3,x,12.18,.78,.43,-23)}
 for(const x of [1,24]){prop(8,x,8.96,2.12,2.42);detail(12,x,10.93,1.11,2.74)}
 prop(15,18.78,13.5,1.73,1.26);
 for(const x of [1.1,23.93])prop(8,x,14.97,2.43,2.6);
 detail(2,9.06,14.75,1.65,.91);
 for(const [x,y,w] of [[8.33,13.44,1.72],[9.46,13.46,1.53],[22.92,13.56,2.63],[6.88,14.24,1.28]])detail(1,x,y,w,w*.52,-28);
 detail(3,7.14,12.07,1.28,.67,-26);
 detail(2,8.72,13.98,2.15,1.06,-19);
 detail(2,22.84,14.12,2.13,1.19,-18);
 const X=(x:number)=>x*T,Y=(y:number)=>y*T;
 function prop(i:number,x:number,y:number,w:number,h:number,z=y-.16){
 return s.add.image(x*T,y*T,'aq-props','p'+i).setVisible(row!==0||i!==15).setTint([8,10,1,4].includes(i)?([0xff9856,0xffcced,0xcceeff,0xc395fa][row]??0xffffff):0xffffff).setOrigin(.5,1).setDisplaySize(w*T,h*T).setDepth(z);
 }
 function shop(name:string,x:number,y:number,w:number,h:number){
 return plaza.get(name)!.setOrigin(.5,1).setPosition(x*T,y*T).setVisible(true).setDisplaySize(w*T,h*T).setDepth(y-.16);
 }
 shop('訓練用の樽',aquaBarrel.x+.5,aquaBarrel.y+1,2,2);
 shop('魔法のガチャ',20.6,14.94,1.95,2.53);
 shop('冒険者マーケット',22.57,8.92,4.48,4.12);
 const extras:Phaser.GameObjects.Image[]=[];
 function decorate(settings:Record<string,string>={}){
  for(const img of extras.splice(0))img.destroy();
  [[1,8],[2,8],[23,9],[24,9],[1,14],[5,14],[10,14],[15,14]].forEach(([x,y],i)=>{
   const kind=settings[i];
   if(kind==='flowers')extras.push(detail(13,x+.5,y+1,1,.8));
   if(kind==='tree')extras.push(prop(8,x+.5,y+1,1.56,1.8));
   if(kind==='banner')extras.push(detail(14,x+.5,y+1,.8,1.42));
   if(kind==='lamp')extras.push(prop(11,x+.5,y+1,.65,1.63));
  });
 }
 decorate(village?.decor);
 s.events.on('decor',decorate);s.events.once('shutdown',()=>s.events.off('decor',decorate));
 // Layer the original counter in front of Mira's waist.
 prop(3,3.5,15,4.1,3.6,14);
 prop(3,3.5,15,4.1,3.6,14.95).setCrop(0,151,299,101);

 prop(13,10.49,8.87,1.16,.77);
 prop(13,18.69,14.7,1.6,.92);
 prop(10,1.01,15.2,1.4,.92);
 prop(10,22.1,15.12,1.1,.76);

 const wheel=prop(4,7.23,7.14,2.33,2.33,7.62).setOrigin(.5);
 detail(7,7.23,8.38,1.32,1.53,7.65);
 const spray=s.add.graphics().setDepth(7.7),fx=s.add.graphics().setDepth(-51),light=s.add.graphics().setDepth(10.25);
 // Bake the two shapes once. Reuse textures across town visits and sprites across frames.
 if(!s.textures.exists('aq-stream')||!s.textures.exists('aq-foam')){
  const brush=s.make.graphics({},false);
  if(!s.textures.exists('aq-stream'))brush.fillStyle(0xffffff).fillRoundedRect(0,0,8,36,4).generateTexture('aq-stream',8,36);
  if(!s.textures.exists('aq-foam'))brush.clear().fillStyle(0xffffff).fillCircle(8,8,8).generateTexture('aq-foam',16,16);
  brush.destroy();
 }
 const falls=cascades.flatMap(([x,y,w,h])=>Array.from({length:46},(_,i)=>{
  const diameter=2+i%3*.98;
  return {
   stream:s.add.image(0,0,'aq-stream').setDepth(-51).setOrigin(0).setTint([0xff952b,0xffcdde,0xe1ffff,0xd198ff][row]??0xe1ffff),
   foam:s.add.image(0,0,'aq-foam').setDepth(-51).setDisplaySize(diameter,diameter),
   speed:1.25+i%7*.09,phase:i*.618,width:1+i%2,
   x:X(x+Math.sin(i*87)*w*.81*.47),top:y-h*.81,span:h*.81-.26,
   base:x,bottom:Y(y-.12)+i%6,spread:w*.81*.46,offset:Math.cos(i*32)
  };
 }));
 let elapsed=0,last=-1;
 function tick(_:number,dt:number){
 elapsed+=Math.min(dt,65)*.001;wheel.rotation=elapsed*.53;
 if(elapsed-last<.03)return;last=elapsed;fx.clear();light.clear();spray.clear();
 for(let i=0;i<30;i++){const a=(elapsed*1.7+i*.618)%1;spray.fillStyle(row===0?0xffb323:0xdfffff,.85*(1-a)).fillCircle(7.23*T+Math.sin(i*17)*(24+a*15),8.27*T-36*a*(1-a)+i%4,1+i%2)}
 for(const [x,y,p] of sparks){const a=Math.sin(p+elapsed*2.3);if(a>0)fx.fillStyle(row===0?0xffcc33:0xdbffff,a*.75).fillEllipse(x+4*Math.cos(p+elapsed),y+2*a,9*a,1.4)}
 for(const d of falls){
  const t=(elapsed*d.speed+d.phase)%1;
  d.stream.setPosition(d.x,Y(d.top+d.span*(.35*t+.65*t*t)))
   .setDisplaySize(d.width,4+t*7).setAlpha(.63*Math.sin(t*Math.PI));
  d.foam.setPosition(X(d.base+d.offset*(d.spread+t*.25)),d.bottom-40*t*(1-t))
   .setAlpha(.82*(1-t));
 }
 for(let i=0;i<15;i++){const a=(elapsed*.28+i*.61)%1;light.fillStyle(0xcdffff,Math.sin(a*Math.PI)).fillCircle(13*T+Math.sin(i*52+elapsed)*33,9.36*T-92*a,1.6)}
 for(let i=1;i<=7;i++)light.fillStyle(0x32ffff,.032*(1+Math.sin(elapsed*2))).fillCircle(13*T,8.81*T,i*6);
 }
 s.events.on('update',tick);s.events.once('shutdown',()=>s.events.off('update',tick));
}

export function prepareCrystal(s:Phaser.Scene){
 const atlas=s.textures.get('aq-props');
 const boxes=[[5,10,310,305],[318,35,305,279],[629,39,313,272],[946,60,299,252],[25,343,267,267],[317,343,306,272],[652,339,263,278],[947,344,297,261],[4,631,309,293],[319,701,298,181],[635,682,296,212],[1046,632,100,299],[56,983,202,241],[330,1010,279,192],[699,942,173,300],[945,974,303,241]];
 if(!atlas.has('p0'))boxes.forEach(([x,y,w,h],i)=>atlas.add('p'+i,0,x,y,w,h));
}
