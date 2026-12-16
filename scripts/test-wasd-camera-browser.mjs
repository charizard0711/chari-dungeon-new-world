import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';
const server=await createServer({server:{hmr:false,host:'localhost',port:5561}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];
 page.on('pageerror',e=>{if(!errors.length)console.log(e.stack);errors.push(e.message)});
 const origin=server.resolvedUrls.local[0];
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.goto(origin+'dark-floor-check.html?mute=1');
 await page.waitForFunction(()=>window.__game?.scene.keys.OnlineTownScene?.adventureView&&__game.config.audio.noAudio);
 await page.waitForTimeout(1200);
 const result=await page.evaluate(async()=>{
  const s=window.__game.scene.keys.OnlineTownScene;
  const a=s.actors.get(s.packet.active.id);
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const frame=()=>new Promise(r=>requestAnimationFrame(r));
  Object.defineProperty(s,'confirmedDungeonWalk',{get:()=>true});
  const me=s.packet.active.id;
  s.packet.roomRoster=[{id:me,name:'Me',floor:5,hp:90,hpMax:90}];
  s.packet.players=s.packet.players.filter(p=>p.character_id===me);
  s.packet.adventure.snapshot.enemies=[];
  s.adventureProps=[];s.enemyAt=()=>undefined;s.blocked=()=>false;
  const key=(code,down)=>document.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
  const cam=s.cameras.main;
  const records=[];
  let lag=100;
  s.queueMove=(x,y,dir)=>{
   const tile={x,y};s.keyboardSteps.add(tile);s.moveQueue.push(tile);
   a.dir=dir;a.movingUntil=s.time.now+90;
   setTimeout(()=>{
    s.moveQueue.shift();s.player.x=x;s.player.y=y;
    a.x=x;a.y=y;a.lastFacing=dir;
    a.queue.push(tile);s.advanceActor(a);
   },lag);
  };
  for(const [code,axis,sign,delay] of [['KeyW','y',-1,100],['KeyA','x',-1,120],['KeyS','y',1,80],['KeyD','x',1,110]]){
   lag=delay;
   const scroll=axis==='x'?'scrollX':'scrollY';
   const samples=[];
   const sample=()=>samples.push([performance.now(),cam[scroll],a.shadow[axis]-cam[scroll]]);
   s.game.events.on('postrender',sample);
   key(code,true);await wait(980);key(code,false);await wait(380);
   s.game.events.off('postrender',sample);
   const jumps=samples.slice(1).map((v,i)=>(v[1]-samples[i][1])*sign);
   const offsets=samples.map(v=>v[2]);
   records.push({code,delay,frames:samples.length,progress:Math.round(jumps.reduce((a,b)=>a+b,0)),maxJump:Math.round(Math.max(...jumps)),wobble:Math.round(Math.max(...offsets)-Math.min(...offsets))});
  }
  return records;
 });
 console.table(result);
 assert.deepEqual(errors,[]);
 for(const r of result){assert.ok(r.progress>=144);assert.ok(r.wobble<=2,'player drifts off center');}
}finally{await browser?.close();await server.close()}
