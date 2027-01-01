// Run with node scripts/test-deep-rail-art.mjs. Use the real Phaser renderer, offline and muted.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import {chromium} from 'playwright';

// 6F has no route. Check the sakura atlas but never manufacture a 1F route there.
const floors=Array.from({length:101},(_,n)=>n+1).filter(n=>n!==6);
const snowFrames=JSON.parse(readFileSync('src/online/adventure/snowFrames.json','utf8')).rail;
const assets={
  rail_gate_v5:'gate-v5/gates.png',
  maze_rail_atlas:'railway-v1/station-tram.png',
  station_modules_v4:'railway-v4/modules.png',
  maze_rail_directions:'railway-v2/tram-directions.png',
  rail_depot:'railway-v5/depot.webp',
  snow_rail:'snow-floor-v1/rail.webp',
  'deep-rail-6':'deep-rail-v1/floor-6.webp',
};
const bundle=await build({
  stdin:{contents:`
    import Phaser from 'phaser';
    import {renderRailActor,mountRailStations} from './src/online/adventure/railway';
    import {railwayForFloor,railPose} from './src/online/adventure/railRoute';
    import {preloadDeepRailArt,prepareDeepRailArt,prepareExpress} from './src/online/adventure/deepRailArt';
    import {stationTheme,waystationKey} from './src/online/adventure/waystationTheme';
    import {MAX_DUNGEON_FLOOR} from './src/online/adventure/deepThemes';
    Object.assign(window,{preloadDeepRailArt,prepareDeepRailArt,prepareExpress,stationTheme,waystationKey,
      MAX_DUNGEON_FLOOR,Phaser,renderRailActor,mountRailStations,railwayForFloor,railPose});
  `,resolveDir:process.cwd()},
  define:{'import.meta.env':'{}'},bundle:true,write:false,loader:{'.css':'empty'},minify:true,
});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error'||/missing frame|not found/i.test(msg.text()))errors.push(msg.text());});
  await page.route('**/*',route=>{
    const path=new URL(route.request().url()).pathname;
    if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,"><body></body>'});
    const file=path.replace(/^\/assets\/online\//,'');
    if(!Object.values(assets).includes(file)&&
      !/^(?:deep-rail-v1\/floor-\d+|waystations\/(?:express|train\d+))\.webp$/.test(file))return route.abort();
    return route.fulfill({contentType:'image/'+file.split('.').pop(),body:readFileSync('public/assets/online/'+file)});
  });
  await page.goto('http://localhost/?mute=1&noAudio=1');
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const checked=await page.evaluate(({floors,assets,snowFrames})=>new Promise((resolve,reject)=>{
    function check(cond,reason){if(!cond)throw new Error(reason);}
    const timeout=setTimeout(()=>reject(new Error('Rail test timeout')),45000);
    const game=new Phaser.Game({
      type:Phaser.CANVAS,width:360,height:280,audio:{noAudio:true},banner:false,
      scene:{
        preload(){
          for(const [name,file] of Object.entries(assets))this.load.image(name,'assets/online/'+file);
          for(const floor of floors)if(floor>=3)preloadDeepRailArt(this,floor);
        },
        create(){
          try{
            const reports=[],expressKeys=new Set();
            const snow=this.textures.get('snow_rail');
            for(const [index,rect] of snowFrames.entries())snow.add(String(index),0,...rect);
            check(this.game.config.audio.noAudio,'audio disabled');
            check(floors.at(-1)===MAX_DUNGEON_FLOOR,'missing floor coverage');
            check(prepareDeepRailArt(this,6)==='deep-rail-6'&&!prepareExpress(this,6),'sakura art');
            for(const floor of floors){
              const deep=floor>=3,winter=floor===2;
              const key=deep?waystationKey(stationTheme(floor).train):winter?'snow_rail':'maze_rail_directions';
              const {stations,route,duration}=railwayForFloor(floor);
              const origin=route[0],terminus=route.at(-1),gate=stations[0];
              const adventure={floor,railUnlocked:true,railGates:{}};
              const rider={character_id:'test'};
              this.packet={active:{id:'test',gold:500},adventure,players:[rider],serverTime:0};
              this.player={x:gate.gateX,y:gate.gateY};
              const mounted=mountRailStations(this);
              mounted.update(()=>true);
              const sheds=this.children.list.filter(o=>o.name==='covered-rail-siding');
              check(sheds.length===(deep?1:winter?0:2),'depot count '+floor);
              if(deep){
                check(prepareExpress(this,floor)===key,'missing express '+floor);
                check(sheds[0].texture.key==='deep-rail-'+floor&&sheds[0].frame.name==='depot'&&
                  sheds[0].width===452&&sheds[0].height===276&&sheds[0].x===(terminus.x+.5)*48,'boss depot '+floor);
                if(!expressKeys.has(key)){
                  // Exercise the real webp sheet. Transparent padding is expected, blank frames are not.
                  const texture=this.textures.get(key),source=texture.getSourceImage();
                  const canvas=document.createElement('canvas');
                  canvas.width=source.width;canvas.height=source.height;
                  const ctx=canvas.getContext('2d',{willReadFrequently:true});
                  ctx.drawImage(source,0,0);
                  for(const dir of ['north','east','south','west']){
                    const f=texture.get(dir),vertical=dir==='north'||dir==='south';
                    check(f.name===dir&&f.cutWidth===(vertical?180:360)&&f.cutHeight===(vertical?360:180),'atlas '+key+' '+dir);
                    check(f.cutX+f.cutWidth<=source.width&&f.cutY+f.cutHeight<=source.height,'clipped '+key+' '+dir);
                    const rgba=ctx.getImageData(f.cutX,f.cutY,f.cutWidth,f.cutHeight).data;
                    let painted=0;
                    for(let i=3;i<rgba.length;i+=4)if(rgba[i]>128)painted++;
                    check(painted>f.cutWidth*f.cutHeight*.08,'empty '+key+' '+dir);
                  }
                  expressKeys.add(key);
                }
              }else check(sheds.every(o=>o.texture.key==='rail_depot'),'legacy depot '+floor);
              const parked=deep?this.children.getByName('landing-express'):
                this.children.list.find(o=>o.texture?.key==='snow_rail'&&o.frame.name==='0');
              if(deep||winter){
                check(parked?.visible&&parked.texture.key===key&&parked.frame.name===(winter?'0':'east'),'waiting train '+floor);
                check(parked.x===(origin.x+.5)*48,'platform '+floor);
                mounted.update(()=>false);
                check(parked.visible,'near platform '+floor);
                this.player={x:0,y:0};mounted.update(()=>false);
                check(!parked.visible,'out of sight '+floor);
                this.player={x:gate.gateX,y:gate.gateY};mounted.update(()=>true);
              }
              for(const stop of stations){
                check(this.children.getByName('dungeon-sign-'+stop.name)?.visible,'station '+floor+' '+stop.id);
                adventure.railGates[stop.id]=true;
              }
              mounted.update(()=>true);
              const gates=this.children.list.filter(o=>winter?o.texture?.key==='snow_rail'&&o.frame.name==='5':o.texture?.key==='rail_gate_v5');
              check(gates.length===2&&gates.every(o=>o.frame.name===(winter?'5':'open')),'gate '+floor);
              const actor={body:this.add.container(),anchor:this.add.container(),renderer:{characterRig:{}}};
              const seen=new Set();
              for(const reverse of [false,true]){
                const trip={started:0,duration,reverse};
                rider.railTrip=adventure.railTrip=trip;
                const moving=new Set();
                for(let i=0;i<=200;i++){
                  const t=duration*i/200;
                  this.packet.serverTime=t;
                  if(i%50===0){
                    mounted.update(()=>true);
                    check(!parked?.visible,'double train '+floor+' '+t);
                  }
                  check(renderRailActor(this,actor,rider)&&!actor.body.visible,'rider '+floor);
                  const pose=railPose(trip,t,floor),image=actor.railImage;
                  const expected=(winter?{up:'3',down:'2',left:'1',right:'0'}:{up:'north',down:'south',left:'west',right:'east'})[pose.dir];
                  check(image.texture.key===key&&image.frame.name===expected,'direction '+floor+' '+reverse+' '+t);
                  check(Math.abs(image.x-(pose.x+.5)*48)<1&&Math.abs(image.y-(pose.y+.45)*48+8)<1,'drift '+floor+' '+t);
                  if(i===0||i===200){
                    const atEntry=reverse?i===200:i===0;
                    check(image.visible===(deep&&atEntry),'endpoint '+floor+' '+t);
                    if(image.visible)check(Math.abs(image.x-parked.x)<1&&Math.abs(image.y-parked.y)<1,'jump at platform '+floor);
                  }
                  if(i===100)check(image.visible,'moving '+floor);
                  if(image.visible){seen.add(expected);moving.add(expected);}
                }
                check(moving.size>=2,'missing turn '+floor+' '+reverse);
                rider.railTrip=adventure.railTrip=undefined;
                renderRailActor(this,actor,rider);
                mounted.update(()=>true);
                check(!actor.railImage&&actor.body.visible,'disembark '+floor);
                if(parked)check(parked.visible,'restore waiting train '+floor);
              }
              check(seen.size===4,'missing direction '+floor);
              reports.push(floor);
              mounted.destroy();actor.anchor.destroy();actor.body.destroy();
              check(!this.children.getByName('landing-express')&&!this.children.getByName('covered-rail-siding'),'teardown '+floor);
            }
            clearTimeout(timeout);resolve({reports,atlas:expressKeys.size});game.destroy(true);
          }catch(error){clearTimeout(timeout);reject(error);}
        },
      },
    });
  }),{floors,assets,snowFrames});
  assert.deepEqual(errors,[]);
  assert.deepEqual(checked.reports,floors);
  assert.equal(checked.atlas,10);
  console.log('PASS 1–100F and Zero, 100 routes, 200 gates, 10 express atlases, parking, four directions, reverse trips and disembarkation. 6F has no railway.');
}finally{await browser.close();}
