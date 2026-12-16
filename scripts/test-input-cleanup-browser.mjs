import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const server=await createServer({server:{host:'localhost',port:5517,hmr:false}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 const page=await browser.newPage();
 const url=server.resolvedUrls.local[0];
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await page.goto(url+'dark-floor-check.html?mute=1&clean=1');
 await page.waitForFunction(()=>window.__game?.scene.keys.OnlineTownScene?.adventureView&&__game.config.audio.noAudio);
 const result=await page.evaluate(async()=>{
  const scene=window.__game.scene.keys.OnlineTownScene;
  const frame=()=>new Promise(resolve=>scene.events.once('postupdate',()=>resolve()));
  const dead=()=>scene.input._list.filter(o=>!o.scene).length;
  const snap=scene.packet.adventure.snapshot;
  const enemy=snap.enemies.find(e=>!e.boss&&e.hp>0);
  if(!enemy)throw Error('Missing enemy fixture');
  await frame();
  const before=dead();
  const control=scene.add.rectangle(0,0,10,10).setInteractive().setVisible(false);
  for(let i=0;i<100;i++){
   for(let j=0;j<20;j++){
    snap.enemies=[{...enemy,id:'temp-'+i+'-'+j}];
    scene.adventureView.sync();
   }
   snap.enemies=[];
   scene.adventureView.sync();
   await frame();
  }
  const retained=scene.input._list.includes(control);
  control.destroy();
  await frame();
  return {before,after:dead(),retained};
 });
 assert.deepEqual(result,{before:0,after:0,retained:true});
 console.log('PASS 2,000 transient enemies, no dead input entries, hidden control retained');
}finally{
 await browser?.close();
 await server.close();
}