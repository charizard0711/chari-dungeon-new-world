import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';

// Local only. Run with 60 for one hour of five actors, then a short cooldown.
const minutes=Number(process.argv[2]??60);
assert(Number.isInteger(minutes)&&minutes>0&&minutes<=180);
const server=await createServer({server:{hmr:false,watch:null,host:'localhost',port:5548}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];
 let navigations=0;
 p.on('framenavigated',frame=>{
  if(frame===p.mainFrame()&&++navigations>1)console.error('unexpected navigation',new Date().toISOString(),new URL(frame.url()).pathname);
 });
 p.on('crash',()=>console.error('renderer crashed',new Date().toISOString()));
 p.on('pageerror',e=>{if(errors.length<3)errors.push(e.message);});
 const url=server.resolvedUrls.local[0];
 await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 // Keep the dev CSS helpers, but omit Vite's websocket reconnect/reload
 // for a long-lived fixture. Do not intercept any application navigations.
 await p.route(url+'@vite/client',async route=>{
  const response=await route.fetch();
  const script=await response.text();
  await route.fulfill({response,body:script.replace('transport.connect(createHMRHandler(handleMessage));','')});
 });
 await p.goto(url+'dark-floor-check.html?mute=1');
 await p.waitForFunction(()=>window.__game?.scene.keys.OnlineTownScene?.adventureView&&__game.config.audio.noAudio);
 await p.getByRole('button',{name:'第二形態・消失と奇襲',exact:true}).click();
 await p.waitForTimeout(2500);
 const c=await p.context().newCDPSession(p);
 await c.send('Performance.enable');
 await p.evaluate(()=>{
  const scene=__game.scene.keys.OnlineTownScene;
  const me=scene.packet.players[0];
  const boss=scene.packet.adventure.snapshot.enemies.find(e=>e.boss);
  if(!boss||!scene.chat||!scene.combatFeedback||!scene.elementImpacts)throw Error('Fixture not ready');
  const qa=window.__zeroRoomSoak={scene,intervals:[],busy:false,ticks:0};
  let previous=performance.now();
  function frame(t){
   if(t>previous)qa.intervals.push(t-previous);
   previous=t;
   requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  const colors=['fire','water','ice','thunder','light','dark','wind'];
  setInterval(()=>{
   const n=++qa.ticks;
   scene.packet.players=[me,...Array.from({length:qa.busy?4:0},(_,i)=>({
    ...me,character_id:'qa-'+i,name:'QA '+i,x:me.x-4+i*2+n%2,y:me.y+1,dir:n%2?'right':'left'
   }))];
   scene.drawPlayers();
   if(qa.busy){
    if(n%9===0)boss.attackBeat=(boss.attackBeat??0)+1;
    const x=(boss.x+.5)*48,y=(boss.y+.5)*48;
    scene.combatFeedback.projectile('w_iron_dagger',me.x*48,me.y*48,x,y,99,210,false);
    scene.elementImpacts.hit(colors[n%7],x,y,'up');
    scene.combatFeedback.damage(n%150,x,y);
    if(n%5===0){
     scene.chat.notice('QA '+n);
     scene.chat.update([{id:n,message:String(n),name:'QA',character_id:me.character_id}]);
     if(scene.chat.root.querySelector('.town-chat-log').childElementCount>20)throw Error('Chat overflow');
    }
   }
   scene.adventureView.sync();
  },150);
 });
 let initialTicks=0;
 for(let i=0;i<=minutes+1;i++){
  const busy=i>0&&i<=minutes;
  await p.evaluate(active=>window.__zeroRoomSoak.busy=active,busy);
  await p.waitForTimeout(busy?60000:4000);
  if(!i)initialTicks=await p.evaluate(()=>window.__zeroRoomSoak.ticks);
  if(i===minutes)await p.waitForFunction(target=>window.__zeroRoomSoak.ticks>=target,initialTicks+400*minutes,{timeout:600000,polling:500});
  await c.send('HeapProfiler.collectGarbage');
  const {metrics}=await c.send('Performance.getMetrics');
  const m=Object.fromEntries(metrics.map(({name,value})=>[name,value]));
  const sample=await p.evaluate(()=>{
   if(!window.__zeroRoomSoak)throw Error('Lost test state: '+performance.getEntriesByType('navigation')[0]?.type);
   const {scene:s,intervals,ticks}=window.__zeroRoomSoak;
   const ds=intervals.splice(0).sort((a,b)=>a-b);
   return {ticks,frames:ds.length,p95Frame:Math.round(ds[Math.floor(ds.length*.95)]),
    objects:s.children.length,actors:s.actors.size,textures:Object.keys(s.textures.list).length,
    dead:s.input._list.filter(o=>!o.scene).length,updates:s.events.listenerCount('postupdate'),
    chat:s.chat.root.querySelector('.town-chat-log').childElementCount};
  });
  console.log(JSON.stringify({i,heapMiB:Math.round(m.JSHeapUsedSize/1048576),nodes:m.Nodes,listeners:m.JSEventListeners,...sample}));
  assert.deepEqual(errors,[]);
  assert.equal(navigations,1);
  assert.equal(sample.actors,busy?5:1);
  assert.equal(sample.dead,0);
  if(busy)assert.equal(sample.chat,20);
 }
}finally{await browser?.close();await server.close();}