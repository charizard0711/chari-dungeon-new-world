import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const server=await createServer({server:{hmr:false,host:'localhost',port:5586}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const origin=server.resolvedUrls.local[0],errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.goto(origin+'dark-floor-check.html?mute=1&noAudio=1');
 await page.waitForFunction(()=>window.__game?.config.audio.noAudio&&
  window.__game.scene.keys.OnlineTownScene?.adventureView&&!window.__game.scene.keys.OnlineTownScene.busy);
 const results=await page.evaluate(async()=>{
  const s=window.__game.scene.keys.OnlineTownScene;
  const me=s.packet.players[0],ally={...me,character_id:'ally',x:me.x+1,name:'Test'};
  s.packet.players.push(ally);
  s.drawPlayers();
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  await wait(1000);
  const a=s.actors.get(me.character_id),other=s.actors.get(ally.character_id);
  const results=[];
  let sample;
  const render=a.renderer.update.bind(a.renderer);
  a.renderer.update=(...args)=>{
   if(sample&&args[8]!==undefined){
    if(s.time.now-a.attackStarted>=sample.ms*.3&&sample.hitFrame===undefined)sample.hitFrame=s.time.now-a.attackStarted;
    if(args[8]>=.51&&sample.contact===undefined)sample.contact=s.time.now-a.attackStarted;
    sample.phases++;
   }
   return render(...args);
  };
  const feedback=s.combatFeedback;
  const hit=feedback.damage.bind(feedback),shot=feedback.projectile.bind(feedback);
  feedback.damage=(...args)=>{
   if(sample&&args[0]===47)sample.hits.push(s.time.now-a.attackStarted);
   return hit(...args);
  };
  feedback.projectile=(...args)=>{
   if(sample)sample.arrivals.push(s.time.now-a.attackStarted+args[6]);
   return shot(...args);
  };
  for(const [weapon,ms] of [['w_rusted_greatsword',1000],['w_rusted_greatsword',500],
    ['w_iron_dagger',250],['w_handgun_fire',300],['w_bow_fire',748]]){
   s.packet.active.attackCooldownMs=ms;
   s.packet.active.gear.weapon_key=me.weapon=ally.weapon=weapon;
   s.syncPlayer();s.drawPlayers();
   await wait(350);
   const event={character_id:me.character_id,dir:'right',action_kind:'attack',weapon_key:weapon,
    origin_x:me.x,origin_y:me.y,damage:47,hit_target:true,hit_tiles:[{x:me.x+1,y:me.y}]};
   s.action=async()=>s.showTrainingHit(event);
   sample={weapon,ms,phases:0,hits:[],arrivals:[]};
   await s.performAttack('right',false);
   sample.duration=a.attackUntil-a.attackStarted;
   sample.release=a.attackMotion.windup;
   sample.ranged=a.attackMotion.flight>0;
   s.packet.active.attackCooldownMs=160;
   s.showTrainingHit({...event,attack_ms:ms,character_id:ally.character_id,hit_target:false,damage:0});
   sample.otherDuration=other.attackUntil-other.attackStarted;
   await wait(ms+100);
   results.push(sample);
   sample=null;
  }
  return results;
 });
 console.table(results);
 assert.deepEqual(errors,[]);
 for(const row of results){
  assert(Math.abs(row.duration-row.ms*.8)<.01&&Math.abs(row.otherDuration-row.duration)<.01);
  assert(row.phases>=3&&row.hits.length===1);
  assert.equal(row.hits[0],row.hitFrame);
  if(!row.ranged)assert.equal(row.contact,row.hitFrame);
  if(row.ranged){
   assert.equal(row.arrivals.length,2);
   for(const ms of row.arrivals)assert(Math.abs(ms-row.ms*.3)<.01);
  }
 }
 console.log('PASS speed-scaled contact and recovery, one confirmed hit, matching remote clocks, ranged arrival');
}finally{await browser?.close();await server.close()}
