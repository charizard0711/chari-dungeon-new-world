import {createServer} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:55431,strictPort:true}});await server.listen();
const b=await chromium.launch({channel:'chrome',args:['--mute-audio']});
try{
const p=await b.newPage({viewport:{width:1440,height:880},locale:'ja-JP'});const errors=[];
await p.route('**/favicon.ico',route=>route.fulfill({status:204}));
p.on('response',r=>{if(r.status()===404)errors.push(r.url())});p.on('pageerror',e=>{if(errors.length<2)console.log(e.stack);errors.push(e.message)});
p.on('console',m=>{if(m.type()==='error'||m.text().includes('Ramil'))console.log(m.text().slice(0,140))});
await p.goto('http://127.0.0.1:55431/maze-check.html?mute=1&noAudio=1&clean=1');
const wait=fn=>p.waitForFunction(fn,null,{timeout:24000});
await wait(()=>window.__game?.scene.keys.OnlineTownScene?.adventureView&&!document.querySelector('.town-entry-loading'));
await p.evaluate(()=>{
 window.t=window.__game.scene.keys.OnlineTownScene;
 if(!t.game.config.audio.noAudio)throw Error('unmuted');
 const state=structuredClone(t.packet),a=state.adventure;
 Object.assign(a,{x:49,y:16});Object.assign(state.players[0],{x:49,y:16});
 Object.assign(a.snapshot,{ramil:{x:48,y:16,at:Date.now(),since:Date.now()},bossEncounter:{phase:'waiting',at:Date.now()},enemies:[{id:'vesper',key:'boss_vesper',boss:true,x:50,y:10,hp:0,max:240,atk:8,def:4,name:'Vesper'}]});
 t.scene.restart({state,preview:true});
});
await wait(()=>!t.busy&&t.player.y===16&&t.children.getByName('story-ramil')?.visible&&!document.querySelector('.town-entry-loading'));
await p.evaluate(()=>{
 const a=t.packet.adventure;const at=Date.now()-3500;window.at=at;
 const party={[t.packet.active.id]:{ms:0,earned:{}}};
 Object.assign(a.snapshot,{realtimeAt:at+3500,stairs:true,ramil:{done:true},bossEncounter:{phase:'cleared',tutorial:true,at,untilMs:at+78000,captives:[{id:t.packet.active.id,x:49,y:16}],
 nox:{party,start:at+24000,stop:at+54000,ramil:{x:49,y:14,hp:89},onyx:{id:'onyx',x:52,y:15},scarlet:{id:'scarlet',x:55,y:14}}}});
});
for(const ms of [10000,27800,39400,55300,59600,65500,70700,73400,78500]){
 await p.evaluate(ms=>{
  t.packet.serverTime=at+ms;t.packet.clockReceivedAt=performance.now();
  const s=t.packet.adventure.snapshot;s.realtimeAt=at+ms;
  const n=s.bossEncounter.nox;
  if(ms===27800){n.scarlet.warn={dx:-1,dy:0,range:6,due:at+ms+850};n.onyx.immune=at+ms}
  if(ms===39400){delete n.scarlet.warn;n.scarlet.hit=at+ms;n.scarlet.tx=49;n.scarlet.ty=14;n.scarlet.damage=18;t.dossier.select('onyx')}
  if(ms>54000)n.done=true;
  if(ms>=78000){n.settled=true;n.party[t.packet.active.id].earned.pin=at+78000}
 },ms);
 await p.waitForTimeout(230);
 console.log(ms,await p.evaluate(()=>[t.bossCinematicActive,...[...document.querySelectorAll('.map-line.shown,.nox-defense:not([hidden])')].map(n=>n.textContent)]));
 assert.equal(await p.evaluate(()=>t.bossCinematicActive),ms<24000||(ms>=54000&&ms<78000));
 assert.equal(await p.locator('.nox-defense').isVisible(),ms>=24000&&ms<57400);
 if(ms===70700)assert.equal(await p.evaluate(()=>t.children.list.some(c=>c.texture?.key==='ramil_pin'&&c.visible)),true);
 if(ms===27800)assert.equal(await p.evaluate(()=>t.enemyAt(55,14)?.id),'scarlet');
 await p.screenshot({path:'tmp/nx'+ms+'.png'});
 if(ms===27800){
  await p.evaluate(async()=>{const {setLanguage}=await import('/src/i18n.ts'); setLanguage('en');t.packet.adventure.snapshot.bossEncounter.nox.onyx.immune=at+28100});
  await wait(()=>document.querySelector('.nox-defense b')?.textContent.includes('Protect Ramil')&&t.children.list.some(c=>c.visible&&c.text==='Immune'));
  await p.evaluate(async()=>{const {setLanguage}=await import('/src/i18n.ts'); setLanguage('ja')});
 }
}
await p.evaluate(()=>{t.previewNox={characterId:t.packet.active.id,marks:{resist:true,guardian:true},title:'resist',cleared:true};t.hud.setOverlay('settings')});
await p.locator('.nox-profile select').selectOption('guardian',{timeout:3000});
await p.locator('.nox-profile input').check({timeout:3000});
await p.screenshot({path:'tmp/nx-profile.png'});
assert.equal(await p.evaluate(()=>t.previewNox.title),'guardian');
assert.equal(await p.evaluate(()=>t.previewNox.replay),true);
await p.locator('.nox-profile select').selectOption('');
assert.equal(await p.evaluate(()=>t.previewNox.title),null);
for(const [label,title] of [['English','Little Guardian'],['한국어','작은 수호자'],['简体中文','小小守护者'],['日本語','小さな守護者']]){
 await p.locator('.redesign-languages button',{hasText:label}).click({timeout:3000});
 assert((await p.locator('.nox-profile option[value=guardian]').textContent()).includes(title));
}
assert.equal(errors.length,0);
console.log('PASS Nox subtitles, timeline, targeting, profile');
}finally{await b.close();await server.close()}