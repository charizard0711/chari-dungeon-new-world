import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';

// Exercise the actual scene and loader so new presentation dependencies are covered too.
const server=await createServer({server:{host:'localhost',port:5598,hmr:false}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 const origin=server.resolvedUrls.local[0];
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.goto(origin+'rig-check.html?mute=1&mobile=0');
 await page.waitForFunction(()=>{
  const s=window.__game?.scene.keys.OnlineTownScene;
  return s?.preview&&s.sys.isActive()&&!s.busy&&s.actors.has('qa')&&s.game.config.audio.noAudio;
 });
 const result=await page.evaluate(async()=>{
  const s=window.__game.scene.keys.OnlineTownScene;
  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const state=structuredClone(s.packet);
  state.active.location='dungeon';
  Object.assign(state.players[0],{x:49,y:77});
  state.adventure={id:'stress',inside:true,floor:1,status:'active',name:'QA',creator:true,x:49,y:77,members:[],
   snapshot:{enemies:[],telegraphs:[],keys:[],opened:[],discovered:[],tick:0,seq:0,events:[],messages:[],effectPanels:[],webs:[],stairs:false,trapDisabled:true}};
  s.packet=state;s.drawPlayers();
  const deadline=performance.now()+30000;
  while(!s.adventureView||s.busy){
   if(performance.now()>deadline)throw Error('floor one failed to load');
   await frame();
  }
  await frame();await frame();
  const snap=s.packet.adventure.snapshot;
  const view=s.adventureView;
  const count=()=>s.children.length;
  const base=count();
  let peak=0;
  for(let i=0;i<5000;i++){
   snap.enemies=[{id:'transient-'+i,key:'m_jelly',name:'Test',hp:100,max:100,x:49,y:76,attackBeat:0}];
   view.sync();
   peak=Math.max(peak,count());
   snap.enemies=[];view.sync();
   if(count()!==base)throw Error('enemy objects were not released at '+i);
  }
  for(let i=0;i<5000;i++){
   snap.webs=[{x:48+i%3,y:77}];view.sync();
   if(count()!==base+1)throw Error('trap replacement failed at '+i);
  }
  snap.webs=[];view.sync();
  const remaining=count()-base;
  const {mountGroundLootView}=await import('/src/online/groundLootView.ts');
  const drops=mountGroundLootView(s,()=> 'w_iron_dagger',()=>{});
  const x=Math.floor(s.cameras.main.worldView.centerX/48),y=Math.floor(s.cameras.main.worldView.centerY/48);
  for(let i=0;i<1000;i++)drops.update(i,i,[{id:'loot'+i,x,y,kind:'w_iron_dagger',expiresAt:i+2}]);
  const dropObjects=count()-base;
  drops.update(1100,1100,[]);
  drops.destroy();
  const afterLoot=count()-base;
  for(let i=0;i<1000;i++){
   s.combatFeedback.damage(i,x*48,y*48);
   s.combatFeedback.projectile('w_iron_dagger',x*48,y*48,x*48+48,y*48,1,250,false);
  }
  await new Promise(r=>setTimeout(r,1200));
  const pooled=s.children.list.filter(o=>['online-shot','online-damage-number'].includes(o.name));
  return {base,peak,remaining,dropObjects,afterLoot,pooled:pooled.length,visible:pooled.filter(o=>o.visible).length,
   dead:s.input._list.filter(o=>!o.scene).length};
 });
 console.log(result);
 assert.deepEqual(errors,[]);
 assert(result.peak>result.base);
 assert.equal(result.remaining,0);
 assert.equal(result.dropObjects,3);
 assert.equal(result.afterLoot,0);
 assert.equal(result.pooled,36);
 assert.equal(result.visible,0);
 assert.equal(result.dead,0);
 console.log('PASS 5000 enemy and 5000 trap cycles, 1000 drops, damage numbers and projectiles');
}finally{await browser?.close();await server.close();}