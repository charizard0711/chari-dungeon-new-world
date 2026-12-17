import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';
const server=await createServer({plugins:[{name:'offline-sanctuary',enforce:'pre',transform(code,id){
 if(!id.endsWith('/src/online/api.ts'))return;
 return code.replace(/export const online = [\s\S]*?: null;/,`export const online={
 auth:{getSession:async()=>({data:{session:{user:{id:'test'}}}})},
 rpc(name,payload){
 const hero={id:'qa',name:'冒険者',gender:'female',level:1,slot:1,hp:105,gear:{armor:true,weapon:true,weapon_key:'w_soldier_blade',armor_key:'leather'},equipment:{weapon:['w_soldier_blade'],armor:['leather'],shield:[]},inventory:{potion:8}};
 const state={active:hero,characters:[hero],messages:[],players:[{character_id:'qa',name:hero.name,gender:hero.gender,x:7,y:8,dir:'up'}],superAccount:false};
 const data=name==='online_lobby_characters'?[hero]:name==='online_sanctuary'?true:JSON.parse(sessionStorage.getItem('fixture')||'null')??state;
 if(name==='online_world')sessionStorage.setItem('lastWorld',payload.action);
 return {data,abortSignal:async()=>({data})};
 }
 };`);
}}],server:{hmr:false,host:'localhost',port:5583}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 const origin=server.resolvedUrls.local[0];
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];
 page.on('pageerror',e=>{if(!errors.length)console.log(e.stack);errors.push(e.message)});
 await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.addInitScript(()=>Object.defineProperty(window,'gs',{get:()=>window.__game?.scene.keys.OnlineTownScene}));
 await page.goto(origin+'?mute=1');
 await page.evaluate(()=>sessionStorage.setItem('zero:running:v2',JSON.stringify({id:'qa',training:true,time:Date.now()})));
 await page.reload();
 const wait=async condition=>page.waitForFunction(condition,null,{timeout:15000});
 const shot=async name=>{if(process.env.SAN_SHOTS)await page.screenshot({path:'tmp/lesson-'+name+'.png'})};
 const walk=async(key,condition)=>{await page.keyboard.down(key);try{await wait(condition)}finally{await page.keyboard.up(key)}};
 await wait(()=>window.gs?.lessonView&&!gs.busy&&gs.hud);
 assert.ok(await page.evaluate(()=>!gs.player.weapon&&!gs.packet.active.gear.armor));
 await page.waitForTimeout(320);await shot('start');
 await walk('w',()=>gs.packet.lesson.stage===2);
 await walk('w',()=>gs.packet.lesson.y===21);
 await walk('a',()=>gs.packet.lesson.stage===3);
 const focus=page.locator('.san-focus');
 await focus.waitFor({state:'visible',timeout:3000});
 await shot('chest');
 assert.ok(await page.evaluate(()=>gs.children.list.some(i=>i.texture?.key==='san-opened'&&i.displayWidth===43&&i.displayHeight===43)));
 const box=await focus.boundingBox();
 await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
 await page.waitForTimeout(350);
 await shot('items');
 for(const name of ['兵士の直剣','旅人の革装']){
  await page.locator('button[title^="'+name+'"]:visible').first().click({timeout:2200});
  await page.waitForTimeout(190);await shot(name==='兵士の直剣'?'sword':'armor');
  assert.match(await page.locator('.san-line span').textContent(),/装備する/);
  await page.getByText('装備する',{exact:true}).click({timeout:2200});
 }
 await page.waitForTimeout(200);await shot('close');
 assert.match(await page.locator('.san-line span').textContent(),/閉じて/);
 await page.locator('[data-lesson-close]').first().click({timeout:2500});
 await wait(()=>gs.packet.lesson.stage===4);
 await walk('w',()=>gs.packet.lesson.y===17);
 const checkSkill=async kind=>{
  await page.waitForFunction(k=>{
   const a=document.querySelector('.san-focus'),b=document.querySelector('[data-skill-socket="'+k+'"]');
   if(!a||a.hidden||!b)return false;
   const f=a.getBoundingClientRect(),s=b.getBoundingClientRect();
   return s.width>0&&Math.abs(f.x-s.x+3)<1&&Math.abs(f.y-s.y+3)<1&&Math.abs(f.width-s.width-6)<1;
  },kind,{timeout:3000});
 };
 await checkSkill('weapon');
 await page.waitForTimeout(850);await shot('skill');
 await page.reload();
 await wait(()=>window.gs?.lessonView&&!gs.busy&&gs.hud);
 assert.equal(await page.evaluate(()=>gs.packet.lesson.y),17);
 await page.waitForTimeout(350);
 await checkSkill('weapon');
 await page.keyboard.press('q');await wait(()=>gs.packet.lesson.stage===5);
 await walk('w',()=>gs.packet.lesson.y===14);
 await checkSkill('panel');await shot('heal-focus');
 await page.keyboard.press('r');await wait(()=>gs.packet.lesson.panel);
 await page.waitForTimeout(400);await shot('panel');assert.equal(await focus.isVisible(),false);
 await walk('w',()=>gs.packet.lesson.stage===6);
 await wait(()=>gs.musicName==='boss');
 await walk('s',()=>gs.packet.lesson.y>=16);
 assert.equal(await page.evaluate(()=>gs.musicName),'boss');
 await wait(()=>gs.packet.lesson.kingY>7);
 await walk('w',()=>gs.packet.lesson.warning>0);
 await shot('boss');
 await walk('d',()=>gs.packet.lesson.x===18);
 await walk('w',()=>gs.packet.lesson.y===gs.packet.lesson.kingY);
 await wait(()=>gs.packet.lesson.warning===0);
 assert.equal(await page.evaluate(()=>gs.packet.active.hp),105);
 await shot('flank');
 await walk('a',()=>gs.packet.lesson.warning>0);
 assert.equal(await page.evaluate(()=>gs.packet.lesson.enemy),1);
 await walk('s',()=>gs.packet.lesson.y===gs.packet.lesson.kingY+1);
 await walk('a',()=>gs.packet.lesson.x===14);
 await walk('w',()=>gs.packet.lesson.y===gs.packet.lesson.kingY);
 await wait(()=>gs.packet.lesson.warning===0);
 assert.equal(await page.evaluate(()=>gs.musicName),'boss');
 await walk('d',()=>gs.packet.lesson.stage===7);
 await wait(()=>gs.musicName==='floor01');
 await walk('d',()=>gs.packet.lesson.x===16);
 await walk('w',()=>gs.packet.lesson.y===3);
 await shot('exit');
 await page.keyboard.press('w');
 await wait(()=>gs.actors.get('qa')?.body.getData('sanctuaryChant')>.4);
 await shot('chant');
 await wait(()=>!gs.lessonView&&gs.packet.active&&!gs.busy);
 await page.reload();
 await wait(()=>window.gs?.packet?.active&&gs.scene.isActive()&&gs.hud&&!gs.busy);
 assert.deepEqual(await page.evaluate(()=>[gs.player.x,gs.player.y,sessionStorage.getItem('lastWorld')]),[7,8,'poll']);
 const expected=await page.evaluate(async()=>{
  const {DARK_FLOOR:f}=await import('/src/online/adventure/darkLayout.ts');
  const x=f.boss.x,y=f.boss.y+1,stamp=Date.now();
  const packet=structuredClone(gs.packet);
  Object.assign(packet.players[0],{x,y});
  packet.active.hp=73;
  packet.adventure={id:'private-test',name:'黒蝕の王廟',creator:true,status:'active',inside:true,floor:5,x,y,members:[],
   snapshot:{version:1,enemies:[{...f.boss,hp:321}],keys:[],opened:['test'],discovered:['depth5'],tick:0,seq:0,telegraphs:[],events:[],stairs:false,trapDisabled:false,messages:[],darkGateOpen:true,darkMidbossDown:true,darkSeals:{},darkSealsSynchronized:true,effectPanels:f.effectPanels,darkBraziers:{},darkBossPhase:1,bossEncounter:{phase:'battle',at:stamp-15000}}};
  sessionStorage.setItem('fixture',JSON.stringify(packet));
  return [x,y,73,321,'test'];
 });
 await page.reload();
 await wait(()=>window.gs?.adventureView&&gs.scene.isActive()&&gs.hud&&!gs.busy);
 assert.deepEqual(await page.evaluate(()=>[gs.player.x,gs.player.y,gs.player.hp,gs.packet.adventure.snapshot.enemies[0].hp,gs.packet.adventure.snapshot.opened[0]]),expected);
 await shot('reconnect');
 assert.deepEqual(errors,[]);
} catch(e){console.error(e.message);for(const p of browser.contexts()[0].pages()){console.log(await p.evaluate(()=>[window.gs?.packet?.lesson,window.gs?.busy,window.gs?.hud?.overlayMode,window.gs?.logHistory?.slice(-2)]));await p.screenshot({path:'tmp/lesson-error.png',timeout:3000}).catch(()=>{})}process.exitCode=1}
finally{await browser?.close();await server.close()}
