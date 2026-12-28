import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'vite';const server=await createServer({server:{host:'127.0.0.1',port:55443}});await server.listen();const b=await chromium.launch({channel:'chrome',args:['--mute-audio']});
try{
const p=await b.newPage({viewport:{width:1440,height:880},locale:'ja-JP'});const errors=[];
p.on('pageerror',e=>errors.push(e.message));
await p.route('**/favicon.ico',route=>route.fulfill({status:204}));
await p.goto(server.resolvedUrls.local[0]+'maze-check.html?mute=1&noAudio=1&clean=1');
const wait=fn=>p.waitForFunction(fn,null,{timeout:24000});
await wait(()=>window.__game?.scene.keys.OnlineTownScene?.adventureView&&!document.querySelector('.town-entry-loading'));
await p.evaluate(()=>{
 window.t=window.__game.scene.keys.OnlineTownScene;
 if(!t.game.config.audio.noAudio)throw Error('unmuted');
 const state=structuredClone(t.packet),c=state.active;
 const key='w_hammer_7',id='qa';
 c.gear={...c.gear,weapon:true,weapon_instance_id:id,weapon_key:key,rank:'A',awakening:2};
 c.instances={...c.instances,weapon:[{id,key,dur:300,max:300,plus:17,master:{xp:196020,wake:2,bar:['base','pierce','line'],traits:['force','guard','grace'],roll:['nova','drain','eclipse']}}]};
 c.equipment.weapon=[key];c.location='dungeon';c.gear.skillsOpen=true;Object.assign(state.players[0],{x:77,y:66});state.players.find(v=>v.character_id===c.id).weapon=key;
 t.scene.restart({state,preview:true});
});
await wait(()=>!t.busy&&!!document.querySelector('.master-bar')&&!document.querySelector('.town-entry-loading'));
await p.evaluate(()=>{window.casts=[];t.action=async(k,p)=>casts.push([k,p.dir,p.masterSlot??null])});
const ready=()=>p.evaluate(()=>{t.attackVisualUntil=0});
const arm=async key=>{
 await ready();
 await p.keyboard.press(key);
 await wait(()=>!!t.aim&&!document.querySelector('.zero-aim-hint').hidden);
};
await arm('e');
for(const [lang,word] of [['en','right click'],['ko','우클릭'],['zh-CN','右键'],['ja','右クリック']]){
 await p.evaluate(async lang=>{(await import('/src/i18n.ts')).setLanguage(lang)},lang);
 await p.waitForFunction(word=>document.querySelector('.zero-aim-hint').textContent.includes(word),word,{timeout:3000});
}
await p.mouse.click(820,365);
await ready();
await p.locator('.town-skill-socket[data-skill-socket="R"]').click();
await wait(()=>t.aim?.key==='line');
await p.mouse.click(410,360,{button:'right'});
await arm('q');
await p.mouse.click(820,365,{button:'right'});
await arm('f');
await p.mouse.click(500,210);
await arm('f');
await p.mouse.move(820,365);
await p.mouse.down({button:'right'});
await p.mouse.move(845,355,{steps:4});
await p.waitForTimeout(230);
await p.mouse.up({button:'right'});
assert.deepEqual(await p.evaluate(()=>casts),[
 ['skill','right',1],['skill','left',2],['skill','right',0],
 ['cast_panel_skill','up',null],['cast_panel_skill','right',null]
]);
assert.equal(await p.evaluate(()=>!!t.aim||!!t.destination),false);
await arm('e');await p.keyboard.press('Escape');
assert.equal(await p.evaluate(()=>!!t.aim),false);
await arm('q');await p.keyboard.press('q');
assert.equal(await p.evaluate(()=>!!t.aim),false);
assert.equal(await p.evaluate(()=>casts.length),5);
await p.mouse.click(820,365,{button:'right'});
assert.deepEqual(await p.evaluate(()=>casts.slice(5)),[['attack','right',null]]);
assert.deepEqual(errors,[]);
console.log('PASS left/right skill aim, QER/F, held right button, cancellation, ordinary attack and four languages');
}finally{await b.close();await server.close()}
