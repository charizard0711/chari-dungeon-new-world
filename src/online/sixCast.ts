import type Phaser from 'phaser';
import {sixSkill} from './weaponSix';
import {paintSix,perform,contact,sprite,type Technique} from './sixFx.js';
import {describeSkill} from './mastery';
import {preloadArsenal,effectSurface} from './arsenalField.js';
import {finale} from './arsenalFinale.js';
import {PARTY_FOG_DEPTH} from './adventure/bossPresentation';
import {TOWN_TILE as tile} from './townLayout';
import type {TrainingHit} from './worldApi';
import {absorbMs,paintAbsorb} from './arcAbsorb';

type Dir=TrainingHit['dir'];
type Point={x:number;y:number};
type ActorImage=Phaser.GameObjects.Image;
type Cast={row:Technique;dir:Dir;start:number;origin:Point;reach:number;tiles:Point[];rig?:ActorImage;title?:string};
const speed=1.48;
const sheets=['skill-six-vfx','skill-six-special'];
const ranges:Record<string,number[]>={
 longsword:[1,1,1,3,5,1], greatsword:[1,1,2,2,1,2], katana:[3,1,1,4,6,2],
 dagger:[1,1,3,1,2,2], lance:[2,4,5,3,3,7], bow:[7,6,7,6,7,7],
 handgun:[3,5,5,5,7,7], dual_sword:[5,1,2,3,2,2], twin_daggers:[5,1,4,4,2.5,2], hammer:[1,1,2,1.5,3,2],
};
export function preloadSix(scene:Phaser.Scene){
 void preloadArsenal();
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 for(const key of sheets)if(!scene.textures.exists(key))scene.load.image(key,'assets/online/mastery/'+key+'.png');
}
export function technique(scene:Phaser.Scene,hit:TrainingHit):Technique|undefined{
 const m=hit.mastery;
 if(!m||hit.action_kind!=='skill'||hit.skill_type==='dagger_finish')return;
 const row=sixSkill(m.family,m.code);
 if(row&&sheets.every(k=>scene.textures.exists(k))&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
  return {...row,type:m.family,variant:!!m.variant};
}
export function sixPose(cast:Cast|undefined,elapsed:number){
 if(cast)return perform(cast.row,cast.dir,elapsed*speed);
}
export function castTime(row:Technique){
 const duration=row.key==='gale_dance'?1490:row.key==='thunder_trio'?1300:
  row.index===0&&row.type==='handgun'?1680:row.key==='ibis_return'||row.type.includes('_')?1110:1010;
 return {duration:duration/speed,windup:345/speed,impact:contact(row)/speed};
}
function vector(dir:Dir){
 return {x:dir==='left'?-1:dir==='right'?1:0,y:dir==='up'?-1:dir==='down'?1:0};
}
// Shadow attacks reuse the actual character's currently equipped artwork.
function shadows(c:CanvasRenderingContext2D,cast:Cast,ms:number){
 const {rig,dir,reach}=cast;
 if(!rig?.active||!rig.visible)return;
 const {x,y}=vector(dir);
 const image=rig.texture.getSourceImage() as HTMLCanvasElement;
 const surround=cast.row.key==='ultimate';
 for(let j=0;j<(surround?4:2);j++){
  const f=(ms-271-j*127)/535;
  if(f<=0||f>=1)continue;
  const path=f*f*(3-2*f),arc=Math.sin(f*Math.PI);
  const d=j?reach+58-reach*path:reach*path,w=(j?1:-1)*43*arc;
  c.save();
  if(surround){
   const angle=j*Math.PI/2+path*.5,dist=142-132*path;
   c.translate(Math.cos(angle)*dist,26+Math.sin(angle)*dist);
  }else c.translate(d*x-y*w,26+d*y+x*w);
  c.scale((j&&x?-1:1)*rig.scaleX,rig.scaleY);
  c.globalAlpha=.73*arc;
  c.drawImage(image,-rig.displayOriginX,-rig.displayOriginY);
  c.restore();
 }
}
// One viewport texture and one upload per frame, regardless of party size.
// Casts stay at the confirmed world coordinates even when the camera moves.
let serial=0;
type Absorption={start:number;actor:Point & {active:boolean};hits:Point[]};
const layers=new WeakMap<Phaser.Scene,{live:Cast[];drains:Absorption[]}>();
function layer(scene:Phaser.Scene){
 const camera=scene.cameras.main,key='six-casts-'+(++serial);
 const texture=effectSurface(scene,key,camera.width,camera.height);
 const c=texture.context,live:Cast[]=[];
 const drains:Absorption[]=[];
 // The practice barrel uses the original slash and does not load the dungeon atlas.
 let art:HTMLImageElement[]|undefined;
 let film:ReturnType<typeof effectSurface>|undefined,overlay:ActorImage|undefined;
 const image=scene.add.image(0,0,key).setOrigin(0).setDepth(380).setBlendMode('ADD').setVisible(false);
 layers.set(scene,{live,drains});
 // Update the two full-size effect textures at most once per 60 Hz interval.
 // World coordinates stay attached to the map between repaints. Never defer a new hit.
 let nextPaint=0,lastCast:Cast|undefined,lastDrain:Absorption|undefined;
 function tick(now:number){
  const latest=live[live.length-1],drain=drains[drains.length-1];
  if(now<nextPaint&&latest===lastCast&&drain===lastDrain)return;
  nextPaint=(nextPaint>now||now-nextPaint>16.67?now:nextPaint)+1000/60;
  lastCast=latest;lastDrain=drain;
  overlay?.setVisible(false);
  while(live.length&&(now-live[0].start)*speed>2050)live.shift();
  while(drains.length&&now-drains[0].start>=absorbMs)drains.shift();
  if(!live.length&&!drains.length){if(image.visible)image.setVisible(false);return;}
  const x=Math.round(camera.scrollX),y=Math.round(camera.scrollY);
  image.setPosition(x,y).setVisible(true);
  c.clearRect(0,0,texture.width,texture.height);
  for(const cast of live){
   const {row,origin,reach,tiles,dir}=cast;
   const ms=Math.max(0,now-cast.start)*speed;
   const v=vector(dir),pose=perform(row,dir,ms);
   c.save();c.translate((origin.x+.5)*tile-x,(origin.y+.45)*tile-y);
   if(row.fx==='shadow'||row.type==='twin_daggers'&&['second','ultimate'].includes(row.key))shadows(c,cast,ms);
   art??=sheets.map(k=>scene.textures.get(k).getSourceImage() as HTMLImageElement);
   paintSix(c,art,row,dir,ms,reach,tiles,v.x*(pose.lunge+13),v.y*(pose.lunge+11)-pose.height-4);
   c.restore();
   // Local cut-in only. Keep the danger tiles visible and the simulation running.
   if(cast.title&&ms<1800){
    const scale=Math.min(1,960/camera.width);
    film??=effectSurface(scene,key+'-film',Math.round(camera.width*scale),Math.round(camera.height*scale));
    // A screen-space effect must also cover the river and the fog outside the room.
    overlay??=scene.add.image(0,0,key+'-film').setOrigin(0).setScrollFactor(0).setDepth(PARTY_FOG_DEPTH+3);
    overlay.setDisplaySize(camera.width,camera.height).setVisible(true).setAlpha(.81);
    film.context.clearRect(0,0,film.width,film.height);
    finale(film.context,{...row,finisher:true,name:cast.title},dir,ms*2600/1800,film.width,film.height,(id,h)=>sprite(art!,id,h));
    film.refresh();
   }
  }
  for(const {actor,start,hits} of drains){
   if(!actor.active)continue;
   c.save();c.translate(actor.x-x,actor.y-y);
   paintAbsorb(c,now-start,hits.map(p=>({x:p.x-actor.x,y:p.y-actor.y})));
   c.restore();
  }
  texture.refresh();
 }
 scene.events.on('postupdate',tick);
 scene.events.once('shutdown',()=>{
  scene.events.off('postupdate',tick);
  layers.delete(scene);
  if(film)scene.textures.remove(key+'-film');
  scene.textures.remove(key);
 });
 return {live,drains};
}
export function playAbsorb(scene:Phaser.Scene,actor:Absorption['actor'],cells:Point[]){
 const {drains}=layers.get(scene)??layer(scene);
 if(drains.length>=8)drains.shift();
 const hits=cells.slice(0,3).map(p=>({x:(p.x+.5)*tile,y:(p.y+.45)*tile}));
 drains.push({start:scene.time.now,actor,hits});
}
export function playSix(scene:Phaser.Scene,row:Technique,hit:TrainingHit,rig?:ActorImage,local=false){
 const m=hit.mastery!,dir=hit.dir;
 const origin={x:hit.origin_x??m.x,y:hit.origin_y??m.y};
 const tiles=(hit.hit_tiles??[]).map(p=>({x:(p.x-origin.x)*tile,y:(p.y-origin.y)*tile}));
 const v=vector(dir);
 let reach=ranges[row.type][row.index]*tile;
 const line=tiles.filter(t=>t.x*v.y===t.y*v.x).map(t=>t.x*v.x+t.y*v.y).filter(d=>d>0);
 if(line.length&&!(row.key==='base'&&row.type==='lance')&&row.fx!=='rain'&&row.fx!=='beam'&&row.fx!=='quake'&&row.key!=='tectonic_crash'&&row.key!=='frost_heave'){
  reach=row.key==='fallen_star'||row.key==='base'&&row.type.includes('_')||row.fx==='thrust'||row.key==='haze_double'?Math.max(...line):Math.min(...line);
 }
 if(m.distance&&m.distance>0&&m.distance<=7&&row.key!=='flash_point'&&row.key!=='glacier_pike'){
  reach=m.distance*tile;
 }
 if(row.key==='ricochet')tiles.sort((a,b)=>Math.hypot(a.x-v.x*reach,a.y-v.y*reach)-Math.hypot(b.x-v.x*reach,b.y-v.y*reach));
 const title=local&&row.key==='ultimate'?describeSkill(row.type,row.key)[0]:undefined;
 const cast={row,dir,start:scene.time.now,origin,reach,tiles,rig,title};
 const {live}=layers.get(scene)??layer(scene);
 if(live.length>=8)live.shift();
 live.push(cast);
 return cast;
}
