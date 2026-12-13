// Run with node scripts/test-deep-rail-art.mjs. Use the real Phaser renderer, offline and muted.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import {chromium} from 'playwright';

// 6F has no route. Validate its sakura art but never manufacture a 1F route there.
const floors=Array.from({length:30},(_,n)=>n+1).filter(n=>n!==6);
const snowFrames=JSON.parse(readFileSync('src/online/adventure/snowFrames.json','utf8')).rail;
const assets={
  rail_gate_v5:'gate-v5/gates.png',
  maze_rail_atlas:'railway-v1/station-tram.png',
  station_modules_v4:'railway-v4/modules.png',
  maze_rail_directions:'railway-v2/tram-directions.png',
  rail_depot:'railway-v5/depot.webp',
  rail_depot_snow:'railway-v5/depot-snow.webp',
  snow_rail:'snow-floor-v1/rail.webp',
};
for(let floor=3;floor<=30;floor++)assets['deep-rail-'+floor]='deep-rail-v1/floor-'+floor+'.webp';
const bundle=await build({
  stdin:{contents:`
    import Phaser from 'phaser';
    import {renderRailActor,mountRailStations} from './src/online/adventure/railway';
    import {railwayForFloor,railPose} from './src/online/adventure/railRoute';
    import {prepareDeepRailArt} from './src/online/adventure/deepRailArt';
    Object.assign(window,{prepareDeepRailArt,Phaser,renderRailActor,mountRailStations,railwayForFloor,railPose});
  `,resolveDir:process.cwd()},
  bundle:true,write:false,loader:{'.css':'empty'},minify:true,
});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error'||/missing frame|not found/i.test(msg.text()))errors.push(msg.text());});
  await page.route('**/*',route=>{
    const file=new URL(route.request().url()).pathname.slice(1);
    if(!file)return route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'});
    if(!Object.values(assets).includes(file))return route.abort();
    return route.fulfill({contentType:'image/'+file.split('.').pop(),body:readFileSync('public/assets/online/'+file)});
  });
  await page.goto('http://localhost/?mute=1');
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const checked=await page.evaluate(({floors,assets,snowFrames})=>new Promise((resolve,reject)=>{
    function check(cond,reason){if(!cond)throw new Error(reason);}
    const timeout=setTimeout(()=>reject(new Error('Rail test timeout')),25000);
    const game=new Phaser.Game({
      type:Phaser.CANVAS,width:360,height:280,audio:{noAudio:true},banner:false,
      scene:{
        preload(){for(const [name,file] of Object.entries(assets))this.load.image(name,file);},
        create(){
          try{
            const reports=[];
            const snow=this.textures.get('snow_rail');
            for(const [index,rect] of snowFrames.entries())snow.add(String(index),0,...rect);
            check(prepareDeepRailArt(this,6)==='deep-rail-6','sakura art');
            for(const floor of floors){
              const key=floor===1?'maze_rail_directions':floor===2?'snow_rail':'deep-rail-'+floor;
              const adventure={floor,railUnlocked:true,railGates:{}};
              this.packet={active:{id:'test',gold:500},adventure};
              const mounted=mountRailStations(this);
              mounted.update(()=>true);
              const sheds=this.children.list.filter(o=>o.name==='covered-rail-siding');
              check(sheds.length===2&&sheds.every(o=>floor<3?o.texture.key===(floor===1?'rail_depot':'rail_depot_snow'):
                o.texture.key===key&&o.frame.name==='depot'&&o.width===452&&o.height===276),'depot '+floor);
              const {stations}=railwayForFloor(floor);
              for(const stop of stations){
                check(this.children.getByName('dungeon-sign-'+stop.name)?.visible,'station '+floor+' '+stop.id);
                adventure.railGates[stop.id]=true;
              }
              mounted.update(()=>true);
              const gates=this.children.list.filter(o=>floor===2?o.texture?.key==='snow_rail'&&o.frame.name==='5':o.texture?.key==='rail_gate_v5');
              check(gates.length===2&&gates.every(o=>o.frame.name===(floor===2?'5':'open')),'gate '+floor);
              const actor={body:this.add.container(),anchor:this.add.container(),renderer:{characterRig:{}}};
              const seen=new Set();
              for(const reverse of [false,true]){
                const trip={started:0,duration:10000,reverse};
                for(let t=0;t<=10000;t+=50){
                  this.packet.serverTime=t;
                  renderRailActor(this,actor,{character_id:'test',railTrip:trip});
                  const pose=railPose(trip,t,floor),image=actor.railImage;
                  const expected=(floor===2?{up:'3',down:'2',left:'1',right:'0'}:{up:'north',down:'south',left:'west',right:'east'})[pose.dir];
                  check(image.texture.key===key&&image.frame.name===expected,'direction '+floor+' '+t);
                  if(t===0||t===10000)check(!image.visible,'parked '+floor);
                  if(t===5000)check(image.visible,'moving '+floor);
                  if(image.visible)seen.add(expected);
                }
                renderRailActor(this,actor,{character_id:'test'});
                check(!actor.railImage&&actor.body.visible,'disembark '+floor);
              }
              check(seen.size===4,'missing direction '+floor);
              reports.push(floor);
              mounted.destroy();actor.anchor.destroy();actor.body.destroy();
            }
            clearTimeout(timeout);resolve(reports);game.destroy(true);
          }catch(error){clearTimeout(timeout);reject(error);}
        },
      },
    });
  }),{floors,assets,snowFrames});
  assert.deepEqual(errors,[]);
  assert.deepEqual(checked,floors);
  console.log('1–30F rail passed: 29 routes, 58 covered sidings and gates, departures, both directions, parking, disembarkation.');
}finally{await browser.close();}
