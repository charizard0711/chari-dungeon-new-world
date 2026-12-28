import {chromium} from 'playwright';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
const server=await createServer({server:{hmr:false,host:'localhost',port:5582}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const origin=server.resolvedUrls.local[0],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.goto(origin+'dark-floor-check.html?mute=1&noAudio=1&clean=1');
 await page.waitForFunction(()=>window.__game?.scene.keys.OnlineTownScene?.packet?.active&&window.__game.config.audio.noAudio);
 for(const [key,color] of [['weave_special_sss','violet'],['star_weave_special_sss','ember'],['weave_wa_sss','crimson'],['star_weave_wa_sss','jade'],['aqua','aqua'],['leather',null]]){
  await page.evaluate(key=>{
   const s=window.__game.scene.keys.OnlineTownScene;
   Object.assign(s.packet.active.gear,{armor:true,armor_key:key});
  },key);
  await page.waitForFunction(color=>{
   const s=window.__game.scene.keys.OnlineTownScene,a=s.actors.get(s.packet.active.id);
   return a?.renderer.characterRig.painted&&(color?s.children.list.filter(o=>o.visible&&o.texture?.key==='moonlit-mist-v2-'+color&&o.scaleX<=.5).length===2:!a.aura);
  },color,{timeout:6000});
  console.log(key,color);
 }
 assert.deepEqual(errors,[]);
}finally{await browser?.close();await server.close()}
