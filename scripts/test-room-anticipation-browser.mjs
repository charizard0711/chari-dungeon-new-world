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
 page.on('pageerror',e=>errors.push(e.message));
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
  const x=s.player.x,y=s.player.y,anchor=a.anchor.x;
  s.moveQueue=[{x:x+1,y}];
  await wait(100);
  const offset=s.stepLead.x;
  if(s.player.x!==x||a.anchor.x!==anchor)throw Error('optimistic tile committed');
  s.moveQueue=[];
  await wait(250);
  const residual=s.stepLead.x;
  let calls=0,poses=[],started=0;
  const update=a.renderer.update.bind(a.renderer);
  a.renderer.update=(...args)=>{
   if(started&&args[4].startsWith('atk'))poses.push({ms:performance.now()-started,frame:args[4],dir:args[3]});
   return update(...args);
  };
  s.action=async()=>{calls++;await wait(250);throw Error('QA denied');};
  const hp=s.packet.active.hp;
  s.attackVisualUntil=0;
  started=performance.now();
  const pending=s.performAttack('up',false);
  await s.performAttack('up',false);
  await pending;
  const elapsed=performance.now()-started;
  await frame();await frame();
  const rejected={calls,pose:poses[0],strike:poses.some(p=>!p.frame.startsWith('atkWindup')),elapsed,
   clean:!s.anticipation&&!s.attackPending&&s.packet.active.hp===hp};
  poses=[];s.attackVisualUntil=0;started=performance.now();
  s.action=async()=>{
   await wait(180);
   s.showTrainingHit({id:700,character_id:s.packet.active.id,dir:'right',action_kind:'attack',hit_target:false,damage:0});
  };
  await s.performAttack('right',false);
  await wait(430);
  return {offset,residual,rejected,accepted:poses.find(p=>!p.frame.startsWith('atkWindup')),anticipation:!!s.anticipation};
 });
 console.log(result);
 assert.deepEqual(errors,[]);
 assert(result.offset>0&&result.offset<11&&Math.abs(result.residual)<.2);
 assert.equal(result.rejected.calls,1);
 assert.equal(result.rejected.pose.dir,'up');
 assert(result.rejected.pose.ms<result.rejected.elapsed);
 assert(!result.rejected.strike&&result.rejected.clean);
 assert(result.accepted.ms>=175&&result.accepted.dir==='right'&&!result.anticipation);
 console.log('PASS client anticipation with delayed and rejected acknowledgements');
}finally{await browser?.close();await server.close()}
