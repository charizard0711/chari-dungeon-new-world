import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';
const server=await createServer({server:{hmr:false,host:'localhost',port:5577}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 const times=[];
 for(const dungeon of [false,true]){
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];
  page.on('pageerror',e=>{if(!errors.length)console.log(e.stack);errors.push(e.message)});
  const origin=server.resolvedUrls.local[0];
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await page.goto(origin+(dungeon?'dark-floor-check':'hud-check')+'.html?mute=1');
  await page.waitForFunction(()=>window.__game?.scene.keys.OnlineTownScene?.actors?.size&&__game.config.audio.noAudio);
  await page.waitForTimeout(1200);
  const result=await page.evaluate(async dungeon=>{
   const s=window.__game.scene.keys.OnlineTownScene;
   const me=s.packet.active.id,a=s.actors.get(me),base=a.anchor.x;
   const key=(code,down)=>document.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
   if(s.inDungeon!==dungeon)throw Error('scene');
   s.packet.players=s.packet.players.filter(p=>p.character_id===me);
   s.packet.active.moveStepMs=s.packet.players[0].moveStepMs=152;
   s.packet.drops=[];
   if(dungeon){
    Object.defineProperty(s,'confirmedDungeonWalk',{get:()=>true});
    s.packet.roomRoster=[{id:me,name:'Me',floor:5,hp:90,hpMax:90}];
    s.packet.adventure.snapshot.enemies=[];
    s.enemyAt=()=>undefined;s.adventureProps=[];
   }
   s.blocked=()=>false;
   s.confirmedPacket=s.packet;
   const startX=s.player.x,startY=s.player.y;
   let count=0,code='KeyD',start=0,peak=0;
   const wait=ms=>new Promise(r=>setTimeout(r,ms));
   const check=(x,y)=>{
    if(!count)start=performance.now();
    const offset=count%10;
    if(x!==startX+(offset<5?offset+1:9-offset)||y!==startY)throw Error('bad turn '+count);
    count++;
    if(count%5===0){
     key(code,false);code=code==='KeyD'?'KeyA':'KeyD';
     if(count<100)key(code,true);
    }
   };
   // Fixed 40 ms receipt, no contact with production.
   if(dungeon)s.queueMove=async(x,y)=>{
    check(x,y);
    const tile={x,y};s.keyboardSteps.add(tile);s.moveQueue.push(tile);
    await wait(40);
    s.moveQueue.shift();
    Object.assign(s.packet.players[0],tile);Object.assign(s.packet.adventure,tile);
    s.drawPlayers([tile]);
   };
   else s.action=async(action,{x,y})=>{
    if(action!=='move')throw Error(action);
    check(x,y);await wait(40);
    s.confirmedPacket=s.packet;
   };
   key(code,true);
   const begin=performance.now();
   while(count<100||a.stepping||a.queue.length||s.moveQueue.length){
    await new Promise(r=>requestAnimationFrame(r));
    peak=Math.max(peak,a.queue.length);
    if(performance.now()-begin>35000||(!count&&performance.now()-begin>2000))throw Error(JSON.stringify({count,startX,startY,mode:s.hud.overlayMode,busy:s.busy}));
   }
   const ms=Math.round(performance.now()-start);
   await wait(350);
   if(count!==100||Math.abs(a.anchor.x-base)>.1||s.player.x!==startX)throw Error('drift');
   return {dungeon,ms,peak,count};
  },dungeon);
  console.log(result);times.push(result.ms);assert.deepEqual(errors,[]);await page.close();
 }
 assert.ok(Math.abs(times[0]/times[1]-1)<.05,'town vs dungeon >5%');
}finally{await browser?.close();await server.close()}
