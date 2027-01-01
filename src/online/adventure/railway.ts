import {mapMessages} from '../mapMessages';
import {IS_MOBILE} from '../../layout';
import {createRailAudio} from './railAudio';
import {mountDungeonSign} from './dungeonSign';
import {drawPanelGloss} from './panelGloss';
import {mountCoveredSiding} from './coveredSiding';
import {prepareDeepRailArt,prepareExpress} from './deepRailArt';
import {mountStationArchitecture,prepareStationArt} from './stations';
import {railTilePath} from './railGeometry';
import {railwayForFloor,railPose} from './railRoute';

export function prepareRailArt(scene:any){
 if(scene.textures.exists('maze_rail_gate'))return;
 const atlas=scene.textures.get('maze_rail_atlas').getSourceImage() as HTMLImageElement;
 for(const [key,column]of [['maze_rail_gate',0],['maze_rail_tram',1]]as const){const c=document.createElement('canvas');c.width=atlas.width/2;c.height=atlas.height;c.getContext('2d')!.drawImage(atlas,column*c.width,0,c.width,c.height,0,0,c.width,c.height);scene.textures.addCanvas(key,c);}
}

export function railNow(scene:any){
 const {serverTime,clockReceivedAt}=scene.packet;
 return serverTime==null?Date.now():serverTime+performance.now()-(clockReceivedAt??performance.now());
}
export function mountRailStations(scene:any){
 prepareRailArt(scene);
 const floor=scene.packet.adventure.floor,winter=floor===2,{route,stations: stops}=railwayForFloor(floor);
 if(!winter)prepareStationArt(scene);
 const architecture=floor===1?mountStationArchitecture(scene):undefined,audio=createRailAudio(scene);const T=48,objects:any[]=[];
 const express=prepareExpress(scene,floor),origin=route[0];
 const parkedTrain=express?scene.add.image((origin.x+.5)*T,(origin.y+.45)*T-8,express,'east')
  .setDepth(origin.y+1).setDisplaySize(180,90).setName('landing-express'):winter?scene.add.image(31.5*T,98.9*T,'snow_rail','0').setOrigin(.5,1).setDepth(98.8).setDisplaySize(153,95):undefined;
 if(parkedTrain)objects.push(parkedTrain);
 const deepRail=prepareDeepRailArt(scene,floor);
 const sheet=!winter&&!deepRail?scene.textures.get('maze_rail_directions'):undefined;
 if(sheet&&!sheet.has('north')){const src=sheet.getSourceImage(),c=document.createElement('canvas');c.width=src.width;c.height=src.height;const ctx=c.getContext('2d')!;ctx.drawImage(src,0,0);const rgba=ctx.getImageData(0,0,c.width,c.height).data;for(const [i,name]of ['north','east','south','west'].entries()){const x0=Math.round((i%2)*src.width/2),y0=Math.round(Math.floor(i/2)*src.height/2),x1=Math.round((i%2+1)*src.width/2),y1=Math.round((Math.floor(i/2)+1)*src.height/2);let left=x1,top=y1,right=x0,bottom=y0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(rgba[(y*c.width+x)*4+3]>180){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}sheet.add(name,0,left,top,right-left+1,bottom-top+1);}}
 // Generate all six tiles from identical edge centres and gauge. Curves are tangent to straights.
 for(let frame=0;frame<6;frame++){const key=(winter?'snow-rail-connected-':'rail-connected-')+frame;if(scene.textures.exists(key))continue;const g=scene.add.graphics(),points=railTilePath(frame);
 g.fillStyle(winter?0x3b4d59:0x30383b).fillRect(0,0,T,T);
 for(let y=2;y<T;y+=6)for(let x=2;x<T;x+=6)g.fillStyle(winter?((x+y)%12?0x758c9b:0xb7cdd9):((x+y)%12?0x465054:0x222c30)).fillCircle(x+(y%3),y,2);
 for(let i=2;i<points.length;i+=6){const p=points[i],q=points[Math.min(i+1,points.length-1)],d=Math.hypot(q.x-p.x,q.y-p.y)||1,nx=-(q.y-p.y)/d,ny=(q.x-p.x)/d;g.lineStyle(5,0x39271d).lineBetween(p.x-nx*16,p.y-ny*16,p.x+nx*16,p.y+ny*16);g.lineStyle(3,0x8e6540).lineBetween(p.x-nx*16,p.y-ny*16-1,p.x+nx*16,p.y+ny*16-1);}
 for(const side of [-1,1]){const rail=points.map((p,i)=>{const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],d=Math.hypot(b.x-a.x,b.y-a.y)||1;return{x:p.x-(b.y-a.y)/d*8*side,y:p.y+(b.x-a.x)/d*8*side};});for(const [width,color]of [[5,0x171b1e],[3,0x939da2],[1,0xe3e9e8]]){g.lineStyle(width,color);g.beginPath();g.moveTo(rail[0].x,rail[0].y);for(const p of rail.slice(1))g.lineTo(p.x,p.y);g.strokePath();}}
 g.generateTexture(key,T,T);g.destroy();}
 for(let i=0;i<route.length;i++){const p=route[i],a=route[Math.max(0,i-1)],b=route[Math.min(route.length-1,i+1)];const dirs=[a,b].map(q=>q.x<p.x?'W':q.x>p.x?'E':q.y<p.y?'N':q.y>p.y?'S':'');let f=dirs.includes('N')||dirs.includes('S')?1:0;if(dirs.includes('N')&&dirs.includes('E'))f=2;if(dirs.includes('E')&&dirs.includes('S'))f=3;if(dirs.includes('S')&&dirs.includes('W'))f=4;if(dirs.includes('W')&&dirs.includes('N'))f=5;objects.push(scene.add.image((p.x+.5)*T,(p.y+.5)*T,(winter?'snow-rail-connected-':'rail-connected-')+f).setDisplaySize(T,T).setDepth(p.y<0?-98:-1.7));}
 if(!winter)for(const stop of (express?[route[route.length-1]]:[route[0],route[route.length-1]]))objects.push(...mountCoveredSiding(scene,stop,winter,deepRail));
 const stations=stops.map(s=>({id:s.id,x:s.gateX,y:s.gateY,label:s.name}));
 const pads=stops.map(({id,padX:x,padY:y})=>{const p={id,x,y},g=scene.add.graphics().setDepth(-.8),text=scene.add.text((x+.5)*T,(y+.5)*T,'乗車',{fontFamily:'Meiryo',fontSize:'12px',fontStyle:'bold',color:'#efffff',stroke:'#082b36',strokeThickness:3}).setOrigin(.5).setDepth(-.7);objects.push(g,text);return{p,g,text};});
 const gateTexture=scene.textures.get('rail_gate_v5');if(!gateTexture.has('closed')){const img=gateTexture.getSourceImage(),c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d')!;ctx.drawImage(img,0,0);const alpha=ctx.getImageData(0,0,c.width,c.height).data;for(let i=0;i<2;i++){const start=Math.round(i*c.width/2),end=Math.round((i+1)*c.width/2);let l=end,r=start,t=c.height,b=0;for(let y=0;y<c.height;y++)for(let x=start;x<end;x++)if(alpha[(y*c.width+x)*4+3]>160){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}gateTexture.add(i?'open':'closed',0,l,t,r-l+1,b-t+1);}}
 const gateSize=floor===1?[112,69] as const:winter?[139,89] as const:[146,90] as const;
 const gates=stations.map(s=>{
  const gate=scene.add.image((s.x+(floor===1?.5:1))*T,(s.y+1)*T,winter?'snow_rail':'rail_gate_v5',winter?'4':'closed')
   .setOrigin(.5,1).setDisplaySize(...gateSize).setDepth(s.y+.9);
  const offsetX=floor===1?-2.72:winter?1:s.id==='entry'?(floor===4?2.13:1.32):1;
  const offsetY=floor===1?-.24:winter?2:.98;
  const sign=mountDungeonSign(scene,(s.x+offsetX)*T,(s.y-offsetY)*T,s.label,
   {fare:500,depth:floor===1?1000.6:130,pointer:floor===1?'right':'center'});
  objects.push(gate,sign);
  return {s,gate,sign,opened:false};
 });
 const messages=mapMessages(scene);
 return{update(canSee:(x:number,y:number)=>boolean){const a=scene.packet.adventure;
 parkedTrain?.setVisible((express?canSee(origin.x,origin.y)||Math.abs(scene.player.x-stops[0].gateX)<=11&&Math.abs(scene.player.y-stops[0].gateY)<=6:
  canSee(31,98)||canSee(31,96)||Math.abs(scene.player.x-31)<=12&&Math.abs(scene.player.y-96)<=6)
  &&!scene.packet.players.some((p:any)=>p.railTrip&&(!p.railTrip.reverse||p.character_id===scene.packet.active?.id)));
 for(const {p,g,text}of pads){
  const show=canSee(p.x,p.y);g.setVisible(show);text.setVisible(show);
  if(!show)continue;const open=!!a.railGates?.[p.id],pulse=.3+Math.sin(scene.time.now*.004)*.12;g.clear().fillStyle(open?0x42f4d9:0x5d8ca7,open?pulse:.16).fillRoundedRect(p.x*T+3,p.y*T+3,T-6,T-6,5).lineStyle(2,open?0xb1fff4:0x6e9bb3,.95).strokeRoundedRect(p.x*T+4,p.y*T+4,T-8,T-8,5);if(open)drawPanelGloss(g,p.x*T+4,p.y*T+4,scene.time.now,.65,T-8);text.setAlpha(open?1:.65);}
 for(const g of gates){
  const {s,sign,gate}=g;
  const open=!!a.railGates?.[s.id];
  const visible=winter&&Math.abs(scene.player.x-s.x)<=12&&Math.abs(scene.player.y-s.y)<=6||canSee(s.x,s.y)||(floor!==1&&canSee(s.x+1,s.y));
  gate.setVisible(visible);
  sign.setVisible(visible);
  if(visible)sign.setMessage(open&&floor>=2&&scene.packet.active?.gold<500?'乗車には500Gが必要です':open?'光るパネルを踏んで乗車':a.railUnlocked?(IS_MOBILE?'改札をタップして開く':'改札をクリックして開く'):'ボス戦に参加すると解放');
  if(open!==g.opened){
   g.opened=open;
   gate.setFrame(winter?(open?'5':'4'):(open?'open':'closed')).setDisplaySize(...gateSize);
   scene.tweens.add({targets:gate,alpha:{from:.6,to:1},duration:300});
  }
 }
 const trip=a.railTrip;audio.update(trip,railNow(scene));if(!trip)messages.clear('travel');if(trip){const p=railPose(trip,railNow(scene),floor);messages.show('travel',`魔導列車 · ${stops[trip.reverse?0:1].name}へ\n${Math.round(p.progress*100)}% · 運賃500G`,'#e8dba6',0);}
 },destroy(){messages.clear('travel');audio.destroy();architecture?.destroy();objects.forEach(o=>o.destroy());}};
}
export function renderRailActor(scene:any,a:any,p:any){
 if(!p?.railTrip){
  if(a.railImage){a.railImage.destroy();a.railImage=undefined;}
  if(a.body.getData('railRider')){
   a.body.setData('railRider',false);
   for(const o of [a.body,a.shadow,a.leftFoot,a.rightFoot,a.label,a.renderer.sparkles])o?.setVisible(true);
  }
  return false;
 }
 if(!a.body.getData('railRider')){
  scene.tweens.killTweensOf(a.anchor);
  a.body.setData('railRider',true);
  a.queue=[];a.stepping=false;a.stepTarget=undefined;
 }
 for(const o of [a.body,a.shadow,a.leftFoot,a.rightFoot,a.label,a.guildFlag,
  a.renderer.weapon,a.renderer.offhand,a.renderer.scabbard,a.renderer.waistFitting,
  a.renderer.sparkles,a.renderer.characterRig.image])o?.setVisible(false);
 for(const aura of ['swordAura','shieldAura','scabbardAura','fittingAura'])if(a.renderer[aura])a.renderer[aura].enabled=false;
 if(p.character_id!==scene.packet.active?.id)return true;
 const floor=scene.packet.adventure?.floor??1,winter=floor===2,pose=railPose(p.railTrip,railNow(scene),floor);
 a.anchor.setPosition((pose.x+.5)*48,(pose.y+.45)*48);
 if(!a.railImage||a.railImageFloor!==floor){
  const texture=winter?'snow_rail':prepareExpress(scene,floor)??prepareDeepRailArt(scene,floor)??'maze_rail_directions';
  if(a.railImage)a.railImage.setTexture(texture);
  else a.railImage=scene.add.image(a.anchor.x,a.anchor.y,texture);
  a.railImageFloor=floor;
 }
 if(!a.railCleanupBound){
  a.railCleanupBound=true;
  a.body.once('destroy',()=>a.railImage?.destroy());
 }
 const {route}=railwayForFloor(floor);
 const parked=(floor>=3&&a.railImage.texture.key.startsWith('waystation-')?[route[route.length-1]]:[route[0],route[route.length-1]]).some(stop=>Math.abs(stop.x-pose.x)+Math.abs(stop.y-pose.y)<.35);
 a.railImage.setVisible(!parked);
 const vertical=pose.dir==='up'||pose.dir==='down';
 a.railImage.setFrame(winter?{up:'3',right:'0',down:'2',left:'1'}[pose.dir]:{up:'north',right:'east',down:'south',left:'west'}[pose.dir]).setDisplaySize(winter?(vertical?84:153):(vertical?90:180),winter?(vertical?133:95):(vertical?180:90)).setPosition(a.anchor.x,a.anchor.y-8+Math.sin(scene.time.now*.025)*.4).setDepth(pose.y+1);
 return true;
}
